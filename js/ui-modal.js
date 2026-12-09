// ===== GUARD DOM HELPER =====
window.$ = window.$ || (id => document.getElementById(id));

// ===== SINKRONISASI DATA PER BULAN, PREFETCH, CACHE & NAVIGASI WAKTU =====
const CACHE_KEY = 'dash_cache_v2';
let PERIODE_SEQ = 0;
let PREFETCH_TIMER = null;

function setPeriodeLoading(isLoading) {
  const scopeAll = (typeof DOMPET_SCOPE !== 'undefined' && DOMPET_SCOPE === 'all');
  const targets = ['summaryBox', 'riwayatBox', 'analisisBox', 'cicilanBox'];
  if (!scopeAll) {
    targets.push('dompetBox', 'dompetTabBox');
  }
  targets.forEach(id => {
    const el = $(id);
    if (!el) return;
    el.style.transition = 'opacity 150ms ease';
    el.style.opacity = isLoading ? '0.5' : '1';
    el.style.pointerEvents = isLoading ? 'none' : '';
  });
}

function jadwalkanPrefetchTetangga(tahun, sel) {
  if (PREFETCH_TIMER) clearTimeout(PREFETCH_TIMER);
  PREFETCH_TIMER = setTimeout(async () => {
    if (!DB || !USER || typeof API.prefetchPeriod !== 'function') return;
    const y = Number(tahun) || TAHUN;
    const kandidat = [];

    if (sel === 'ANNUAL') {
      const curBln = BULAN[new Date().getMonth()];
      kandidat.push({ y: y, b: curBln });
    } else {
      const idx = BULAN.indexOf(sel);
      if (idx > 0) {
        kandidat.push({ y: y, b: BULAN[idx - 1] });
      } else if (idx === 0) {
        kandidat.push({ y: y - 1, b: 'Desember' });
      }
      const now = new Date();
      kandidat.push({ y: now.getFullYear(), b: BULAN[now.getMonth()] });
    }

    for (const item of kandidat) {
      await API.prefetchPeriod(item.y, item.b);
    }
    simpanCacheLokal(DB);
  }, 150);
}

function terapkanData(res) {
  DB = res;
  TARGET_MANUAL = (res.set && res.set.target) || 0;
  RR = null;
  if (Array.isArray(res.rpcWallets) && typeof normalisasiWalletRPC === 'function') {
    const parsed = normalisasiWalletRPC(res.rpcWallets);
    if (parsed) WALLET_RPC_CACHE = parsed;
  } else if (typeof muatSaldoDompetRPC === 'function') {
    muatSaldoDompetRPC(true);
  }
  if (Array.isArray(res.tx)) {
    res.tx.forEach(t => { TX_STORE[String(t.row)] = t; });
  }
  syncAllFromStore();
  if ($('auth')) $('auth').classList.add('hidden');
  pasangTahun();

  const curSel = $('periode') ? $('periode').value : BULAN[new Date().getMonth()];
  jadwalkanPrefetchTetangga(TAHUN, curSel);
}

function simpanCacheLokal(res) {
  if (!USER || !USER.id || !res || !res.ok) return;
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify({
      uid: USER.id,
      ts: Date.now(),
      db: Object.assign({}, res, { tx: ALL })
    }));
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

async function loadData(silent, forceReset) {
  if (!silent && !DB && $('net')) $('net').textContent = 'Menyinkronkan...';
  try {
    const sel = $('periode') ? $('periode').value : BULAN[new Date().getMonth()];
    const res = await Promise.race([
      API.load(sel, !!forceReset),
      new Promise((_, no) => setTimeout(() => no(new Error('Koneksi lambat. Periksa internet Anda lalu tekan Refresh.')), 25000))
    ]);
    if (!res || !res.ok) throw new Error(res ? res.error : 'Respons kosong');
    terapkanData(res);
    simpanCacheLokal(res);
    if ($('toast')) $('toast').classList.add('hidden');
    if (res.warnSet) toast('Masuk berhasil! Jalankan SQL tabel user_settings agar Pengaturan bisa disimpan.', true, true);
  } catch (e) {
    if (!DB) {
      if ($('net')) $('net').textContent = 'Gagal memuat';
      if ($('auth')) $('auth').classList.remove('hidden');
      setAuthMsg(e.message, false);
    }
    toast(e.message, true, true);
  }
}

