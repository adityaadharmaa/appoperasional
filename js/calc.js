// ===== DAFTAR REKENING BANK, E-WALLET & TUNAI =====
const DEFAULT_WALLETS = [
  { id: 'Bank', n: 'Bank Utama (QRIS)', tipe: 'bank', awal: 0 },
  { id: 'GoPay', n: 'GoPay', tipe: 'ewallet', awal: 0 },
  { id: 'ShopeePay', n: 'ShopeePay', tipe: 'ewallet', awal: 0 },
  { id: 'DANA', n: 'DANA', tipe: 'ewallet', awal: 0 },
  { id: 'Tunai', n: 'Tunai (Cash)', tipe: 'cash', awal: 0 }
];

function getWallets() {
  const w = DB && DB.set && Array.isArray(DB.set.wallets) && DB.set.wallets.length
    ? DB.set.wallets
    : DEFAULT_WALLETS;
  return w.map(x => ({
    id: String(x.id || x.n || 'Bank').replace(/\s+/g, '_'),
    n: String(x.n || x.id || 'Bank'),
    tipe: x.tipe || (/tunai|cash/i.test(x.n) ? 'cash' : /gopay|ovo|dana|shopee|linkaja|ewallet/i.test(x.n) ? 'ewallet' : 'bank'),
    awal: Number(x.awal) || 0
  }));
}

function walletIcon(tipe) {
  if (tipe === 'cash') return '💵';
  if (tipe === 'ewallet') return '📱';
  return '🏦';
}

function walletPrimaryId() {
  const ws = getWallets();
  const nonCash = ws.find(w => w.tipe !== 'cash');
  return nonCash ? nonCash.id : ws[0].id;
}

function resolveWalletId(rawId) {
  const ws = getWallets();
  const clean = String(rawId || '').trim().replace(/\s+/g, '_');
  if (!clean) return walletPrimaryId();
  const exact = ws.find(w => w.id.toLowerCase() === clean.toLowerCase() || w.n.replace(/\s+/g, '_').toLowerCase() === clean.toLowerCase());
  if (exact) return exact.id;
  if (clean.toLowerCase() === 'tunai') {
    const cash = ws.find(w => w.tipe === 'cash');
    return cash ? cash.id : 'Tunai';
  }
  return walletPrimaryId();
}

