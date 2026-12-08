// ===== KOMPONEN VISUAL & GRAFIK =====
const singkat = n => { const a = Math.abs(n); if (a >= 1e6) return (n / 1e6).toFixed(2).replace(/\.?0+$/, '').replace('.', ',') + 'jt'; if (a >= 1e3) return Math.round(n / 1e3) + 'rb'; return String(Math.round(n)); };

function chart(vals, labs, warna) {
  const W = 320, H = 100, n = vals.length, vert = n > 7, T = vert ? 34 : 16, mx = Math.max.apply(null, vals.concat([1])), bw = W / n;
  return '<svg viewBox="0 0 ' + W + ' ' + (T + H + 16) + '" class="w-full">' + vals.map((v, i) => {
    const h = Math.max(v / mx * H, 2), y = T + H - h, cx = i * bw + bw / 2;
    const t = v > 0 ? (vert ? '<text transform="translate(' + (cx + 3) + ' ' + (y - 3) + ') rotate(-90)" font-size="9" font-weight="700" fill="#065f46">' + singkat(v) + '</text>'
      : '<text x="' + cx + '" y="' + (y - 4) + '" font-size="10" font-weight="700" text-anchor="middle" fill="#065f46">' + singkat(v) + '</text>') : '';
    return '<rect x="' + (i * bw + 1) + '" y="' + y + '" width="' + Math.max(bw - 2, 1) + '" height="' + h + '" rx="2" fill="' + (v > 0 ? warna : '#e2ebe6') + '"/>' + t +
      (labs[i] ? '<text x="' + cx + '" y="' + (T + H + 12) + '" font-size="9" text-anchor="middle" fill="#6b7c75">' + labs[i] + '</text>' : '');
  }).join('') + '</svg>';
}

const sec = (judul, sub, isi, cls) => '<div class="card p-5 ' + (cls || '') + '"><h3 class="font-bold text-sm">' + judul + '</h3>' + (sub ? '<p class="text-[11px] text-slate-500 mt-0.5">' + sub + '</p>' : '') + '<div class="mt-3">' + isi + '</div></div>';
const grid = arr => '<div class="grid grid-cols-2 gap-2.5">' + arr.map(x => '<div class="bg-slate-50 rounded-xl p-3"><p class="lbl">' + x[0] + '</p><p class="text-sm font-extrabold mt-0.5 ' + (x[3] || '') + '">' + x[1] + '</p><p class="text-[10px] text-slate-400">' + (x[2] || '') + '</p></div>').join('') + '</div>';
const kosong = '<p class="text-xs text-slate-400 py-2">Belum ada data untuk periode ini.</p>';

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

// ===== RINGKASAN DOMPET DI BERANDA & HALAMAN TAB DOMPET =====
let DOMPET_SCOPE = 'all'; // 'all' (saldo real-time saat ini) | 'periode' (arus bulan/tahun terpilih)
let DOMPET_EDIT_IDX = null;

function setDompetScope(sc) {
  DOMPET_SCOPE = sc;
  if (DB) {
    $('dompetBox').innerHTML = dompetCard($('periode').value);
    if (CUR_TAB === 'dompet') renderTabContent('dompet');
  }
}

function dompetCard(sel) {
  const ann = sel === 'ANNUAL';
  const list = DOMPET_SCOPE === 'all' ? ALL : TX.filter(t => ann || bulanDari(t) === sel);
  const m = hitungMultiDompet(list, DOMPET_SCOPE === 'all');

  const now = new Date();
  const ymNow = now.getFullYear() + '-' + pad(now.getMonth() + 1);
  const sisaCicilanBln = ((DB && DB.set && DB.set.jadwal) || [])
    .filter(x => !lunas(x) && x.d.slice(0, 7) === ymNow)
    .reduce((s, x) => s + x.a, 0);

  const nonTunai = m.totalBank + m.totalEwallet;
  let infoCicilan = '';
  if (sisaCicilanBln > 0 && DOMPET_SCOPE === 'all') {
    const kurang = sisaCicilanBln - nonTunai;
    if (kurang > 0) {
      infoCicilan = '<div class="mt-2.5 px-3 py-2 rounded-xl bg-amber-50 text-amber-800 text-[11px] font-semibold flex justify-between items-center gap-2">' +
        '<span>⚠️ Sisa cicilan bulan ini <b>' + rp(sisaCicilanBln) + '</b> (saldo Bank/E-Wallet kurang <b>' + rp(kurang) + '</b>)</span>' +
        '<button type="button" onclick="tab(\'dompet\')" class="shrink-0 underline font-bold">Transfer</button>' +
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
      '<p class="text-sm font-extrabold mt-0.5 ' + (w.saldo < 0 ? 'text-rose-600' : '') + '">' + rp(w.saldo) + '</p>' +
    '</button>';
  }).join('');

  return '<div class="card p-4">' +
    '<div class="flex justify-between items-center gap-2 mb-2.5">' +
      '<div>' +
        '<h3 class="font-bold text-xs">👛 Saldo Rekening Bank, E-Wallet & Tunai</h3>' +
        '<p class="text-[10px] text-slate-400">Total gabungan: <b class="text-slate-700">' + rp(m.totalSemua) + '</b> · ' + (DOMPET_SCOPE === 'all' ? 'Saldo aktif' : (ann ? 'Arus ' + TAHUN : 'Arus ' + sel)) + '</p>' +
      '</div>' +
      '<div class="flex items-center gap-1.5">' +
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
  btn.disabled = true;
  btn.textContent = 'Menyimpan...';
  try {
    const r = await API.add({
      tanggal: tglTf,
      kategori: 'Tabungan',
      jenis: 'Transfer Dompet',
      keterangan: label,
      nominal: nom
    });
    if (!r.ok) throw new Error(r.error);
    toast('Transfer ' + rp(nom) + ' tersimpan ✅');
    loadData(true);
  } catch (er) {
    toast('Gagal transfer: ' + er.message, true);
  }
  if (btn) { btn.disabled = false; btn.textContent = '🔄 Catat Transfer / Top Up'; }
}

function bukaFormDompet(idx) {
  DOMPET_EDIT_IDX = idx;
  renderTabContent('dompet');
}

