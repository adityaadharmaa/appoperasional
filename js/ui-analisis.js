// ===== CICILAN, SIMULATOR & TUJUAN TABUNGAN =====
function cicilanCard(sel) {
  const ann = sel === 'ANNUAL', J = ((DB.set && DB.set.jadwal) || []).map((x, i) => Object.assign({i:i}, x, {p:lunas(x) ? 1 : 0})), h = iso(new Date()), cur = String(new Date().getFullYear());
  if (!J.length) return sec('💳 Cicilan', '', '<p class="text-xs text-slate-400">Isi jadwal cicilan di ⚙️ Pengaturan (satu baris per cicilan).</p>');
  const mDompet = WALLET_RPC_CACHE || getDompetRingkasan('ANNUAL');
  const belum = J.filter(x => !x.p), sisaTot = belum.reduce((s, x) => s + x.a, 0), akhir = belum.slice().sort((a, b) => a.d.localeCompare(b.d)).pop();
  const nextBill = belum.slice().sort((a, b) => a.d.localeCompare(b.d))[0];
  const minNeed = nextBill ? nextBill.a : 0;
  const bestWallet = mDompet.items.find(w => w.saldo >= minNeed && minNeed > 0) || mDompet.items[0];
  const defWid = bestWallet ? bestWallet.id : walletPrimaryId(); 

  const walletPickHtml = '<div class="flex flex-wrap items-center justify-between gap-2 bg-slate-50 px-3 py-2 rounded-xl mb-3 border border-slate-100">' +
    '<span class="text-[11px] font-semibold text-slate-600">Bayar dari:</span>' +
    '<select id="cicilanWallet" class="bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs font-bold outline-none max-w-full">' +
      mDompet.items.map(w => '<option value="' + esc(w.id) + '"' + (w.id === defWid ? ' selected' : '') + '>' + walletIcon(w.tipe) + ' ' + esc(w.n) + ' (' + rp(w.saldo) + ')</option>').join('') +
    '</select>' +
  '</div>';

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
    walletPickHtml +
    (terlewat.length ? '<p class="text-[11px] font-bold text-rose-600 mb-1">Terlewat dari bulan sebelumnya</p><div class="space-y-1 mb-3">' + terlewat.map(baris).join('') + '</div>' : '') +
    (B.length ? '<div class="space-y-1">' + B.map(baris).join('') + '</div>' : '<p class="text-xs text-slate-400">Tidak ada cicilan di bulan ini.</p>') + foot);
}

let armPay = null;
async function bayar(i, btn) {
  const wid = $('cicilanWallet') ? $('cicilanWallet').value : walletPrimaryId();
  const x = ((DB && DB.set && DB.set.jadwal) || [])[i];
  const mDompet = WALLET_RPC_CACHE || getDompetRingkasan('ANNUAL');
  const wObj = mDompet.items.find(w => w.id === wid);

  if (x && wObj && wObj.saldo < x.a && armPay !== (i + '|' + wid)) {
    armPay = i + '|' + wid;
    btn.textContent = 'Saldo kurang! Lanjut?';
    btn.className = 'px-2.5 py-1 rounded-lg bg-amber-500 text-white text-[11px] font-bold';
    toast('Saldo ' + wObj.n + ' (' + rp(wObj.saldo) + ') kurang dari ' + rp(x.a) + '. Tekan lagi untuk tetap bayar.', true);
    setTimeout(() => {
      if (armPay === (i + '|' + wid)) {
        armPay = null;
        if (btn) {
          btn.textContent = 'Bayar';
          btn.className = 'px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-bold';
        }
      }
    }, 4000);
    return;
  }

  armPay = null;
  btn.disabled = true;
  try { const r = await API.bayar(i, wid); if (!r.ok) throw new Error(r.error); toast('Cicilan dibayar via ' + (wObj ? wObj.n : wid) + ' ✅'); loadData(true, true); }
  catch (er) { toast('Gagal: ' + er.message, true); btn.disabled = false; }
}

let armB = null;
async function batal(i, btn) {
  if (armB !== i) { armB = i; btn.textContent = 'yakin? tekan lagi'; setTimeout(() => { if (armB === i) { armB = null; btn.textContent = 'batalkan'; } }, 3000); return; }
  armB = null; btn.disabled = true;
  try { const r = await API.batal(i); if (!r.ok) throw new Error(r.error); toast('Status lunas dibatalkan'); loadData(true, true); }
  catch (er) { toast('Gagal: ' + er.message, true); btn.disabled = false; }
}

