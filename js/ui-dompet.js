// ===== DROPDOWN & PILIHAN DOMPET PADA MODAL TRANSAKSI =====
function isiOpsiTabungan() {
  const sel = $('jenis');
  if (!sel) return;
  const cur = sel.value;
  const list = getGoalList().map(x => x.n).concat(['Dana Cicilan']);
  const unik = Array.from(new Set(list));
  const grp = $('optTabungan');
  if (grp) {
    grp.innerHTML = unik.map(n => '<option>Setor ' + esc(n) + '</option><option>Tarik ' + esc(n) + '</option>').join('') +
      '<option>Transfer Dompet</option><option>Tarik Tunai ATM</option><option>Setor Tunai ke Bank</option>';
    if (cur) sel.value = cur;
  }
}

function isiDropdownDompetCepat() {
  const sel = $('tripM');
  if (!sel) return;
  const cur = sel.value;
  const ws = getWallets();
  sel.innerHTML = ws.map(w => '<option value="' + esc(w.id) + '">' + walletIcon(w.tipe) + ' ' + esc(w.n) + '</option>').join('');
  if (cur && ws.some(w => w.id === cur)) sel.value = cur;
  else sel.value = walletPrimaryId();
}

function setMetodeModal(m) {
  const ws = getWallets();
  const val = resolveWalletId(m);
  if ($('metodeVal')) $('metodeVal').value = val;
  const box = $('walletPills');
  if (!box) return;
  box.innerHTML = ws.map(w => {
    const active = w.id === val;
    const baseCls = 'py-2 px-2.5 rounded-xl border text-[11px] flex items-center gap-1 transition-all ';
    const activeCls = w.tipe === 'cash'
      ? 'border-amber-400 bg-amber-50 text-amber-900 font-extrabold shadow-sm'
      : w.tipe === 'ewallet'
        ? 'border-purple-400 bg-purple-50 text-purple-900 font-extrabold shadow-sm'
        : 'border-sky-400 bg-sky-50 text-sky-900 font-extrabold shadow-sm';
    const idleCls = 'border-slate-200 bg-slate-50 text-slate-600 font-semibold';
    return '<button type="button" onclick="setMetodeModal(\'' + esc(w.id).replace(/'/g, "\\'") + '\')" class="' + baseCls + (active ? activeCls : idleCls) + '">' +
      '<span>' + walletIcon(w.tipe) + '</span><span>' + esc(w.n) + '</span></button>';
  }).join('');
}

// ===== STATE & SINKRONISASI SALDO AKTIF SERVER (RPC) =====
let DOMPET_SCOPE = 'all';
let DOMPET_MODAL = null; // null | { type: 'adjust', wid } | { type: 'form', idx } | { type: 'transfer', fromId } | { type: 'shift', tgl, loading }

let WALLET_RPC_CACHE = null;
let WALLET_RPC_LOADING = false;
let DOMPET_RPC_SEQ = 0;
let SHIFT_TX_CACHE = {};

function resetDompetRpcCache() {
  WALLET_RPC_CACHE = null;
  SHIFT_TX_CACHE = {};
}

function normalisasiWalletRPC(rows) {
  if (!Array.isArray(rows)) return null;
  const map = {};
  rows.forEach(r => {
    const id = String(r.id || r.wallet_id || '');
    if (id) map[id] = r;
  });

  const ws = getWallets();
  const items = ws.map(w => {
    const r = map[w.id];
    const awal = Number((r && (r.awal ?? r.saldo_awal ?? r.adjustment)) ?? w.awal ?? 0);
    const masuk = Number((r && (r.masuk ?? r.total_in ?? r.total_masuk)) ?? 0);
    const keluar = Number((r && (r.keluar ?? r.total_out ?? r.total_keluar)) ?? 0);
    const saldo = (r && (r.saldo ?? r.balance ?? r.saldo_akhir) != null)
      ? Number(r.saldo ?? r.balance ?? r.saldo_akhir)
      : (awal + masuk - keluar);
    return {
      id: w.id,
      n: w.n,
      tipe: w.tipe,
      awal: awal,
      masuk: masuk,
      keluar: keluar,
      saldo: saldo
    };
  });

  let totalBank = 0, totalEwallet = 0, totalTunai = 0;
  items.forEach(w => {
    if (w.tipe === 'cash') totalTunai += w.saldo;
    else if (w.tipe === 'ewallet') totalEwallet += w.saldo;
    else totalBank += w.saldo;
  });

  return {
    items: items,
    totalBank: totalBank,
    totalEwallet: totalEwallet,
    totalTunai: totalTunai,
    totalSemua: totalBank + totalEwallet + totalTunai
  };
}

async function muatSaldoDompetRPC(force) {
  if (WALLET_RPC_LOADING && !force) return WALLET_RPC_CACHE;
  if (typeof sb === 'undefined' || !sb || !USER || !USER.id) return WALLET_RPC_CACHE;

  const seq = ++DOMPET_RPC_SEQ;
  WALLET_RPC_LOADING = true;
  try {
    const { data, error } = await sb.rpc('get_wallet_balances');
    if (seq !== DOMPET_RPC_SEQ) return WALLET_RPC_CACHE;
    if (error) return WALLET_RPC_CACHE;

    const parsed = normalisasiWalletRPC(data);
    if (parsed) {
      WALLET_RPC_CACHE = parsed;
      if (DB && $('dompetBox') && $('periode')) {
        $('dompetBox').innerHTML = dompetCard($('periode').value);
      }
      if (DB && CUR_TAB === 'dompet') {
        renderDompetTab();
      } else if (DOMPET_MODAL) {
        renderDompetModal();
      }
      return parsed;
    }
  } catch (e) {
    // Pertahankan cache terakhir saat koneksi terputus
  } finally {
    if (seq === DOMPET_RPC_SEQ) WALLET_RPC_LOADING = false;
  }
  return WALLET_RPC_CACHE;
}

// Saldo Aktif = saldo riil terkini; Saldo Periode = saldo akumulasi s/d akhir bulan/tahun terpilih
function getDompetRingkasan(sel) {
  const base = WALLET_RPC_CACHE || hitungMultiDompet(typeof ALL !== 'undefined' ? ALL : [], true);
  if (!WALLET_RPC_CACHE) muatSaldoDompetRPC(false);

  if (DOMPET_SCOPE === 'all') {
    return base;
  }

  const ann = sel === 'ANNUAL';
  const mIdx = BULAN.indexOf(sel);
  const cutoffDate = ann
    ? (TAHUN + '-12-31')
    : (TAHUN + '-' + pad(mIdx + 1) + '-' + pad(new Date(TAHUN, mIdx + 1, 0).getDate()));

  const allTx = (typeof ALL !== 'undefined' && Array.isArray(ALL)) ? ALL : [];
  const afterList = allTx.filter(t => t.d && t.d > cutoffDate);
  const afterFlow = hitungMultiDompet(afterList, false);

  const periodList = TX.filter(t => ann || bulanDari(t) === sel);
  const periodFlow = hitungMultiDompet(periodList, false);

  const items = base.items.map(w => {
    const aft = afterFlow.items.find(x => x.id === w.id) || { masuk: 0, keluar: 0 };
    const per = periodFlow.items.find(x => x.id === w.id) || { masuk: 0, keluar: 0 };
    const netAfter = aft.masuk - aft.keluar;
    return {
      id: w.id,
      n: w.n,
      tipe: w.tipe,
      awal: 0,
      masuk: per.masuk,
      keluar: per.keluar,
      saldo: w.saldo - netAfter
    };
  });

  let totalBank = 0, totalEwallet = 0, totalTunai = 0;
  items.forEach(w => {
    if (w.tipe === 'cash') totalTunai += w.saldo;
    else if (w.tipe === 'ewallet') totalEwallet += w.saldo;
    else totalBank += w.saldo;
  });

  return {
    items: items,
    totalBank: totalBank,
    totalEwallet: totalEwallet,
    totalTunai: totalTunai,
    totalSemua: totalBank + totalEwallet + totalTunai
  };
}

// ===== RINGKASAN DOMPET DI BERANDA & HALAMAN TAB DOMPET =====
function setDompetScope(sc) {
  DOMPET_SCOPE = sc;
  if (DB) {
    if ($('dompetBox') && $('periode')) $('dompetBox').innerHTML = dompetCard($('periode').value);
    if (CUR_TAB === 'dompet') renderTabContent('dompet');
  }
}

function dompetCard(sel) {
  const ann = sel === 'ANNUAL';
  const m = getDompetRingkasan(sel);
  const rpcReady = !!WALLET_RPC_CACHE;

  const now = new Date();
  const ymNow = now.getFullYear() + '-' + pad(now.getMonth() + 1);
  const sisaCicilanBln = ((DB && DB.set && DB.set.jadwal) || [])
    .filter(x => !lunas(x) && x.d.slice(0, 7) === ymNow)
    .reduce((s, x) => s + x.a, 0);

  const nonTunai = m.totalBank + m.totalEwallet;
  let infoCicilan = '';
  if (rpcReady && sisaCicilanBln > 0 && DOMPET_SCOPE === 'all') {
    const kurang = sisaCicilanBln - nonTunai;
    if (kurang > 0) {
      infoCicilan = '<div class="mt-2.5 px-3 py-2 rounded-xl bg-amber-50 text-amber-800 text-[11px] font-semibold flex justify-between items-center gap-2">' +
        '<span>⚠️ Sisa cicilan bulan ini <b>' + rp(sisaCicilanBln) + '</b> (saldo Bank/E-Wallet kurang <b>' + rp(kurang) + '</b>)</span>' +
        '<button type="button" onclick="bukaTransferDompet()" class="shrink-0 underline font-bold">Transfer</button>' +
      '</div>';
    } else {
      infoCicilan = '<p class="mt-2 text-[10px] text-emerald-700 font-semibold">✅ Saldo Bank & E-Wallet cukup menutup sisa cicilan bulan ini (' + rp(sisaCicilanBln) + ').</p>';
    }
  }

  const pillsHtml = m.items.map(w => {
    const bg = w.tipe === 'cash'
      ? 'bg-amber-50/70 border-amber-100 text-amber-900'
      : w.tipe === 'ewallet'
        ? 'bg-purple-50/70 border-purple-100 text-purple-900'
        : 'bg-sky-50/70 border-sky-100 text-sky-900';
    return '<button type="button" onclick="tab(\'dompet\')" class="shrink-0 text-left rounded-2xl border px-3 py-2.5 min-w-[126px] ' + bg + '">' +
      '<p class="text-[10px] font-bold opacity-85 truncate">' + walletIcon(w.tipe) + ' ' + esc(w.n) + '</p>' +
      '<p class="text-sm font-extrabold mt-0.5 ' + (rpcReady && w.saldo < 0 ? 'text-rose-600' : '') + '">' + (rpcReady ? rp(w.saldo) : '...') + '</p>' +
    '</button>';
  }).join('');

  return '<div class="card p-4 transition-opacity duration-150">' +
    '<div class="flex flex-wrap justify-between items-center gap-2 mb-2.5">' +
      '<div>' +
        '<h3 class="font-bold text-xs">👛 Saldo Rekening Bank, E-Wallet & Tunai</h3>' +
        '<p class="text-[10px] text-slate-400">Total gabungan: <b class="text-slate-700">' + (rpcReady ? rp(m.totalSemua) : 'Menyinkronkan...') + '</b> · ' + (DOMPET_SCOPE === 'all' ? 'Saldo aktif' : (ann ? 'Akhir ' + TAHUN : 'Akhir ' + sel)) + '</p>' +
      '</div>' +
      '<div class="flex items-center gap-1.5">' +
        '<button type="button" onclick="bukaTutupShiftModal()" class="px-2.5 py-1 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-bold">🏁 Tutup Shift</button>' +
        '<div class="flex bg-slate-100 p-0.5 rounded-lg text-[10px] font-bold">' +
          '<button type="button" onclick="setDompetScope(\'all\')" class="px-2 py-1 rounded-md ' + (DOMPET_SCOPE === 'all' ? 'bg-white text-emerald-800 shadow-sm' : 'text-slate-500') + '">Saldo</button>' +
          '<button type="button" onclick="setDompetScope(\'periode\')" class="px-2 py-1 rounded-md ' + (DOMPET_SCOPE === 'periode' ? 'bg-white text-emerald-800 shadow-sm' : 'text-slate-500') + '">' + (ann ? TAHUN : sel.slice(0, 3)) + '</button>' +
        '</div>' +
        '<button type="button" onclick="tab(\'dompet\')" class="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold">Kelola →</button>' +
      '</div>' +
    '</div>' +
    '<div class="flex gap-2 overflow-x-auto pb-1">' + pillsHtml + '</div>' +
    infoCicilan +
  '</div>';
}

function catatDariDompet(wid) {
  openModal();
  setMetodeModal(wid);
}

function lihatRiwayatDompet(nama) {
  $('cari').value = nama;
  kat = 'ALL';
  limit = 40;
  tab('riwayat');
}

// ===== LOGIKA REKAP TUTUP SHIFT & REKONSILIASI KAS HARIAN =====
function tglKemarinISO() {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return iso(d);
}

function getTxNominalShift(t) {
  if (!t) return 0;
  const raw = t.n ?? t.v ?? t.nom ?? t.nominal ?? t.a ?? t.val ?? t.rp ?? t.amount ?? 0;
  return Math.abs(Number(raw)) || 0;
}

async function muatTransaksiTanggalShift(tgl) {
  const allTx = (typeof ALL !== 'undefined' && Array.isArray(ALL)) ? ALL : [];
  if (typeof TAHUN !== 'undefined' && tgl.slice(0, 4) === String(TAHUN)) {
    return allTx.filter(t => (t.d || t.tanggal) === tgl);
  }
  if (SHIFT_TX_CACHE[tgl]) {
    return SHIFT_TX_CACHE[tgl];
  }
  if (typeof sb !== 'undefined' && sb && USER && USER.id) {
    try {
      const { data, error } = await sb
        .from('transactions')
        .select('*')
        .eq('tanggal', tgl);
      if (!error && Array.isArray(data)) {
        const mapped = data.map(r => ({
          id: r.id,
          d: r.tanggal,
          k: r.kategori,
          j: r.jenis,
          ket: r.keterangan,
          n: Number(r.nominal) || 0
        }));
        SHIFT_TX_CACHE[tgl] = mapped;
        return mapped;
      }
    } catch (e) {
      // Fallback ke array lokal jika offline
    }
  }
  return allTx.filter(t => (t.d || t.tanggal) === tgl);
}

function formatDurasiJamShift(totalMenit) {
  const m = Math.round(totalMenit);
  if (m <= 0) return '0 jam';
  const jam = Math.floor(m / 60);
  const sisaMnt = m % 60;
  if (jam === 0) return sisaMnt + ' mnt';
  if (sisaMnt === 0) return jam + ' jam';
  return jam + ' jam ' + sisaMnt + ' mnt';
}

function hitungRekapShiftTanggal(tgl) {
  const allTx = (typeof ALL !== 'undefined' && Array.isArray(ALL)) ? ALL : [];
  const list = (typeof TAHUN !== 'undefined' && tgl.slice(0, 4) === String(TAHUN))
    ? allTx.filter(t => (t.d || t.tanggal) === tgl)
    : (SHIFT_TX_CACHE[tgl] || allTx.filter(t => (t.d || t.tanggal) === tgl));

  let kotorNarik = 0;
  let biayaNarik = 0;
  let pendLain = 0;
  let belanjaPribadi = 0;
  let totalTrip = 0;
  let totalMenit = 0;
  let totalKm = 0;

  list.forEach(t => {
    const kat = String(t.k || t.kategori || '').trim().toLowerCase();
    const jns = String(t.j || t.jenis || '').trim().toLowerCase();
    const ket = String(t.ket || t.keterangan || '').trim();
    const nom = getTxNominalShift(t);

    if (kat.includes('tabungan') || jns.includes('transfer') || jns.includes('tarik tunai') || jns.includes('setor tunai')) {
      return;
    }

    // 1. Slot Jam On-Bid (tersimpan dalam satuan menit pada t.n, mis. 1 = 1 menit, 489 = 8 jam 9 menit)
    if (jns.includes('jam') || jns.includes('on-bid')) {
      if (nom > 0) {
        totalMenit += nom;
      } else {
        const mRange = ket.match(/(\d{1,2}):(\d{2})\s*[-–]\s*(\d{1,2}):(\d{2})/);
        if (mRange) {
          const sM = parseInt(mRange[1], 10) * 60 + parseInt(mRange[2], 10);
          let eM = parseInt(mRange[3], 10) * 60 + parseInt(mRange[4], 10);
          if (eM < sM) eM += 24 * 60;
          totalMenit += (eM - sM);
        } else {
          const mJam = ket.match(/([\d.,]+)\s*jam/i);
          const mMnt = ket.match(/(\d+)\s*menit/i);
          if (mJam) totalMenit += (parseFloat(mJam[1].replace(',', '.')) || 0) * 60;
          if (mMnt) totalMenit += parseInt(mMnt[1], 10) || 0;
        }
      }
      return;
    }

    // 2. Slot Jarak (KM) (tersimpan di t.n, mis. 165)
    if (jns.includes('jarak') || jns === 'km' || jns.includes('(km)')) {
      if (nom > 0) {
        totalKm += nom;
      } else {
        const mKm = ket.match(/([\d.,]+)\s*km/i);
        if (mKm) totalKm += parseFloat(mKm[1].replace(',', '.')) || 0;
      }
      return;
    }

    // 3. Pendapatan Kotor Narik (GrabCar / GoCar / Tour -> Pendapatan Kotor)
    const isPendKotor = jns.includes('pendapatan kotor') || jns === 'pendapatan' || jns.includes('tarif') ||
      ((kat === 'grabcar' || kat === 'gocar' || kat === 'tour') && jns.includes('pendapatan'));
    if (isPendKotor) {
      kotorNarik += nom;
      if (!/^tips?$/i.test(ket)) {
        const mTrip = ket.match(/(\d+)\s*trip/i);
        totalTrip += mTrip ? (parseInt(mTrip[1], 10) || 1) : 1;
      }
      return;
    }

    // 4. Pendapatan Non-Narik (Pendapatan Lain, Sewa / Les, Gaji, Bonus)
    if (kat.includes('pendapatan') || jns.includes('pendapatan lain') || jns.includes('sewa') || jns.includes('les') || jns.includes('gaji') || jns.includes('bonus')) {
      pendLain += nom;
      return;
    }

    // 5. Biaya Operasional Narik (GrabCar / GoCar / Tour -> Komisi, Cuci Mobil, BBM, Tol, Parkir, Iuran, Servis)
    const isKatNarik = kat === 'grabcar' || kat === 'gocar' || kat === 'tour' || kat.includes('operasional') || kat.includes('narik');
    const isJnsBiayaNarik = jns.includes('komisi') || jns.includes('bbm') || jns.includes('bensin') || jns.includes('listrik') ||
      jns.includes('tol') || jns.includes('parkir') || jns.includes('iuran') || jns.includes('cuci') || jns.includes('servis');
    if (isKatNarik || isJnsBiayaNarik) {
      biayaNarik += nom;
      return;
    }

    // 6. Pengeluaran Pribadi & Keluarga
    belanjaPribadi += nom;
  });

  const bersihNarik = kotorNarik - biayaNarik;
  return {
    tgl: tgl,
    jumlahTx: list.length,
    kotorNarik: kotorNarik,
    biayaNarik: biayaNarik,
    bersihNarik: bersihNarik,
    pendLain: pendLain,
    belanjaPribadi: belanjaPribadi,
    totalTrip: totalTrip,
    totalMenit: totalMenit,
    durasiLabel: formatDurasiJamShift(totalMenit),
    totalKm: Math.round(totalKm * 10) / 10
  };
}

async function bukaTutupShiftModal(tgl) {
  if (!WALLET_RPC_CACHE) await muatSaldoDompetRPC(true);
  const targetTgl = tgl || iso(new Date());
  const perluFetch = typeof TAHUN !== 'undefined' && targetTgl.slice(0, 4) !== String(TAHUN) && !SHIFT_TX_CACHE[targetTgl];
  DOMPET_MODAL = { type: 'shift', tgl: targetTgl, loading: perluFetch };
  renderDompetModal();
  if (perluFetch) {
    await muatTransaksiTanggalShift(targetTgl);
    if (DOMPET_MODAL && DOMPET_MODAL.type === 'shift' && DOMPET_MODAL.tgl === targetTgl) {
      DOMPET_MODAL.loading = false;
      renderDompetModal();
    }
  }
}

async function ubahTanggalTutupShift(tgl) {
  if (!tgl) return;
  const perluFetch = typeof TAHUN !== 'undefined' && tgl.slice(0, 4) !== String(TAHUN) && !SHIFT_TX_CACHE[tgl];
  DOMPET_MODAL = { type: 'shift', tgl: tgl, loading: perluFetch };
  renderDompetModal();
  if (perluFetch) {
    await muatTransaksiTanggalShift(tgl);
    if (DOMPET_MODAL && DOMPET_MODAL.type === 'shift' && DOMPET_MODAL.tgl === tgl) {
      DOMPET_MODAL.loading = false;
      renderDompetModal();
    }
  }
}

function previewRekonTunaiShift() {
  const inp = $('shiftCashFisik');
  const box = $('shiftCashDiffBox');
  const actBox = $('shiftCashActions');
  if (!inp || !box) return;

  const appCash = Number(inp.dataset.cur || 0);
  if (inp.value === '') {
    box.innerHTML = '<span class="text-slate-400">Hitung uang kertas & koin tunai di kantong, lalu ketik jumlahnya di atas.</span>';
    if (actBox) actBox.classList.add('hidden');
    return;
  }

  const fisik = Number(inp.value);
  if (!isFinite(fisik)) return;
  const diff = fisik - appCash;

  if (diff === 0) {
    box.innerHTML = '<span class="text-emerald-700 font-extrabold">✅ Kas Tunai Klop! (Selisih Rp0)</span>';
    if (actBox) actBox.classList.add('hidden');
  } else {
    const cls = diff > 0 ? 'text-emerald-700' : 'text-rose-600';
    const ketDiff = diff > 0 ? 'Uang fisik lebih besar dari catatan' : 'Uang fisik lebih kecil (ada biaya tunai belum tercatat?)';
    box.innerHTML = 'Selisih kas tunai: <b class="' + cls + '">' + (diff > 0 ? '+' : '') + rp(diff) + '</b> · <span class="text-slate-500">' + ketDiff + '</span>';
    if (actBox) actBox.classList.remove('hidden');
  }
}

function catatSelisihTunaiShift() {
  const inp = $('shiftCashFisik');
  if (!inp || inp.value === '') return;
  const appCash = Number(inp.dataset.cur || 0);
  const fisik = Number(inp.value);
  const diff = fisik - appCash;
  if (diff === 0) return;

  const ws = getWallets();
  const cashW = ws.find(w => w.tipe === 'cash') || ws[0];
  const shiftTgl = (DOMPET_MODAL && DOMPET_MODAL.tgl) ? DOMPET_MODAL.tgl : iso(new Date());

  tutupDompetModal();
  openModal();
  if (cashW) setMetodeModal(cashW.id);
  if ($('tanggal')) $('tanggal').value = shiftTgl;
  if ($('nominal')) $('nominal').value = Math.abs(diff);
  if ($('keterangan')) {
    $('keterangan').value = diff > 0
      ? 'Selisih lebih kas tunai tutup shift'
      : 'Parkir / tol / biaya tunai belum tercatat (tutup shift)';
  }
  toast('Nominal selisih ' + rp(Math.abs(diff)) + ' siap dicatat pada dompet Tunai');
}

async function sesuaikanTunaiDariShift() {
  const inp = $('shiftCashFisik');
  if (!inp || inp.value === '') {
    toast('Isi nominal uang tunai fisik terlebih dahulu.', true);
    return;
  }
  const fisik = Number(inp.value);
  const ws = getWallets();
  const cashW = ws.find(w => w.tipe === 'cash');
  if (!cashW) {
    toast('Dompet Tunai tidak ditemukan.', true);
    return;
  }

  const btn = $('btnShiftAdjTunai');
  if (btn) { btn.disabled = true; btn.textContent = 'Menyimpan...'; }

  try {
    const idx = ws.findIndex(w => w.id === cashW.id);
    const rpcLatest = WALLET_RPC_CACHE || await muatSaldoDompetRPC(true);
    const rpcItem = rpcLatest && rpcLatest.items.find(x => x.id === cashW.id);
    const curSaldo = rpcItem ? rpcItem.saldo : Number(inp.dataset.cur || 0);
    const selisih = fisik - curSaldo;

    let rpcAdjusted = false;
    if (typeof sb !== 'undefined' && sb && USER && USER.id) {
      const { error: rpcErr } = await sb.rpc('adjust_wallet_balance', {
        p_wallet_id: cashW.id,
        p_target_balance: fisik
      });
      if (!rpcErr) rpcAdjusted = true;
    }

    if (rpcAdjusted) {
      const freshRpc = await muatSaldoDompetRPC(true);
      const freshItem = freshRpc && freshRpc.items.find(x => x.id === cashW.id);
      if (freshItem && idx >= 0) {
        ws[idx] = Object.assign({}, ws[idx], { awal: freshItem.awal });
        if (DB && DB.set) DB.set.wallets = ws;
      }
    } else if (idx >= 0) {
      const newAwal = (Number(ws[idx].awal) || 0) + selisih;
      ws[idx] = Object.assign({}, ws[idx], { awal: newAwal });
      const r = await API.set({ wallets: ws });
      if (!r.ok) throw new Error(r.error);
      if (DB && DB.set) DB.set.wallets = ws;
      await muatSaldoDompetRPC(true);
    }

    toast('Saldo ' + cashW.n + ' disesuaikan ke ' + rp(fisik) + ' ✅');
    renderDompetModal();
    render();
  } catch (er) {
    toast('Gagal menyesuaikan kas tunai: ' + er.message, true);
    if (btn) { btn.disabled = false; btn.textContent = '⚖️ Sesuaikan Tunai'; }
  }
}

function salinRekapShiftWA() {
  const tgl = (DOMPET_MODAL && DOMPET_MODAL.tgl) ? DOMPET_MODAL.tgl : iso(new Date());
  const r = hitungRekapShiftTanggal(tgl);
  const m = getDompetRingkasan('all');

  const lines = [
    '🏁 *REKAP TUTUP SHIFT (' + tgl + ')*',
    '• Pendapatan Kotor: ' + rp(r.kotorNarik),
    '• Biaya Narik: -' + rp(r.biayaNarik),
    '• *Hasil Narik Bersih: ' + rp(r.bersihNarik) + '*',
    '• Performa: ' + r.totalTrip + ' trip · ' + r.durasiLabel + ' · ' + r.totalKm + ' KM'
  ];
  if (r.pendLain > 0) lines.push('• Pendapatan Lain: +' + rp(r.pendLain));
  if (r.belanjaPribadi > 0) lines.push('• Belanja Pribadi: -' + rp(r.belanjaPribadi));
  lines.push('', '👛 *Saldo Akhir Dompet:*');
  m.items.forEach(w => {
    lines.push('• ' + w.n + ': ' + rp(w.saldo));
  });
  lines.push('*Total Gabungan: ' + rp(m.totalSemua) + '*');

  const text = lines.join('\n');
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(() => {
      toast('Rekap shift disalin ke clipboard ✅');
    }).catch(() => {
      toast('Gagal menyalin ke clipboard.', true);
    });
  } else {
    toast('Browser tidak mendukung salin otomatis.', true);
  }
}