async function simpanFormDompet(e) {
  e.preventDefault();
  const nama = ($('wFormNama').value || '').trim();
  const tipe = $('wFormTipe').value;
  const awal = +$('wFormAwal').value || 0;
  const jadiUtama = $('wFormUtama') && $('wFormUtama').checked;
  if (!nama) { toast('Isi nama rekening / e-wallet.', true); return; }

  const ws = getWallets();
  let newId = nama.replace(/[^A-Za-z0-9_]/g, '_').replace(/_+/g, '_');
  if (!newId) newId = 'Dompet_' + (ws.length + 1);

  if (DOMPET_EDIT_IDX !== null && DOMPET_EDIT_IDX >= 0 && ws[DOMPET_EDIT_IDX]) {
    const oldId = ws[DOMPET_EDIT_IDX].id;
    ws[DOMPET_EDIT_IDX] = { id: oldId, n: nama, tipe: tipe, awal: awal };
    if (jadiUtama && DOMPET_EDIT_IDX > 0) {
      const moved = ws.splice(DOMPET_EDIT_IDX, 1)[0];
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
    DOMPET_EDIT_IDX = null;
    isiDropdownDompetCepat();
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
    DOMPET_EDIT_IDX = null;
    isiDropdownDompetCepat();
    toast('Dompet "' + target.n + '" dihapus');
    render();
  } catch (er) {
    toast('Gagal menghapus: ' + er.message, true);
  }
}

function renderDompetTab() {
  const sel = $('periode').value, ann = sel === 'ANNUAL';
  const list = DOMPET_SCOPE === 'all' ? ALL : TX.filter(t => ann || bulanDari(t) === sel);
  const m = hitungMultiDompet(list, DOMPET_SCOPE === 'all');
  const totPos = Math.max(1, Math.max(0, m.totalBank) + Math.max(0, m.totalEwallet) + Math.max(0, m.totalTunai));
  const pBank = Math.round(Math.max(0, m.totalBank) / totPos * 100);
  const pEw = Math.round(Math.max(0, m.totalEwallet) / totPos * 100);
  const pCash = Math.max(0, 100 - pBank - pEw);

  // 1. Kartu Total Likuiditas & Komposisi
  const ringkasHtml =
    '<div class="card p-5 lg:col-span-2">' +
      '<div class="flex justify-between items-center gap-2">' +
        '<div>' +
          '<span class="lbl">Total seluruh rekening, e-wallet & tunai</span>' +
          '<h2 class="text-2xl sm:text-3xl font-extrabold text-emerald-700 mt-0.5">' + rp(m.totalSemua) + '</h2>' +
        '</div>' +
        '<div class="flex bg-slate-100 p-1 rounded-xl text-[11px] font-bold">' +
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

  // 2. Kartu Daftar Rekening & E-Wallet
  const daftarKartuHtml =
    '<div class="card p-5 space-y-3">' +
      '<div class="flex justify-between items-center">' +
        '<div><h3 class="font-bold text-sm">💳 Daftar Rekening & E-Wallet</h3><p class="text-[11px] text-slate-500">Rekening urutan pertama otomatis menjadi bawaan QRIS/Trip.</p></div>' +
        '<button type="button" onclick="bukaFormDompet(-1)" class="px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-bold">+ Rekening</button>' +
      '</div>' +
      '<div class="space-y-2.5">' +
        m.items.map((w, idx) => {
          const badge = w.tipe === 'cash'
            ? ['Tunai', 'bg-amber-100 text-amber-800']
            : w.tipe === 'ewallet'
              ? ['E-Wallet', 'bg-purple-100 text-purple-800']
              : ['Bank', 'bg-sky-100 text-sky-800'];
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
                  (w.awal ? 'Awal ' + singkat(w.awal) + ' · ' : '') +
                  'Masuk <span class="text-emerald-700 font-semibold">+' + singkat(w.masuk) + '</span> · Keluar <span class="text-rose-600 font-semibold">-' + singkat(w.keluar) + '</span>' +
                '</p>' +
              '</div>' +
              '<div class="text-right">' +
                '<p class="text-base font-extrabold ' + (w.saldo < 0 ? 'text-rose-600' : 'text-slate-800') + '">' + rp(w.saldo) + '</p>' +
              '</div>' +
            '</div>' +
            '<div class="flex items-center justify-between gap-2 mt-2.5 pt-2 border-t border-slate-200/70 text-[11px]">' +
              '<div class="flex gap-2">' +
                '<button type="button" onclick="catatDariDompet(\'' + esc(w.id).replace(/'/g, "\\'") + '\')" class="font-bold text-emerald-700">+ Catat</button>' +
                '<button type="button" onclick="lihatRiwayatDompet(\'' + esc(w.n).replace(/'/g, "\\'") + '\')" class="font-semibold text-slate-500">📜 Riwayat</button>' +
              '</div>' +
              '<div class="flex gap-2">' +
                '<button type="button" onclick="bukaFormDompet(' + idx + ')" class="font-semibold text-sky-700">✏️ Edit</button>' +
                (m.items.length > 1 ? '<button type="button" onclick="hapusDompet(' + idx + ')" class="font-semibold text-rose-500">Hapus</button>' : '') +
              '</div>' +
            '</div>' +
          '</div>';
        }).join('') +
      '</div>' +
    '</div>';

  // 3. Kolom Kanan: Form Tambah/Edit Rekening (jika aktif) + Form Transfer Antar Rekening / Top Up E-Wallet
  const ws = getWallets();
  let editCardHtml = '';
  if (DOMPET_EDIT_IDX !== null) {
    const isNew = DOMPET_EDIT_IDX < 0;
    const curW = isNew ? { n: '', tipe: 'bank', awal: 0 } : (ws[DOMPET_EDIT_IDX] || { n: '', tipe: 'bank', awal: 0 });
    editCardHtml =
      '<div class="card p-5 border border-emerald-200 space-y-3">' +
        '<div class="flex justify-between items-center"><h3 class="font-bold text-sm">' + (isNew ? '➕ Tambah Rekening Bank / E-Wallet' : '✏️ Edit ' + esc(curW.n)) + '</h3><button type="button" onclick="bukaFormDompet(null)" class="text-xs font-bold text-slate-400">Tutup ✕</button></div>' +
        '<form onsubmit="simpanFormDompet(event)" class="space-y-2.5">' +
          '<div class="grid grid-cols-2 gap-2">' +
            '<div><label class="lbl">Nama Bank / E-Wallet *</label><input id="wFormNama" type="text" required value="' + esc(curW.n) + '" placeholder="Mis. BCA / SeaBank / OVO" class="inp mt-1"></div>' +
            '<div><label class="lbl">Jenis Dompet</label><select id="wFormTipe" class="inp mt-1"><option value="bank"' + (curW.tipe === 'bank' ? ' selected' : '') + '>🏦 Rekening Bank</option><option value="ewallet"' + (curW.tipe === 'ewallet' ? ' selected' : '') + '>📱 E-Wallet</option><option value="cash"' + (curW.tipe === 'cash' ? ' selected' : '') + '>💵 Tunai (Cash)</option></select></div>' +
          '</div>' +
          '<div><label class="lbl">Saldo Awal (Rp · opsional)</label><input id="wFormAwal" type="number" inputmode="numeric" value="' + (curW.awal || '') + '" placeholder="0" class="inp mt-1"><p class="text-[10px] text-slate-400 mt-1">Isi jika rekening ini sudah memiliki saldo sebelum dicatat di aplikasi.</p></div>' +
          '<label class="flex items-center gap-2 text-xs font-semibold text-slate-600 pt-1"><input id="wFormUtama" type="checkbox"' + (DOMPET_EDIT_IDX === 0 ? ' checked' : '') + '> Jadikan rekening utama (otomatis terpilih saat catat QRIS / Trip)</label>' +
          '<button type="submit" class="w-full py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-bold">Simpan Dompet</button>' +
        '</form>' +
      '</div>';
  }

  const defFrom = ws[0] ? ws[0].id : 'Bank';
  const defTo = ws[1] ? ws[1].id : defFrom;
  const optsHtml = ws.map(w => '<option value="' + esc(w.id) + '">' + walletIcon(w.tipe) + ' ' + esc(w.n) + '</option>').join('');

  const transferCardHtml =
    '<div class="card p-5 space-y-3">' +
      '<div><h3 class="font-bold text-sm">🔄 Transfer Antar Rekening / Top Up E-Wallet</h3><p class="text-[11px] text-slate-500">Pindah saldo antar bank, top up GoPay/ShopeePay, atau tarik tunai ATM tanpa mengubah laporan laba rugi.</p></div>' +
      '<form onsubmit="prosesTransferAntarDompet(event)" class="space-y-2.5">' +
        '<div class="grid grid-cols-2 gap-2">' +
          '<div><label class="lbl">Dari Rekening / Dompet</label><select id="tfFrom" class="inp mt-1">' + optsHtml.replace('value="' + esc(defFrom) + '"', 'value="' + esc(defFrom) + '" selected') + '</select></div>' +
          '<div><label class="lbl">Ke Rekening / E-Wallet</label><select id="tfTo" class="inp mt-1">' + optsHtml.replace('value="' + esc(defTo) + '"', 'value="' + esc(defTo) + '" selected') + '</select></div>' +
        '</div>' +
        '<div class="grid grid-cols-2 gap-2">' +
          '<div><label class="lbl">Nominal (Rp) *</label><input id="tfNominal" type="number" inputmode="numeric" required placeholder="100000" class="inp mt-1"></div>' +
          '<div><label class="lbl">Tanggal</label><input id="tfTanggal" type="date" value="' + iso(new Date()) + '" class="inp mt-1"></div>' +
        '</div>' +
        '<div><label class="lbl">Catatan (opsional)</label><input id="tfCatatan" type="text" placeholder="Contoh: Top up GoPay / Tarik tunai ATM" class="inp mt-1"></div>' +
        '<button type="submit" id="btnTfSubmit" class="w-full py-3 rounded-xl bg-sky-600 text-white text-xs font-bold shadow">🔄 Catat Transfer / Top Up</button>' +
      '</form>' +
    '</div>';

  $('dompetTabBox').innerHTML = ringkasHtml + daftarKartuHtml + '<div class="space-y-3">' + editCardHtml + transferCardHtml + '</div>';
}

function hitungQtyOtomatis() {
  if ($('energiBox').classList.contains('hidden')) return;
  const nom = +$('nominal').value, tipe = $('energiPilih').value;
  if (!tipe) return;
  const hrg = (DB && DB.set && DB.set.energi && DB.set.energi[tipe]) ? DB.set.energi[tipe] : 0;
  if (nom > 0 && hrg > 0) {
    $('energiQty').value = Math.round((nom / hrg) * 100) / 100;
  }
}

function platformCard(sel) {
  const inP = TX.filter(t => sel === 'ANNUAL' || bulanDari(t) === sel);
  const gList = inP.filter(t => t.k === 'GrabCar');
  const oList = inP.filter(t => t.k === 'GoCar');
  const gr = hitung(gList), go = hitung(oList);
  const tripCnt = L => L.filter(t => t.j === 'Pendapatan Kotor' && !/tip/i.test(t.ket)).length;
  const tGr = tripCnt(gList), tGo = tripCnt(oList);
  const totG = gr.g + go.g;

  if (!totG && !tGr && !tGo) {
    return sec('⚔️ GrabCar vs GoCar', 'Periode: ' + (sel === 'ANNUAL' ? 'satu tahun' : sel), '<p class="text-xs text-slate-400 py-2">Belum ada transaksi GrabCar atau GoCar pada periode ini.</p>');
  }

  const pGr = totG ? Math.round(gr.g / totG * 100) : 0;
  const pGo = totG ? 100 - pGr : 0;
  const avgGr = tGr ? gr.g / tGr : 0, avgGo = tGo ? go.g / tGo : 0;
  const biayaGr = gr.g - gr.net, biayaGo = go.g - go.net;
  const winNum = (a, b) => (a > b && a > 0) ? 1 : (b > a && b > 0) ? 2 : 0;

  const row = (lbl, v1, v2, win) =>
    '<div class="grid grid-cols-3 items-center py-2 text-xs border-b border-slate-100 last:border-0">' +
      '<div class="font-bold ' + (win === 1 ? 'text-emerald-700' : '') + '">' + v1 + (win === 1 ? ' 🏆' : '') + '</div>' +
      '<div class="text-center text-[11px] text-slate-500 font-semibold">' + lbl + '</div>' +
      '<div class="text-right font-bold ' + (win === 2 ? 'text-sky-600' : '') + '">' + (win === 2 ? '🏆 ' : '') + v2 + '</div>' +
    '</div>';

  const html =
    '<div class="flex justify-between items-center text-xs font-extrabold mb-1.5">' +
      '<span class="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700">🟢 GrabCar · ' + pGr + '%</span>' +
      '<span class="px-2.5 py-1 rounded-lg bg-sky-50 text-sky-700">🔵 GoCar · ' + pGo + '%</span>' +
    '</div>' +
    '<div class="h-3 bg-slate-100 rounded-full overflow-hidden flex mb-4">' +
      '<div class="bg-emerald-500 h-full transition-all" style="width:' + pGr + '%"></div>' +
      '<div class="bg-sky-500 h-full transition-all" style="width:' + pGo + '%"></div>' +
    '</div>' +
    '<div class="bg-slate-50 rounded-2xl px-3 py-1">' +
      row('Pendapatan kotor', rp(gr.g), rp(go.g), winNum(gr.g, go.g)) +
      row('Jumlah trip', tGr + ' trip', tGo + ' trip', winNum(tGr, tGo)) +
      row('Rata-rata / trip', tGr ? rp(avgGr) : '-', tGo ? rp(avgGo) : '-', winNum(avgGr, avgGo)) +
      row('Biaya tercatat', rp(biayaGr), rp(biayaGo), 0) +
      row('Bersih tercatat', rp(gr.net), rp(go.net), winNum(gr.net, go.net)) +
      ((gr.jam > 0 || go.jam > 0) ? row('Jam on-bid', gr.jam ? jamFmt(gr.jam) : '-', go.jam ? jamFmt(go.jam) : '-', winNum(gr.jam, go.jam)) : '') +
      ((gr.km > 0 || go.km > 0) ? row('Jarak tempuh', gr.km ? kmFmt(gr.km) : '-', go.km ? kmFmt(go.km) : '-', winNum(gr.km, go.km)) : '') +
    '</div>' +
    '<p class="text-[10px] text-slate-400 mt-2.5 leading-snug">💡 Jika bensin/sewa dicatat di salah satu kategori saja, bandingkan <b>Pendapatan kotor</b> & <b>Rata-rata / trip</b> untuk performa murni tiap aplikasi.</p>';

  return sec('⚔️ GrabCar vs GoCar', 'Perbandingan performa aplikasi (' + (sel === 'ANNUAL' ? 'Tahun ' + TAHUN : sel) + ')', html);
}

function komposisi(r) {
  const it = [['Bensin mobil',r.bensin,1], ['Parkir mobil',r.parkir,1], ['Tol / bandara',r.tol,1], ['Komisi narik',r.komisi,1], ['Iuran / fee vendor',r.iuran,1], ['Charging listrik',r.charging,1], ['Sewa mobil',r.sewaMobil,1], ['Cuci & servis',r.cs,1]]
    .concat(Object.keys(r.pj).map(k => [/^(Bensin|Parkir|Tol \/ Bandara|Komisi|Iuran \/ Fee Vendor|Cuci Mobil|Servis \/ Perawatan)$/.test(k) ? k + ' (pribadi)' : k, r.pj[k], 0])).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]);
  const tot = it.reduce((s, x) => s + x[1], 0), mx = it.length ? it[0][1] : 1;
  return {
    tot: tot,
    html: it.map(x => '<div class="mb-2.5"><div class="flex justify-between text-xs"><span class="font-semibold">' + esc(x[0]) + (x[2] ? ' <span class="text-[10px] text-amber-600">operasional</span>' : '') + '</span><span class="font-bold">' + rp(x[1]) + ' <span class="text-slate-400 font-medium">' + Math.round(x[1] / tot * 100) + '%</span></span></div><div class="h-1.5 bg-slate-100 rounded-full mt-1"><div class="h-full rounded-full ' + (x[2] ? 'bg-amber-400' : 'bg-emerald-500') + '" style="width:' + (x[1] / mx * 100) + '%"></div></div></div>').join('') || kosong
  };
}

function mingguan(r) {
  const s = Array(7).fill(0), c = Array(7).fill(0);
  Object.keys(r.hari).forEach(d => { const h = r.hari[d]; if (h.g > 0) { const w = new Date(d + 'T00:00:00').getDay(); s[w] += h.g - h.o; c[w]++; } });
  const avg = s.map((v, i) => c[i] ? v / c[i] : 0), ord = [1, 2, 3, 4, 5, 6, 0], top = ord.reduce((b, i) => avg[i] > avg[b] ? i : b, 1);
  return {top:avg[top] > 0 ? HARI[top] + ' (' + rp(avg[top]) + ')' : '-', svg:chart(ord.map(i => avg[i]), ord.map(i => HARI[i].slice(0, 3)), '#10b981')};
}

function energiChip(t) {
  const e = energiDari(t);
  if (!e.tipe && !e.qty) return '';
  return ' <span class="text-[10px] font-bold text-amber-700 bg-amber-50 px-1.5 rounded">' + (t.j === 'Bensin' ? '⛽' : '🔌') + ' ' + esc(e.tipe || '') + (e.qty ? (e.tipe ? ' · ' : '') + e.qty.toLocaleString('id-ID') + ' ' + e.sat : '') + '</span>';
}

function metodeChip(t) {
  if (t.j === 'Jarak (KM)' || t.j === 'Jam On-Bid') return '';
  const tf = parseTransferWallet(t);
  const ws = getWallets();
  if (tf) {
    const fObj = ws.find(w => w.id === tf.from);
    const tObj = ws.find(w => w.id === tf.to);
    return ' <span class="text-[9px] font-bold text-sky-700 bg-sky-50 px-1.5 py-0.5 rounded">🔄 ' + esc(fObj ? fObj.n : tf.from) + ' → ' + esc(tObj ? tObj.n : tf.to) + '</span>';
  }
  const wid = walletDari(t);
  const w = ws.find(x => x.id === wid) || { n: wid, tipe: wid === 'Tunai' ? 'cash' : 'bank' };
  const cls = w.tipe === 'cash'
    ? 'text-amber-700 bg-amber-50'
    : w.tipe === 'ewallet'
      ? 'text-purple-700 bg-purple-50'
      : 'text-sky-700 bg-sky-50';
  return ' <span class="text-[9px] font-bold px-1.5 py-0.5 rounded ' + cls + '">' + walletIcon(w.tipe) + ' ' + esc(w.n) + '</span>';
}

function item(t, del) {
  const rid = esc(JSON.stringify(t.row));
  return '<div class="flex justify-between items-center gap-2 py-2.5"><div class="min-w-0"><div class="flex flex-wrap items-center gap-1"><span class="text-[10px] font-bold px-1.5 py-0.5 bg-emerald-50 text-emerald-700 rounded">' + esc(t.k) + '</span><span class="text-xs font-bold">' + esc(t.j) + '</span>' + metodeChip(t) + '</div><p class="text-[11px] text-slate-500 truncate mt-0.5">' + (esc(ketBersih(t)) || '-') + (tamuDari(t) ? ' <span class="text-[10px] font-bold text-sky-700 bg-sky-50 px-1.5 rounded">👤 ' + esc(tamuDari(t)) + '</span>' : '') + energiChip(t) + '</p></div>' +
  '<div class="text-right shrink-0"><p class="text-xs font-extrabold ' + tanda(t)[1] + '">' + tanda(t)[0] + nilaiTx(t) + '</p>' + (del ? '<div class="flex gap-2 justify-end mt-0.5"><button onclick="openModal(' + rid + ')" class="text-[10px] text-emerald-700 font-bold">✏️ Edit</button><button onclick="openModal(' + rid + ',1)" class="text-[10px] text-slate-500 font-bold">📋 Salin</button><button onclick="hapus(' + rid + ',this)" class="text-[10px] text-rose-500 font-bold">🗑️ Hapus</button></div>' : '<p class="text-[10px] text-slate-400">' + tgl(t.d) + '</p>') + '</div></div>';
}

// ===== RENDER UTAMA DASHBOARD (LAZY PER TAB AGAR RINGAN) =====
let CUR_TAB = 'beranda';
let TAB_DIRTY = { beranda:true, riwayat:true, dompet:true, tour:true, cicilan:true, analisis:true };

function renderTabContent(n, rCache) {
  if (!DB) return;
  const sel = $('periode').value, ann = sel === 'ANNUAL';
  const r = rCache || ringkas(sel);

  if (n === 'riwayat') {
    renderTx();
  } else if (n === 'dompet') {
    renderDompetTab();
  } else if (n === 'tour') {
    $('tourTabBox').innerHTML = tourEstimatorCard(r) + tamuCard();
    hitungRuteTour();
  } else if (n === 'cicilan') {
    $('cicilanTabBox').innerHTML = cicilanCard(sel) + simulatorCard() + tujuanCard(r);
    simulasi();
  } else if (n === 'analisis') {
    const kp = komposisi(r), mg = mingguan(r);
    $('analisis').innerHTML = tren12BulanCard() + platformCard(sel) + (ann ? '' : kalenderCard(sel, r) + kalenderKeluarCard(sel) + bandingCard(sel) + anggaranCard(r)) +
      sec('⚡ Efisiensi operasional', 'Periode: ' + (ann ? 'satu tahun' : sel), grid([
        ['Bersih / jam on-bid', rp(r.rateJam), 'Bersih ÷ jam on-bid', 'text-emerald-700'], ['Bensin / KM', rp(r.bensinKm), 'Bensin ÷ KM'],
        ['Hasil bersih / KM', rp(r.hasilKm), 'Bersih ÷ KM'], ['Konsumsi BBM', r.liter > 0 ? r.kmL.toFixed(1) + ' KM/L' : '-', r.liter > 0 ? 'Isi jumlah liter agar akurat' : 'Tidak ada pembelian BBM'],
        ['Rasio operasional', r.rasio.toFixed(1) + '%', 'Biaya ÷ pendapatan kotor'], ['Hari aktif', r.aktif + ' hari', 'Rata-rata ' + rp(r.aktif ? r.net / r.aktif : 0) + '/hari']].concat(r.charging > 0 ? [['Biaya charging / KM', rp(r.km ? r.charging / r.km : 0), 'Charging ÷ KM'], ['Konsumsi listrik', r.kwh > 0 && r.km ? (r.kwh / r.km * 100).toFixed(1) + ' kWh/100 KM' : '-', 'Isi kWh saat mencatat charging']] : []))) +
      sec('🏆 Rekor periode ini', '', grid([
        ['Hari paling gacor', r.gacor ? tgl(r.gacor.d) : '-', r.gacor ? rp(r.gacor.v) : ''], ['Hasil/jam terbaik', r.topJam ? tgl(r.topJam.d) : '-', r.topJam ? rp(r.topJam.v) + '/jam' : ''],
        ['Jarak terjauh', r.topKm ? tgl(r.topKm.d) : '-', r.topKm ? kmFmt(r.topKm.v) : ''], ['Rata-rata jam/hari', jamFmt(r.aktif ? r.jam / r.aktif : 0), 'Per hari narik']])) +
      sec('🧾 Ke mana uang pergi', 'Total pengeluaran ' + rp(kp.tot), kp.html) +
      sec('📅 Rata-rata bersih per hari', 'Hari tersibuk: ' + mg.top, mg.svg) +
      energiCard(sel) + jamCard();
  }
  TAB_DIRTY[n] = false;
}

function render() {
  if (!DB) return;
  TAB_DIRTY = { beranda:true, riwayat:true, dompet:true, tour:true, cicilan:true, analisis:true };

  const nama = (DB.set && DB.set.nama) || 'Bli Gede';
  $('sapaUser').textContent = 'Halo, ' + nama + ' 👋';
  if (USER && USER.email) $('userBadge').textContent = USER.email + ' · Pro V18.2';

  isiDropdownDompetCepat();

  const sel = $('periode').value, ann = sel === 'ANNUAL', r = ringkas(sel);
  $('badge').textContent = ann ? 'Tahun ' + TAHUN : sel;
  $('net').textContent = rp(r.net);
  $('netSub').innerHTML = 'Kotor ' + rp(r.g) + ' − biaya narik ' + rp(r.g - r.net) + (ann ? '' : bandingHero(sel));
  const tg = ann ? targetTahun() : targetBulan(BULAN.indexOf(sel), TAHUN), pct = tg > 0 ? r.net / tg * 100 : 0;
  $('tgtLbl').textContent = 'Target ' + (TARGET_MANUAL > 0 ? '' : 'realistis ') + (ann ? 'tahunan ' : 'bulanan ') + rp(tg);
  const rin = (TARGET_MANUAL > 0 || ann) ? null : targetRinci(BULAN.indexOf(sel), TAHUN);
  $('tgtNote').innerHTML = TARGET_MANUAL > 0 ? 'Target manual dari ⚙️ Pengaturan.' : ann ? 'Jumlah target realistis 12 bulan. Atur manual di ⚙️ Pengaturan.' : '<b>Target realistis</b> = belanja pribadi rata-rata ' + rp(rin.p) + ' + cuci/servis ' + rp(rin.cs) + ' + cicilan bulan ini ' + rp(rin.cic) + ' + cadangan 10% ' + rp(rin.cad) + (rin.pm ? ' − pendapatan lain tercatat ' + rp(rin.pm) : '') + '. Dengan bersih sebesar ini, sisa ditabung tidak minus.' + (rin.min ? ' Batas minimal Rp1.000.000 dipakai karena kebutuhan bulan ini lebih kecil.' : '');
  $('tgtPct').textContent = pct.toFixed(1) + '%';
  $('tgtBar').style.width = Math.min(Math.max(pct, 0), 100) + '%';
  const sisaT = Math.max(0, tg - r.net); let cells, chip = null;
  if (ann) {
    const aktif = BULAN.filter(b => netBulan(b) > 0), gb = aktif.reduce((b, x) => netBulan(x) > (b ? netBulan(b) : 0) ? x : b, null);
    cells = [['Sisa target', rp(sisaT)], ['Rata-rata/bulan', rp(aktif.length ? r.net / aktif.length : 0)], ['Bulan gacor', gb || '-']];
  } else {
    const k = konteks(sel), proy = k.lewat ? r.net / k.lewat * k.n : 0;
    cells = [['Sisa target', rp(sisaT)], [k.sisa ? 'Minimal/hari (' + k.sisa + ' hr)' : 'Sisa hari', k.sisa ? rp(sisaT / k.sisa) : '0'], ['Proyeksi akhir bulan', rp(k.sisa ? proy : r.net)]];
    if (r.net >= tg) chip = ['Target tercapai ✓', 'bg-emerald-100 text-emerald-700'];
    else if (k.sisa === 0 && k.lewat) chip = ['Di bawah target', 'bg-rose-100 text-rose-700'];
    else if (k.lewat) chip = proy >= tg ? ['On track', 'bg-emerald-100 text-emerald-700'] : ['Di bawah target', 'bg-amber-100 text-amber-700'];
  }
  $('tgtInfo').innerHTML = cells.map(c => '<div class="bg-slate-50 rounded-xl py-2 px-1"><p class="text-[10px] text-slate-500 font-semibold leading-tight">' + c[0] + '</p><p class="text-xs font-extrabold mt-0.5">' + c[1] + '</p></div>').join('');
  $('chip').classList.toggle('hidden', !chip);
  if (chip) { $('chip').textContent = chip[0]; $('chip').className = 'text-[10px] font-bold px-2.5 py-0.5 rounded-full ' + chip[1]; }

  $('dompetBox').innerHTML = dompetCard(sel);

  const K = [['💰','Pendapatan kotor',rp(r.g)], ['🚖','Biaya narik',rp(r.g - r.net)], ['💼','Sewa les',rp(r.sewa)], ['🎁','Pendapatan lain',rp(r.lain)], ['📅','Hari aktif',r.aktif + ' hari'], ['🛒','Belanja pribadi',rp(r.pribadi)], ['🧾','Tagihan / cicilan',rp(r.tagihan)], ['🧽','Cuci & servis',rp(r.cs)], ['⛽','Total bensin',rp(r.bensin)], ['🚗','Jarak tempuh',kmFmt(r.km)], ['⏱️','Jam on-bid',jamFmt(r.jam)], ['🏦','Sisa ditabung',rp(r.sisa),r.sisa < 0 ? 'text-rose-600' : 'text-emerald-700']].concat((r.charging > 0 || r.sewaMobil > 0) ? [['⚡','Charging listrik',rp(r.charging)], ['🚙','Sewa mobil',rp(r.sewaMobil)]] : []);
  $('kpi').innerHTML = K.map(x => '<div class="card p-3.5"><p class="lbl">' + x[0] + ' ' + x[1] + '</p><p class="text-[15px] font-extrabold mt-1 ' + (x[3] || '') + '">' + x[2] + '</p></div>').join('');

  if (ann) {
    $('chartTitle').textContent = 'Hasil bersih per bulan';
    $('chart').innerHTML = chart(BULAN.map(netBulan), BULAN.map(b => b.slice(0, 3)), '#059669');
  } else {
    const n = konteks(sel).n, i = BULAN.indexOf(sel), v = [], l = [];
    for (let d = 1; d <= n; d++) { const h = r.hari[TAHUN + '-' + pad(i + 1) + '-' + pad(d)]; v.push(h && h.g > 0 ? h.g - h.o : 0); l.push(d === 1 || d % 5 === 0 ? d : ''); }
    $('chartTitle').textContent = 'Hasil bersih harian · ' + sel;
    $('chart').innerHTML = chart(v, l, '#059669');
  }

  const inPeriode = TX.filter(t => ann || bulanDari(t) === sel);
  $('recent').innerHTML = inPeriode.slice(0, 5).map(t => item(t, false)).join('') || kosong;
  $('gamifikasiBox').innerHTML = gamifikasiCard(sel, r);
  $('wawasanBox').innerHTML = wawasanCard(sel, r, ann);
  notif(r, ann);
  TAB_DIRTY.beranda = false;

  if (CUR_TAB !== 'beranda') {
    renderTabContent(CUR_TAB, r);
  }
}

function renderTx() {
  if (!DB) return;
  const sel = $('periode').value, q = $('cari').value.toLowerCase();
  const ws = getWallets();
  $('pills').innerHTML = KATS.map(k => '<button onclick="kat=\'' + k + '\';limit=40;renderTx()" class="px-3 py-1 rounded-full whitespace-nowrap ' + (k === kat ? 'bg-emerald-600 text-white font-bold' : 'bg-slate-100 text-slate-600 font-semibold') + '">' + (k === 'ALL' ? 'Semua' : k) + '</button>').join('');
  const inPeriode = TX.filter(t => sel === 'ANNUAL' || bulanDari(t) === sel);
  const arr = inPeriode.filter(t => {
    if (kat !== 'ALL' && t.k !== kat) return false;
    if (!q) return true;
    const wid = walletDari(t);
    const wObj = ws.find(x => x.id === wid);
    const wName = wObj ? wObj.n : wid;
    return (t.j + ' ' + t.ket + ' ' + t.k + ' ' + wName + ' ' + wid).toLowerCase().indexOf(q) >= 0;
  });
  $('cnt').textContent = arr.length + ' Data';
  if (!arr.length) { $('list').innerHTML = '<p class="text-center text-xs text-slate-400 py-8">Tidak ada transaksi untuk filter ini.</p>'; return; }
  let html = '', last = '';
  arr.slice(0, limit).forEach(t => {
    if (t.d !== last) { last = t.d; html += '<p class="text-[11px] font-bold text-slate-500 pt-3 pb-1 px-1">' + HARI[new Date(t.d + 'T00:00:00').getDay()] + ', ' + tgl(t.d) + ' ' + t.d.slice(0, 4) + '</p>'; }
    html += '<div class="card px-4">' + item(t, true) + '</div>';
  });
  $('list').innerHTML = html + (arr.length > limit ? '<button onclick="limit+=40;renderTx()" class="w-full mt-2 py-2.5 text-xs font-bold text-emerald-700 bg-white rounded-2xl border border-slate-100">Tampilkan lebih banyak (' + (arr.length - limit) + ')</button>' : '');
}

function tab(n) {
  CUR_TAB = n;
  ['beranda','riwayat','dompet','tour','cicilan','analisis'].forEach(t => {
    $('tab-' + t).classList.toggle('hidden', t !== n);
    $('nav-' + t).className = 'flex-1 flex flex-col items-center text-[9.5px] ' + (t === n ? 'text-emerald-700 font-bold' : 'text-slate-400 font-semibold');
    $('tnav-' + t).className = 'px-3.5 py-2 rounded-xl text-xs font-bold ' + (t === n ? 'bg-white text-emerald-800' : 'text-emerald-100 hover:bg-emerald-800');
  });
  if (TAB_DIRTY[n]) renderTabContent(n);
  window.scrollTo(0, 0);
}

// ===== KARTU-KARTU TAMBAHAN & INTERAKSI =====
function tagihanList() {
  const n = new Date(), t0 = new Date(n.getFullYear(), n.getMonth(), n.getDate());
  return ((DB.set && DB.set.bills) || []).map(b => {
    let due = new Date(t0.getFullYear(), t0.getMonth(), b.d); if (due < t0) due = new Date(t0.getFullYear(), t0.getMonth() + 1, b.d);
    return {n:b.n, due:due, hari:Math.round((due - t0) / 864e5), last:ALL.find(t => t.j === 'Tagihan / Cicilan' && t.ket.toLowerCase().indexOf(b.n.toLowerCase()) >= 0)};
  }).sort((a, b) => a.hari - b.hari);
}

function anggaranCard(r) {
  const bd = (DB.set && DB.set.budgets) || {}, ks = Object.keys(bd);
  return sec('🎯 Anggaran bulan ini', '', ks.length ? ks.map(j => {
    const sp = spend(r, j), p = sp / bd[j] * 100, c = p > 100 ? 'bg-rose-500' : p >= 80 ? 'bg-amber-400' : 'bg-emerald-500';
    return '<div class="mb-2.5"><div class="flex justify-between text-xs"><span class="font-semibold">' + esc(j) + '</span><span class="font-bold">' + rp(sp) + ' <span class="text-slate-400 font-medium">/ ' + rp(bd[j]) + '</span></span></div><div class="h-1.5 bg-slate-100 rounded-full mt-1"><div class="h-full rounded-full ' + c + '" style="width:' + Math.min(p, 100) + '%"></div></div></div>';
  }).join('') : '<p class="text-xs text-slate-400">Belum ada anggaran. Atur di ⚙️ Pengaturan.</p>');
}

function notif(r, ann) {
  const h = [];
  tagihanList().filter(b => b.hari <= 7).forEach(b => h.push([b.hari <= 3 ? 'rose' : 'amber', '🔔 ' + b.n + ' jatuh tempo ' + (b.hari ? b.hari + ' hari lagi' : 'HARI INI') + ' (' + tgl(iso(b.due)) + ')' + (b.last ? ' · terakhir ' + rp(b.last.n) : '')]));
  if (!ann) {
    const bd = (DB.set && DB.set.budgets) || {};
    Object.keys(bd).forEach(j => {
      const sp = spend(r, j), p = sp / bd[j] * 100;
      if (p >= 80) h.push([p > 100 ? 'rose' : 'amber', '⚠️ Anggaran ' + j + (p > 100 ? ' terlampaui: ' : ' hampir habis: ') + rp(sp) + ' dari ' + rp(bd[j]) + ' (' + Math.round(p) + '%)']);
    });
  }
  jadwalNotif(h);
  $('notif').innerHTML = h.map(x => '<div class="rounded-2xl px-4 py-3 text-xs font-semibold bg-' + x[0] + '-50 text-' + x[0] + '-700 border border-' + x[0] + '-100">' + esc(x[1]) + '</div>').join('');
}

const dl = (a, b, naik) => { if (!b) return ''; const p = (a - b) / Math.abs(b) * 100, ok = (a >= b) === !!naik; return '<span class="font-bold ' + (ok ? 'text-emerald-600' : 'text-rose-600') + '">' + (a >= b ? '▲' : '▼') + ' ' + Math.abs(Math.round(p)) + '%</span>'; };
function bandingHero(sel) { const d = bandingData(sel); return d.b.net ? ' · ' + dl(d.a.net, d.b.net, 1) + ' vs ' + d.nama : ''; }
function bandingCard(sel) {
  const d = bandingData(sel), a = d.a, b = d.b, R = [['Hasil bersih',a.net,b.net,1,rp], ['Pendapatan kotor',a.g,b.g,1,rp], ['Belanja pribadi',a.pribadi,b.pribadi,0,rp], ['Bensin',a.bensin,b.bensin,0,rp], ['Jarak',a.km,b.km,1,kmFmt], ['Jam on-bid',a.jam,b.jam,1,jamFmt]];
  return sec('📊 Dibanding bulan lalu', 'Angka dalam kurung = ' + d.nama, R.map(x => '<div class="flex justify-between items-center py-1.5 text-xs border-b border-slate-100 last:border-0"><span class="font-semibold">' + x[0] + '</span><span class="text-right"><b>' + x[4](x[1]) + '</b> <span class="text-slate-400">(' + x[4](x[2]) + ')</span> ' + dl(x[1], x[2], x[3]) + '</span></div>').join(''));
}

function renderTimer() {
  hitungQuick();
  $('quick').innerHTML = QL.map((q, i) => '<button onclick="cepat(' + i + ',this)" class="shrink-0 px-3 py-2 rounded-xl bg-emerald-50 text-emerald-800 text-xs font-bold border border-emerald-100 active:bg-emerald-100 disabled:opacity-50">' + q.ic + ' ' + esc(q.label) + ' <span class="font-medium">' + singkat(q.n) + '</span></button>').join('');
  clearInterval(tick); const t = DB && DB.timer;
  if (!t) { $('timerBox').innerHTML = '<button onclick="timer(\'mulai\')" class="w-full py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-bold">▶ Mulai narik</button>'; return; }
  const upd = () => { const s = Math.max(0, Math.floor((Date.now() - t) / 1000)); $('tm').textContent = pad(Math.floor(s / 3600)) + ':' + pad(Math.floor(s % 3600 / 60)) + ':' + pad(s % 60); };
  $('timerBox').innerHTML = '<div class="flex items-center justify-between gap-2"><div><p class="lbl">Sedang narik sejak ' + new Date(t).toTimeString().slice(0, 5) + '</p><p id="tm" class="text-xl font-extrabold text-emerald-700">00:00:00</p></div><div class="flex gap-1.5"><button onclick="timer(\'batal\')" class="px-3 py-2 rounded-xl bg-slate-100 text-slate-600 text-xs font-bold">Batal</button><button onclick="timer(\'selesai\')" class="px-3 py-2 rounded-xl bg-rose-600 text-white text-xs font-bold">⏹ Selesai</button></div></div>';
  upd(); tick = setInterval(upd, 1000);
}

async function timer(a) {
  try {
    const r = a === 'mulai' ? await API.tMulai() : a === 'batal' ? await API.tBatal() : await API.tSelesai();
    if (!r.ok) throw new Error(r.error);
    if (a === 'selesai') toast('Jam On-Bid tersimpan: ' + jamFmt(r.jam) + ' ✅');
    loadData();
  } catch (er) { toast('Gagal: ' + er.message, true); }
}

function hitungQuick() {
  const batas = iso(new Date(Date.now() - 90 * 864e5)), m = {}, skip = ['Pendapatan Kotor','Jam On-Bid','Jarak (KM)','Tagihan / Cicilan','Tarik Tunai ATM','Setor Tunai ke Bank','Transfer Dompet'];
  ALL.forEach(t => {
    if (t.d < batas || skip.indexOf(t.j) >= 0 || /^Pendapatan/.test(t.j) || t.k === 'Tabungan' || /sewa les/i.test(t.j)) return;
    const key = t.k + '|' + t.j + '|' + t.n, x = m[key] || (m[key] = {k:t.k, j:t.j, n:t.n, c:0, kt:{}});
    x.c++; x.kt[t.ket] = (x.kt[t.ket] || 0) + 1;
  });
  const L = Object.keys(m).map(k => m[k]).filter(x => x.c >= 2).sort((a, b) => b.c - a.c).slice(0, 6).map(x => {
    const ket = Object.keys(x.kt).sort((a, b) => x.kt[b] - x.kt[a])[0] || x.j;
    const kb = energiDari({ket:ket}).tipe || ketBersih({ket:ket}) || x.j;
    return {ic:IKON[x.j] || '💸', label:kb.length > 14 ? kb.slice(0, 13) + '…' : kb, k:x.k, j:x.j, n:x.n, ket:ket};
  });
  DEF.forEach(d => { if (L.length < 3 && !L.some(x => x.j === d.j)) L.push(d); });
  QL = L;
}

async function cepat(i, btn) {
  const q = QL[i]; btn.disabled = true;
  try {
    const r = await API.add({tanggal:iso(new Date()), kategori:q.k, jenis:q.j, keterangan:q.ket, nominal:q.n});
    if (!r.ok) throw new Error(r.error);
    toast('Tersimpan: ' + q.label + ' ' + rp(q.n));
    loadData();
  } catch (er) { toast('Gagal: ' + er.message, true); }
  btn.disabled = false;
}

async function trip(tip) {
  const n = +$('tripN').value; if (!(n > 0)) { toast('Isi nominal dulu', true); return; }
  if (sibuk) return; sibuk = true;
  const wid = $('tripM') ? $('tripM').value : walletPrimaryId();
  const wObj = getWallets().find(w => w.id === wid);
  const h = iso(new Date()), baseKet = tip ? 'Tips' : 'Trip ' + (jumlahTrip(h) + 1);
  const ket = baseKet + ' $' + wid;
  try {
    const r = await API.add({tanggal:h, kategori:$('tripK').value, jenis:'Pendapatan Kotor', keterangan:ket, nominal:n});
    if (!r.ok) throw new Error(r.error);
    $('tripN').value = ''; toast(baseKet + ' (' + (wObj ? wObj.n : wid) + ') ' + rp(n) + ' tersimpan ✅');
    loadData();
  } catch (er) { toast('Gagal: ' + er.message, true); }
  sibuk = false;
}

function renderHariIni() {
  const now = new Date(), h = iso(now), n = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const a = hitung(ALL.filter(t => t.d === h)), b = hitung(ALL.filter(t => t.d.slice(0, 7) === h.slice(0, 7)));
  const sisaHari = n - now.getDate() + 1, perHari = Math.max(0, targetBulan(now.getMonth(), now.getFullYear()) - (b.net - a.net)) / sisaHari, kurang = Math.max(0, perHari - a.net), pct = perHari > 0 ? Math.min(100, Math.max(0, a.net / perHari * 100)) : 100;
  const chip = perHari <= 0 ? ['Target bulan aman ✓', 'bg-emerald-100 text-emerald-700'] : kurang ? ['Kurang ' + rp(kurang), 'bg-amber-100 text-amber-700'] : ['Target harian tercapai ✓', 'bg-emerald-100 text-emerald-700'];
  $('hariIni').innerHTML = '<div class="flex justify-between items-center gap-2"><span class="lbl">📆 Hari ini · ' + HARI[now.getDay()] + ', ' + tgl(h) + '</span><span class="text-[10px] font-bold px-2.5 py-0.5 rounded-full ' + chip[1] + '">' + chip[0] + '</span></div>' +
    '<p class="text-2xl font-extrabold text-emerald-700 mt-1">' + rp(a.net) + '</p>' +
    '<p class="text-xs text-slate-500">Kotor ' + rp(a.g) + ' · ' + jumlahTrip(h) + ' trip' + (a.jam ? ' · ' + jamFmt(a.jam) + ' · ' + rp(a.net / a.jam) + '/jam' : '') + '</p>' +
    '<div class="h-2 bg-slate-100 rounded-full overflow-hidden mt-3"><div class="h-full bg-emerald-500 rounded-full" style="width:' + pct + '%"></div></div>' +
    '<p class="text-[11px] text-slate-500 mt-1.5">Agar target bulan ' + rp(targetBulan(now.getMonth(), now.getFullYear())) + ' tercapai: ' + (perHari > 0 ? 'butuh ' + rp(perHari) + '/hari (' + sisaHari + ' hari tersisa, termasuk hari ini)' : 'target sudah terlampaui') + '</p>';
}

function cicilanCard(sel) {
  const ann = sel === 'ANNUAL', J = ((DB.set && DB.set.jadwal) || []).map((x, i) => Object.assign({i:i}, x, {p:lunas(x) ? 1 : 0})), h = iso(new Date()), cur = String(new Date().getFullYear());
  if (!J.length) return sec('💳 Cicilan', '', '<p class="text-xs text-slate-400">Isi jadwal cicilan di ⚙️ Pengaturan (satu baris per cicilan).</p>');
  const belum = J.filter(x => !x.p), sisaTot = belum.reduce((s, x) => s + x.a, 0), akhir = belum.slice().sort((a, b) => a.d.localeCompare(b.d)).pop();
  const foot = '<p class="text-[11px] text-slate-500 mt-3 pt-3 border-t border-slate-100">Sisa seluruh cicilan <b>' + rp(sisaTot) + '</b> (' + belum.length + ' cicilan)' + (akhir ? ' · perkiraan lunas ' + tgl(akhir.d) + ' ' + akhir.d.slice(0, 4) : ' · semua lunas 🎉') + '</p>';
  const tg = x => tgl(x.d) + (x.d.slice(0, 4) !== cur ? ' ' + x.d.slice(2, 4) : '');
  const baris = x => {
    const g = x.n.split(' ')[0], sub = x.n.slice(g.length).trim(), lw = !x.p && x.d < h;
    return '<div class="flex justify-between items-center text-xs bg-slate-50 rounded-lg px-3 py-2' + (x.p ? ' opacity-60' : '') + '"><span><b class="' + (lw ? 'text-rose-600' : '') + '">' + tg(x) + '</b> ' + esc(g) + (sub ? ' <span class="text-slate-400">' + esc(sub) + '</span>' : '') + (lw ? ' <span class="text-[10px] text-rose-600">lewat</span>' : '') + '</span><span class="flex items-center gap-2"><b>' + rp(x.a) + '</b>' + (x.p ? '<span class="text-[11px] font-bold text-emerald-700">✓ Lunas</span><button onclick="batal(' + x.i + ',this)" class="text-[10px] text-slate-500 underline ml-1">batalkan</button>' : '<button onclick="bayar(' + x.i + ',this)" class="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-bold">Bayar</button>') + '</span></div>';
  };
  const urut = L => L.sort((a, b) => a.d.localeCompare(b.d));
  if (ann) {
    const m = {}; J.filter(x => x.d.slice(0, 4) === String(TAHUN)).forEach(x => { const k = +x.d.slice(5, 7) - 1, o = m[k] || (m[k] = {t:0, n:0, nb:0}); o.t += x.a; o.n++; if (!x.p) o.nb++; });
    const ks = Object.keys(m).sort((a, b) => a - b);
    return sec('💳 Cicilan per bulan · ' + TAHUN, '', (ks.length ? ks.map(k => '<div class="flex justify-between text-xs py-1.5 border-b border-slate-100 last:border-0"><span class="font-semibold">' + BULAN[k] + '</span><span><b>' + rp(m[k].t) + '</b> <span class="text-slate-400">(' + m[k].nb + ' dari ' + m[k].n + ' belum dibayar)</span></span></div>').join('') : '<p class="text-xs text-slate-400">Tidak ada cicilan di tahun ini.</p>') + foot);
  }
  const ym = TAHUN + '-' + pad(BULAN.indexOf(sel) + 1), B = urut(J.filter(x => x.d.slice(0, 7) === ym)), terlewat = urut(J.filter(x => !x.p && x.d < h && x.d.slice(0, 7) !== ym));
  const tot = B.reduce((s, x) => s + x.a, 0), sdh = B.filter(x => x.p).reduce((s, x) => s + x.a, 0);
  return sec('💳 Cicilan ' + sel, B.length ? 'Total ' + rp(tot) + ' · sudah dibayar ' + rp(sdh) + ' · belum ' + rp(tot - sdh) : '',
    (terlewat.length ? '<p class="text-[11px] font-bold text-rose-600 mb-1">Terlewat dari bulan sebelumnya</p><div class="space-y-1 mb-3">' + terlewat.map(baris).join('') + '</div>' : '') +
    (B.length ? '<div class="space-y-1">' + B.map(baris).join('') + '</div>' : '<p class="text-xs text-slate-400">Tidak ada cicilan di bulan ini.</p>') + foot);
}

async function bayar(i, btn) {
  btn.disabled = true;
  try { const r = await API.bayar(i); if (!r.ok) throw new Error(r.error); toast('Cicilan dibayar dan dicatat ✅'); loadData(); }
  catch (er) { toast('Gagal: ' + er.message, true); btn.disabled = false; }
}

let armB = null;
async function batal(i, btn) {
  if (armB !== i) { armB = i; btn.textContent = 'yakin? tekan lagi'; setTimeout(() => { if (armB === i) { armB = null; btn.textContent = 'batalkan'; } }, 3000); return; }
  armB = null; btn.disabled = true;
  try { const r = await API.batal(i); if (!r.ok) throw new Error(r.error); toast('Status lunas dibatalkan'); loadData(); }
  catch (er) { toast('Gagal: ' + er.message, true); btn.disabled = false; }
}

function jadwalNotif(h) {
  const t0 = new Date(iso(new Date()) + 'T00:00:00');
  ((DB.set && DB.set.jadwal) || []).filter(x => !lunas(x)).forEach(x => {
    const d = Math.round((new Date(x.d + 'T00:00:00') - t0) / 864e5);
    if (d <= 7) h.push([d <= 3 ? 'rose' : 'amber', '💳 Cicilan ' + x.n + ' ' + (d < 0 ? 'lewat ' + (-d) + ' hari' : d === 0 ? 'jatuh tempo HARI INI' : 'jatuh tempo ' + d + ' hari lagi') + ' · ' + rp(x.a)]);
  });
}

function toggleDarkMode() {
  const d = !document.body.classList.contains('dark');
  document.body.classList.toggle('dark', d);
  $('btnDark').textContent = d ? '☀️ Mode Terang' : '🌙 Mode Gelap';
  try { localStorage.setItem('darkMode', d ? '1' : '0'); } catch (e) {}
}

function initDarkMode() {
  let v = null;
  try { v = localStorage.getItem('darkMode'); } catch (e) {}
  if (v === '1') { document.body.classList.add('dark'); $('btnDark').textContent = '☀️ Mode Terang'; }
}

function ubahJenis(autoMet) {
  const j = $('jenis').value, b = $('energiBox');
  const metBox = $('metodeBox');
  const noMet = (j === 'Jarak (KM)' || j === 'Jam On-Bid' || j === 'Tarik Tunai ATM' || j === 'Setor Tunai ke Bank' || j === 'Transfer Dompet');
  if (metBox) metBox.classList.toggle('hidden', noMet);
  if (autoMet && !noMet) {
    setMetodeModal(metodeDefault($('kategori').value, j, ''));
  }

  if (j !== 'Bensin' && j !== 'Charging / Listrik') { b.classList.add('hidden'); return; }
  const bensin = j === 'Bensin', L = bensin ? BBM : CHG, cur = $('energiPilih').value;
  $('energiLbl').textContent = bensin ? 'Jenis BBM' : 'Sumber charging';
  $('energiQtyLbl').textContent = bensin ? 'Jumlah liter (opsional)' : 'Energi masuk, kWh (opsional)';
  $('energiPilih').innerHTML = '<option value="">— pilih —</option>' + L.map(x => '<option>' + x + '</option>').join('');
  if (L.indexOf(cur) >= 0) $('energiPilih').value = cur;
  b.classList.remove('hidden');
  hitungQtyOtomatis();
}

function energiCard(sel) {
  const m = {};
  TX.filter(t => (t.j === 'Bensin' || t.j === 'Charging / Listrik') && (t.k === 'GrabCar' || t.k === 'GoCar') && (sel === 'ANNUAL' || bulanDari(t) === sel)).forEach(t => {
    const e = energiDari(t), bn = t.j === 'Bensin', k = (bn ? '⛽ ' : '🔌 ') + (e.tipe || (bn ? 'BBM (jenis belum diisi)' : 'Charging (sumber belum diisi)')), o = m[k] || (m[k] = {k:k, rp:0, c:0, q:0, rq:0, sat:bn ? 'L' : 'kWh'});
    o.rp += t.n; o.c++; if (e.qty && e.sat === o.sat) { o.q += e.qty; o.rq += t.n; }
  });
  const R = Object.keys(m).map(k => m[k]).sort((a, b) => b.rp - a.rp);
  return sec('⛽ BBM dan ⚡ listrik', 'Per jenis. Isi jumlah liter atau kWh saat mencatat untuk melihat harga per liter atau kWh.', R.length ? R.map(x => '<div class="flex justify-between items-center text-xs py-1.5 border-b border-slate-100 last:border-0"><span><b>' + esc(x.k) + '</b><br><span class="text-slate-400">' + x.c + ' kali' + (x.q ? ' · ' + (Math.round(x.q * 10) / 10).toLocaleString('id-ID') + ' ' + x.sat : '') + '</span></span><span class="text-right"><b>' + rp(x.rp) + '</b>' + (x.q ? '<br><span class="text-[10px] text-slate-400">' + rp(x.rq / x.q) + '/' + x.sat + '</span>' : '') + '</span></div>').join('') : '<p class="text-xs text-slate-400">Belum ada catatan bensin atau charging pada periode ini.</p>');
}

function tamuCard() {
  let L = [];
  if (DB && DB.rpcStats && Array.isArray(DB.rpcStats.tamu_stats)) {
    L = DB.rpcStats.tamu_stats.map(x => ({
      n: x.n,
      masuk: Number(x.masuk) || 0,
      kom: Number(x.kom) || 0,
      c: Number(x.c) || 0,
      d: x.d || ''
    }));
  } else {
    const m = {};
    ALL.forEach(t => {
      const n = tamuDari(t); if (!n) return;
      const o = m[n] || (m[n] = {n:n, masuk:0, kom:0, c:0, d:''});
      if (t.j === 'Komisi') o.kom += t.n; else if (jenisTx(t) === 'masuk') { o.masuk += t.n; o.c++; }
      if (t.d > o.d) o.d = t.d;
    });
    L = Object.keys(m).map(k => m[k]).sort((a, b) => b.masuk - a.masuk);
  }
  return sec('👤 Tamu langganan', 'Isi kolom Tamu saat mencatat pendapatan atau komisi. Total dari semua tahun.', L.length ? L.map(x => '<div class="flex justify-between items-center text-xs py-1.5 border-b border-slate-100 last:border-0"><span><b>' + esc(x.n) + '</b><br><span class="text-slate-400">' + x.c + ' transaksi · terakhir ' + (x.d ? tgl(x.d) : '-') + '</span></span><span class="text-right"><b>' + rp(x.masuk - x.kom) + '</b><br><span class="text-[10px] text-slate-400">' + rp(x.masuk) + (x.kom ? ' − komisi ' + rp(x.kom) : '') + '</span></span></div>').join('') : '<p class="text-xs text-slate-400">Belum ada tamu berlabel.</p>');
}

function jamCard() {
  const sel = $('periode').value, v = Array(24).fill(0); let n = 0;
  TX.filter(t => t.j === 'Pendapatan Kotor' && t.h >= 0 && (sel === 'ANNUAL' || bulanDari(t) === sel)).forEach(t => { v[t.h] += t.n; n++; });
  const top = v.map((x, i) => [i, x]).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 3);
  return sec('⏰ Jam paling gacor', 'Dari jam pencatatan pendapatan di hari yang sama (makin cepat dicatat, makin akurat)', n ? '<p class="text-xs mb-2">Teratas: ' + top.map(x => '<b>' + pad(x[0]) + ':00</b> (' + singkat(x[1]) + ')').join(' · ') + '</p>' + chart(v, v.map((_, i) => i % 3 === 0 ? pad(i) : ''), '#0ea5e9') : '<p class="text-xs text-slate-400">Belum cukup data untuk periode ini.</p>');
}

