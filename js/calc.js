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

// ===== BRIDGE CACHE PERIODE UNTUK NAVIGASI INSTAN =====
(function () {
  if (typeof API !== 'undefined') {
    if (!API.isPeriodCached) {
      API.isPeriodCached = function (tahun, sel) {
        if (typeof LOADED_YM === 'undefined' || typeof daftarYmDibutuhkan !== 'function') return false;
        return daftarYmDibutuhkan(tahun, sel).every(ym => LOADED_YM.has(ym));
      };
    }
    if (!API.prefetchPeriod) {
      API.prefetchPeriod = async function (tahun, sel) {
        if (API.isPeriodCached(tahun, sel)) return;
        try { await API.ensurePeriod(tahun, sel, false); } catch (e) {}
      };
    }
  }
})();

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
  let c = 0;
  for (let i = 0; i < ALL.length; i++) {
    const t = ALL[i];
    if (t.d === d && t.j === 'Pendapatan Kotor' && (t.k === 'GrabCar' || t.k === 'GoCar') && !/tip/i.test(t.ket)) c++;
  }
  return c;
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
    for (let i = 0; i < list.length; i++) {
      const t = list[i];
      const j = t.j || '', n = Number(t.n) || 0;
      if (j === 'Jarak (KM)' || j === 'Jam On-Bid' || n === 0) continue;

      const tf = parseTransferWallet(t);
      if (tf) {
        if (map[tf.from]) { map[tf.from].keluar += n; map[tf.from].saldo -= n; }
        if (map[tf.to]) { map[tf.to].masuk += n; map[tf.to].saldo += n; }
        continue;
      }

      const wid = walletDari(t);
      const target = map[wid] || map[walletPrimaryId()];
      if (!target) continue;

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
    }
  }

  const items = ws.map(w => map[w.id]);
  let totalBank = 0, totalEwallet = 0, totalTunai = 0;
  for (let i = 0; i < items.length; i++) {
    const x = items[i];
    if (x.tipe === 'bank') totalBank += x.saldo;
    else if (x.tipe === 'ewallet') totalEwallet += x.saldo;
    else totalTunai += x.saldo;
  }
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

// ===== SINGLE-PASS AGGREGATION ENGINE =====
const ZONA_WAKTU = [
  { id: 'pagi', nama: 'Pagi', ikon: '🌅', rentang: '05:00–10:59', cek: h => h >= 5 && h <= 10 },
  { id: 'siang', nama: 'Siang', ikon: '☀️', rentang: '11:00–15:59', cek: h => h >= 11 && h <= 15 },
  { id: 'sore', nama: 'Sore', ikon: '🌇', rentang: '16:00–20:59', cek: h => h >= 16 && h <= 20 },
  { id: 'malam', nama: 'Malam', ikon: '🌙', rentang: '21:00–04:59', cek: h => h >= 21 || h <= 4 }
];

function buatBucketAkumulator() {
  return {
    charging: 0, sewaMobil: 0, kwh: 0, liter: 0, komisi: 0, iuran: 0,
    lain: 0, sewa: 0, g: 0, bensin: 0, parkir: 0, tol: 0, cs: 0,
    km: 0, jam: 0, pribadi: 0, tagihan: 0, trips: 0,
    hari: {}, pj: {},
    jamG: Array(24).fill(0),
    jamTrip: Array(24).fill(0),
    jamDurasi: Array(24).fill(0),
    jamTx: Array.from({ length: 24 }, () => []),
    jamLoggedCount: 0,
    _tripEntries: [],
    _jamEntries: []
  };
}

function parseRentangWaktuKet(ket) {
  const s = String(ket || '');
  const m = s.match(/(?:Timer|Jam)?\s*(\d{1,2})[:.\-](\d{2})\s*(?:-|–|—|sampai|s\/d|sd|hingga)\s*(?:Jam\s*)?(\d{1,2})[:.\-](\d{2})(?!\s*[-/.]\d)/i);
  if (!m) return null;
  const h1 = +m[1], min1 = +m[2], h2 = +m[3], min2 = +m[4];
  if (h1 > 23 || h2 > 23 || min1 > 59 || min2 > 59) return null;
  const sMin = h1 * 60 + min1;
  let eMin = h2 * 60 + min2;
  if (eMin <= sMin) eMin += 1440;
  const totalMenit = eMin - sMin;
  if (totalMenit <= 0 || totalMenit > 1440) return null;
  return { sMin, eMin };
}