// ===== KONTROL MODAL DOMPET (SESUAIKAN, EDIT/TAMBAH, TRANSFER, TUTUP SHIFT) =====
function tutupDompetModal() {
  DOMPET_MODAL = null;
  renderDompetModal();
}

function bukaTransferDompet(fromId) {
  if (typeof CUR_TAB !== 'undefined' && CUR_TAB !== 'dompet') {
    tab('dompet');
  }
  DOMPET_MODAL = { type: 'transfer', fromId: fromId || null };
  renderDompetModal();
  setTimeout(() => {
    const el = $('tfNominal');
    if (el) el.focus();
  }, 40);
}

function bukaFormDompet(idx) {
  if (idx === null) {
    tutupDompetModal();
    return;
  }
  DOMPET_MODAL = { type: 'form', idx: idx };
  renderDompetModal();
  setTimeout(() => {
    const el = $('wFormNama');
    if (el) { el.focus(); el.select(); }
  }, 40);
}

async function bukaSesuaikanDompet(wid) {
  if (wid === null) {
    tutupDompetModal();
    return;
  }
  if (!WALLET_RPC_CACHE) await muatSaldoDompetRPC(true);
  DOMPET_MODAL = { type: 'adjust', wid: wid };
  renderDompetModal();
  setTimeout(() => {
    const el = $('wAdjRiil');
    if (el) el.focus();
  }, 40);
}