function gamifikasiCard(sel, r) {
  const ann = sel === 'ANNUAL', now = new Date(), mi = ann ? now.getMonth() : BULAN.indexOf(sel), ym = TAHUN + '-' + pad(mi + 1), tH = targetBulan(now.getMonth(), now.getFullYear()) / 20, hari = hitung(ALL).hari;
  const ok = d => hari[d] && hari[d].g > 0 && hari[d].g - hari[d].o >= tH, ds = Object.keys(hari).filter(ok).sort();
  let maks = 0, run = 0, prev = null;
  ds.forEach(d => { run = (prev && (new Date(d + 'T00:00:00') - new Date(prev + 'T00:00:00')) / 864e5 === 1) ? run + 1 : 1; if (run > maks) maks = run; prev = d; });
  const t0 = new Date(now.getFullYear(), now.getMonth(), now.getDate()); let c = ok(iso(t0)) ? t0 : new Date(t0.getTime() - 864e5), cur = 0;
  while (ok(iso(c))) { cur++; c = new Date(c.getTime() - 864e5); }
  const bd = [];
  if (Object.keys(r.hari).some(d => { const w = new Date(d + 'T00:00:00').getDay(); return (w === 0 || w === 6) && r.hari[d].g - r.hari[d].o >= 500000; })) bd.push(['👑','Raja Weekend','Bersih Rp500rb+ di Sabtu/Minggu']);
  const J = ((DB.set && DB.set.jadwal) || []).filter(x => x.d.slice(0, 7) === ym);
  if (J.length && J.every(x => lunas(x))) bd.push(['🛡️','Cicilan Master','Semua cicilan bulan ini lunas']);
  if (r.kmL >= 12) bd.push(['⛽','Pengemudi Irit',r.kmL.toFixed(1) + ' KM per liter']);
  if (r.net >= (ann ? targetTahun() : targetBulan(mi, TAHUN))) bd.push(['🏆','Target Smasher','Target bersih tercapai']);
  return '<div class="card p-4 space-y-3"><div class="flex justify-between items-center"><h3 class="font-bold text-xs">🎮 Streak gacor & pencapaian</h3><span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">Target harian ' + singkat(tH) + '</span></div>' +
   '<div class="bg-slate-50 rounded-xl p-3 text-xs flex items-center gap-2"><span class="text-xl">🔥</span><p>' + (cur ? '<b>' + cur + ' hari berturut-turut</b> bersih ≥ target harian.' : 'Belum ada streak. Capai bersih ' + rp(tH) + ' hari ini untuk memulai.') + ' <span class="text-slate-400">Rekor: ' + maks + ' hari.</span></p></div>' +
   (bd.length ? '<div class="grid grid-cols-2 gap-2">' + bd.map(b => '<div class="flex items-center gap-2 bg-slate-50 rounded-xl p-2"><span class="text-xl">' + b[0] + '</span><div class="min-w-0"><p class="text-xs font-bold truncate">' + b[1] + '</p><p class="text-[9px] text-slate-500 leading-tight">' + b[2] + '</p></div></div>').join('') + '</div>' : '<p class="text-xs text-slate-400">Belum ada lencana periode ini.</p>') + '</div>';
}