function parseJamTunggalKet(ket) {
  const s = String(ket || '');
  const m = s.match(/(?:Jam|Pukul|Pk\.?)\s*(\d{1,2})[:.\-](\d{2})(?!\s*[-/.]\d)/i);
  if (!m) return null;
  const h1 = +m[1], min1 = +m[2];
  if (h1 > 23 || min1 > 59) return null;
  return h1;
}

function isHourInWindow(h, sMin, eMin) {
  const hStart = h * 60;
  const hEnd = (h + 1) * 60;
  if (eMin <= 1440) {
    return hEnd > sMin && hStart < eMin;
  }
  return (hEnd > sMin && hStart < 1440) || (hStart < (eMin - 1440));
}

function expandWindowsToHours(wins) {
  const hours = [];
  const seen = new Set();
  for (let w = 0; w < wins.length; w++) {
    const sMin = wins[w].sMin;
    const eMin = wins[w].eMin;
    for (let cur = sMin; cur < eMin; cur += 60) {
      const h = Math.floor((cur % 1440) / 60);
      if (!seen.has(h)) {
        seen.add(h);
        hours.push(h);
      }
    }
  }
  return hours;
}

function tambahDurasiKeRentangMenit(jamDurasi, sMin, eMin) {
  const start = Math.max(0, Math.min(1440, sMin));
  const end = Math.max(start, Math.min(1440, eMin));
  for (let cur = start; cur < end; ) {
    const jamIdx = Math.floor(cur / 60) % 24;
    const batasJamBerikut = (Math.floor(cur / 60) + 1) * 60;
    const segMenit = Math.min(end, batasJamBerikut) - cur;
    if (segMenit <= 0) break;
    jamDurasi[jamIdx] += segMenit / 60;
    cur += segMenit;
  }
}