if (typeof window !== 'undefined' && !window._dompetModalEscBound) {
  window._dompetModalEscBound = true;
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && DOMPET_MODAL) tutupDompetModal();
  });
}

function renderDompetModal() {
  let host = document.getElementById('dompetModalOverlay');
  if (!DOMPET_MODAL) {
    if (host) host.remove();
    return;
  }

  if (!host) {
    host = document.createElement('div');
    host.id = 'dompetModalOverlay';
    document.body.appendChild(host);
  }

  const ws = getWallets();
  let bodyHtml = '';

  if (DOMPET_MODAL.type === 'shift') {
    const todayStr = iso(new Date());
    const yestStr = tglKemarinISO();
    const selTgl = DOMPET_MODAL.tgl || todayStr;
    const isLoadingShift = !!DOMPET_MODAL.loading;
    const r = hitungRekapShiftTanggal(selTgl);
    const aktifAll = WALLET_RPC_CACHE || hitungMultiDompet(typeof ALL !== 'undefined' ? ALL : [], true);
    const cashWallet = aktifAll.items.find(x => x.tipe === 'cash');
    const cashSaldo = cashWallet ? cashWallet.saldo : 0;

    bodyHtml =
      '<div class="flex justify-between items-center pb-2.5 border-b border-slate-100">' +
        '<div>' +
          '<h3 class="font-bold text-sm text-slate-900">🏁 Tutup Shift & Rekonsiliasi Kas</h3>' +
          '<p class="text-[10.5px] text-slate-400">Cek hasil narik & kecocokan uang tunai sebelum pulang.</p>' +
        '</div>' +
        '<button type="button" onclick="tutupDompetModal()" class="w-7 h-7 rounded-full bg-slate-100 text-slate-500 font-bold text-xs flex items-center justify-center">✕</button>' +
      '</div>' +

      '<div class="flex items-center justify-between gap-2 bg-slate-50 p-2 rounded-xl border border-slate-100">' +
        '<div class="flex gap-1">' +
          '<button type="button" onclick="ubahTanggalTutupShift(\'' + todayStr + '\')" class="px-2.5 py-1 rounded-lg text-[11px] font-bold ' + (selTgl === todayStr ? 'bg-emerald-600 text-white shadow-sm' : 'bg-white text-slate-600 border border-slate-200') + '">Hari Ini</button>' +
          '<button type="button" onclick="ubahTanggalTutupShift(\'' + yestStr + '\')" class="px-2.5 py-1 rounded-lg text-[11px] font-bold ' + (selTgl === yestStr ? 'bg-emerald-600 text-white shadow-sm' : 'bg-white text-slate-600 border border-slate-200') + '">Kemarin</button>' +
        '</div>' +
        '<input type="date" value="' + esc(selTgl) + '" onchange="ubahTanggalTutupShift(this.value)" class="text-xs font-bold text-slate-700 bg-white border border-slate-200 rounded-lg px-2 py-1">' +
      '</div>' +

      '<div class="rounded-2xl bg-emerald-900 text-white p-3.5 space-y-2">' +
        '<div class="flex justify-between items-center">' +
          '<span class="text-[11px] text-emerald-200 font-semibold">Hasil Narik Bersih (' + esc(selTgl) + ')</span>' +
          '<span class="text-[10px] px-2 py-0.5 rounded-full bg-emerald-800 text-emerald-100 font-bold">' +
            (isLoadingShift ? 'Memuat data...' : (r.totalTrip + ' trip · ' + r.durasiLabel + ' · ' + r.totalKm + ' KM')) +
          '</span>' +
        '</div>' +
        '<p class="text-2xl font-extrabold">' + (isLoadingShift ? '...' : rp(r.bersihNarik)) + '</p>' +
        '<div class="grid grid-cols-2 gap-2 pt-1.5 border-t border-emerald-800/80 text-[11px]">' +
          '<div><span class="text-emerald-300">Kotor:</span> <b>' + rp(r.kotorNarik) + '</b></div>' +
          '<div class="text-right"><span class="text-emerald-300">Biaya Narik:</span> <b class="text-rose-300">-' + rp(r.biayaNarik) + '</b></div>' +
        '</div>' +
        ((r.pendLain > 0 || r.belanjaPribadi > 0)
          ? '<div class="pt-1.5 border-t border-emerald-800/80 flex justify-between text-[10.5px] text-emerald-200">' +
              '<span>Pend. Lain: <b>+' + rp(r.pendLain) + '</b></span>' +
              '<span>Belanja Pribadi: <b>-' + rp(r.belanjaPribadi) + '</b></span>' +
            '</div>'
          : '') +
      '</div>' +

      '<div class="rounded-2xl bg-amber-50/80 border border-amber-200/80 p-3.5 space-y-2.5">' +
        '<div class="flex justify-between items-center">' +
          '<span class="text-xs font-extrabold text-amber-950">💵 Cek Kas Tunai (' + esc(cashWallet ? cashWallet.n : 'Tunai') + ')</span>' +
          '<span class="text-xs font-bold text-slate-700">Di Aplikasi: <b class="' + (cashSaldo < 0 ? 'text-rose-600' : 'text-slate-900') + '">' + rp(cashSaldo) + '</b></span>' +
        '</div>' +
        '<div>' +
          '<label class="lbl text-amber-900">Uang Tunai Fisik di Kantong Sekarang (Rp)</label>' +
          '<input id="shiftCashFisik" type="number" inputmode="numeric" data-cur="' + cashSaldo + '" oninput="previewRekonTunaiShift()" placeholder="Ketik jumlah uang tunai fisik..." class="inp mt-1 font-bold bg-white">' +
          '<p id="shiftCashDiffBox" class="text-[11px] mt-1.5 text-slate-500">Hitung uang kertas & koin tunai di kantong, lalu ketik jumlahnya di atas.</p>' +
        '</div>' +
        '<div id="shiftCashActions" class="hidden grid grid-cols-2 gap-2 pt-0.5">' +
          '<button type="button" onclick="catatSelisihTunaiShift()" class="py-2 px-2.5 rounded-xl bg-white border border-amber-300 text-amber-900 text-[11px] font-bold">+ Catat Selisih</button>' +
          '<button type="button" id="btnShiftAdjTunai" onclick="sesuaikanTunaiDariShift()" class="py-2 px-2.5 rounded-xl bg-amber-500 text-white text-[11px] font-bold shadow-sm">⚖️ Sesuaikan Tunai</button>' +
        '</div>' +
      '</div>' +

      '<div class="space-y-1.5">' +
        '<p class="text-[10.5px] font-bold text-slate-500 uppercase tracking-wider">Ringkasan Saldo Rekening & E-Wallet</p>' +
        '<div class="grid grid-cols-2 gap-1.5">' +
          aktifAll.items.map(w =>
            '<div class="px-2.5 py-2 rounded-xl bg-slate-50 border border-slate-100 flex justify-between items-center text-[11px]">' +
              '<span class="font-semibold text-slate-600 truncate">' + walletIcon(w.tipe) + ' ' + esc(w.n) + '</span>' +
              '<b class="' + (w.saldo < 0 ? 'text-rose-600' : 'text-slate-900') + '">' + rp(w.saldo) + '</b>' +
            '</div>'
          ).join('') +
        '</div>' +
      '</div>' +

      '<div class="grid grid-cols-2 gap-2 pt-1">' +
        '<button type="button" onclick="salinRekapShiftWA()" class="py-2.5 rounded-xl bg-sky-50 text-sky-800 border border-sky-200 text-xs font-bold">📋 Salin Rekap WA</button>' +
        '<button type="button" onclick="tutupDompetModal()" class="py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-bold shadow-sm">Selesai Tutup Shift</button>' +
      '</div>';
  } else if (DOMPET_MODAL.type === 'adjust') {
    const aktifAll = WALLET_RPC_CACHE || hitungMultiDompet(typeof ALL !== 'undefined' ? ALL : [], true);
    const targetItem = aktifAll.items.find(x => x.id === DOMPET_MODAL.wid);
    if (!targetItem) {
      DOMPET_MODAL = null;
      host.remove();
      return;
    }
    bodyHtml =
      '<div class="flex justify-between items-center pb-2.5 border-b border-slate-100">' +
        '<h3 class="font-bold text-sm text-amber-900">⚖️ Sesuaikan Saldo · ' + esc(targetItem.n) + '</h3>' +
        '<button type="button" onclick="tutupDompetModal()" class="w-7 h-7 rounded-full bg-slate-100 text-slate-500 font-bold text-xs flex items-center justify-center">✕</button>' +
      '</div>' +
      '<div class="bg-amber-50/70 rounded-xl p-3 border border-amber-100 text-xs flex justify-between items-center">' +
        '<span class="text-slate-600">Saldo aktif di aplikasi saat ini:</span>' +
        '<b class="' + (targetItem.saldo < 0 ? 'text-rose-600' : 'text-slate-900') + '">' + rp(targetItem.saldo) + '</b>' +
      '</div>' +
      '<form onsubmit="simpanSesuaikanDompet(event)" class="space-y-3">' +
        '<div>' +
          '<label class="lbl">Saldo Riil di m-Banking / Dompet Saat Ini (Rp) *</label>' +
          '<input id="wAdjRiil" type="number" inputmode="numeric" required data-cur="' + targetItem.saldo + '" oninput="previewSesuaikanDompet()" placeholder="Contoh: 305000" class="inp mt-1 font-bold text-base">' +
          '<p id="wAdjSelisih" class="text-[11px] mt-1.5 text-slate-500">Masukkan saldo riil sesuai m-Banking / dompet fisik.</p>' +
        '</div>' +
        '<div class="grid grid-cols-2 gap-2 pt-1">' +
          '<button type="button" onclick="tutupDompetModal()" class="py-2.5 rounded-xl bg-slate-100 text-slate-600 text-xs font-bold">Batal</button>' +
          '<button type="submit" id="btnAdjSubmit" class="py-2.5 rounded-xl bg-amber-500 text-white text-xs font-bold shadow-sm">⚖️ Simpan Penyesuaian</button>' +
        '</div>' +
      '</form>';
  } else if (DOMPET_MODAL.type === 'form') {
    const idx = DOMPET_MODAL.idx;
    const isNew = idx < 0;
    const curW = isNew ? { n: '', tipe: 'bank', awal: 0 } : (ws[idx] || { n: '', tipe: 'bank', awal: 0 });
    bodyHtml =
      '<div class="flex justify-between items-center pb-2.5 border-b border-slate-100">' +
        '<h3 class="font-bold text-sm">' + (isNew ? '➕ Tambah Rekening Bank / E-Wallet' : '✏️ Edit ' + esc(curW.n)) + '</h3>' +
        '<button type="button" onclick="tutupDompetModal()" class="w-7 h-7 rounded-full bg-slate-100 text-slate-500 font-bold text-xs flex items-center justify-center">✕</button>' +
      '</div>' +
      '<form onsubmit="simpanFormDompet(event)" class="space-y-3">' +
        '<div class="grid grid-cols-2 gap-2">' +
          '<div><label class="lbl">Nama Bank / E-Wallet *</label><input id="wFormNama" type="text" required value="' + esc(curW.n) + '" placeholder="Mis. BCA / SeaBank / OVO" class="inp mt-1"></div>' +
          '<div><label class="lbl">Jenis Dompet</label><select id="wFormTipe" class="inp mt-1"><option value="bank"' + (curW.tipe === 'bank' ? ' selected' : '') + '>🏦 Rekening Bank</option><option value="ewallet"' + (curW.tipe === 'ewallet' ? ' selected' : '') + '>📱 E-Wallet</option><option value="cash"' + (curW.tipe === 'cash' ? ' selected' : '') + '>💵 Tunai (Cash)</option></select></div>' +
        '</div>' +
        '<div><label class="lbl">Saldo Awal (Rp · opsional)</label><input id="wFormAwal" type="number" inputmode="numeric" value="' + (curW.awal || '') + '" placeholder="0" class="inp mt-1"><p class="text-[10px] text-slate-400 mt-1">Isi jika rekening ini sudah memiliki saldo sebelum dicatat di aplikasi.</p></div>' +
        '<label class="flex items-center gap-2 text-xs font-semibold text-slate-600 pt-0.5"><input id="wFormUtama" type="checkbox"' + (idx === 0 ? ' checked' : '') + '> Jadikan rekening utama (otomatis terpilih saat catat QRIS / Trip)</label>' +
        '<div class="grid grid-cols-2 gap-2 pt-1">' +
          '<button type="button" onclick="tutupDompetModal()" class="py-2.5 rounded-xl bg-slate-100 text-slate-600 text-xs font-bold">Batal</button>' +
          '<button type="submit" class="py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-bold shadow-sm">Simpan Dompet</button>' +
        '</div>' +
      '</form>';
  } else if (DOMPET_MODAL.type === 'transfer') {
    const defFrom = (DOMPET_MODAL.fromId && ws.some(w => w.id === DOMPET_MODAL.fromId))
      ? DOMPET_MODAL.fromId
      : (ws[0] ? ws[0].id : 'Bank');
    const altWallet = ws.find(w => w.id !== defFrom);
    const defTo = altWallet ? altWallet.id : defFrom;
    const optsHtml = ws.map(w => '<option value="' + esc(w.id) + '">' + walletIcon(w.tipe) + ' ' + esc(w.n) + '</option>').join('');

    bodyHtml =
      '<div class="flex justify-between items-center pb-2.5 border-b border-slate-100">' +
        '<div>' +
          '<h3 class="font-bold text-sm">🔄 Transfer / Top Up E-Wallet</h3>' +
          '<p class="text-[10.5px] text-slate-400">Tidak mengubah laporan laba rugi narik.</p>' +
        '</div>' +
        '<button type="button" onclick="tutupDompetModal()" class="w-7 h-7 rounded-full bg-slate-100 text-slate-500 font-bold text-xs flex items-center justify-center">✕</button>' +
      '</div>' +
      '<form onsubmit="prosesTransferAntarDompet(event)" class="space-y-3">' +
        '<div class="grid grid-cols-2 gap-2">' +
          '<div><label class="lbl">Dari Rekening / Dompet</label><select id="tfFrom" class="inp mt-1">' + optsHtml.replace('value="' + esc(defFrom) + '"', 'value="' + esc(defFrom) + '" selected') + '</select></div>' +
          '<div><label class="lbl">Ke Rekening / E-Wallet</label><select id="tfTo" class="inp mt-1">' + optsHtml.replace('value="' + esc(defTo) + '"', 'value="' + esc(defTo) + '" selected') + '</select></div>' +
        '</div>' +
        '<div class="grid grid-cols-2 gap-2">' +
          '<div><label class="lbl">Nominal (Rp) *</label><input id="tfNominal" type="number" inputmode="numeric" required placeholder="100000" class="inp mt-1 font-bold"></div>' +
          '<div><label class="lbl">Tanggal</label><input id="tfTanggal" type="date" value="' + iso(new Date()) + '" class="inp mt-1"></div>' +
        '</div>' +
        '<div><label class="lbl">Catatan (opsional)</label><input id="tfCatatan" type="text" placeholder="Contoh: Top up GoPay / Tarik tunai ATM" class="inp mt-1"></div>' +
        '<div class="grid grid-cols-2 gap-2 pt-1">' +
          '<button type="button" onclick="tutupDompetModal()" class="py-2.5 rounded-xl bg-slate-100 text-slate-600 text-xs font-bold">Batal</button>' +
          '<button type="submit" id="btnTfSubmit" class="py-2.5 rounded-xl bg-sky-600 text-white text-xs font-bold shadow-sm">🔄 Catat Transfer</button>' +
        '</div>' +
      '</form>';
  }

  host.className = 'fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[1px] flex items-end sm:items-center justify-center p-0 sm:p-4';
  host.onclick = function (e) {
    if (e.target === host) tutupDompetModal();
  };
  host.innerHTML =
    '<div class="bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl p-5 shadow-2xl space-y-3.5 max-h-[90vh] overflow-y-auto">' +
      bodyHtml +
    '</div>';
}