function wawasanCard(sel, r, ann) {
  const o = [];
  if (!ann) {
    const d = bandingData(sel), a = d.a, b = d.b;
    if (a.km > 20 && b.km > 20 && (a.bensin + a.charging) > 0 && (b.bensin + b.charging) > 0) { const x = (a.bensin + a.charging) / a.km, y = (b.bensin + b.charging) / b.km, p = (x - y) / y * 100; if (Math.abs(p) >= 5) o.push('⛽ Biaya energi per KM <b>' + (p > 0 ? 'naik ' : 'turun ') + Math.abs(Math.round(p)) + '%</b> dibanding ' + d.nama + ' (' + rp(x) + ' vs ' + rp(y) + ')'); }
    if (a.jam > 3 && b.jam > 3 && b.net > 0) { const x = a.net / a.jam, y = b.net / b.jam, p = (x - y) / y * 100; if (Math.abs(p) >= 5) o.push('⏱️ Bersih per jam <b>' + (p > 0 ? 'naik ' : 'turun ') + Math.abs(Math.round(p)) + '%</b> dibanding ' + d.nama + ' (' + rp(x) + ' vs ' + rp(y) + ')'); }
  }
  const mg = mingguan(r); if (r.aktif >= 3 && mg.top !== '-') o.push('📅 Hari paling menguntungkan: <b>' + mg.top + '</b>');
  let w = null;
  TX.filter(t => (ann || bulanDari(t) === sel) && (t.k === 'GrabCar' || t.k === 'GoCar') && ['Bensin','Charging / Listrik','Parkir','Tol / Bandara','Komisi','Iuran / Fee Vendor'].indexOf(t.j) >= 0).forEach(t => { const h = r.hari[t.d]; if (h && h.g > 0) { const p = t.n / h.g; if (p >= .2 && (!w || p > w.p)) w = {t:t, p:p}; } });
  if (w) o.push('💸 ' + esc(w.t.j) + ' ' + rp(w.t.n) + (ketBersih(w.t) ? ' (' + esc(ketBersih(w.t)) + ')' : '') + ' memotong <b>' + Math.round(w.p * 100) + '%</b> pendapatan kotor ' + tgl(w.t.d));
  const pj = Object.keys(r.pj).filter(j => j !== 'Tagihan / Cicilan').sort((a, b) => r.pj[b] - r.pj[a])[0];
  if (pj && r.pribadi > 0) o.push('🛒 Pengeluaran pribadi terbesar: <b>' + esc(pj) + '</b> ' + rp(r.pj[pj]) + ' (' + Math.round(r.pj[pj] / r.pribadi * 100) + '%)');
  return o.length ? '<div class="card p-4"><p class="lbl mb-2">💡 Wawasan otomatis</p><ul class="space-y-1.5 text-xs">' + o.slice(0, 4).map(x => '<li>' + x + '</li>').join('') + '</ul></div>' : '';
}

// ===== ESTIMATOR TOUR SESUAI GPS & NAMA TEMPAT JEMPUT =====
let TOUR_BKM = 800;
let TOUR_GPS = null;
const GEO_CACHE = {};