function distribusikanTripDanJam(acc) {
  const trips = acc._tripEntries || [];

  // 1. Deteksi kelompok input rapel per (tanggal + jam input) untuk trip tanpa jam eksplisit
  const batchGroups = {};
  for (let i = 0; i < trips.length; i++) {
    const tr = trips[i];
    if (tr.explicitRange || tr.explicitHour !== null) continue;
    if (tr.h >= 0 && tr.h < 24) {
      const gk = tr.d + '|' + tr.h;
      (batchGroups[gk] || (batchGroups[gk] = [])).push(i);
    }
  }

  const autoSpreadMap = {};
  Object.keys(batchGroups).forEach(gk => {
    const idxs = batchGroups[gk];
    const firstTr = trips[idxs[0]];
    const rawH = firstTr.h;
    const isNightRapel = rawH >= 20 || rawH <= 1;

    // Anggap rapel jika >= 4 trip di jam yang sama, atau >= 3 trip pada jam rapel malam (20:00-01:59)
    if (idxs.length < 4 && !(isNightRapel && idxs.length >= 3)) return;

    const dayInfo = acc.hari[firstTr.d];
    let targetHours = [];

    if (dayInfo && dayInfo.explicitWindows && dayInfo.explicitWindows.length > 0) {
      targetHours = expandWindowsToHours(dayInfo.explicitWindows);
    } else if (dayInfo && dayInfo.jam >= 1) {
      const span = Math.min(14, Math.max(2, Math.round(dayInfo.jam)));
      const endH = rawH;
      const startH = endH >= 6 ? Math.max(6, endH - span + 1) : Math.max(0, endH - span + 1);
      for (let h = startH; h <= endH; h++) targetHours.push(h);
    } else {
      const span = Math.min(10, Math.max(3, Math.ceil(idxs.length * 0.75)));
      const endH = rawH;
      const startH = endH >= 6 ? Math.max(6, endH - span + 1) : Math.max(0, endH - span + 1);
      for (let h = startH; h <= endH; h++) targetHours.push(h);
    }

    if (targetHours.length > 1) {
      const orderedIdxs = idxs.slice().reverse();
      orderedIdxs.forEach((tripIdx, pos) => {
        const slot = Math.min(targetHours.length - 1, Math.floor((pos * targetHours.length) / orderedIdxs.length));
        autoSpreadMap[tripIdx] = targetHours[slot];
      });
    }
  });

  // 2. Pemetaan setiap trip ke jam efektif
  for (let i = 0; i < trips.length; i++) {
    const tr = trips[i];
    const dayInfo = acc.hari[tr.d];
    let effH = tr.h;
    let isAutoSpread = false;

    if (tr.explicitRange) {
      effH = Math.floor((tr.explicitRange.sMin % 1440) / 60);
    } else if (tr.explicitHour !== null) {
      effH = tr.explicitHour;
    } else if (Object.prototype.hasOwnProperty.call(autoSpreadMap, i)) {
      effH = autoSpreadMap[i];
      isAutoSpread = true;
    } else if (dayInfo && dayInfo.explicitWindows && dayInfo.explicitWindows.length > 0 && effH >= 0 && effH < 24) {
      const wins = dayInfo.explicitWindows;
      const insideAny = wins.some(w => isHourInWindow(effH, w.sMin, w.eMin));
      if (!insideAny) {
        effH = Math.floor((wins[0].sMin % 1440) / 60);
      }
    }

    if (effH >= 0 && effH < 24) {
      acc.jamG[effH] += tr.n;
      if (!tr.isTip) acc.jamTrip[effH]++;
      acc.jamLoggedCount++;
      acc.jamTx[effH].push({
        tx: tr.tx,
        effH: effH,
        autoSpread: isAutoSpread,
        explicit: !!(tr.explicitRange || tr.explicitHour !== null)
      });
      if (dayInfo) dayInfo.tripHours.push(effH);
    }
  }
  delete acc._tripEntries;

  // 3. Pemetaan durasi Jam On-Bid ke slot 24 jam
  const entries = acc._jamEntries || [];
  for (let i = 0; i < entries.length; i++) {
    const item = entries[i];
    const dur = item.n;
    if (!(dur > 0)) continue;

    if (item.explicitRange) {
      const sMin = item.explicitRange.sMin;
      const eMin = item.explicitRange.eMin;
      for (let cur = sMin; cur < eMin; ) {
        const jamIdx = Math.floor((cur % 1440) / 60);
        const batasJamBerikut = (Math.floor(cur / 60) + 1) * 60;
        const segMenit = Math.min(eMin, batasJamBerikut) - cur;
        if (segMenit <= 0) break;
        acc.jamDurasi[jamIdx] += segMenit / 60;
        cur += segMenit;
      }
      continue;
    }

    const dayInfo = acc.hari[item.d];
    const th = dayInfo && Array.isArray(dayInfo.tripHours) ? dayInfo.tripHours : [];
    const durMin = Math.min(1440, dur * 60);

    if (th.length > 0) {
      const minH = Math.min.apply(null, th);
      const maxH = Math.max.apply(null, th);
      const spanStart = minH * 60;
      const spanEnd = (maxH + 1) * 60;
      const spanMin = spanEnd - spanStart;

      if (durMin <= spanMin) {
        const slotCount = maxH - minH + 1;
        const perSlot = dur / slotCount;
        for (let hIdx = minH; hIdx <= maxH; hIdx++) {
          acc.jamDurasi[hIdx % 24] += perSlot;
        }
      } else {
        const mid = (spanStart + spanEnd) / 2;
        let sMin = mid - durMin / 2;
        let eMin = mid + durMin / 2;
        if (sMin < 0) { eMin = Math.min(1440, eMin - sMin); sMin = 0; }
        if (eMin > 1440) { sMin = Math.max(0, sMin - (eMin - 1440)); eMin = 1440; }
        tambahDurasiKeRentangMenit(acc.jamDurasi, sMin, eMin);
      }
    } else if (item.h >= 0 && item.h < 24) {
      const endMin = (item.h + 1) * 60;
      const startMin = Math.max(0, endMin - durMin);
      tambahDurasiKeRentangMenit(acc.jamDurasi, startMin, endMin);
    }
  }
  delete acc._jamEntries;
}

