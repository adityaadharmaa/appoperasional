// ===== DROPDOWN & PILIHAN DOMPET PADA MODAL =====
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
let DOMPET_SCOPE = 'all';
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
    loadData(true, true);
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

// ============================================================================
// EXTENSION: Kunci Saldo Aktif ke Hasil RPC agar Tidak Minus saat Pindah Bulan
// ============================================================================
(function () {
  function dedupeTransactionsArray(list) {
    if (!Array.isArray(list)) return [];
    const seen = new Map();
    for (const item of list) {
      if (item && item.id != null) {
        seen.set(item.id, item);
      }
    }
    return Array.from(seen.values());
  }

  // Deduplikasi otomatis setiap kali daftar transaksi global dibaca/dirender
  const originalRenderDompet =
    typeof window.renderDompet === 'function' ? window.renderDompet : null;

  if (originalRenderDompet) {
    window.renderDompet = async function (...args) {
      if (Array.isArray(window.transactions)) {
        window.transactions = dedupeTransactionsArray(window.transactions);
      }
      if (Array.isArray(window.allTransactions)) {
        window.allTransactions = dedupeTransactionsArray(window.allTransactions);
      }

      if (typeof window.fetchWalletBalancesRPC === 'function') {
        try {
          const rpcWallets = await window.fetchWalletBalancesRPC();
          if (Array.isArray(rpcWallets) && rpcWallets.length > 0 && window.userSettings) {
            window.userSettings.wallets = rpcWallets.map((w) => ({
              id: w.id,
              n: w.n,
              tipe: w.tipe,
              awal: w.awal,
            }));
          }
        } catch (err) {
          console.warn('[Dompet] Fallback ke perhitungan lokal:', err);
        }
      }

      return originalRenderDompet.apply(this, args);
    };
  }
})();