// ===== AKSI SIMPAN TRANSFER, DOMPET & PENYESUAIAN =====
async function prosesTransferAntarDompet(e) {
  e.preventDefault();
  const from = $('tfFrom').value;
  const to = $('tfTo').value;
  const nom = +$('tfNominal').value || 0;
  const tglTf = $('tfTanggal').value || iso(new Date());
  const catatan = ($('tfCatatan').value || '').trim();

  if (from === to) { toast('Rekening asal dan tujuan tidak boleh sama.', true); return; }
  if (!(nom > 0)) { toast('Isi nominal transfer terlebih dahulu.', true); return; }

  const ws = getWallets();
  const wFrom = ws.find(w => w.id === from);
  const wTo = ws.find(w => w.id === to);
  const label = (catatan || ('Transfer ' + (wFrom ? wFrom.n : from) + ' → ' + (wTo ? wTo.n : to))) + ' $' + from + '->' + to;

  const btn = $('btnTfSubmit');
  if (btn) { btn.disabled = true; btn.textContent = 'Menyimpan...'; }
  try {
    const r = await API.add({
      tanggal: tglTf,
      kategori: 'Tabungan',
      jenis: 'Transfer Dompet',
      keterangan: label,
      nominal: nom
    });
    if (!r.ok) throw new Error(r.error);
    delete SHIFT_TX_CACHE[tglTf];
    tutupDompetModal();
    toast('Transfer ' + rp(nom) + ' tersimpan ✅');
    loadData(true, true);
  } catch (er) {
    toast('Gagal transfer: ' + er.message, true);
    if (btn) { btn.disabled = false; btn.textContent = '🔄 Catat Transfer'; }
  }
}