function akumulasiTransaksiKeBucket(acc, t, energiMap) {
  const j = t.j || '';
  if (j === 'Tarik Tunai ATM' || j === 'Setor Tunai ke Bank' || j === 'Transfer Dompet') return;
  if (/^Pendapatan (Tamu|Lain)/.test(j)) { acc.lain += t.n; return; }
  if (/sewa les/i.test(j)) { acc.sewa += t.n; return; }

  if (t.k === 'GrabCar' || t.k === 'GoCar') {
    const h = acc.hari[t.d] || (acc.hari[t.d] = { g: 0, o: 0, jam: 0, km: 0, trips: 0, tripHours: [], explicitWindows: [] });
    if (j === 'Pendapatan Kotor') {
      acc.g += t.n;
      h.g += t.n;
      const isTip = /tip/i.test(t.ket);
      if (!isTip) {
        acc.trips++;
        h.trips++;
      }
      acc._tripEntries.push({
        tx: t,
        d: t.d,
        n: t.n,
        isTip: isTip,
        h: t.h,
        explicitRange: parseRentangWaktuKet(t.ket),
        explicitHour: parseJamTunggalKet(t.ket)
      });
    } else if (j === 'Bensin') {
      acc.bensin += t.n; h.o += t.n;
      const e = energiDari(t);
      const hargaTipe = (energiMap && energiMap[e.tipe]) ? energiMap[e.tipe] : HARGA_BBM;
      acc.liter += (e.qty && e.sat === 'L') ? e.qty : t.n / hargaTipe;
    } else if (j === 'Parkir') {
      acc.parkir += t.n; h.o += t.n;
    } else if (j === 'Tol / Bandara') {
      acc.tol += t.n; h.o += t.n;
    } else if (j === 'Komisi') {
      acc.komisi += t.n; h.o += t.n;
    } else if (j === 'Iuran / Fee Vendor') {
      acc.iuran += t.n; h.o += t.n;
    } else if (j === 'Charging / Listrik') {
      acc.charging += t.n; h.o += t.n;
      const e = energiDari(t);
      const hargaTipe = (energiMap && energiMap[e.tipe]) ? energiMap[e.tipe] : HARGA_KWH;
      acc.kwh += (e.qty && e.sat === 'kWh') ? e.qty : t.n / hargaTipe;
    } else if (j === 'Sewa Mobil') {
      acc.sewaMobil += t.n;
    } else if (j === 'Cuci Mobil' || j === 'Servis / Perawatan') {
      acc.cs += t.n;
    } else if (j === 'Jarak (KM)') {
      acc.km += t.n; h.km += t.n;
    } else if (j === 'Jam On-Bid') {
      acc.jam += t.n; h.jam += t.n;
      const rng = parseRentangWaktuKet(t.ket);
      if (rng) h.explicitWindows.push(rng);
      acc._jamEntries.push({ d: t.d, n: Number(t.n) || 0, h: t.h, explicitRange: rng });
    }
  } else if (t.k === 'Pribadi' || t.k === 'Keluarga') {
    if (j === 'Tagihan / Cicilan') acc.tagihan += t.n;
    else acc.pribadi += t.n;
    acc.pj[j] = (acc.pj[j] || 0) + t.n;
  }
}