function pasangTahun() {
  const rpcYears = (DB && DB.rpcStats && Array.isArray(DB.rpcStats.years)) ? DB.rpcStats.years.map(String) : [];
  const txYears = ALL.map(t => t.d.slice(0, 4));
  const curY = String(new Date().getFullYear());
  const ys = Array.from(new Set(rpcYears.concat(txYears).concat([curY]))).sort().reverse();
  if (ys.indexOf(String(TAHUN)) < 0) TAHUN = +ys[0];
  if ($('tahun')) $('tahun').innerHTML = ys.map(y => '<option' + (+y === TAHUN ? ' selected' : '') + '>' + y + '</option>').join('');
  TX = ALL.filter(t => +t.d.slice(0, 4) === TAHUN);
  render();
  renderTimer();
  renderHariIni();
}

async function gantiTahun() {
  const seq = ++PERIODE_SEQ;
  TAHUN = +$('tahun').value;
  const sel = $('periode').value;
  const sudahAda = typeof API.isPeriodCached === 'function' ? API.isPeriodCached(TAHUN, sel) : false;

  if (DB) {
    if (!sudahAda) setPeriodeLoading(true);
    try {
      const [st] = await Promise.all([
        API.loadStats(TAHUN),
        API.ensurePeriod(TAHUN, sel, false)
      ]);
      if (seq !== PERIODE_SEQ) return;
      if (st) DB.rpcStats = st;
      simpanCacheLokal(DB);
    } catch (e) {
      if (seq === PERIODE_SEQ) toast('Gagal memuat tahun ' + TAHUN + ': ' + e.message, true);
    } finally {
      if (seq === PERIODE_SEQ) setPeriodeLoading(false);
    }
  }
  if (seq !== PERIODE_SEQ) return;
  TX = ALL.filter(t => +t.d.slice(0, 4) === TAHUN);
  render();
  jadwalkanPrefetchTetangga(TAHUN, sel);
}

async function gantiPeriode() {
  const seq = ++PERIODE_SEQ;
  const sel = $('periode').value;
  const sudahAda = typeof API.isPeriodCached === 'function' ? API.isPeriodCached(TAHUN, sel) : false;

  if (sudahAda || !DB) {
    render();
    jadwalkanPrefetchTetangga(TAHUN, sel);
    return;
  }

  setPeriodeLoading(true);
  try {
    await API.ensurePeriod(TAHUN, sel, false);
    if (seq !== PERIODE_SEQ) return;
    simpanCacheLokal(DB);
  } catch (e) {
    if (seq === PERIODE_SEQ) toast('Gagal memuat periode: ' + e.message, true);
  } finally {
    if (seq === PERIODE_SEQ) setPeriodeLoading(false);
  }
  if (seq !== PERIODE_SEQ) return;
  render();
  jadwalkanPrefetchTetangga(TAHUN, sel);
}

// ===== MODAL TRANSAKSI =====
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

function hitungQtyOtomatis() {
  if ($('energiBox').classList.contains('hidden')) return;
  const nom = +$('nominal').value, tipe = $('energiPilih').value;
  if (!tipe) return;
  const hrg = (DB && DB.set && DB.set.energi && DB.set.energi[tipe]) ? DB.set.energi[tipe] : 0;
  if (nom > 0 && hrg > 0) {
    $('energiQty').value = Math.round((nom / hrg) * 100) / 100;
  }
}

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
    tanggal: $('tanggal').value,
    kategori: $('kategori').value,
    jenis: jVal,
    keterangan: gabungKet($('keterangan').value, $('tamu').value, $('energiBox').classList.contains('hidden') ? '' : $('energiPilih').value, $('energiBox').classList.contains('hidden') ? 0 : $('energiQty').value, jVal, metVal),
    nominal: $('nominal').value
  };
  try {
    const t = (editRow !== null) ? ALL.find(x => String(x.row) === String(editRow)) : null;
    const r = t ? await API.edit(editRow, { j: t.j, n: t.n }, f) : await API.add(f);
    if (!r.ok) throw new Error(r.error);
    toast(t ? 'Perubahan tersimpan ✅' : 'Tersimpan ✅'); closeModal();
    $('keterangan').value = ''; $('nominal').value = ''; $('tamu').value = ''; $('energiQty').value = '';
    loadData(true, true);
  } catch (er) { toast('Gagal menyimpan: ' + er.message, true); }
  b.disabled = false; b.textContent = 'Simpan transaksi';
}