async function simpanFormDompet(e) {
  e.preventDefault();
  const nama = ($('wFormNama').value || '').trim();
  const tipe = $('wFormTipe').value;
  const awal = +$('wFormAwal').value || 0;
  const jadiUtama = $('wFormUtama') && $('wFormUtama').checked;
  if (!nama) { toast('Isi nama rekening / e-wallet.', true); return; }

  const editIdx = (DOMPET_MODAL && DOMPET_MODAL.type === 'form') ? DOMPET_MODAL.idx : -1;
  const ws = getWallets();
  let newId = nama.replace(/[^A-Za-z0-9_]/g, '_').replace(/_+/g, '_');
  if (!newId) newId = 'Dompet_' + (ws.length + 1);

  if (editIdx !== null && editIdx >= 0 && ws[editIdx]) {
    const oldId = ws[editIdx].id;
    ws[editIdx] = { id: oldId, n: nama, tipe: tipe, awal: awal };
    if (jadiUtama && editIdx > 0) {
      const moved = ws.splice(editIdx, 1)[0];
      ws.unshift(moved);
    }
  } else {
    if (ws.some(w => w.id.toLowerCase() === newId.toLowerCase())) {
      newId = newId + '_' + (ws.length + 1);
    }
    const itemBaru = { id: newId, n: nama, tipe: tipe, awal: awal };
    if (jadiUtama) ws.unshift(itemBaru);
    else ws.push(itemBaru);
  }

  try {
    const r = await API.set({ wallets: ws });
    if (!r.ok) throw new Error(r.error);
    if (DB && DB.set) DB.set.wallets = ws;
    tutupDompetModal();
    isiDropdownDompetCepat();
    await muatSaldoDompetRPC(true);
    toast('Dompet "' + nama + '" tersimpan ✅');
    render();
  } catch (er) {
    toast('Gagal menyimpan dompet: ' + er.message, true);
  }
}