const KOORDINAT_BALI = {
  'jimbaran': {n:'Jimbaran', lat:-8.7907, lng:115.1615},
  'kedonganan': {n:'Kedonganan', lat:-8.7580, lng:115.1695},
  'ungasan': {n:'Ungasan', lat:-8.8280, lng:115.1620},
  'gwk': {n:'GWK Cultural Park', lat:-8.8104, lng:115.1676},
  'melasti': {n:'Pantai Melasti', lat:-8.8481, lng:115.1610},
  'pandawa': {n:'Pantai Pandawa', lat:-8.8453, lng:115.1870},
  'padang padang': {n:'Pantai Padang Padang', lat:-8.8112, lng:115.1038},
  'bingin': {n:'Pantai Bingin', lat:-8.8058, lng:115.1125},
  'dreamland': {n:'Pantai Dreamland', lat:-8.7993, lng:115.1177},
  'balangan': {n:'Pantai Balangan', lat:-8.7920, lng:115.1235},
  'uluwatu': {n:'Pura Uluwatu', lat:-8.8291, lng:115.0849},
  'pecatu': {n:'Pecatu', lat:-8.8245, lng:115.1150},
  'nusa dua': {n:'Nusa Dua (ITDC)', lat:-8.8005, lng:115.2333},
  'tanjung benoa': {n:'Tanjung Benoa', lat:-8.7583, lng:115.2219},
  'bandara': {n:'Bandara Ngurah Rai', lat:-8.7467, lng:115.1668},
  'airport': {n:'Bandara Ngurah Rai', lat:-8.7467, lng:115.1668},
  'tuban': {n:'Tuban', lat:-8.7380, lng:115.1710},
  'kuta': {n:'Kuta', lat:-8.7222, lng:115.1722},
  'legian': {n:'Legian', lat:-8.7042, lng:115.1686},
  'seminyak': {n:'Seminyak', lat:-8.6913, lng:115.1682},
  'petitenget': {n:'Petitenget', lat:-8.6795, lng:115.1560},
  'kerobokan': {n:'Kerobokan', lat:-8.6680, lng:115.1685},
  'canggu': {n:'Canggu', lat:-8.6478, lng:115.1385},
  'berawa': {n:'Berawa Canggu', lat:-8.6625, lng:115.1425},
  'pererenan': {n:'Pererenan', lat:-8.6365, lng:115.1260},
  'tanah lot': {n:'Tanah Lot', lat:-8.6212, lng:115.0868},
  'sanur': {n:'Sanur', lat:-8.6926, lng:115.2625},
  'pelabuhan sanur': {n:'Pelabuhan Sanur', lat:-8.6745, lng:115.2635},
  'renon': {n:'Renon Denpasar', lat:-8.6717, lng:115.2339},
  'denpasar': {n:'Denpasar', lat:-8.6500, lng:115.2167},
  'benoa': {n:'Pelabuhan Benoa', lat:-8.7445, lng:115.2115},
  'batubulan': {n:'Batubulan', lat:-8.6250, lng:115.2550},
  'celuk': {n:'Celuk Sukawati', lat:-8.5980, lng:115.2740},
  'sukawati': {n:'Pasar Seni Sukawati', lat:-8.5955, lng:115.2825},
  'bali zoo': {n:'Bali Zoo Singapadu', lat:-8.5915, lng:115.2650},
  'tegenungan': {n:'Air Terjun Tegenungan', lat:-8.5753, lng:115.2886},
  'bali safari': {n:'Bali Safari & Marine Park', lat:-8.5808, lng:115.3442},
  'ubud': {n:'Ubud Center', lat:-8.5069, lng:115.2625},
  'monkey forest': {n:'Monkey Forest Ubud', lat:-8.5186, lng:115.2586},
  'sayan': {n:'Sayan Ubud', lat:-8.5015, lng:115.2435},
  'tegalalang': {n:'Tegalalang Rice Terrace', lat:-8.4312, lng:115.2793},
  'alas harum': {n:'Alas Harum Bali', lat:-8.4395, lng:115.2790},
  'tirta empul': {n:'Pura Tirta Empul', lat:-8.4157, lng:115.3153},
  'gunung kawi': {n:'Gunung Kawi Tampaksiring', lat:-8.4235, lng:115.3125},
  'penglipuran': {n:'Desa Penglipuran', lat:-8.4222, lng:115.3592},
  'kintamani': {n:'Kintamani (Penelokan)', lat:-8.2825, lng:115.3653},
  'batur': {n:'Gunung / Danau Batur', lat:-8.2550, lng:115.3950},
  'jatiluwih': {n:'Jatiluwih Rice Terrace', lat:-8.3688, lng:115.1306},
  'bedugul': {n:'Bedugul', lat:-8.2752, lng:115.1668},
  'ulun danu': {n:'Pura Ulun Danu Beratan', lat:-8.2752, lng:115.1668},
  'handara': {n:'Handara Gate', lat:-8.2442, lng:115.1583},
  'wanagiri': {n:'Wanagiri Hidden Hill', lat:-8.2395, lng:115.1450},
  'munduk': {n:'Munduk', lat:-8.2680, lng:115.0780},
  'gitgit': {n:'Air Terjun Gitgit', lat:-8.1947, lng:115.1344},
  'sekumpul': {n:'Air Terjun Sekumpul', lat:-8.1764, lng:115.1869},
  'lovina': {n:'Lovina Singaraja', lat:-8.1525, lng:115.0256},
  'singaraja': {n:'Singaraja', lat:-8.1120, lng:115.0882},
  'sidemen': {n:'Sidemen', lat:-8.4847, lng:115.4439},
  'besakih': {n:'Pura Agung Besakih', lat:-8.3743, lng:115.4509},
  'padangbai': {n:'Pelabuhan Padangbai', lat:-8.5317, lng:115.5078},
  'candidasa': {n:'Candidasa', lat:-8.5089, lng:115.5681},
  'tirta gangga': {n:'Tirta Gangga', lat:-8.4122, lng:115.5872},
  'taman ujung': {n:'Taman Ujung Sukasada', lat:-8.4631, lng:115.6306},
  'lempuyang': {n:'Pura Lempuyang (Gate of Heaven)', lat:-8.3917, lng:115.6311},
  'amed': {n:'Amed', lat:-8.3486, lng:115.6503},
  'tulamben': {n:'Tulamben', lat:-8.2764, lng:115.5936},
  'pemuteran': {n:'Pemuteran', lat:-8.1444, lng:114.6561},
  'gilimanuk': {n:'Pelabuhan Gilimanuk', lat:-8.1636, lng:114.4383}
};

const DESTINASI_BALI = [
  {nama:'Transfer Bandara Ngurah Rai', tp:'drop', stops:['bandara'], pk:15000},
  {nama:'Transfer Pelabuhan Sanur', tp:'drop', stops:['pelabuhan sanur'], pk:15000},
  {nama:'Transfer Pelabuhan Padangbai', tp:'drop', stops:['padangbai'], pk:15000},
  {nama:'GWK Cultural Park', tp:'half', stops:['gwk'], pk:15000},
  {nama:'GWK & Pantai Melasti', tp:'half', stops:['gwk','melasti'], pk:20000},
  {nama:'Uluwatu & Kecak Sunset', tp:'half', stops:['uluwatu'], pk:15000},
  {nama:'Uluwatu, Melasti & Jimbaran', tp:'full', stops:['melasti','uluwatu','jimbaran'], pk:25000},
  {nama:'Nusa Dua Water Sport', tp:'half', stops:['tanjung benoa'], pk:15000},
  {nama:'Tanah Lot Sunset', tp:'half', stops:['tanah lot'], pk:15000},
  {nama:'Ubud Center & Monkey Forest', tp:'half', stops:['ubud'], pk:15000},
  {nama:'Ubud & Tegalalang', tp:'full', stops:['ubud','tegalalang'], pk:20000},
  {nama:'Bali Safari & Tegenungan', tp:'full', stops:['bali safari','tegenungan'], pk:20000},
  {nama:'Ubud, Tirta Empul & Penglipuran', tp:'full', stops:['ubud','tirta empul','penglipuran'], pk:25000},
  {nama:'Kintamani & Ubud', tp:'full', stops:['kintamani','tegalalang','ubud'], pk:25000},
  {nama:'Bedugul, Ulun Danu & Tanah Lot', tp:'full', stops:['bedugul','tanah lot'], pk:25000},
  {nama:'Jatiluwih & Tanah Lot', tp:'full', stops:['jatiluwih','tanah lot'], pk:20000},
  {nama:'Besakih & Penglipuran', tp:'full', stops:['besakih','penglipuran'], pk:25000},
  {nama:'Tirta Gangga & Taman Ujung', tp:'full', stops:['tirta gangga','taman ujung'], pk:25000},
  {nama:'Lempuyang (Gate of Heaven)', tp:'full', stops:['lempuyang','tirta gangga'], pk:30000},
  {nama:'Sekumpul Waterfall', tp:'full', stops:['sekumpul'], pk:25000},
  {nama:'Lovina Dolphin & Gitgit', tp:'full', stops:['lovina','gitgit'], pk:25000}
];

function getCustomRuteTour() {
  return (DB && DB.set && Array.isArray(DB.set.ruteTour)) ? DB.set.ruteTour : [];
}