async function hapus(row, btn) {
  if (String(armed) !== String(row)) { armed = row; btn.textContent = '⚠️ Tekan lagi'; setTimeout(() => { if (String(armed) === String(row)) { armed = null; btn.textContent = '🗑️ Hapus'; } }, 3000); return; }
  armed = null; btn.textContent = 'Menghapus...'; const t = ALL.find(x => String(x.row) === String(row));
  try { const r = await API.del(row, t.j, t.n); if (!r.ok) throw new Error(r.error); toast('Terhapus'); loadData(true, true); }
  catch (er) { toast('Gagal menghapus: ' + er.message, true); }
}

// ===== MODAL PENGATURAN =====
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
function tambahGoalRow() { editGoals.push({ n: '', t: 0, d: '', orig: '' }); renderGoalsEditor(); }
function hapusGoalRow(i) { editGoals.splice(i, 1); renderGoalsEditor(); }

function pastikanInputLibur() {
  if ($('setLibur') || !$('setTarget')) return;
  const wrap = document.createElement('div');
  wrap.className = 'mt-2';
  wrap.innerHTML =
    '<label class="lbl block mb-1">🏖️ Rencana hari libur / bulan</label>' +
    '<input id="setLibur" type="number" min="0" max="28" inputmode="numeric" class="inp" placeholder="0 (contoh: 4 hari)">' +
    '<p class="text-[10px] text-slate-400 mt-0.5">Target harian otomatis dibagi ke sisa hari kerja efektif setelah dikurangi jatah libur.</p>';
  const targetParent = $('setTarget').parentElement;
  if (targetParent && targetParent.parentElement) {
    targetParent.parentElement.insertBefore(wrap, targetParent.nextSibling);
  }
}

function bukaSet() {
  const s = (DB && DB.set) || { bills: [], budgets: {}, energi: {}, libur: 0 };
  pastikanInputLibur();
  $('setNama').value = s.nama || 'Bli Gede';
  $('setEmail').value = s.email || (USER && USER.email) || '';
  $('setJadwal').value = (s.jadwal || []).filter(x => !lunas(x)).map(x => x.n + ' ' + x.d.slice(8) + '/' + x.d.slice(5, 7) + '/' + x.d.slice(0, 4) + ' ' + x.a).join('\n');
  editGoals = getGoalList().map(x => ({ n: x.n, t: +x.t || 0, d: x.d || '', orig: x.n }));
  renderGoalsEditor();
  $('setBud').innerHTML = BJ.map((j, i) => '<div><span class="text-[10px] text-slate-500">' + j + '</span><input id="bj' + i + '" type="number" class="inp" value="' + ((s.budgets || {})[j] || '') + '"></div>').join('');
  const e = s.energi || {};
  $('setEnergi').innerHTML = BBM.concat(CHG).map((j, i) => '<div><span class="text-[10px] text-slate-500">' + j + '</span><input id="se' + i + '" type="number" class="inp" placeholder="Rp" value="' + (e[j] || '') + '"></div>').join('');
  $('setTarget').value = s.target || '';
  if ($('setLibur')) $('setLibur').value = s.libur || '';
  $('modalSet').classList.remove('hidden'); $('modalSet').classList.add('flex');
}
function tutupSet() { $('modalSet').classList.add('hidden'); $('modalSet').classList.remove('flex'); }