function finalisasiBucket(a) {
  distribusikanTripDanJam(a);

  a.net = a.g - a.bensin - a.parkir - a.tol - a.komisi - a.iuran - a.charging - a.sewaMobil;
  const ds = Object.keys(a.hari).filter(d => a.hari[d].g > 0);
  a.aktif = ds.length;

  let gacor = null, topJam = null, topKm = null;
  for (let i = 0; i < ds.length; i++) {
    const d = ds[i], h = a.hari[d];
    const vNet = h.g - h.o;
    if (vNet > (gacor ? gacor.v : 0)) gacor = { d: d, v: vNet };
    const vJam = h.jam ? vNet / h.jam : 0;
    if (vJam > (topJam ? topJam.v : 0)) topJam = { d: d, v: vJam };
    if (h.km > (topKm ? topKm.v : 0)) topKm = { d: d, v: h.km };
  }
  a.gacor = gacor;
  a.topJam = topJam;
  a.topKm = topKm;

  a.sisa = a.net + a.sewa + a.lain - a.cs - a.pribadi - a.tagihan;
  a.rateJam = a.jam ? a.net / a.jam : 0;
  a.bensinKm = a.km ? a.bensin / a.km : 0;
  a.hasilKm = a.km ? a.net / a.km : 0;
  a.kmL = a.liter > 0 ? a.km / a.liter : 0;
  a.energiKm = a.km ? (a.bensin + a.charging) / a.km : 0;
  a.rasio = a.g ? (a.bensin + a.parkir + a.tol + a.komisi + a.iuran + a.charging + a.sewaMobil + a.cs) / a.g * 100 : 0;

  // Agregasi analisis jam gacor & efisiensi per blok waktu
  const netRatio = a.g > 0 ? Math.max(0, a.net / a.g) : 1;
  const totalLoggedG = a.jamG.reduce((s, x) => s + x, 0);
  const topJamList = a.jamG
    .map((val, jam) => ({
      jam: jam,
      g: val,
      trips: a.jamTrip[jam],
      durasi: a.jamDurasi[jam],
      rpJam: a.jamDurasi[jam] >= 0.25 ? (val * netRatio) / a.jamDurasi[jam] : 0
    }))
    .filter(x => x.g > 0)
    .sort((x, y) => y.g - x.g);

  const blok = ZONA_WAKTU.map(z => {
    let g = 0, trips = 0, durasi = 0;
    for (let h = 0; h < 24; h++) {
      if (z.cek(h)) {
        g += a.jamG[h];
        trips += a.jamTrip[h];
        durasi += a.jamDurasi[h];
      }
    }
    const bersihEst = g * netRatio;
    const rpJam = durasi >= 0.25 ? bersihEst / durasi : 0;
    const rpTrip = trips > 0 ? g / trips : 0;
    const pct = totalLoggedG > 0 ? (g / totalLoggedG) * 100 : 0;
    return {
      id: z.id,
      nama: z.nama,
      ikon: z.ikon,
      rentang: z.rentang,
      g: g,
      bersihEst: bersihEst,
      trips: trips,
      durasi: durasi,
      rpJam: rpJam,
      rpTrip: rpTrip,
      pct: pct
    };
  });

  const bestBlok = blok.slice().sort((x, y) => (y.rpJam || y.g) - (x.rpJam || x.g))[0];
  a.jamAnalisis = {
    perJam: a.jamG,
    perJamDurasi: a.jamDurasi,
    perJamTrip: a.jamTrip,
    perJamTx: a.jamTx,
    loggedCount: a.jamLoggedCount,
    totalLoggedG: totalLoggedG,
    top3: topJamList.slice(0, 3),
    blok: blok,
    bestBlok: bestBlok && bestBlok.g > 0 ? bestBlok : null,
    tripPerJam: a.jam > 0 ? a.trips / a.jam : 0
  };

  return a;
}

function hitung(list) {
  const a = buatBucketAkumulator();
  const energiMap = (DB && DB.set && DB.set.energi) || {};
  for (let i = 0; i < list.length; i++) {
    akumulasiTransaksiKeBucket(a, list[i], energiMap);
  }
  return finalisasiBucket(a);
}

// Memoized Single-Pass untuk 1 Tahun Penuh (12 bulan + Annual sekaligus)
let RINGKAS_CACHE = { key: '', annual: null, bulan: [] };

function getSinglePassTahun() {
  const energiMap = (DB && DB.set && DB.set.energi) || {};
  const first = ALL[0], last = ALL[ALL.length - 1];
  const sig = ALL.reduce((s, t) => s + (Number(t.n) || 0) + (t.ket ? t.ket.length : 0), 0);
  const key = TAHUN + '|' + ALL.length + '|' + sig + '|' +
    (first ? first.row + ':' + first.d + ':' + first.n + ':' + first.j : '') + '|' +
    (last ? last.row + ':' + last.d + ':' + last.n : '') + '|' +
    JSON.stringify(energiMap);

  if (RINGKAS_CACHE.key === key && RINGKAS_CACHE.annual) {
    return RINGKAS_CACHE;
  }

  const annualAcc = buatBucketAkumulator();
  const bulanAcc = Array.from({ length: 12 }, () => buatBucketAkumulator());
  const yPrefix = String(TAHUN) + '-';

  for (let i = 0; i < ALL.length; i++) {
    const t = ALL[i];
    if (!t.d || !t.d.startsWith(yPrefix)) continue;
    const mIdx = (+t.d.slice(5, 7)) - 1;
    akumulasiTransaksiKeBucket(annualAcc, t, energiMap);
    if (mIdx >= 0 && mIdx < 12) {
      akumulasiTransaksiKeBucket(bulanAcc[mIdx], t, energiMap);
    }
  }

  RINGKAS_CACHE = {
    key: key,
    annual: finalisasiBucket(annualAcc),
    bulan: bulanAcc.map(finalisasiBucket)
  };
  return RINGKAS_CACHE;
}