async function hapusDompet(idx) {
  const ws = getWallets();
  if (ws.length <= 1) { toast('Minimal harus tersisa 1 dompet aktif.', true); return; }
  const target = ws[idx];
  if (!target) return;
  ws.splice(idx, 1);
  try {
    const r = await API.set({ wallets: ws });
    if (!r.ok) throw new Error(r.error);
    if (DB && DB.set) DB.set.wallets = ws;
    tutupDompetModal();
    isiDropdownDompetCepat();
    await muatSaldoDompetRPC(true);
    toast('Dompet "' + target.n + '" dihapus');
    render();
  } catch (er) {
    toast('Gagal menghapus: ' + er.message, true);
  }
}

function previewSesuaikanDompet() {
  const inp = $('wAdjRiil');
  const box = $('wAdjSelisih');
  if (!inp || !box) return;
  const curSaldo = Number(inp.dataset.cur || 0);
  if (inp.value === '') {
    box.innerHTML = '<span class="text-slate-400">Masukkan saldo riil sesuai m-Banking / dompet fisik.</span>';
    return;
  }
  const target = Number(inp.value);
  if (!isFinite(target)) return;
  const diff = target - curSaldo;
  if (diff === 0) {
    box.innerHTML = '<span class="text-emerald-700 font-bold">✅ Saldo sudah sesuai (selisih Rp0).</span>';
  } else {
    const cls = diff > 0 ? 'text-emerald-700' : 'text-rose-600';
    box.innerHTML = 'Selisih penyesuaian: <b class="' + cls + '">' + (diff > 0 ? '+' : '') + rp(diff) + '</b>';
  }
}