async function simpanSet() {
  const btn = $('btnSimpanSet'); btn.disabled = true; btn.textContent = 'Menyimpan...';
  const bills = (DB && DB.set && Array.isArray(DB.set.bills)) ? DB.set.bills : [];
  const budgets = {}, energi = {};
  BJ.forEach((j, i) => { const v = +$('bj' + i).value; if (v > 0) budgets[j] = v; });
  BBM.concat(CHG).forEach((j, i) => { const v = +$('se' + i).value; if (v > 0) energi[j] = v; });

  const cleanGoals = [], renames = [];
  editGoals.forEach(g => {
    const nama = String(g.n || '').trim();
    if (!nama) return;
    cleanGoals.push({ n: nama, t: Math.max(0, +g.t || 0), d: /^\d{4}-\d{2}-\d{2}$/.test(g.d) ? g.d : '' });
    if (g.orig && g.orig !== nama) renames.push({ old: g.orig, neu: nama });
  });

  const liburVal = $('setLibur') ? Math.min(28, Math.max(0, Math.round(+$('setLibur').value || 0))) : ((DB && DB.set && DB.set.libur) || 0);
  const J = parseJadwal();
  try {
    for (const rn of renames) {
      await sb.from('transactions').update({ jenis: 'Setor ' + rn.neu }).eq('user_id', USER.id).eq('jenis', 'Setor ' + rn.old);
      await sb.from('transactions').update({ jenis: 'Tarik ' + rn.neu }).eq('user_id', USER.id).eq('jenis', 'Tarik ' + rn.old);
    }
    const r = await API.set({
      nama: $('setNama').value.trim() || 'Bli Gede',
      email: $('setEmail').value.trim(),
      bills: bills,
      budgets: budgets,
      goals: { list: cleanGoals },
      energi: energi,
      jadwal: J.list,
      target: +$('setTarget').value || 0,
      libur: liburVal
    });
    if (!r.ok) throw new Error(r.error);
    toast(J.salah ? 'Tersimpan, ' + J.salah + ' baris jadwal diabaikan (format salah)' : 'Pengaturan tersimpan ✅', !!J.salah);
    tutupSet(); loadData(true, true);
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
async function unduhCSV() {
  toast('Menyiapkan cadangan seluruh data...');
  try {
    const semua = await API.loadAllForExport();
    const q = s => '"' + String(s).replace(/"/g, '""') + '"';
    const baris = ['tanggal,kategori,jenis,keterangan,nominal'].concat(semua.map(t => [t.d, q(t.k), q(t.j), q(t.ket), t.n].join(',')));
    const blob = new Blob(['\ufeff' + baris.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'cadangan-operasional-' + iso(new Date()).replace(/-/g, '') + '.csv'; a.click();
    toast('Cadangan CSV (' + semua.length + ' data) diunduh ✅');
  } catch (er) {
    toast('Gagal mengunduh CSV: ' + er.message, true);
  }
}

async function cetakRekap() {
  try {
    await API.ensurePeriod(TAHUN, 'ANNUAL', false);
  } catch (e) {}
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
  const m = WALLET_RPC_CACHE || getDompetRingkasan('ANNUAL');
  const dompetTxt = m.items.map(w => walletIcon(w.tipe) + ' ' + w.n + ': ' + rp(w.saldo)).join(' | ');
  const teks = '*📊 REKAP OPERASIONAL (' + (sel === 'ANNUAL' ? 'TAHUN ' + TAHUN : sel.toUpperCase()) + ')*\n------------------------------------\n' +
  '💰 Hasil Narik Bersih: ' + rp(r.net) + '\n⛽ Total Bensin/Listrik: ' + rp(r.bensin + r.charging) + '\n🚗 Total Jarak: ' + kmFmt(r.km) + '\n⏱️ Jam On-Bid: ' + jamFmt(r.jam) +
  '\n⚡ Bersih/Jam: ' + rp(r.rateJam) + '\n💼 Sewa Les: ' + rp(r.sewa) + '\n🛒 Belanja Pribadi: ' + rp(r.pribadi + r.tagihan) + '\n🏦 Sisa Ditabung: ' + rp(r.sisa) +
  '\n👛 ' + dompetTxt + '\n------------------------------------\n_Dicatat via Web App Operasional_';
  window.open('https://wa.me/?text=' + encodeURIComponent(teks), '_blank');
}

// ===== BOOTSTRAP INSTAN =====
async function initBootstrap() {
  if ($('periode')) {
    $('periode').innerHTML = '<option value="ANNUAL">Total 1 Tahun</option>' + BULAN.map(b => '<option>' + b + '</option>').join('');
    $('periode').value = BULAN[new Date().getMonth()];
  }
  initDarkMode();

  const _savedTab = (() => {
    try { return sessionStorage.getItem('dash_active_tab'); } catch (e) { return null; }
  })();
  if (_savedTab) tab(_savedTab);

  const _earlyCache = muatCacheLokal(null);
  if (_earlyCache) {
    terapkanData(_earlyCache);
    if (_savedTab) tab(_savedTab);
  }

  if ('serviceWorker' in navigator) { navigator.serviceWorker.register('sw.js').catch(() => {}); }

  const cfg = cekConfig();
  if (!cfg.ok) {
    if ($('auth')) $('auth').classList.remove('hidden');
    setAuthMsg(cfg.msg, false);
    toast(cfg.msg, true, true);
    return;
  }
  const client = initSupabase();
  if (client) {
    const { data: { session } } = await client.auth.getSession();
    if (session) {
      USER = session.user;
      const cached = muatCacheLokal(USER.id);
      if (cached) {
        if (!DB) terapkanData(cached);
        loadData(true, false);
      } else {
        loadData(false, false);
      }
    } else {
      try { localStorage.removeItem(CACHE_KEY); } catch (e) {}
      DB = null;
      if (typeof resetDompetRpcCache === 'function') resetDompetRpcCache();
      if ($('auth')) $('auth').classList.remove('hidden');
    }
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initBootstrap);
} else {
  initBootstrap();
}