function haversineKm(lat1, lng1, lat2, lng2) {
  const R = 6371, rad = Math.PI / 180;
  const dLat = (lat2 - lat1) * rad, dLng = (lng2 - lng1) * rad;
  const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
            Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function titikTerdekatBali(lat, lng) {
  let best = null, minD = 1e9;
  Object.keys(KOORDINAT_BALI).forEach(k => {
    const p = KOORDINAT_BALI[k];
    const d = haversineKm(lat, lng, p.lat, p.lng);
    if (d < minD) { minD = d; best = p; }
  });
  return best ? best.n : 'Bali';
}

function cariKoordinatLokal(teks) {
  const low = (teks || '').toLowerCase().trim();
  if (!low) return null;
  if (KOORDINAT_BALI[low]) return KOORDINAT_BALI[low];
  const keys = Object.keys(KOORDINAT_BALI).sort((a, b) => b.length - a.length);
  const found = keys.find(k => low.indexOf(k) >= 0 || (low.length >= 4 && k.indexOf(low) >= 0));
  return found ? KOORDINAT_BALI[found] : null;
}

async function cariKoordinatOnline(teks) {
  const q = (teks || '').trim();
  if (!q) return null;
  const lok = cariKoordinatLokal(q);
  if (lok) return lok;
  const key = q.toLowerCase();
  if (GEO_CACHE[key] !== undefined) return GEO_CACHE[key];
  try {
    const url = 'https://nominatim.openstreetmap.org/search?format=json&limit=1&viewbox=114.4,-8.9,115.7,-8.0&bounded=1&q=' + encodeURIComponent(q + ', Bali');
    const ctrl = new AbortController();
    const to = setTimeout(() => ctrl.abort(), 3500);
    const res = await fetch(url, { signal: ctrl.signal });
    clearTimeout(to);
    const arr = await res.json();
    if (Array.isArray(arr) && arr[0]) {
      const pt = { n: q, lat: parseFloat(arr[0].lat), lng: parseFloat(arr[0].lon) };
      GEO_CACHE[key] = pt;
      return pt;
    }
  } catch (e) {}
  GEO_CACHE[key] = null;
  return null;
}

function hitungJarakRantai(points, roundTrip) {
  if (!points || points.length < 2) return 0;
  const seq = roundTrip ? points.concat([points[0]]) : points;
  let total = 0;
  for (let i = 0; i < seq.length - 1; i++) {
    const d = haversineKm(seq[i].lat, seq[i].lng, seq[i + 1].lat, seq[i + 1].lng);
    if (d > 0.1) total += (d * 1.45) + 1.5;
  }
  return Math.max(2, Math.round(total));
}

async function hitungJarakOSRM(points, roundTrip) {
  if (!points || points.length < 2) return 0;
  const seq = roundTrip ? points.concat([points[0]]) : points;
  const coords = seq.map(p => p.lng.toFixed(5) + ',' + p.lat.toFixed(5)).join(';');
  try {
    const ctrl = new AbortController();
    const to = setTimeout(() => ctrl.abort(), 3500);
    const res = await fetch('https://router.project-osrm.org/route/v1/driving/' + coords + '?overview=false', { signal: ctrl.signal });
    clearTimeout(to);
    const data = await res.json();
    if (data && data.code === 'Ok' && data.routes && data.routes[0]) {
      return Math.max(1, Math.round(data.routes[0].distance / 1000));
    }
  } catch (e) {}
  return 0;
}

function rekomendasiTarifTour(tp, km, pk) {
  if (tp === 'drop') {
    const jam = Math.max(1, km / 25);
    const raw = (km * 2 * TOUR_BKM) + pk + (jam * 65000);
    return Math.max(150000, Math.ceil(raw / 25000) * 25000);
  }
  if (tp === 'half') {
    const raw = (km * TOUR_BKM) + pk + 300000;
    return Math.max(350000, Math.ceil(raw / 50000) * 50000);
  }
  const raw = (km * TOUR_BKM) + pk + 520000;
  return Math.max(550000, Math.ceil(raw / 50000) * 50000);
}

function tourEstimatorCard(r) {
  TOUR_BKM = r.energiKm > 0 ? r.energiKm : 800;
  const tamuOpts = daftarTamu().map(n => '<option value="' + esc(n) + '">').join('');
  const customRutes = getCustomRuteTour();
  const destOpts = customRutes.map(d => '<option value="' + esc(d.nama) + '">⭐ ' + d.km + ' KM · ' + rp(d.hg) + '</option>')
    .concat(DESTINASI_BALI.map(d => '<option value="' + esc(d.nama) + '">' + d.nama + '</option>')).join('');
  const startOpts = Object.keys(KOORDINAT_BALI).map(k => '<option value="' + esc(KOORDINAT_BALI[k].n) + '">').join('');

  let savedStart = '';
  try { savedStart = localStorage.getItem('lastTourStart') || 'Jimbaran'; } catch (e) { savedStart = 'Jimbaran'; }
  const startVal = TOUR_GPS ? TOUR_GPS.label : savedStart;

  return sec('🏝️ Estimator tour & trip tamu offline', 'Jarak & rekomendasi harga dihitung dari titik jemput / GPS Bli. Energi Rp' + Math.round(TOUR_BKM) + '/KM.',
   '<div class="space-y-2.5 mb-2.5">' +
     '<div>' +
       '<div class="flex justify-between items-center"><label class="lbl">🚩 Titik jemput / posisi start</label><button type="button" id="btnGpsTour" onclick="ambilGpsTour()" class="text-[10px] font-bold text-sky-700 bg-sky-50 px-2.5 py-0.5 rounded-lg border border-sky-200">📡 Lokasi GPS Saya</button></div>' +
       '<input id="tourStart" list="tourStartList" value="' + esc(startVal) + '" oninput="ubahStartTour()" placeholder="Ketik tempat jemput (mis. Jimbaran, Nusa Dua, Kuta)" class="inp mt-1 font-semibold">' +
       '<datalist id="tourStartList">' + startOpts + '</datalist>' +
     '</div>' +
     '<div>' +
       '<div class="flex justify-between items-center"><label class="lbl">📍 Destinasi / rute tujuan</label><button type="button" onclick="simpanRuteTour()" class="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-lg border border-emerald-200">💾 Simpan Rute</button></div>' +
       '<input id="tourDest" list="tourDestList" oninput="hitungRuteTour()" placeholder="Pilih atau ketik mis. GWK, Pantai Melasti" class="inp mt-1 font-semibold">' +
       '<datalist id="tourDestList">' + destOpts + '</datalist>' +
       '<p id="tourDestHint" class="text-[10px] text-slate-400 mt-1">Ketik tujuan (atau beberapa tujuan dipisah koma, mis. <i>GWK, Pantai Melasti</i>).</p>' +
     '</div>' +
   '</div>' +
   '<div class="grid grid-cols-2 gap-2">' +
     '<div><label class="lbl">Tipe trip</label><select id="tourTipe" onchange="ubahTipeTour()" class="inp mt-1"><option value="half">Half day (6 jam)</option><option value="full" selected>Full day (12 jam)</option><option value="drop">Transfer / antar</option></select></div>' +
     '<div><label class="lbl">Perkiraan jarak (KM)</label><input id="tourKm" type="number" inputmode="numeric" value="25" oninput="hitungTour()" class="inp mt-1"></div>' +
     '<div><label class="lbl">Parkir + tol + tiket (Rp)</label><input id="tourParkir" type="number" inputmode="numeric" value="20000" oninput="hitungTour()" class="inp mt-1"></div>' +
     '<div><label class="lbl">Komisi guide/agen (Rp)</label><input id="tourKomisi" type="number" inputmode="numeric" value="0" oninput="hitungTour()" class="inp mt-1"></div>' +
     '<div><label class="lbl">Harga tawaran (Rp)</label><input id="tourHarga" type="number" inputmode="numeric" value="400000" oninput="hitungTour()" class="inp mt-1"></div>' +
     '<div><label class="lbl">Nama tamu (opsional)</label><input id="tourTamu" list="tourTamuList" placeholder="Mis. Mr. John" class="inp mt-1"><datalist id="tourTamuList">' + tamuOpts + '</datalist></div>' +
   '</div>' +
   '<div id="tourResult" class="bg-slate-50 rounded-xl p-3.5 mt-3 space-y-1.5 text-xs border border-slate-100"></div>');
}

function ambilGpsTour() {
  if (!navigator.geolocation) {
    toast('Browser HP tidak mendukung GPS.', true);
    return;
  }
  const btn = $('btnGpsTour');
  if (btn) { btn.disabled = true; btn.textContent = '📡 Mencari GPS...'; }
  navigator.geolocation.getCurrentPosition(
    pos => {
      const lat = pos.coords.latitude, lng = pos.coords.longitude;
      const area = titikTerdekatBali(lat, lng);
      const label = '📡 Lokasi GPS (' + area + ')';
      TOUR_GPS = { lat:lat, lng:lng, label:label };
      if ($('tourStart')) $('tourStart').value = label;
      if (btn) { btn.disabled = false; btn.textContent = '📡 GPS Aktif ✓'; }
      toast('Lokasi GPS ditemukan di sekitar ' + area + ' ✅');
      hitungRuteTour();
    },
    err => {
      if (btn) { btn.disabled = false; btn.textContent = '📡 Lokasi GPS Saya'; }
      toast('Gagal membaca GPS: pastikan izin Lokasi aktif di HP Bli.', true);
    },
    { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
  );
}

function ubahStartTour() {
  TOUR_GPS = null;
  const btn = $('btnGpsTour');
  if (btn) btn.textContent = '📡 Lokasi GPS Saya';
  const val = ($('tourStart').value || '').trim();
  try { localStorage.setItem('lastTourStart', val); } catch (e) {}
  hitungRuteTour();
}

function ubahTipeTour() {
  hitungRuteTour(true);
}

let RUTE_SEQ = 0;
async function hitungRuteTour(keepTipe) {
  if (!$('tourDest')) return;
  const seqId = ++RUTE_SEQ;
  const rawDest = ($('tourDest').value || '').trim();
  const rawStart = ($('tourStart') ? $('tourStart').value : '').trim();
  const hint = $('tourDestHint');

  if (!rawDest) {
    if (hint) hint.innerHTML = 'Ketik tujuan (atau beberapa tujuan dipisah koma, mis. <i>GWK, Pantai Melasti</i>).';
    hitungTour();
    return;
  }

  const lowDest = rawDest.toLowerCase();

  const custom = getCustomRuteTour().find(d => d.nama.toLowerCase() === lowDest);
  if (custom) {
    if (!keepTipe) $('tourTipe').value = custom.tp || 'full';
    $('tourKm').value = custom.km;
    $('tourParkir').value = custom.pk || 0;
    $('tourHarga').value = custom.hg;
    if (hint) hint.innerHTML = '⭐ Rute tersimpan: <b>' + custom.km + ' KM</b> · Tarif <b>' + rp(custom.hg) + '</b>';
    hitungTour();
    return;
  }

  let startPt = null, startName = '';
  if (TOUR_GPS) {
    startPt = { n: TOUR_GPS.label, lat: TOUR_GPS.lat, lng: TOUR_GPS.lng };
    startName = TOUR_GPS.label;
  } else if (rawStart) {
    startPt = cariKoordinatLokal(rawStart);
    startName = startPt ? startPt.n : rawStart;
  } else {
    startPt = KOORDINAT_BALI['jimbaran'];
    startName = 'Jimbaran';
  }

  const preset = DESTINASI_BALI.find(d => d.nama.toLowerCase() === lowDest);
  let stopNames = [], tp = $('tourTipe').value, pk = 15000;

  if (preset) {
    stopNames = preset.stops.slice();
    if (!keepTipe) { tp = preset.tp; $('tourTipe').value = tp; }
    pk = preset.pk;
  } else {
    const isDrop = /bandara|airport|transfer|antar|jemput|pelabuhan|drop/i.test(lowDest);
    stopNames = rawDest.split(/[,+&/\-]+|\bke\b|\bto\b/i).map(s => s.trim()).filter(Boolean);
    if (!keepTipe) {
      tp = isDrop ? 'drop' : (stopNames.length >= 2 ? 'full' : 'half');
      $('tourTipe').value = tp;
    }
    pk = isDrop ? 15000 : (15000 + Math.max(0, stopNames.length - 1) * 5000);
  }

  const roundTrip = tp !== 'drop';

  const localStops = stopNames.map(s => cariKoordinatLokal(s)).filter(Boolean);
  if (startPt && localStops.length > 0) {
    const pts = [startPt].concat(localStops);
    const kmEst = hitungJarakRantai(pts, roundTrip);
    if (!keepTipe && !preset && tp !== 'drop') {
      tp = kmEst <= 55 ? 'half' : 'full';
      $('tourTipe').value = tp;
    }
    const hgEst = rekomendasiTarifTour(tp, kmEst, pk);
    $('tourKm').value = kmEst;
    $('tourParkir').value = pk;
    $('tourHarga').value = hgEst;
    if (hint) {
      hint.innerHTML = '📍 Rute dari <b>' + esc(startName) + '</b> (' + (roundTrip ? 'PP' : '1x jalan') + '): <b>~' + kmEst + ' KM</b> · Rekomendasi <b>' + rp(hgEst) + '</b>';
    }
    hitungTour();
  } else {
    hitungTour();
  }

  try {
    const resolvedStart = startPt || await cariKoordinatOnline(rawStart);
    const resolvedStops = [];
    for (const s of stopNames) {
      const pt = await cariKoordinatOnline(s);
      if (pt) resolvedStops.push(pt);
    }
    if (seqId !== RUTE_SEQ) return;

    if (resolvedStart && resolvedStops.length > 0) {
      const pts = [resolvedStart].concat(resolvedStops);
      const kmRoad = await hitungJarakOSRM(pts, roundTrip);
      if (seqId !== RUTE_SEQ) return;
      const finalKm = kmRoad > 0 ? kmRoad : hitungJarakRantai(pts, roundTrip);
      if (!keepTipe && !preset && tp !== 'drop') {
        tp = finalKm <= 55 ? 'half' : 'full';
        $('tourTipe').value = tp;
      }
      const finalHg = rekomendasiTarifTour(tp, finalKm, pk);
      $('tourKm').value = finalKm;
      $('tourParkir').value = pk;
      $('tourHarga').value = finalHg;
      if (hint) {
        hint.innerHTML = '🛣️ Rute jalan dari <b>' + esc(resolvedStart.n) + '</b> (' + (roundTrip ? 'PP' : '1x jalan') + '): <b>' + finalKm + ' KM</b> · Rekomendasi <b>' + rp(finalHg) + '</b>';
      }
      hitungTour();
    } else if (hint && localStops.length === 0) {
      hint.innerHTML = 'Lokasi tidak ditemukan otomatis — isi KM & harga manual lalu ketuk <b>💾 Simpan Rute</b>.';
    }
  } catch (e) {}
}

async function simpanRuteTour() {
  const nama = ($('tourDest').value || '').trim();
  if (!nama) { toast('Ketik nama destinasi / rute terlebih dahulu.', true); return; }
  const tp = $('tourTipe').value, km = +$('tourKm').value || 0, pk = +$('tourParkir').value || 0, hg = +$('tourHarga').value || 0;
  const list = getCustomRuteTour().filter(x => x.nama.toLowerCase() !== nama.toLowerCase());
  list.unshift({nama:nama, tp:tp, km:km, pk:pk, hg:hg});
  try {
    const r = await API.set({ruteTour: list});
    if (!r.ok) throw new Error(r.error);
    if (DB && DB.set) DB.set.ruteTour = list;
    toast('Rute "' + nama + '" (' + km + ' KM · ' + rp(hg) + ') tersimpan ✅');
    const dl = $('tourDestList');
    if (dl) {
      dl.innerHTML = list.map(d => '<option value="' + esc(d.nama) + '">⭐ ' + d.km + ' KM · ' + rp(d.hg) + '</option>')
        .concat(DESTINASI_BALI.map(d => '<option value="' + esc(d.nama) + '">' + d.nama + '</option>')).join('');
    }
  } catch (er) {
    toast('Gagal menyimpan rute: ' + er.message, true);
  }
}

function hitungTour() {
  if (!$('tourKm')) return;
  const tp = $('tourTipe').value, km = +$('tourKm').value || 0, pk = +$('tourParkir').value || 0, kmz = +$('tourKomisi').value || 0, hg = +$('tourHarga').value || 0;
  const jam = tp === 'half' ? 6 : tp === 'full' ? 12 : Math.max(1, Math.round(km / 25)), bs = Math.round(km * TOUR_BKM), bersih = hg - bs - pk - kmz, rate = Math.round(bersih / jam);
  const st = rate >= 45000 ? ['Sangat untung 🎉', 'bg-emerald-100 text-emerald-800'] : rate >= 30000 ? ['Harga ideal ✅', 'bg-sky-100 text-sky-800'] : rate >= 18000 ? ['Tipis, nego lagi ⚠️', 'bg-amber-100 text-amber-800'] : ['Kurang layak ❌', 'bg-rose-100 text-rose-800'];
  $('tourResult').innerHTML =
    '<div class="flex justify-between items-center"><b>Proyeksi hasil bersih</b><span class="text-[10px] font-bold px-2 py-0.5 rounded-full ' + st[1] + '">' + st[0] + '</span></div>' +
    '<div class="flex justify-between"><span>Estimasi BBM / listrik (' + km + ' KM)</span><b>' + rp(bs) + '</b></div>' +
    '<div class="flex justify-between"><span>Parkir + tol + tiket</span><b>' + rp(pk) + '</b></div>' +
    (kmz > 0 ? '<div class="flex justify-between"><span>Komisi guide / agen</span><b>' + rp(kmz) + '</b></div>' : '') +
    '<div class="flex justify-between text-emerald-700 pt-1 border-t border-slate-200/70"><span>Bersih untuk Bli</span><b class="text-sm">' + rp(bersih) + '</b></div>' +
    '<div class="flex justify-between text-[11px] text-slate-500"><span>Pendapatan per jam (' + jam + ' jam)</span><b>' + rp(rate) + '/jam</b></div>' +
    '<div class="grid grid-cols-2 gap-2 pt-2">' +
      '<button type="button" onclick="catatDariTour()" class="py-2 px-2 rounded-xl bg-emerald-600 text-white font-bold text-[11px]">✅ Deal! Catat Trip</button>' +
      '<button type="button" onclick="kirimPenawaranTour()" class="py-2 px-2 rounded-xl bg-white text-emerald-700 border border-emerald-200 font-bold text-[11px]">📲 Kirim Penawaran WA</button>' +
    '</div>';
}

function catatDariTour() {
  const start = ($('tourStart') ? $('tourStart').value : '').replace(/^📡\s*Lokasi GPS\s*\((.+)\)$/i, '$1').trim();
  const dest = ($('tourDest').value || '').trim();
  const tp = $('tourTipe').value, km = +$('tourKm').value || 0, hg = +$('tourHarga').value || 0, tm = ($('tourTamu').value || '').trim();
  const labelTp = tp === 'half' ? 'Half Day Tour' : tp === 'full' ? 'Full Day Tour' : 'Airport / Transfer';
  const ruteTxt = (start && dest) ? (start + ' → ' + dest) : (dest || labelTp);
  openModal();
  $('kategori').value = 'Pribadi';
  $('jenis').value = 'Pendapatan Tamu Offline';
  ubahJenis(true);
  $('keterangan').value = ruteTxt + (km > 0 ? ' (' + km + ' KM)' : '');
  $('tamu').value = tm;
  $('nominal').value = hg > 0 ? hg : '';
}

function kirimPenawaranTour() {
  const start = ($('tourStart') ? $('tourStart').value : '').replace(/^📡\s*Lokasi GPS\s*\((.+)\)$/i, '$1').trim();
  const dest = ($('tourDest').value || '').trim();
  const tp = $('tourTipe').value, km = +$('tourKm').value || 0, hg = +$('tourHarga').value || 0, tm = ($('tourTamu').value || '').trim();
  const labelTp = tp === 'half' ? 'Half Day Private Tour (6 Hours)' : tp === 'full' ? 'Full Day Private Tour (12 Hours)' : 'Private Airport / Hotel Transfer';
  const teks = (tm ? 'Halo ' + tm + ',\n\n' : 'Halo,\n\n') +
    'Berikut penawaran layanan Private Car & Driver di Bali:\n' +
    '• Paket: ' + labelTp + '\n' +
    (start ? '• Penjemputan: ' + start + '\n' : '') +
    (dest ? '• Rute / Destinasi: ' + dest + '\n' : '') +
    (km > 0 ? '• Estimasi Jarak: ~' + km + ' KM\n' : '') +
    '• Tarif All-In (Mobil + Driver + BBM): *' + rp(hg) + '*\n\n' +
    'Terima kasih, ditunggu konfirmasinya!';
  window.open('https://wa.me/?text=' + encodeURIComponent(teks), '_blank');
}

let SIM = {};
function simulatorCard() {
  const d = rataRata(), v = {h:SIM.h != null ? SIM.h : d.h, n:SIM.n != null ? SIM.n : d.n, p:SIM.p != null ? SIM.p : d.p};
  const f = (id, l, val) => '<div><span class="text-[10px] text-slate-500">' + l + '</span><input id="' + id + '" type="number" inputmode="numeric" value="' + val + '" oninput="simUbah()" class="inp"></div>';
  return sec('🔮 Simulator 6 bulan ke depan', 'Isian awal dari rata-rata 90 hari terakhir. Ubah untuk mencoba skenario.', '<div class="grid grid-cols-3 gap-1.5">' + f('simH','Hari narik/bln',v.h) + f('simN','Bersih/hari narik',v.n) + f('simP','Belanja pribadi/bln',v.p) + '</div><div id="simHasil" class="mt-3"></div>');
}
function simUbah() { SIM = {h:+$('simH').value || 0, n:+$('simN').value || 0, p:+$('simP').value || 0}; simulasi(); }
function simulasi() {
  if (!$('simH')) return;
  const h = +$('simH').value || 0, n = +$('simN').value || 0, p = +$('simP').value || 0, now = new Date(), J = ((DB.set && DB.set.jadwal) || []).filter(x => !lunas(x)), rows = [];
  let kum = 0, berat = {s:1e18, nama:'', cic:0};
  for (let k = 0; k < 6; k++) {
    const d = new Date(now.getFullYear(), now.getMonth() + k, 1), ym = iso(d).slice(0, 7), cic = J.filter(x => x.d.slice(0, 7) === ym).reduce((s, x) => s + x.a, 0), sisa = h * n - p - cic; kum += sisa;
    const nm = BULAN[d.getMonth()].slice(0, 3) + (d.getFullYear() !== now.getFullYear() ? ' ' + String(d.getFullYear()).slice(2) : '');
    rows.push([nm, cic, sisa, kum]); if (sisa < berat.s) berat = {s:sisa, nama:nm, cic:cic};
  }
  const akhir = J.map(x => x.d).sort().pop(), perlu = n > 0 ? Math.ceil((p + berat.cic) / n) : 0;
  $('simHasil').innerHTML = rows.map(x => '<div class="flex justify-between text-xs py-1.5 border-b border-slate-100 last:border-0"><span class="font-semibold w-14">' + x[0] + '</span><span class="text-slate-400">cicilan ' + singkat(x[1]) + '</span><span class="font-bold ' + (x[2] < 0 ? 'text-rose-600' : 'text-emerald-700') + '">' + (x[2] < 0 ? '' : '+') + rp(x[2]) + '</span><span class="text-slate-400 w-16 text-right">∑ ' + singkat(x[3]) + '</span></div>').join('') +
   '<p class="text-[11px] text-slate-500 mt-2">Bulan terberat: <b>' + berat.nama + '</b> (cicilan ' + rp(berat.cic) + '). Agar sisanya tidak minus perlu narik minimal <b>' + perlu + ' hari</b> dengan bersih ' + rp(n) + '/hari.' + (akhir ? ' Cicilan terakhir jatuh tempo ' + tgl(akhir) + ' ' + akhir.slice(0, 4) + '.' : '') + '</p><p class="text-[10px] text-slate-400 mt-1">Sisa = bersih narik − belanja pribadi − cicilan. Pendapatan lain tidak dihitung.</p>';
}

let hariPilihK = null;
function pilihHariK(k) { hariPilihK = hariPilihK === k ? null : k; render(); }
function kalenderKeluarCard(sel) {
  const i = BULAN.indexOf(sel), n = new Date(TAHUN, i + 1, 0).getDate(), off = (new Date(TAHUN, i, 1).getDay() + 6) % 7, ym = TAHUN + '-' + pad(i + 1), per = {};
  TX.filter(t => t.d.slice(0, 7) === ym && jenisTx(t) === 'keluar').forEach(t => { per[t.d] = (per[t.d] || 0) + t.n; });
  const vals = []; for (let d = 1; d <= n; d++) vals.push(per[ym + '-' + pad(d)] || 0);
  const mx = Math.max.apply(null, vals.concat([1])), tot = vals.reduce((s, x) => s + x, 0), aktif = vals.filter(x => x > 0).length, cells = [];
  for (let k = 0; k < off; k++) cells.push('<div></div>');
  vals.forEach((v, k) => {
    const key = ym + '-' + pad(k + 1), a = v > 0 ? .15 + .85 * v / mx : 0;
    cells.push('<button onclick="pilihHariK(\'' + key + '\')" class="aspect-square rounded-lg text-[11px] font-bold leading-tight ' + (hariPilihK === key ? 'ring-2 ring-rose-700 ' : '') + (a > .55 ? 'text-white' : v > 0 ? 'text-rose-900' : 'text-slate-400') + '" style="background:' + (v > 0 ? 'rgba(225,29,72,' + a.toFixed(2) + ')' : '#eef2ef') + '">' + (k + 1) + (v > 0 ? '<span class="block text-[8px] font-semibold">' + singkat(v) + '</span>' : '') + '</button>');
  });
  let top = null; vals.forEach((v, k) => { if (v > 0 && (!top || v > top.v)) top = {d:ym + '-' + pad(k + 1), v:v}; });
  let det = '';
  if (hariPilihK && hariPilihK.slice(0, 7) === ym) {
    const L = TX.filter(t => t.d === hariPilihK && jenisTx(t) === 'keluar'), op = L.filter(t => t.k === 'GrabCar' || t.k === 'GoCar').reduce((s, t) => s + t.n, 0), tt = L.reduce((s, t) => s + t.n, 0);
    det = '<div class="bg-slate-50 rounded-xl px-3 py-2 mt-3"><p class="text-xs font-bold">' + HARI[new Date(hariPilihK + 'T00:00:00').getDay()] + ', ' + tgl(hariPilihK) + ' · pengeluaran ' + rp(tt) + '</p><p class="text-[10px] text-slate-500">Operasional narik ' + rp(op) + ' · pribadi dan cicilan ' + rp(tt - op) + '</p><div class="divide-y divide-slate-100">' + (L.map(t => item(t, false)).join('') || '<p class="text-[11px] text-slate-400 py-2">Tidak ada pengeluaran.</p>') + '</div></div>';
  }
  return sec('🗓️ Kalender pengeluaran', 'Makin merah makin besar pengeluaran hari itu (narik, pribadi, dan cicilan). Ketuk tanggal untuk rincian.',
    '<div class="grid grid-cols-7 gap-1 text-center text-[10px] text-slate-400 mb-1">' + ['Sen','Sel','Rab','Kam','Jum','Sab','Min'].map(x => '<div>' + x + '</div>').join('') + '</div><div class="grid grid-cols-7 gap-1">' + cells.join('') + '</div>' +
    '<p class="text-[11px] text-slate-500 mt-3">Total ' + rp(tot) + (aktif ? ' · rata-rata ' + rp(tot / aktif) + ' per hari yang ada pengeluaran' : '') + (top ? ' · terboros ' + tgl(top.d) + ' (' + rp(top.v) + ')' : '') + '</p>' + det);
}

let hariPilih = null;
function pilihHari(k) { hariPilih = hariPilih === k ? null : k; render(); }
function kalenderCard(sel, r) {
  const i = BULAN.indexOf(sel), n = new Date(TAHUN, i + 1, 0).getDate(), off = (new Date(TAHUN, i, 1).getDay() + 6) % 7, ym = TAHUN + '-' + pad(i + 1), nets = [];
  for (let d = 1; d <= n; d++) { const h = r.hari[ym + '-' + pad(d)]; nets.push(h && h.g > 0 ? h.g - h.o : 0); }
  const mx = Math.max.apply(null, nets.concat([1])), cells = [];
  for (let k = 0; k < off; k++) cells.push('<div></div>');
  nets.forEach((v, k) => {
    const key = ym + '-' + pad(k + 1), a = v > 0 ? .18 + .82 * v / mx : 0;
    cells.push('<button onclick="pilihHari(\'' + key + '\')" class="aspect-square rounded-lg text-[11px] font-bold leading-tight ' + (hariPilih === key ? 'ring-2 ring-emerald-800 ' : '') + (a > .55 ? 'text-white' : v > 0 ? 'text-emerald-900' : 'text-slate-400') + '" style="background:' + (v > 0 ? 'rgba(5,150,105,' + a.toFixed(2) + ')' : '#eef2ef') + '">' + (k + 1) + (v > 0 ? '<span class="block text-[8px] font-semibold">' + singkat(v) + '</span>' : '') + '</button>');
  });
  let det = '';
  if (hariPilih && hariPilih.slice(0, 7) === ym) {
    const L = ALL.filter(t => t.d === hariPilih), a = hitung(L);
    det = '<div class="bg-slate-50 rounded-xl px-3 py-2 mt-3"><p class="text-xs font-bold">' + HARI[new Date(hariPilih + 'T00:00:00').getDay()] + ', ' + tgl(hariPilih) + ' · bersih ' + rp(a.net) + ' · ' + a.aktif + (a.aktif ? ' hari narik' : ' (tidak narik)') + '</p><div class="divide-y divide-slate-100">' + (L.map(t => item(t, false)).join('') || '<p class="text-[11px] text-slate-400 py-2">Tidak ada transaksi.</p>') + '</div></div>';
  }
  return sec('🗓️ Kalender hasil bersih', 'Makin hijau makin besar. Ketuk tanggal untuk rincian.',
    '<div class="grid grid-cols-7 gap-1 text-center text-[10px] text-slate-400 mb-1">' + ['Sen','Sel','Rab','Kam','Jum','Sab','Min'].map(x => '<div>' + x + '</div>').join('') + '</div><div class="grid grid-cols-7 gap-1">' + cells.join('') + '</div>' + det);
}

let TREN_MODE = 'io', TREN_BULAN = null;
function setTrenMode(m) { TREN_MODE = m; render(); }
function pilihTrenBulan(i) { TREN_BULAN = (TREN_BULAN === i) ? null : i; render(); }
function bukaBulanDariTren(i) { $('periode').value = BULAN[i]; render(); tab('beranda'); }

function tren12BulanCard() {
  const useRpc = DB && DB.rpcStats && Array.isArray(DB.rpcStats.tren_12_bulan) && Number(DB.rpcStats.tahun) === TAHUN;
  const data = BULAN.map((b, i) => {
    if (useRpc && DB.rpcStats.tren_12_bulan[i]) {
      const s = DB.rpcStats.tren_12_bulan[i];
      return {
        i:i, b:b,
        r:{ net:Number(s.net) || 0, aktif:Number(s.aktif) || 0 },
        masuk:Number(s.masuk) || 0,
        keluar:Number(s.keluar) || 0,
        perHari:Number(s.perHari) || 0,
        sisa:Number(s.sisa) || 0
      };
    }
    const r = ringkas(b);
    const masuk = r.net + r.sewa + r.lain;
    const keluar = r.pribadi + r.tagihan + r.cs;
    const perHari = r.aktif > 0 ? r.net / r.aktif : 0;
    return { i:i, b:b, r:r, masuk:masuk, keluar:keluar, perHari:perHari, sisa:r.sisa };
  });

  const aktifList = data.filter(d => d.r.aktif > 0);
  const avgHari = aktifList.length ? aktifList.reduce((s, d) => s + d.perHari, 0) / aktifList.length : 0;

  const modes = [
    ['io', 'Pemasukan vs Keluar'],
    ['hari', 'Bersih / Hari Aktif'],
    ['sisa', 'Sisa Ditabung']
  ];
  const tabsHtml = '<div class="grid grid-cols-3 gap-1 bg-slate-100 p-1 rounded-xl text-[10px] font-bold mb-3">' +
    modes.map(m => '<button type="button" onclick="setTrenMode(\'' + m[0] + '\')" class="py-1.5 px-1 rounded-lg transition-all ' + (TREN_MODE === m[0] ? 'bg-white text-emerald-800 shadow-sm' : 'text-slate-500') + '">' + m[1] + '</button>').join('') +
  '</div>';

  const W = 360, H = 96, T = 32, bw = W / 12;
  let svgInner = '', legendHtml = '';

  if (TREN_MODE === 'io') {
    const mx = Math.max.apply(null, [1].concat(data.map(d => Math.max(d.masuk, d.keluar))));
    svgInner = data.map((d, i) => {
      const cx = i * bw + bw / 2;
      const h1 = d.masuk > 0 ? Math.max(d.masuk / mx * H, 3) : 2;
      const h2 = d.keluar > 0 ? Math.max(d.keluar / mx * H, 3) : 2;
      const y1 = T + H - h1, y2 = T + H - h2;
      const topVal = Math.max(d.masuk, d.keluar), topY = Math.min(y1, y2);
      const selBg = TREN_BULAN === i ? '<rect x="' + (i * bw + 1) + '" y="2" width="' + (bw - 2) + '" height="' + (T + H + 14) + '" rx="6" fill="rgba(16,185,129,0.14)"/>' : '';
      const lbl = topVal > 0 ? '<text transform="translate(' + (cx + 3) + ' ' + (topY - 3) + ') rotate(-90)" font-size="8.5" font-weight="700" fill="#065f46">' + singkat(topVal) + '</text>' : '';
      return '<g onclick="pilihTrenBulan(' + i + ')" style="cursor:pointer">' + selBg +
        '<rect x="' + (i * bw + 4) + '" y="' + y1 + '" width="10" height="' + h1 + '" rx="2" fill="' + (d.masuk > 0 ? '#10b981' : '#e2ebe6') + '"/>' +
        '<rect x="' + (i * bw + 16) + '" y="' + y2 + '" width="10" height="' + h2 + '" rx="2" fill="' + (d.keluar > 0 ? '#f43f5e' : '#e2ebe6') + '"/>' +
        lbl + '<text x="' + cx + '" y="' + (T + H + 12) + '" font-size="9" font-weight="' + (TREN_BULAN === i ? '800' : '600') + '" text-anchor="middle" fill="#6b7c75">' + d.b.slice(0, 3) + '</text></g>';
    }).join('');
    legendHtml = '<div class="flex flex-wrap gap-3 text-[10px] text-slate-500 mt-1"><span><span class="inline-block w-2 h-2 rounded-sm bg-emerald-500 mr-1"></span>Pemasukan bersih (narik + les + lain)</span><span><span class="inline-block w-2 h-2 rounded-sm bg-rose-500 mr-1"></span>Pengeluaran (pribadi + cicilan + servis)</span></div>';
  } else if (TREN_MODE === 'hari') {
    const mx = Math.max.apply(null, [1].concat(data.map(d => d.perHari)));
    const avgY = avgHari > 0 ? (T + H - (avgHari / mx * H)) : -1;
    const avgLine = avgY > 0 ? '<line x1="2" y1="' + avgY + '" x2="' + (W - 2) + '" y2="' + avgY + '" stroke="#0ea5e9" stroke-width="1" stroke-dasharray="3,3"/>' : '';
    svgInner = avgLine + data.map((d, i) => {
      const cx = i * bw + bw / 2;
      const h = d.perHari > 0 ? Math.max(d.perHari / mx * H, 3) : 2;
      const y = T + H - h;
      const col = d.perHari <= 0 ? '#e2ebe6' : (d.perHari >= avgHari ? '#059669' : '#f59e0b');
      const selBg = TREN_BULAN === i ? '<rect x="' + (i * bw + 1) + '" y="2" width="' + (bw - 2) + '" height="' + (T + H + 14) + '" rx="6" fill="rgba(16,185,129,0.14)"/>' : '';
      const lbl = d.perHari > 0 ? '<text transform="translate(' + (cx + 3) + ' ' + (y - 3) + ') rotate(-90)" font-size="8.5" font-weight="700" fill="#065f46">' + singkat(d.perHari) + '</text>' : '';
      return '<g onclick="pilihTrenBulan(' + i + ')" style="cursor:pointer">' + selBg +
        '<rect x="' + (i * bw + 4) + '" y="' + y + '" width="' + (bw - 8) + '" height="' + h + '" rx="3" fill="' + col + '"/>' +
        lbl + '<text x="' + cx + '" y="' + (T + H + 12) + '" font-size="9" font-weight="' + (TREN_BULAN === i ? '800' : '600') + '" text-anchor="middle" fill="#6b7c75">' + d.b.slice(0, 3) + '</text></g>';
    }).join('');
    legendHtml = '<div class="flex flex-wrap gap-3 text-[10px] text-slate-500 mt-1"><span><span class="inline-block w-2 h-2 rounded-sm bg-emerald-600 mr-1"></span>High Season (≥ rata-rata ' + rp(avgHari) + '/hr)</span><span><span class="inline-block w-2 h-2 rounded-sm bg-amber-500 mr-1"></span>Di bawah rata-rata</span></div>';
  } else {
    const mxPos = Math.max.apply(null, [1].concat(data.map(d => Math.max(0, d.sisa))));
    const mxNeg = Math.max.apply(null, [1].concat(data.map(d => Math.max(0, -d.sisa))));
    const topH = H * 0.65, botH = H * 0.35, zeroY = T + topH;
    svgInner = '<line x1="2" y1="' + zeroY + '" x2="' + (W - 2) + '" y2="' + zeroY + '" stroke="#cbd5e1" stroke-width="1"/>' +
      data.map((d, i) => {
        const cx = i * bw + bw / 2, pos = d.sisa >= 0;
        const h = d.sisa === 0 ? 2 : Math.max((Math.abs(d.sisa) / (pos ? mxPos : mxNeg)) * (pos ? topH : botH), 3);
        const y = pos ? zeroY - h : zeroY;
        const col = d.sisa === 0 ? '#e2ebe6' : (pos ? '#0ea5e9' : '#f43f5e');
        const selBg = TREN_BULAN === i ? '<rect x="' + (i * bw + 1) + '" y="2" width="' + (bw - 2) + '" height="' + (T + H + 14) + '" rx="6" fill="rgba(14,165,233,0.12)"/>' : '';
        const lblY = pos ? y - 3 : Math.min(zeroY + h + 2, T + H - 2);
        const lbl = d.sisa !== 0 ? '<text transform="translate(' + (cx + 3) + ' ' + lblY + ') rotate(-90)" font-size="8.5" font-weight="700" fill="' + (pos ? '#0369a1' : '#be123c') + '">' + singkat(d.sisa) + '</text>' : '';
        return '<g onclick="pilihTrenBulan(' + i + ')" style="cursor:pointer">' + selBg +
          '<rect x="' + (i * bw + 4) + '" y="' + y + '" width="' + (bw - 8) + '" height="' + h + '" rx="3" fill="' + col + '"/>' +
          lbl + '<text x="' + cx + '" y="' + (T + H + 12) + '" font-size="9" font-weight="' + (TREN_BULAN === i ? '800' : '600') + '" text-anchor="middle" fill="#6b7c75">' + d.b.slice(0, 3) + '</text></g>';
      }).join('');
    legendHtml = '<div class="flex flex-wrap gap-3 text-[10px] text-slate-500 mt-1"><span><span class="inline-block w-2 h-2 rounded-sm bg-sky-500 mr-1"></span>Surplus ditabung (+)</span><span><span class="inline-block w-2 h-2 rounded-sm bg-rose-500 mr-1"></span>Defisit / minus (-)</span></div>';
  }

  let seasonHtml = '';
  if (aktifList.length >= 2) {
    const urut = aktifList.slice().sort((a, b) => b.perHari - a.perHari);
    const top2 = urut.slice(0, 2).map(x => '<b>' + x.b + '</b> (' + singkat(x.perHari) + '/hr)').join(' & ');
    const low2 = urut.slice(-2).reverse().map(x => '<b>' + x.b + '</b> (' + singkat(x.perHari) + '/hr)').join(' & ');
    seasonHtml = '<div class="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-3">' +
      '<div class="bg-emerald-50 rounded-xl p-2.5 text-[11px] text-emerald-900">🔥 <b>Puncak High Season:</b> ' + top2 + '</div>' +
      '<div class="bg-amber-50 rounded-xl p-2.5 text-[11px] text-amber-900">🌧️ <b>Bulan Sepi (Low Season):</b> ' + low2 + '</div>' +
    '</div>';
  } else {
    seasonHtml = '<p class="text-[11px] text-slate-400 mt-2.5">💡 Pola <b>High Season vs Low Season</b> akan otomatis terpetakan setelah minimal 2 bulan memiliki catatan narik di tahun ' + TAHUN + '.</p>';
  }

  let detHtml = '';
  if (TREN_BULAN !== null && data[TREN_BULAN]) {
    const d = data[TREN_BULAN], diffAvg = (avgHari > 0 && d.perHari > 0) ? Math.round((d.perHari - avgHari) / avgHari * 100) : 0;
    const tagMusim = d.r.aktif === 0 ? ['Tidak ada data', 'bg-slate-100 text-slate-500'] :
      diffAvg >= 10 ? ['🔥 High Season (+' + diffAvg + '%)', 'bg-emerald-100 text-emerald-800'] :
      diffAvg <= -10 ? ['🌧️ Low Season (' + diffAvg + '%)', 'bg-amber-100 text-amber-800'] :
      ['🌤️ Musim Normal', 'bg-sky-100 text-sky-800'];
    detHtml = '<div class="bg-slate-50 rounded-xl p-3 mt-3 space-y-1.5 text-xs border border-slate-100">' +
      '<div class="flex justify-between items-center gap-2"><b>📅 ' + d.b + ' ' + TAHUN + '</b><span class="text-[10px] font-bold px-2 py-0.5 rounded-full ' + tagMusim[1] + '">' + tagMusim[0] + '</span></div>' +
      '<div class="grid grid-cols-2 gap-x-4 gap-y-1 pt-1 text-[11px]">' +
        '<div class="flex justify-between"><span class="text-slate-500">Narik bersih:</span><b>' + rp(d.r.net) + '</b></div>' +
        '<div class="flex justify-between"><span class="text-slate-500">Per hari aktif:</span><b>' + (d.r.aktif ? rp(d.perHari) + ' (' + d.r.aktif + ' hr)' : '-') + '</b></div>' +
        '<div class="flex justify-between"><span class="text-slate-500">Total masuk:</span><b class="text-emerald-700">' + rp(d.masuk) + '</b></div>' +
        '<div class="flex justify-between"><span class="text-slate-500">Total keluar:</span><b class="text-rose-600">' + rp(d.keluar) + '</b></div>' +
      '</div>' +
      '<div class="flex justify-between items-center pt-1.5 border-t border-slate-200/70">' +
        '<span>Sisa ditabung: <b class="' + (d.sisa < 0 ? 'text-rose-600' : 'text-emerald-700') + '">' + rp(d.sisa) + '</b></span>' +
        '<button type="button" onclick="bukaBulanDariTren(' + d.i + ')" class="text-[11px] font-bold text-emerald-700 underline">Buka rincian →</button>' +
      '</div></div>';
  }

  return sec(
    '📈 Tren 12 bulan · ' + TAHUN,
    'Pemetaan High Season vs Low Season. Ketuk nama bulan pada grafik untuk rincian.',
    tabsHtml + '<svg viewBox="0 0 ' + W + ' ' + (T + H + 16) + '" class="w-full">' + svgInner + '</svg>' + legendHtml + seasonHtml + detHtml,
    'lg:col-span-2'
  );
}

function tujuanCard(r) {
  const now = new Date(), batas = iso(new Date(Date.now() - 90 * 864e5));
  const aktif = new Set(ALL.filter(t => t.d >= batas && t.j === 'Pendapatan Kotor').map(t => t.d)).size / 3 || 15;
  const daftar = getGoalList().concat([{n:'Dana Cicilan', t:cicilanBulanDepan(), d:iso(new Date(now.getFullYear(), now.getMonth() + 1, 0)), isCicilan:true}]);
  return sec('🏦 Tujuan tabungan', 'Kelola daftar & target di ⚙️ Pengaturan · Catat lewat + Setor', daftar.map(itemG => {
    const n = itemG.n, dc = !!itemG.isCicilan, t = dc ? itemG.t : (+itemG.t || 0), got = dana(n), sisa = Math.max(0, t - got), pct = t ? Math.min(100, Math.max(0, got / t * 100)) : 0;
    let saran = t ? (sisa > 0 ? 'Kurang ' + rp(sisa) : 'Tercapai 🎉') : (dc ? 'Tidak ada cicilan bulan depan' : 'Atur target di ⚙️ Pengaturan');
    if (t && sisa > 0 && itemG.d) {
      const bln = Math.max(0, (new Date(itemG.d + 'T00:00:00') - now) / 2592e6), kali = Math.max(1, Math.round(bln * aktif));
      saran += ' · saran setor ' + rp(sisa / kali) + ' tiap hari narik (~' + kali + 'x narik sampai ' + tgl(itemG.d) + ' ' + itemG.d.slice(0, 4) + ')';
    }
    return '<div class="mb-4 last:mb-0"><div class="flex justify-between items-center text-xs"><b>' + esc(n) + (dc ? ' <span class="text-[10px] text-slate-400 font-medium">(untuk cicilan ' + BULAN[(now.getMonth() + 1) % 12] + ')</span>' : '') + '</b><span class="font-bold">' + rp(got) + (t ? ' <span class="text-slate-400 font-medium">/ ' + rp(t) + '</span>' : '') + '</span></div>' +
    '<div class="h-2 bg-slate-100 rounded-full mt-1.5"><div class="h-full bg-sky-500 rounded-full" style="width:' + pct + '%"></div></div>' +
    '<div class="flex justify-between items-center mt-1"><span class="text-[11px] text-slate-500">' + saran + '</span><button onclick="setor(\'' + esc(n).replace(/'/g, "\\'") + '\')" class="px-2.5 py-1 rounded-lg bg-sky-50 text-sky-700 border border-sky-100 text-[11px] font-bold shrink-0 ml-2">+ Setor</button></div></div>';
  }).join(''));
}

function setor(n) { openModal(); $('kategori').value = 'Tabungan'; isiOpsiTabungan(); $('jenis').value = 'Setor ' + n; ubahJenis(true); }

// ===== SINKRONISASI DATA, CACHE INSTAN & TAHUN =====
const CACHE_KEY = 'dash_cache_v1';

function terapkanData(res) {
  DB = res;
  TARGET_MANUAL = (res.set && res.set.target) || 0;
  RR = null;
  ALL = (res.tx || []).sort((a, b) => b.d.localeCompare(a.d) || String(b.row).localeCompare(String(a.row), undefined, {numeric:true}));
  $('auth').classList.add('hidden');
  pasangTahun();
}

function simpanCacheLokal(res) {
  if (!USER || !USER.id || !res || !res.ok) return;
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify({ uid: USER.id, ts: Date.now(), db: res }));
  } catch (e) {}
}

function muatCacheLokal(uid) {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && (!uid || parsed.uid === uid) && parsed.db && parsed.db.ok) return parsed.db;
  } catch (e) {}
  return null;
}