async function simpanSesuaikanDompet(e) {
  e.preventDefault();
  const inp = $('wAdjRiil');
  if (!inp || inp.value === '') {
    toast('Isi nominal saldo riil terlebih dahulu.', true);
    return;
  }
  const wid = (DOMPET_MODAL && DOMPET_MODAL.type === 'adjust') ? DOMPET_MODAL.wid : null;
  if (!wid) return;
  const targetSaldo = Number(inp.value);

  const ws = getWallets();
  const idx = ws.findIndex(w => w.id === wid);
  if (idx < 0) return;

  const btn = $('btnAdjSubmit');
  if (btn) { btn.disabled = true; btn.textContent = 'Menyimpan...'; }

  try {
    const rpcLatest = WALLET_RPC_CACHE || await muatSaldoDompetRPC(true);
    const rpcItem = rpcLatest && rpcLatest.items.find(x => x.id === wid);
    const curSaldo = rpcItem ? rpcItem.saldo : Number(inp.dataset.cur || 0);
    const selisih = targetSaldo - curSaldo;

    let rpcAdjusted = false;
    if (typeof sb !== 'undefined' && sb && USER && USER.id) {
      const { error: rpcErr } = await sb.rpc('adjust_wallet_balance', {
        p_wallet_id: wid,
        p_target_balance: targetSaldo
      });
      if (!rpcErr) rpcAdjusted = true;
    }

    if (rpcAdjusted) {
      const freshRpc = await muatSaldoDompetRPC(true);
      const freshItem = freshRpc && freshRpc.items.find(x => x.id === wid);
      if (freshItem) {
        ws[idx] = Object.assign({}, ws[idx], { awal: freshItem.awal });
        if (DB && DB.set) DB.set.wallets = ws;
      }
    } else {
      const newAwal = (Number(ws[idx].awal) || 0) + selisih;
      ws[idx] = Object.assign({}, ws[idx], { awal: newAwal });
      const r = await API.set({ wallets: ws });
      if (!r.ok) throw new Error(r.error);
      if (DB && DB.set) DB.set.wallets = ws;
      await muatSaldoDompetRPC(true);
    }

    tutupDompetModal();
    toast('Saldo ' + ws[idx].n + ' disesuaikan ke ' + rp(targetSaldo) + ' ✅');
    render();
  } catch (er) {
    toast('Gagal menyesuaikan saldo: ' + er.message, true);
    if (btn) { btn.disabled = false; btn.textContent = '⚖️ Simpan Penyesuaian'; }
  }
}