function sewaPerBulan() {
  const sp = getSinglePassTahun();
  const s = {};
  BULAN.forEach((b, i) => { s[b] = sp.bulan[i].sewa; });
  return s;
}

function ringkas(sel) {
  const sp = getSinglePassTahun();
  if (sel === 'ANNUAL') return sp.annual;
  const idx = BULAN.indexOf(sel);
  return idx >= 0 ? sp.bulan[idx] : sp.annual;
}

function netBulan(b) {
  const sp = getSinglePassTahun();
  const idx = BULAN.indexOf(b);
  return idx >= 0 ? sp.bulan[idx].net : 0;
}

// ===== KONTEKS BULAN & TARGET HARIAN DINAMIS BERBASIS HARI LIBUR =====
function konteks(sel) {
  const i = BULAN.indexOf(sel), now = new Date(), n = new Date(TAHUN, i + 1, 0).getDate();
  const isPastYear = now.getFullYear() > TAHUN;
  const isCurMonth = now.getFullYear() === TAHUN && now.getMonth() === i;
  const isPastMonth = isPastYear || (now.getFullYear() === TAHUN && now.getMonth() > i);
  const lewat = isPastMonth ? n : (isCurMonth ? now.getDate() : 0);
  const sisa = n - lewat;

  const liburPlan = Math.min(Math.max(0, n - 1), Math.max(0, Number(DB && DB.set && DB.set.libur) || 0));
  let liburTerpakai = 0;
  if (liburPlan > 0 && lewat > 0) {
    const r = ringkas(sel);
    const batasCek = isCurMonth ? Math.max(0, now.getDate() - 1) : lewat;
    const ym = TAHUN + '-' + pad(i + 1);
    for (let d = 1; d <= batasCek; d++) {
      const h = r.hari[ym + '-' + pad(d)];
      if (!h || !(h.g > 0)) liburTerpakai++;
    }
  }

  const sisaLibur = Math.max(0, liburPlan - liburTerpakai);
  const sisaKerja = isCurMonth ? Math.max(0, sisa - sisaLibur) : Math.max(0, sisa - liburPlan);
  const totalKerja = Math.max(1, n - liburPlan);

  return {
    n: n,
    lewat: lewat,
    sisa: sisa,
    liburPlan: liburPlan,
    liburTerpakai: liburTerpakai,
    sisaLibur: sisaLibur,
    sisaKerja: sisaKerja,
    totalKerja: totalKerja
  };
}

// ===== PERBANDINGAN BULAN LALU (MTD ADIL UNTUK BULAN BERJALAN) =====
function bandingData(sel) {
  const i = BULAN.indexOf(sel), y = i ? TAHUN : TAHUN - 1, m = i ? i - 1 : 11;
  const ymPrev = y + '-' + pad(m + 1);
  const now = new Date();
  const isCurrentMonth = (TAHUN === now.getFullYear() && i === now.getMonth());
  const prevDaysInMonth = new Date(y, m + 1, 0).getDate();
  const mtdCutoff = Math.min(now.getDate(), prevDaysInMonth);
  const cutoffStr = ymPrev + '-' + pad(mtdCutoff);

  const a = ringkas(sel);
  const prevAll = ALL.filter(t => t.d.startsWith(ymPrev));
  const bFull = hitung(prevAll);
  const bMtd = isCurrentMonth ? hitung(prevAll.filter(t => t.d <= cutoffStr)) : bFull;

  return {
    a: a,
    b: isCurrentMonth ? bMtd : bFull,
    bFull: bFull,
    nama: BULAN[m],
    isMtd: isCurrentMonth,
    mtdDay: mtdCutoff
  };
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