async function loadData(silent) {
  if (!silent && !DB) $('net').textContent = 'Menyinkronkan...';
  try {
    const res = await Promise.race([API.load(), new Promise((_, no) => setTimeout(() => no(new Error('Koneksi lambat. Periksa internet Anda lalu tekan Refresh.')), 25000))]);
    if (!res || !res.ok) throw new Error(res ? res.error : 'Respons kosong');
    terapkanData(res);
    simpanCacheLokal(res);
    $('toast').classList.add('hidden');
    if (res.warnSet) toast('Masuk berhasil! Jalankan SQL tabel user_settings agar Pengaturan bisa disimpan.', true, true);
  } catch (e) {
    if (!DB) {
      $('net').textContent = 'Gagal memuat';
      $('auth').classList.remove('hidden');
      setAuthMsg(e.message, false);
    }
    toast(e.message, true, true);
  }
}

function pasangTahun() {
  const ys = Array.from(new Set(ALL.map(t => t.d.slice(0, 4)).concat([String(new Date().getFullYear())]))).sort().reverse();
  if (ys.indexOf(String(TAHUN)) < 0) TAHUN = +ys[0];
  $('tahun').innerHTML = ys.map(y => '<option' + (+y === TAHUN ? ' selected' : '') + '>' + y + '</option>').join('');
  TX = ALL.filter(t => +t.d.slice(0, 4) === TAHUN); render(); renderTimer(); renderHariIni();
}