// ===== RENDER HALAMAN TAB DOMPET =====
function renderDompetTab() {
  const sel = $('periode').value, ann = sel === 'ANNUAL';
  const m = getDompetRingkasan(sel);
  const totPos = Math.max(1, Math.max(0, m.totalBank) + Math.max(0, m.totalEwallet) + Math.max(0, m.totalTunai));
  const pBank = Math.round(Math.max(0, m.totalBank) / totPos * 100);
  const pEw = Math.round(Math.max(0, m.totalEwallet) / totPos * 100);
  const pCash = Math.max(0, 100 - pBank - pEw);

  const scopeNote = DOMPET_SCOPE === 'all'
    ? 'Total seluruh rekening, e-wallet & tunai (aktif)'
    : ('Saldo akhir ' + (ann ? TAHUN : sel + ' ' + TAHUN) + ' (termasuk saldo bawaan)');

  const ringkasHtml =
    '<div class="card p-5 lg:col-span-2 transition-opacity duration-150">' +
      '<div class="flex justify-between items-center gap-2">' +
        '<div>' +
          '<span class="lbl">' + scopeNote + '</span>' +
          '<h2 class="text-2xl sm:text-3xl font-extrabold text-emerald-700 mt-0.5">' + rp(m.totalSemua) + '</h2>' +
        '</div>' +
        '<div class="flex bg-slate-100 p-1 rounded-xl text-[11px] font-bold shrink-0">' +
          '<button type="button" onclick="setDompetScope(\'all\')" class="px-3 py-1.5 rounded-lg ' + (DOMPET_SCOPE === 'all' ? 'bg-white text-emerald-800 shadow-sm' : 'text-slate-500') + '">Saldo Aktif</button>' +
          '<button type="button" onclick="setDompetScope(\'periode\')" class="px-3 py-1.5 rounded-lg ' + (DOMPET_SCOPE === 'periode' ? 'bg-white text-emerald-800 shadow-sm' : 'text-slate-500') + '">' + (ann ? TAHUN : sel) + '</button>' +
        '</div>' +
      '</div>' +
      '<div class="grid grid-cols-3 gap-2 mt-4">' +
        '<div class="bg-sky-50/80 border border-sky-100 rounded-xl p-2.5"><p class="text-[10px] font-bold text-sky-700">🏦 Bank (' + pBank + '%)</p><p class="text-xs sm:text-sm font-extrabold text-sky-900 mt-0.5">' + rp(m.totalBank) + '</p></div>' +
        '<div class="bg-purple-50/80 border border-purple-100 rounded-xl p-2.5"><p class="text-[10px] font-bold text-purple-700">📱 E-Wallet (' + pEw + '%)</p><p class="text-xs sm:text-sm font-extrabold text-purple-900 mt-0.5">' + rp(m.totalEwallet) + '</p></div>' +
        '<div class="bg-amber-50/80 border border-amber-100 rounded-xl p-2.5"><p class="text-[10px] font-bold text-amber-700">💵 Tunai (' + pCash + '%)</p><p class="text-xs sm:text-sm font-extrabold text-amber-900 mt-0.5">' + rp(m.totalTunai) + '</p></div>' +
      '</div>' +
      '<div class="h-2.5 bg-slate-100 rounded-full overflow-hidden flex mt-3">' +
        '<div class="bg-sky-500 h-full" style="width:' + pBank + '%"></div>' +
        '<div class="bg-purple-500 h-full" style="width:' + pEw + '%"></div>' +
        '<div class="bg-amber-400 h-full" style="width:' + pCash + '%"></div>' +
      '</div>' +
    '</div>';

  const daftarKartuHtml =
    '<div class="card p-5 lg:col-span-2 space-y-3">' +
      '<div class="flex flex-wrap justify-between items-center gap-2">' +
        '<div>' +
          '<h3 class="font-bold text-sm">💳 Daftar Rekening & E-Wallet</h3>' +
          '<p class="text-[11px] text-slate-500">Rekening urutan pertama otomatis menjadi bawaan QRIS/Trip.</p>' +
        '</div>' +
        '<div class="flex flex-wrap items-center gap-1.5">' +
          '<button type="button" onclick="bukaTutupShiftModal()" class="px-3 py-1.5 rounded-xl bg-amber-500 text-white text-xs font-bold shadow-sm">🏁 Tutup Shift</button>' +
          '<button type="button" onclick="bukaTransferDompet()" class="px-3 py-1.5 rounded-xl bg-sky-600 text-white text-xs font-bold shadow-sm">🔄 Transfer</button>' +
          '<button type="button" onclick="bukaFormDompet(-1)" class="px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-bold shadow-sm">+ Rekening</button>' +
        '</div>' +
      '</div>' +
      '<div class="grid grid-cols-1 md:grid-cols-2 gap-2.5">' +
        m.items.map((w, idx) => {
          const badge = w.tipe === 'cash'
            ? ['Tunai', 'bg-amber-100 text-amber-800']
            : w.tipe === 'ewallet'
              ? ['E-Wallet', 'bg-purple-100 text-purple-800']
              : ['Bank', 'bg-sky-100 text-sky-800'];
          const safeId = esc(w.id).replace(/'/g, "\\'");
          const flowPrefix = DOMPET_SCOPE === 'periode' ? (ann ? TAHUN + ': ' : sel + ': ') : '';
          return '<div class="bg-slate-50 rounded-2xl p-3.5 border border-slate-100">' +
            '<div class="flex justify-between items-start gap-2">' +
              '<div>' +
                '<div class="flex items-center gap-1.5">' +
                  '<span class="text-base">' + walletIcon(w.tipe) + '</span>' +
                  '<b class="text-sm">' + esc(w.n) + '</b>' +
                  '<span class="text-[9px] font-bold px-1.5 py-0.5 rounded ' + badge[1] + '">' + badge[0] + '</span>' +
                  (idx === 0 ? '<span class="text-[9px] font-bold px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800">Utama</span>' : '') +
                '</div>' +
                '<p class="text-[10px] text-slate-500 mt-1">' +
                  (w.awal ? 'Awal ' + singkat(w.awal) + ' · ' : flowPrefix) +
                  'Masuk <span class="text-emerald-700 font-semibold">+' + singkat(w.masuk) + '</span> · Keluar <span class="text-rose-600 font-semibold">-' + singkat(w.keluar) + '</span>' +
                '</p>' +
              '</div>' +
              '<div class="text-right">' +
                '<p class="text-base font-extrabold ' + (w.saldo < 0 ? 'text-rose-600' : 'text-slate-800') + '">' + rp(w.saldo) + '</p>' +
              '</div>' +
            '</div>' +
            '<div class="flex flex-wrap items-center justify-between gap-2 mt-2.5 pt-2 border-t border-slate-200/70 text-[11px]">' +
              '<div class="flex gap-2.5">' +
                '<button type="button" onclick="catatDariDompet(\'' + safeId + '\')" class="font-bold text-emerald-700">+ Catat</button>' +
                '<button type="button" onclick="bukaTransferDompet(\'' + safeId + '\')" class="font-bold text-sky-700">🔄 Transfer</button>' +
                '<button type="button" onclick="lihatRiwayatDompet(\'' + esc(w.n).replace(/'/g, "\\'") + '\')" class="font-semibold text-slate-500">📜 Riwayat</button>' +
              '</div>' +
              '<div class="flex gap-2.5">' +
                '<button type="button" onclick="bukaSesuaikanDompet(\'' + safeId + '\')" class="font-bold text-amber-700">⚖️ Sesuaikan</button>' +
                '<button type="button" onclick="bukaFormDompet(' + idx + ')" class="font-semibold text-sky-700">✏️ Edit</button>' +
                (m.items.length > 1 ? '<button type="button" onclick="hapusDompet(' + idx + ')" class="font-semibold text-rose-500">Hapus</button>' : '') +
              '</div>' +
            '</div>' +
          '</div>';
        }).join('') +
      '</div>' +
    '</div>';

  $('dompetTabBox').innerHTML = ringkasHtml + daftarKartuHtml;
  renderDompetModal();
}