function jadwalNotif(h) {
  const t0 = new Date(iso(new Date()) + 'T00:00:00');
  ((DB.set && DB.set.jadwal) || []).filter(x => !lunas(x)).forEach(x => {
    const d = Math.round((new Date(x.d + 'T00:00:00') - t0) / 864e5);
    if (d <= 7) h.push([d <= 3 ? 'rose' : 'amber', '💳 Cicilan ' + x.n + ' ' + (d < 0 ? 'lewat ' + (-d) + ' hari' : d === 0 ? 'jatuh tempo HARI INI' : 'jatuh tempo ' + d + ' hari lagi') + ' · ' + rp(x.a)]);
  });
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

// ===== KALENDER, TREN 12 BULAN, ENERGI & JAM GACOR =====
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
async function bukaBulanDariTren(i) { $('periode').value = BULAN[i]; await gantiPeriode(); tab('beranda'); }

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

function energiCard(sel) {
  const m = {};
  TX.filter(t => (t.j === 'Bensin' || t.j === 'Charging / Listrik') && (t.k === 'GrabCar' || t.k === 'GoCar') && (sel === 'ANNUAL' || bulanDari(t) === sel)).forEach(t => {
    const e = energiDari(t), bn = t.j === 'Bensin', k = (bn ? '⛽ ' : '🔌 ') + (e.tipe || (bn ? 'BBM (jenis belum diisi)' : 'Charging (sumber belum diisi)')), o = m[k] || (m[k] = {k:k, rp:0, c:0, q:0, rq:0, sat:bn ? 'L' : 'kWh'});
    o.rp += t.n; o.c++; if (e.qty && e.sat === o.sat) { o.q += e.qty; o.rq += t.n; }
  });
  const R = Object.keys(m).map(k => m[k]).sort((a, b) => b.rp - a.rp);
  return sec('⛽ BBM dan ⚡ listrik', 'Per jenis. Isi jumlah liter atau kWh saat mencatat untuk melihat harga per liter atau kWh.', R.length ? R.map(x => '<div class="flex justify-between items-center text-xs py-1.5 border-b border-slate-100 last:border-0"><span><b>' + esc(x.k) + '</b><br><span class="text-slate-400">' + x.c + ' kali' + (x.q ? ' · ' + (Math.round(x.q * 10) / 10).toLocaleString('id-ID') + ' ' + x.sat : '') + '</span></span><span class="text-right"><b>' + rp(x.rp) + '</b>' + (x.q ? '<br><span class="text-[10px] text-slate-400">' + rp(x.rq / x.q) + '/' + x.sat + '</span>' : '') + '</span></div>').join('') : '<p class="text-xs text-slate-400">Belum ada catatan bensin atau charging pada periode ini.</p>');
}

// ===== ANALISIS JAM GACOR & EFISIENSI PER JAM (INTERAKTIF) =====
let jamPilih = null;
function pilihJamGacor(h) {
  jamPilih = (jamPilih === h) ? null : h;
  render();
}

function jamCard(sel, rCache) {
  const curSel = sel || $('periode').value;
  const r = rCache || ringkas(curSel);
  const ja = r.jamAnalisis;

  if (!ja || !ja.loggedCount) {
    return sec(
      '⏰ Analisis jam gacor & efisiensi',
      'Catat trip langsung setelah selesai & gunakan Timer On-Bid untuk melihat jam dan blok waktu paling menguntungkan.',
      '<p class="text-xs text-slate-400 py-2">Belum cukup data jam transaksi untuk periode ini.</p>'
    );
  }

  const top1 = ja.top3[0];
  const bestBlok = ja.bestBlok;
  const hiSet = new Set(ja.top3.map(x => x.jam));

  // Ringkasan 3 Metrik Utama
  const kpiMini =
    '<div class="grid grid-cols-3 gap-2 mb-3">' +
      '<div class="bg-emerald-50 border border-emerald-100 rounded-xl p-2.5">' +
        '<p class="text-[10px] font-semibold text-emerald-800">🔥 Puncak Jam</p>' +
        '<p class="text-sm font-extrabold text-emerald-700 mt-0.5">' + (top1 ? pad(top1.jam) + ':00' : '-') + '</p>' +
        '<p class="text-[9.5px] text-emerald-700/80 truncate">' + (top1 ? singkat(top1.g) + ' · ' + top1.trips + ' trip' : '-') + '</p>' +
      '</div>' +
      '<div class="bg-sky-50 border border-sky-100 rounded-xl p-2.5">' +
        '<p class="text-[10px] font-semibold text-sky-800">🕒 Blok Terbaik</p>' +
        '<p class="text-sm font-extrabold text-sky-700 mt-0.5">' + (bestBlok ? bestBlok.ikon + ' ' + bestBlok.nama : '-') + '</p>' +
        '<p class="text-[9.5px] text-sky-700/80 truncate">' + (bestBlok ? (bestBlok.rpJam > 0 ? singkat(bestBlok.rpJam) + '/jam' : Math.round(bestBlok.pct) + '% omzet') : '-') + '</p>' +
      '</div>' +
      '<div class="bg-slate-50 border border-slate-100 rounded-xl p-2.5">' +
        '<p class="text-[10px] font-semibold text-slate-600">⚡ Efisiensi / Jam</p>' +
        '<p class="text-sm font-extrabold text-slate-800 mt-0.5">' + (r.jam > 0 ? singkat(r.rateJam) : '-') + '</p>' +
        '<p class="text-[9.5px] text-slate-500 truncate">' + (r.jam > 0 ? ja.tripPerJam.toFixed(1) + ' trip/jam' : 'Nyalakan timer') + '</p>' +
      '</div>' +
    '</div>';

  // Top 3 Jam Teratas (bisa diketuk juga)
  const topChips = ja.top3.length
    ? '<p class="text-[11px] text-slate-600 mb-2">Top 3 jam terlaris: ' + ja.top3.map(x =>
        '<button type="button" onclick="pilihJamGacor(' + x.jam + ')" class="inline-block bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-bold px-2 py-0.5 rounded-md mr-1 mb-1 transition-colors">' +
          pad(x.jam) + ':00 (' + singkat(x.g) + (x.rpJam > 0 ? ' · ' + singkat(x.rpJam) + '/jam' : '') + ')' +
        '</button>'
      ).join('') + '</p>'
    : '';

  // Grafik Batang 24 Jam Interaktif (ketuk batang untuk lihat transaksi)
  const W = 360, H = 92, T = 30, bw = W / 24;
  const mxJam = Math.max.apply(null, [1].concat(ja.perJam));
  const barsSvg = ja.perJam.map((val, h) => {
    const cx = h * bw + bw / 2;
    const barH = val > 0 ? Math.max((val / mxJam) * H, 4) : 3;
    const y = T + H - barH;
    const isSel = jamPilih === h;
    const isTop = hiSet.has(h);
    const col = val <= 0 ? '#e2ebe6' : (isTop ? '#059669' : '#0ea5e9');
    const selBg = isSel
      ? '<rect x="' + (h * bw + 0.5) + '" y="2" width="' + (bw - 1) + '" height="' + (T + H + 14) + '" rx="4" fill="rgba(5,150,105,0.16)"/>'
      : '';
    const lbl = val > 0
      ? '<text transform="translate(' + (cx + 2.5) + ' ' + (y - 3) + ') rotate(-90)" font-size="8" font-weight="700" fill="' + (isTop ? '#065f46' : '#0369a1') + '">' + singkat(val) + '</text>'
      : '';
    const axisLbl = (h % 3 === 0)
      ? '<text x="' + cx + '" y="' + (T + H + 12) + '" font-size="8.5" font-weight="' + (isSel ? '800' : '600') + '" text-anchor="middle" fill="' + (isSel ? '#065f46' : '#6b7c75') + '">' + pad(h) + '</text>'
      : '';
    return '<g onclick="pilihJamGacor(' + h + ')" style="cursor:pointer">' +
      selBg +
      '<rect x="' + (h * bw + 2) + '" y="2" width="' + (bw - 4) + '" height="' + (T + H + 12) + '" fill="transparent"/>' +
      '<rect x="' + (h * bw + 2.5) + '" y="' + y + '" width="' + (bw - 5) + '" height="' + barH + '" rx="2.5" fill="' + col + '"/>' +
      lbl + axisLbl +
    '</g>';
  }).join('');

  const chartInteractiveHtml =
    '<svg viewBox="0 0 ' + W + ' ' + (T + H + 16) + '" class="w-full select-none">' + barsSvg + '</svg>' +
    '<p class="text-[10px] text-slate-400 mt-0.5">💡 Ketuk batang jam pada grafik untuk melihat & mengedit transaksi di jam tersebut.</p>';

  // Panel Rincian Jam Terpilih
  let jamDetHtml = '';
  if (jamPilih !== null && jamPilih >= 0 && jamPilih < 24) {
    const listTx = (ja.perJamTx && ja.perJamTx[jamPilih]) || [];
    const omzetJam = ja.perJam[jamPilih] || 0;
    const tripJam = ja.perJamTrip[jamPilih] || 0;
    const durJam = ja.perJamDurasi[jamPilih] || 0;
    const netRatio = r.g > 0 ? Math.max(0, r.net / r.g) : 1;
    const rpJamEst = durJam >= 0.25 ? (omzetJam * netRatio) / durJam : 0;

    jamDetHtml =
      '<div class="bg-slate-50 rounded-xl p-3 mt-2.5 border border-slate-200/80">' +
        '<div class="flex justify-between items-center gap-2">' +
          '<p class="text-xs font-bold text-slate-800">⏰ Pukul ' + pad(jamPilih) + ':00 – ' + pad(jamPilih) + ':59</p>' +
          '<button type="button" onclick="pilihJamGacor(' + jamPilih + ')" class="text-[10px] font-bold text-slate-500 hover:text-slate-800 px-2 py-0.5 rounded-md bg-white border border-slate-200">✕ Tutup</button>' +
        '</div>' +
        '<p class="text-[10.5px] text-slate-500 mt-0.5 mb-2">' +
          'Omzet <b class="text-emerald-700">' + rp(omzetJam) + '</b> · ' + tripJam + ' trip' +
          (durJam >= 0.25 ? ' · ' + jamFmt(durJam) + ' (' + rp(rpJamEst) + '/jam)' : '') +
        '</p>' +
        (listTx.length
          ? '<div class="divide-y divide-slate-200/70">' + listTx.map(entry => {
              const badgeSpread = entry.autoSpread
                ? '<div class="pt-1.5"><span class="inline-block text-[9.5px] font-semibold bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full">✨ Sebar otomatis dari input rapel pukul ' + pad(entry.tx.h) + ':00</span></div>'
                : '';
              return '<div>' + badgeSpread + item(entry.tx, false) + '</div>';
            }).join('') + '</div>'
          : '<p class="text-[11px] text-slate-400 py-1.5">Tidak ada trip tercatat pada jam ini.</p>') +
      '</div>';
  }

  // Breakdown 4 Blok Waktu
  const maxBlokG = Math.max.apply(null, [1].concat(ja.blok.map(b => b.g)));
  const blokHtml = '<div class="mt-3 pt-3 border-t border-slate-100 space-y-2.5">' +
    '<p class="text-[11px] font-bold text-slate-600">Performa per Blok Waktu</p>' +
    ja.blok.map(b => {
      const wPct = b.g > 0 ? Math.max(4, Math.round(b.g / maxBlokG * 100)) : 0;
      const isTopBlok = bestBlok && bestBlok.id === b.id;
      const metricRight = b.rpJam > 0
        ? '<span class="text-emerald-700 font-extrabold">' + rp(b.rpJam) + '/jam</span>'
        : (b.trips > 0 ? '<span class="text-slate-600 font-bold">' + rp(b.rpTrip) + '/trip</span>' : '');
      return '<div>' +
        '<div class="flex justify-between items-center text-xs">' +
          '<span class="font-semibold">' + b.ikon + ' ' + b.nama + ' <span class="text-[10px] text-slate-400 font-normal">(' + b.rentang + ')</span>' + (isTopBlok ? ' <span class="text-[9px] font-bold bg-emerald-100 text-emerald-800 px-1.5 py-0.5 rounded">Gacor</span>' : '') + '</span>' +
          '<span class="text-right font-bold">' + rp(b.g) + ' <span class="text-slate-400 font-medium text-[10px]">(' + Math.round(b.pct) + '%)</span></span>' +
        '</div>' +
        '<div class="h-1.5 bg-slate-100 rounded-full mt-1 overflow-hidden">' +
          '<div class="h-full rounded-full ' + (isTopBlok ? 'bg-emerald-500' : 'bg-sky-400') + '" style="width:' + wPct + '%"></div>' +
        '</div>' +
        '<div class="flex justify-between text-[10px] text-slate-500 mt-0.5">' +
          '<span>' + b.trips + ' trip' + (b.durasi >= 0.25 ? ' · ' + jamFmt(b.durasi) + ' on-bid' : '') + '</span>' +
          '<span>' + metricRight + '</span>' +
        '</div>' +
      '</div>';
    }).join('') +
  '</div>';

  return sec(
    '⏰ Analisis jam gacor & efisiensi',
    'Distribusi pendapatan 24 jam & efisiensi Rp/jam per blok waktu (hijau = Top 3 jam terlaris).',
    kpiMini + topChips + chartInteractiveHtml + jamDetHtml + blokHtml
  );
}

function gamifikasiCard(sel, r) {
  const ann = sel === 'ANNUAL', now = new Date(), mi = ann ? now.getMonth() : BULAN.indexOf(sel), ym = TAHUN + '-' + pad(mi + 1);
  const liburPlan = Math.max(0, Number(DB && DB.set && DB.set.libur) || 0);
  const pembagiHari = liburPlan > 0 ? Math.max(1, new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate() - liburPlan) : 20;
  const tH = targetBulan(now.getMonth(), now.getFullYear()) / pembagiHari, hari = hitung(ALL).hari;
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
    const vsLbl = d.isMtd ? '1–' + d.mtdDay + ' ' + d.nama : d.nama;
    if (a.km > 20 && b.km > 20 && (a.bensin + a.charging) > 0 && (b.bensin + b.charging) > 0) { const x = (a.bensin + a.charging) / a.km, y = (b.bensin + b.charging) / b.km, p = (x - y) / y * 100; if (Math.abs(p) >= 5) o.push('⛽ Biaya energi per KM <b>' + (p > 0 ? 'naik ' : 'turun ') + Math.abs(Math.round(p)) + '%</b> dibanding ' + vsLbl + ' (' + rp(x) + ' vs ' + rp(y) + ')'); }
    if (a.jam > 3 && b.jam > 3 && b.net > 0) { const x = a.net / a.jam, y = b.net / b.jam, p = (x - y) / y * 100; if (Math.abs(p) >= 5) o.push('⏱️ Bersih per jam <b>' + (p > 0 ? 'naik ' : 'turun ') + Math.abs(Math.round(p)) + '%</b> dibanding ' + vsLbl + ' (' + rp(x) + ' vs ' + rp(y) + ')'); }
  }
  const mg = mingguan(r); if (r.aktif >= 3 && mg.top !== '-') o.push('📅 Hari paling menguntungkan: <b>' + mg.top + '</b>');
  if (r.jamAnalisis && r.jamAnalisis.bestBlok && r.jamAnalisis.loggedCount >= 3) {
    const bb = r.jamAnalisis.bestBlok;
    o.push('⏰ Blok waktu paling gacor: <b>' + bb.ikon + ' ' + bb.nama + ' (' + bb.rentang + ')</b> · ' + (bb.rpJam > 0 ? rp(bb.rpJam) + '/jam' : Math.round(bb.pct) + '% pendapatan'));
  }
  let w = null;
  TX.filter(t => (ann || bulanDari(t) === sel) && (t.k === 'GrabCar' || t.k === 'GoCar') && ['Bensin','Charging / Listrik','Parkir','Tol / Bandara','Komisi','Iuran / Fee Vendor'].indexOf(t.j) >= 0).forEach(t => { const h = r.hari[t.d]; if (h && h.g > 0) { const p = t.n / h.g; if (p >= .2 && (!w || p > w.p)) w = {t:t, p:p}; } });
  if (w) o.push('💸 ' + esc(w.t.j) + ' ' + rp(w.t.n) + (ketBersih(w.t) ? ' (' + esc(ketBersih(w.t)) + ')' : '') + ' memotong <b>' + Math.round(w.p * 100) + '%</b> pendapatan kotor ' + tgl(w.t.d));
  const pj = Object.keys(r.pj).filter(j => j !== 'Tagihan / Cicilan').sort((a, b) => r.pj[b] - r.pj[a])[0];
  if (pj && r.pribadi > 0) o.push('🛒 Pengeluaran pribadi terbesar: <b>' + esc(pj) + '</b> ' + rp(r.pj[pj]) + ' (' + Math.round(r.pj[pj] / r.pribadi * 100) + '%)');
  return o.length ? '<div class="card p-4"><p class="lbl mb-2">💡 Wawasan otomatis</p><ul class="space-y-1.5 text-xs">' + o.slice(0, 4).map(x => '<li>' + x + '</li>').join('') + '</ul></div>' : '';
}