// ===== PARSER TAG KETERANGAN (#Tamu, @Energi, ~Qty, $Dompet) =====
const ketBersih = t => (t.ket || '')
  .replace(/\s*[#@$][^\s#@~$]+/g, '')
  .replace(/\s*~[\d.,]+\s*(?:L|kWh)\b/gi, '')
  .replace(/\s+/g, ' ')
  .trim();

function energiDari(t) {
  const k = t.ket || '', m = k.match(/@([^\s#@~$]+)/), q = k.match(/~([\d.,]+)\s*(L|kWh)\b/i);
  return {
    tipe: m ? m[1].replace(/_/g, ' ') : '',
    qty: q ? parseFloat(q[1].replace(',', '.')) : 0,
    sat: q ? (q[2].toUpperCase() === 'L' ? 'L' : 'kWh') : ''
  };
}

const tamuDari = t => {
  const m = (t.ket || '').match(/#([^\s#@$]+)/);
  return m ? m[1].replace(/_/g, ' ') : '';
};

function metodeDefault(k, j, ket) {
  if (j === 'Tarik Tunai ATM') return 'Tunai';
  return walletPrimaryId();
}

function walletDari(t) {
  const k = (t && t.ket) || '';
  const m = k.match(/\$([A-Za-z0-9_.-]+)(?!->)/);
  if (m) return resolveWalletId(m[1]);
  return metodeDefault(t.k, t.j, k);
}

// Alias kompatibilitas
const metodeDari = walletDari;

function parseTransferWallet(t) {
  const j = t.j || '', k = t.ket || '';
  if (j === 'Tarik Tunai ATM') {
    const cash = getWallets().find(w => w.tipe === 'cash');
    return { from: walletPrimaryId(), to: cash ? cash.id : 'Tunai' };
  }
  if (j === 'Setor Tunai ke Bank') {
    const cash = getWallets().find(w => w.tipe === 'cash');
    return { from: cash ? cash.id : 'Tunai', to: walletPrimaryId() };
  }
  const m = k.match(/\$([A-Za-z0-9_.-]+)->([A-Za-z0-9_.-]+)/);
  if (m) {
    return { from: resolveWalletId(m[1]), to: resolveWalletId(m[2]) };
  }
  return null;
}

const gabungKet = (k, t, e, q, j, met) => (
  k.trim() +
  (t && t.trim() ? ' #' + t.trim().replace(/\s+/g, '_') : '') +
  (e ? ' @' + e.replace(/\s+/g, '_') : '') +
  (+q > 0 ? ' ~' + (+q) + (j === 'Bensin' ? 'L' : 'kWh') : '') +
  (met ? ' $' + String(met).trim().replace(/\s+/g, '_') : '')
).trim();

function daftarTamu() {
  if (DB && DB.rpcStats && Array.isArray(DB.rpcStats.tamu_stats)) {
    return DB.rpcStats.tamu_stats.map(x => x.n).filter(Boolean);
  }
  const s = new Set();
  ALL.forEach(t => { const n = tamuDari(t); if (n) s.add(n); });
  return Array.from(s);
}

// ===== KLASIFIKASI & HELPER TRANSAKSI =====
const spend = (r, j) => (r.pj[j] || 0) + ({'Bensin':r.bensin, 'Parkir':r.parkir, 'Tol / Bandara':r.tol, 'Komisi':r.komisi, 'Iuran / Fee Vendor':r.iuran, 'Charging / Listrik':r.charging}[j] || 0);
const nilaiTx = t => t.j === 'Jarak (KM)' ? kmFmt(t.n) : t.j === 'Jam On-Bid' ? jamFmt(t.n) : rp(t.n);
const jenisTx = t => (t.j === 'Jarak (KM)' || t.j === 'Jam On-Bid') ? 'metrik' : (t.k === 'Tabungan' || t.j === 'Tarik Tunai ATM' || t.j === 'Setor Tunai ke Bank' || t.j === 'Transfer Dompet') ? 'tabungan' : (t.j === 'Pendapatan Kotor' || /sewa les/i.test(t.j) || /^Pendapatan (Tamu|Lain)/.test(t.j)) ? 'masuk' : 'keluar';
const tanda = t => ({masuk:['+','text-emerald-700'], keluar:['-','text-rose-600'], tabungan:['','text-sky-600'], metrik:['','text-slate-700']})[jenisTx(t)];
const lunas = x => !!x.p && (!x.t || ALL.some(t => String(t.row) === String(x.t)));

function dana(nama) {
  if (DB && DB.rpcStats && DB.rpcStats.goals_balance) {
    return Number(DB.rpcStats.goals_balance[nama] || 0);
  }
  return ALL.filter(t => t.j.indexOf(nama) >= 0).reduce((s, t) => s + (t.j.indexOf('Setor') === 0 ? t.n : t.j.indexOf('Tarik') === 0 ? -t.n : 0), 0);
}

function jumlahTrip(d) {
  return ALL.filter(t => t.d === d && t.j === 'Pendapatan Kotor' && (t.k === 'GrabCar' || t.k === 'GoCar') && !/tip/i.test(t.ket)).length;
}

// ===== PERHITUNGAN MULTI-DOMPET (BANK, E-WALLET & TUNAI) =====
function hitungMultiDompet(list, includeAwal) {
  const ws = getWallets();
  const map = {};
  ws.forEach(w => {
    const startBal = includeAwal ? (Number(w.awal) || 0) : 0;
    map[w.id] = {
      id: w.id,
      n: w.n,
      tipe: w.tipe,
      awal: startBal,
      masuk: 0,
      keluar: 0,
      saldo: startBal
    };
  });

  // Jika menghitung Saldo Aktif lintas tahun dan tersedia hasil agregasi server SQL
  if (includeAwal && DB && DB.rpcStats && DB.rpcStats.wallet_flows) {
    const flows = DB.rpcStats.wallet_flows;
    Object.keys(flows).forEach(rawId => {
      const wid = resolveWalletId(rawId);
      const target = map[wid] || map[walletPrimaryId()];
      if (!target) return;
      const msk = Number(flows[rawId] && flows[rawId].masuk) || 0;
      const klr = Number(flows[rawId] && flows[rawId].keluar) || 0;
      target.masuk += msk;
      target.keluar += klr;
      target.saldo += (msk - klr);
    });
  } else {
    list.forEach(t => {
      const j = t.j || '', n = Number(t.n) || 0;
      if (j === 'Jarak (KM)' || j === 'Jam On-Bid' || n === 0) return;

      const tf = parseTransferWallet(t);
      if (tf) {
        if (map[tf.from]) { map[tf.from].keluar += n; map[tf.from].saldo -= n; }
        if (map[tf.to]) { map[tf.to].masuk += n; map[tf.to].saldo += n; }
        return;
      }

      const wid = walletDari(t);
      const target = map[wid] || map[walletPrimaryId()];
      if (!target) return;

      let dir = 0;
      if (j.indexOf('Setor ') === 0) dir = -1;
      else if (j.indexOf('Tarik ') === 0) dir = 1;
      else if (jenisTx(t) === 'masuk') dir = 1;
      else if (jenisTx(t) === 'keluar') dir = -1;

      if (dir > 0) {
        target.masuk += n;
        target.saldo += n;
      } else if (dir < 0) {
        target.keluar += n;
        target.saldo -= n;
      }
    });
  }

  const items = ws.map(w => map[w.id]);
  const totalBank = items.filter(x => x.tipe === 'bank').reduce((s, x) => s + x.saldo, 0);
  const totalEwallet = items.filter(x => x.tipe === 'ewallet').reduce((s, x) => s + x.saldo, 0);
  const totalTunai = items.filter(x => x.tipe === 'cash').reduce((s, x) => s + x.saldo, 0);
  const totalSemua = totalBank + totalEwallet + totalTunai;

  return { items, totalBank, totalEwallet, totalTunai, totalSemua };
}

function hitungDompet(list) {
  const m = hitungMultiDompet(list, false);
  return {
    tunai: m.totalTunai,
    bank: m.totalBank + m.totalEwallet
  };
}

// ===== PERHITUNGAN UTAMA OPERASIONAL & KEUANGAN =====
function hitung(list) {
  const a = {charging:0, sewaMobil:0, kwh:0, liter:0, komisi:0, iuran:0, lain:0, g:0, bensin:0, parkir:0, tol:0, cs:0, km:0, jam:0, pribadi:0, tagihan:0, hari:{}, pj:{}};
  list.forEach(t => {
    const j = t.j || '';
    if (j === 'Tarik Tunai ATM' || j === 'Setor Tunai ke Bank' || j === 'Transfer Dompet') return;
    if (/^Pendapatan (Tamu|Lain)/.test(j)) { a.lain += t.n; return; }
    if (t.k === 'GrabCar' || t.k === 'GoCar') {
      const h = a.hari[t.d] || (a.hari[t.d] = {g:0, o:0, jam:0, km:0});
      if (j === 'Pendapatan Kotor') { a.g += t.n; h.g += t.n; }
      else if (j === 'Bensin') {
        a.bensin += t.n; h.o += t.n;
        const e = energiDari(t);
        const hargaTipe = (DB && DB.set && DB.set.energi && DB.set.energi[e.tipe]) ? DB.set.energi[e.tipe] : HARGA_BBM;
        a.liter += (e.qty && e.sat === 'L') ? e.qty : t.n / hargaTipe;
      }
      else if (j === 'Parkir') { a.parkir += t.n; h.o += t.n; }
      else if (j === 'Tol / Bandara') { a.tol += t.n; h.o += t.n; }
      else if (j === 'Komisi') { a.komisi += t.n; h.o += t.n; }
      else if (j === 'Iuran / Fee Vendor') { a.iuran += t.n; h.o += t.n; }
      else if (j === 'Charging / Listrik') {
        a.charging += t.n; h.o += t.n;
        const e = energiDari(t);
        const hargaTipe = (DB && DB.set && DB.set.energi && DB.set.energi[e.tipe]) ? DB.set.energi[e.tipe] : HARGA_KWH;
        if (e.qty && e.sat === 'kWh') { a.kwh += e.qty; } else { a.kwh += t.n / hargaTipe; }
      }
      else if (j === 'Sewa Mobil') { a.sewaMobil += t.n; }
      else if (j === 'Cuci Mobil' || j === 'Servis / Perawatan') a.cs += t.n;
      else if (j === 'Jarak (KM)') { a.km += t.n; h.km += t.n; }
      else if (j === 'Jam On-Bid') { a.jam += t.n; h.jam += t.n; }
    } else if (t.k === 'Pribadi' || t.k === 'Keluarga') {
      if (/sewa les/i.test(j)) return;
      if (j === 'Tagihan / Cicilan') a.tagihan += t.n;
      else a.pribadi += t.n;
      a.pj[j] = (a.pj[j] || 0) + t.n;
    }
  });
  a.net = a.g - a.bensin - a.parkir - a.tol - a.komisi - a.iuran - a.charging - a.sewaMobil;
  const ds = Object.keys(a.hari).filter(d => a.hari[d].g > 0);
  a.aktif = ds.length;
  const best = f => ds.reduce((b, d) => { const v = f(a.hari[d]); return v > (b ? b.v : 0) ? {d:d, v:v} : b; }, null);
  a.gacor = best(h => h.g - h.o);
  a.topJam = best(h => h.jam ? (h.g - h.o) / h.jam : 0);
  a.topKm = best(h => h.km);
  return a;
}

function sewaPerBulan() {
  const s = {};
  BULAN.forEach(b => s[b] = 0);
  TX.forEach(t => { if (/sewa les/i.test(t.j)) s[bulanDari(t)] += t.n; });
  return s;
}

function ringkas(sel) {
  const r = hitung(TX.filter(t => sel === 'ANNUAL' || bulanDari(t) === sel)), s = sewaPerBulan();
  r.sewa = sel === 'ANNUAL' ? BULAN.reduce((x, b) => x + s[b], 0) : s[sel];
  r.sisa = r.net + r.sewa + r.lain - r.cs - r.pribadi - r.tagihan;
  r.rateJam = r.jam ? r.net / r.jam : 0;
  r.bensinKm = r.km ? r.bensin / r.km : 0;
  r.hasilKm = r.km ? r.net / r.km : 0;
  r.kmL = r.liter > 0 ? r.km / r.liter : 0;
  r.energiKm = r.km ? (r.bensin + r.charging) / r.km : 0;
  r.rasio = r.g ? (r.bensin + r.parkir + r.tol + r.komisi + r.iuran + r.charging + r.sewaMobil + r.cs) / r.g * 100 : 0;
  return r;
}

function konteks(sel) {
  const i = BULAN.indexOf(sel), now = new Date(), n = new Date(TAHUN, i + 1, 0).getDate();
  const lewat = (now.getFullYear() > TAHUN || (now.getFullYear() === TAHUN && now.getMonth() > i)) ? n : (now.getFullYear() === TAHUN && now.getMonth() === i ? now.getDate() : 0);
  return {n:n, lewat:lewat, sisa:n - lewat};
}

function netBulan(b) {
  return hitung(TX.filter(t => bulanDari(t) === b)).net;
}

function bandingData(sel) {
  const i = BULAN.indexOf(sel), y = i ? TAHUN : TAHUN - 1, m = i ? i - 1 : 11;
  const hb = (yy, mm) => hitung(ALL.filter(t => t.d.slice(0, 7) === yy + '-' + pad(mm + 1)));
  return {a:hb(TAHUN, i), b:hb(y, m), nama:BULAN[m]};
}

// ===== RATA-RATA 90 HARI & TARGET REALISTIS =====
function rataRata() {
  if (RR) return RR;
  if (DB && DB.rpcStats && DB.rpcStats.rata_rata_90d) {
    return RR = DB.rpcStats.rata_rata_90d;
  }
  return RR = rataRataHitung();
}

function rataRataHitung() {
  const h = iso(new Date()), batas = iso(new Date(Date.now() - 90 * 864e5)), awal = ALL.length ? ALL[ALL.length - 1].d : h, mulai = awal > batas ? awal : batas;
  const bln = Math.max(.3, Math.min(3, ((new Date(h + 'T00:00:00') - new Date(mulai + 'T00:00:00')) / 864e5 + 1) / 30));
  const a = hitung(ALL.filter(t => t.d >= mulai));
  return {
    h: Math.min(26, Math.round(a.aktif / bln)) || 15,
    n: a.aktif ? Math.round((a.net + a.sewaMobil) / a.aktif / 1000) * 1000 : 500000,
    p: Math.round(a.pribadi / bln / 10000) * 10000,
    cs: Math.round(a.cs / bln / 10000) * 10000
  };
}

function cicilanBulanDepan() {
  const n = new Date(), ym = iso(new Date(n.getFullYear(), n.getMonth() + 1, 1)).slice(0, 7);
  return ((DB.set && DB.set.jadwal) || []).filter(x => !lunas(x) && x.d.slice(0, 7) === ym).reduce((s, x) => s + x.a, 0);
}

function targetRinci(i, y) {
  const d = rataRata(), ym = y + '-' + pad(i + 1), L = ALL.filter(t => t.d.slice(0, 7) === ym);
  const cic = ((DB && DB.set && DB.set.jadwal) || []).filter(x => x.d.slice(0, 7) === ym && !/^sewa/i.test(x.n)).reduce((s, x) => s + x.a, 0);
  const pm = L.filter(t => /sewa les/i.test(t.j) || /^Pendapatan (Tamu|Lain)/.test(t.j)).reduce((s, t) => s + t.n, 0);
  const dasar = d.p + d.cs + cic, cad = Math.round(dasar * .1);
  const raw = Math.ceil((dasar + cad - pm) / 50000) * 50000;
  return {p:d.p, cs:d.cs, cic:cic, cad:cad, pm:pm, total:Math.max(1000000, raw), min:raw < 1000000};
}

function targetBulan(i, y) {
  return TARGET_MANUAL > 0 ? TARGET_MANUAL : targetRinci(i, y).total;
}

function targetTahun() {
  let t = 0;
  for (let i = 0; i < 12; i++) t += targetBulan(i, TAHUN);
  return t;
}

function parseJadwal() {
  const lama = ((DB && DB.set && DB.set.jadwal) || []).filter(lunas), list = [], now = new Date();
  let salah = 0;
  $('setJadwal').value.split('\n').forEach(l => {
    if (!l.trim()) return;
    const m = l.trim().match(/^(.+?)\s+(\d{1,2})[\/.\-](\d{1,2})(?:[\/.\-](\d{2,4}))?\s+(?:Rp\.?\s*)?([\d.,]+)$/i);
    if (!m) { salah++; return; }
    let y = m[4] ? +m[4] : now.getFullYear();
    if (y < 100) y += 2000;
    let d = y + '-' + pad(+m[3]) + '-' + pad(+m[2]);
    if (!m[4] && new Date(d + 'T00:00:00') < new Date(now.getTime() - 60 * 864e5)) d = (y + 1) + '-' + pad(+m[3]) + '-' + pad(+m[2]);
    const a = +m[5].replace(/[.,]/g, '');
    if (!(a > 0) || isNaN(new Date(d + 'T00:00:00'))) salah++;
    else list.push({n:m[1].trim(), d:d, a:a, p:0});
  });
  return {list:list.concat(lama), salah:salah};
}