async function gantiTahun() {
  TAHUN = +$('tahun').value;
  TX = ALL.filter(t => +t.d.slice(0, 4) === TAHUN);
  if (DB) {
    const st = await API.loadStats(TAHUN);
    if (st) DB.rpcStats = st;
  }
  render();
}

// ===== MODAL TRANSAKSI & PENGATURAN =====
function openModal(row, salin) {
  isiOpsiTabungan();
  editRow = (row !== undefined && row !== null && !salin) ? row : null;
  const t = (row !== undefined && row !== null) ? ALL.find(x => String(x.row) === String(row)) : null;
  $('mJudul').textContent = t ? (salin ? 'Salin transaksi' : 'Edit transaksi') : 'Catat transaksi baru';
  $('tanggal').value = (t && !salin) ? t.d : new Date().toLocaleDateString('en-CA');
  if (t) {
    $('kategori').value = t.k;
    const sel = $('jenis');
    if (!Array.from(sel.options).some(o => o.value === t.j)) {
      const opt = document.createElement('option'); opt.value = t.j; opt.textContent = t.j; sel.appendChild(opt);
    }
    sel.value = t.j;
    $('keterangan').value = ketBersih(t); $('nominal').value = t.n;
    setMetodeModal(walletDari(t));
  } else {
    setMetodeModal(metodeDefault($('kategori').value, $('jenis').value, ''));
  }
  $('tamu').value = t ? tamuDari(t) : ''; $('tamuList').innerHTML = daftarTamu().map(n => '<option value="' + esc(n) + '">').join('');
  ubahJenis(!t); $('energiPilih').value = ''; $('energiQty').value = '';
  if (t) { const e = energiDari(t); if (e.tipe) $('energiPilih').value = e.tipe; if (e.qty) $('energiQty').value = e.qty; }
  $('modal').classList.remove('hidden'); $('modal').classList.add('flex');
}

function closeModal() { editRow = null; $('modal').classList.add('hidden'); $('modal').classList.remove('flex'); }

async function simpan(e) {
  e.preventDefault(); const b = $('btnSimpan'); b.disabled = true; b.textContent = 'Menyimpan...';
  const jVal = $('jenis').value;
  const noMet = (jVal === 'Jarak (KM)' || jVal === 'Jam On-Bid' || jVal === 'Tarik Tunai ATM' || jVal === 'Setor Tunai ke Bank' || jVal === 'Transfer Dompet');
  const metVal = noMet ? '' : ($('metodeVal') ? $('metodeVal').value : walletPrimaryId());
  const f = {
    tanggal:$('tanggal').value,
    kategori:$('kategori').value,
    jenis:jVal,
    keterangan:gabungKet($('keterangan').value, $('tamu').value, $('energiBox').classList.contains('hidden') ? '' : $('energiPilih').value, $('energiBox').classList.contains('hidden') ? 0 : $('energiQty').value, jVal, metVal),
    nominal:$('nominal').value
  };
  try {
    const t = (editRow !== null) ? ALL.find(x => String(x.row) === String(editRow)) : null;
    const r = t ? await API.edit(editRow, {j:t.j, n:t.n}, f) : await API.add(f);
    if (!r.ok) throw new Error(r.error);
    toast(t ? 'Perubahan tersimpan ✅' : 'Tersimpan ✅'); closeModal();
    $('keterangan').value = ''; $('nominal').value = ''; $('tamu').value = ''; $('energiQty').value = '';
    loadData(true);
  } catch (er) { toast('Gagal menyimpan: ' + er.message, true); }
  b.disabled = false; b.textContent = 'Simpan transaksi';
}

async function hapus(row, btn) {
  if (String(armed) !== String(row)) { armed = row; btn.textContent = '⚠️ Tekan lagi'; setTimeout(() => { if (String(armed) === String(row)) { armed = null; btn.textContent = '🗑️ Hapus'; } }, 3000); return; }
  armed = null; btn.textContent = 'Menghapus...'; const t = ALL.find(x => String(x.row) === String(row));
  try { const r = await API.del(row, t.j, t.n); if (!r.ok) throw new Error(r.error); toast('Terhapus'); loadData(true); }
  catch (er) { toast('Gagal menghapus: ' + er.message, true); }
}

let editGoals = [];
function renderGoalsEditor() {
  $('setGoals').innerHTML = editGoals.length ? editGoals.map((g, i) =>
    '<div class="bg-slate-50 p-2.5 rounded-xl border border-slate-100 space-y-1.5">' +
      '<div class="flex gap-1.5 items-center">' +
        '<input type="text" placeholder="Nama tabungan (mis. Beli HP)" value="' + esc(g.n) + '" oninput="editGoals[' + i + '].n=this.value" class="inp !p-2 !bg-white font-semibold">' +
        '<button type="button" onclick="hapusGoalRow(' + i + ')" class="px-2.5 py-2 rounded-lg bg-rose-50 text-rose-600 text-xs font-bold shrink-0" title="Hapus">🗑️</button>' +
      '</div>' +
      '<div class="grid grid-cols-2 gap-1.5">' +
        '<input type="number" inputmode="numeric" placeholder="Target (Rp)" value="' + (g.t || '') + '" oninput="editGoals[' + i + '].t=+this.value||0" class="inp !p-2 !bg-white">' +
        '<input type="date" value="' + (g.d || '') + '" oninput="editGoals[' + i + '].d=this.value" class="inp !p-2 !bg-white">' +
      '</div>' +
    '</div>'
  ).join('') : '<p class="text-[11px] text-slate-400">Belum ada tujuan tabungan. Ketuk <b>+ Tambah</b> di atas.</p>';
}
function tambahGoalRow() { editGoals.push({n:'', t:0, d:'', orig:''}); renderGoalsEditor(); }
function hapusGoalRow(i) { editGoals.splice(i, 1); renderGoalsEditor(); }

function bukaSet() {
  const s = (DB && DB.set) || {bills:[], budgets:{}, energi:{}};
  $('setNama').value = s.nama || 'Bli Gede';
  $('setEmail').value = s.email || (USER && USER.email) || '';
  $('setJadwal').value = (s.jadwal || []).filter(x => !lunas(x)).map(x => x.n + ' ' + x.d.slice(8) + '/' + x.d.slice(5, 7) + '/' + x.d.slice(0, 4) + ' ' + x.a).join('\n');
  editGoals = getGoalList().map(x => ({n:x.n, t:+x.t || 0, d:x.d || '', orig:x.n}));
  renderGoalsEditor();
  $('setBud').innerHTML = BJ.map((j, i) => '<div><span class="text-[10px] text-slate-500">' + j + '</span><input id="bj' + i + '" type="number" class="inp" value="' + ((s.budgets || {})[j] || '') + '"></div>').join('');
  const e = s.energi || {};
  $('setEnergi').innerHTML = BBM.concat(CHG).map((j, i) => '<div><span class="text-[10px] text-slate-500">' + j + '</span><input id="se' + i + '" type="number" class="inp" placeholder="Rp" value="' + (e[j] || '') + '"></div>').join('');
  $('setTarget').value = s.target || ''; $('modalSet').classList.remove('hidden'); $('modalSet').classList.add('flex');
}
function tutupSet() { $('modalSet').classList.add('hidden'); $('modalSet').classList.remove('flex'); }

async function simpanSet() {
  const btn = $('btnSimpanSet'); btn.disabled = true; btn.textContent = 'Menyimpan...';
  const bills = [], budgets = {}, energi = {};
  BJ.forEach((j, i) => { const v = +$('bj' + i).value; if (v > 0) budgets[j] = v; });
  BBM.concat(CHG).forEach((j, i) => { const v = +$('se' + i).value; if (v > 0) energi[j] = v; });

  const cleanGoals = [], renames = [];
  editGoals.forEach(g => {
    const nama = String(g.n || '').trim();
    if (!nama) return;
    cleanGoals.push({n:nama, t:Math.max(0, +g.t || 0), d:/^\d{4}-\d{2}-\d{2}$/.test(g.d) ? g.d : ''});
    if (g.orig && g.orig !== nama) renames.push({old:g.orig, neu:nama});
  });

  const J = parseJadwal();
  try {
    for (const rn of renames) {
      await sb.from('transactions').update({jenis:'Setor ' + rn.neu}).eq('user_id', USER.id).eq('jenis', 'Setor ' + rn.old);
      await sb.from('transactions').update({jenis:'Tarik ' + rn.neu}).eq('user_id', USER.id).eq('jenis', 'Tarik ' + rn.old);
    }
    const r = await API.set({
      nama:$('setNama').value.trim() || 'Bli Gede',
      email:$('setEmail').value.trim(),
      bills:bills,
      budgets:budgets,
      goals:{list:cleanGoals},
      energi:energi,
      jadwal:J.list,
      target:+$('setTarget').value || 0
    });
    if (!r.ok) throw new Error(r.error);
    toast(J.salah ? 'Tersimpan, ' + J.salah + ' baris jadwal diabaikan (format salah)' : 'Pengaturan tersimpan ✅', !!J.salah);
    tutupSet(); loadData(true);
  } catch (er) { toast('Gagal: ' + er.message, true); }
  btn.disabled = false; btn.textContent = 'Simpan pengaturan';
}

async function tesKirimEmail() {
  const email = ($('setEmail').value || '').trim();
  if (!email || email.indexOf('@') < 0) {
    toast('Isi alamat email yang valid terlebih dahulu.', true);
    return;
  }
  const btn = $('btnTesEmail');
  btn.disabled = true;
  btn.textContent = 'Mengirim...';
  try {
    await API.set({ email: email });
    if (DB && DB.set) DB.set.email = email;

    const uidParam = (USER && USER.id) ? '&uid=' + encodeURIComponent(USER.id) : '';
    const res = await fetch('/api/laporan-bulanan?tes=1' + uidParam);
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.ok) {
      throw new Error(data.error || ('Server error HTTP ' + res.status));
    }
    if (data.emailTerkirim === 0) {
      throw new Error(data.detail || 'Email tidak terkirim. Pastikan alamat email sesuai konfigurasi pengirim.');
    }
    toast('Laporan ' + data.periode + ' terkirim ke ' + email + ' ✅ (Cek Inbox / Spam)', false, true);
  } catch (er) {
    toast('Gagal kirim email: ' + er.message, true, true);
  }
  btn.disabled = false;
  btn.textContent = 'Tes Kirim';
}

// ===== EKSPOR CSV, CETAK REKAP & WHATSAPP =====
function unduhCSV() {
  const q = s => '"' + String(s).replace(/"/g, '""') + '"';
  const baris = ['tanggal,kategori,jenis,keterangan,nominal'].concat(ALL.map(t => [t.d, q(t.k), q(t.j), q(t.ket), t.n].join(',')));
  const blob = new Blob(['\ufeff' + baris.join('\n')], {type:'text/csv;charset=utf-8;'});
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'cadangan-operasional-' + iso(new Date()).replace(/-/g, '') + '.csv'; a.click();
  toast('Cadangan CSV diunduh ✅');
}

function cetakRekap() {
  const tot = [0, 0, 0, 0, 0], rows = [];
  BULAN.forEach(b => {
    const a = ringkas(b), v = [a.g, a.net, a.sewa + a.lain, a.pribadi + a.tagihan + a.cs, a.sisa];
    if (v.some(x => x !== 0)) { rows.push([b].concat(v)); v.forEach((x, k) => tot[k] += x); }
  });
  if (!rows.length) { toast('Belum ada data di tahun ' + TAHUN, true); return; }
  const td = (x, bold) => '<td style="padding:8px;border-bottom:1px solid #e5e7eb;text-align:right;' + (bold ? 'font-weight:bold;' : '') + '">' + rp(x) + '</td>';
  const w = window.open('', '_blank');
  w.document.write('<html><head><title>Rekap ' + TAHUN + '</title></head><body style="font-family:Arial,sans-serif;padding:20px"><h2 style="color:#047857">Rekap Keuangan Tahun ' + TAHUN + '</h2><table style="width:100%;border-collapse:collapse;font-size:12px"><tr style="background:#ecfdf5"><th style="padding:8px;text-align:left">Bulan</th><th style="text-align:right;padding:8px">Pendapatan kotor</th><th style="text-align:right;padding:8px">Hasil narik bersih</th><th style="text-align:right;padding:8px">Pendapatan lain</th><th style="text-align:right;padding:8px">Pengeluaran lain</th><th style="text-align:right;padding:8px">Sisa</th></tr>' +
    rows.map(r => '<tr><td style="padding:8px;border-bottom:1px solid #e5e7eb">' + r[0] + '</td>' + r.slice(1).map(x => td(x)).join('') + '</tr>').join('') +
    '<tr><td style="padding:8px;font-weight:bold">TOTAL</td>' + tot.map(x => td(x, true)).join('') + '</tr></table><script>window.print()<\/script></body></html>');
  w.document.close();
}

function kirimWA() {
  if (!DB) return; const sel = $('periode').value, r = ringkas(sel);
  const m = hitungMultiDompet(ALL, true);
  const dompetTxt = m.items.map(w => walletIcon(w.tipe) + ' ' + w.n + ': ' + rp(w.saldo)).join(' | ');
  const teks = '*📊 REKAP OPERASIONAL (' + (sel === 'ANNUAL' ? 'TAHUN ' + TAHUN : sel.toUpperCase()) + ')*\n------------------------------------\n' +
  '💰 Hasil Narik Bersih: ' + rp(r.net) + '\n⛽ Total Bensin/Listrik: ' + rp(r.bensin + r.charging) + '\n🚗 Total Jarak: ' + kmFmt(r.km) + '\n⏱️ Jam On-Bid: ' + jamFmt(r.jam) +
  '\n⚡ Bersih/Jam: ' + rp(r.rateJam) + '\n💼 Sewa Les: ' + rp(r.sewa) + '\n🛒 Belanja Pribadi: ' + rp(r.pribadi + r.tagihan) + '\n🏦 Sisa Ditabung: ' + rp(r.sisa) +
  '\n👛 ' + dompetTxt + '\n------------------------------------\n_Dicatat via Web App Operasional_';
  window.open('https://wa.me/?text=' + encodeURIComponent(teks), '_blank');
}

// ===== BOOTSTRAP INSTAN (0ms CACHE RENDER UNTUK SPEED INSIGHTS) =====
$('periode').innerHTML = '<option value="ANNUAL">Total 1 Tahun</option>' + BULAN.map(b => '<option>' + b + '</option>').join('');
$('periode').value = BULAN[new Date().getMonth()];
initDarkMode();

// Render langsung dari cache lokal SEBELUM menunggu jaringan Supabase (hilangkan CLS & percepat LCP)
const _earlyCache = muatCacheLokal(null);
if (_earlyCache) {
  terapkanData(_earlyCache);
}

if ('serviceWorker' in navigator) { navigator.serviceWorker.register('sw.js').catch(() => {}); }
;(async () => {
  const cfg = cekConfig();
  if (!cfg.ok) { $('auth').classList.remove('hidden'); setAuthMsg(cfg.msg, false); toast(cfg.msg, true, true); return; }
  const client = initSupabase();
  if (client) {
    const {data:{session}} = await client.auth.getSession();
    if (session) {
      USER = session.user;
      const cached = muatCacheLokal(USER.id);
      if (cached) {
        if (!DB) terapkanData(cached);
        loadData(true); // Sinkronkan data terbaru diam-diam di latar belakang
      } else {
        loadData(false);
      }
    } else {
      try { localStorage.removeItem(CACHE_KEY); } catch (e) {}
      DB = null;
      $('auth').classList.remove('hidden');
    }
  }
})();