// ===== KOMPONEN VISUAL & GRAFIK =====
const singkat = n => { const a = Math.abs(n); if (a >= 1e6) return (n / 1e6).toFixed(2).replace(/\.?0+$/, '').replace('.', ',') + 'jt'; if (a >= 1e3) return Math.round(n / 1e3) + 'rb'; return String(Math.round(n)); };

function chart(vals, labs, warna, hiIdxSet) {
  const W = 320, H = 100, n = vals.length, vert = n > 7, T = vert ? 34 : 16, mx = Math.max.apply(null, vals.concat([1])), bw = W / n;
  return '<svg viewBox="0 0 ' + W + ' ' + (T + H + 16) + '" class="w-full">' + vals.map((v, i) => {
    const h = Math.max(v / mx * H, 2), y = T + H - h, cx = i * bw + bw / 2;
    const isHi = hiIdxSet && hiIdxSet.has(i);
    const fill = v > 0 ? (isHi ? '#059669' : warna) : '#e2ebe6';
    const textFill = isHi ? '#047857' : '#065f46';
    const t = v > 0 ? (vert ? '<text transform="translate(' + (cx + 3) + ' ' + (y - 3) + ') rotate(-90)" font-size="9" font-weight="700" fill="' + textFill + '">' + singkat(v) + '</text>'
      : '<text x="' + cx + '" y="' + (y - 4) + '" font-size="10" font-weight="700" text-anchor="middle" fill="' + textFill + '">' + singkat(v) + '</text>') : '';
    return '<rect x="' + (i * bw + 1) + '" y="' + y + '" width="' + Math.max(bw - 2, 1) + '" height="' + h + '" rx="2" fill="' + fill + '"/>' + t +
      (labs[i] ? '<text x="' + cx + '" y="' + (T + H + 12) + '" font-size="9" text-anchor="middle" fill="#6b7c75">' + labs[i] + '</text>' : '');
  }).join('') + '</svg>';
}

const sec = (judul, sub, isi, cls) => '<div class="card p-5 ' + (cls || '') + '"><h3 class="font-bold text-sm">' + judul + '</h3>' + (sub ? '<p class="text-[11px] text-slate-500 mt-0.5">' + sub + '</p>' : '') + '<div class="mt-3">' + isi + '</div></div>';
const grid = arr => '<div class="grid grid-cols-2 gap-2.5">' + arr.map(x => '<div class="bg-slate-50 rounded-xl p-3"><p class="lbl">' + x[0] + '</p><p class="text-sm font-extrabold mt-0.5 ' + (x[3] || '') + '">' + x[1] + '</p><p class="text-[10px] text-slate-400">' + (x[2] || '') + '</p></div>').join('') + '</div>';
const kosong = '<p class="text-xs text-slate-400 py-2">Belum ada data untuk periode ini.</p>';

function platformCard(sel) {
  const inP = TX.filter(t => sel === 'ANNUAL' || bulanDari(t) === sel);
  const gList = inP.filter(t => t.k === 'GrabCar');
  const oList = inP.filter(t => t.k === 'GoCar');
  const gr = hitung(gList), go = hitung(oList);
  const tGr = gr.trips, tGo = go.trips;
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

// ===== RENDER UTAMA DASHBOARD (LAZY PER TAB) =====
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
    $('analisis').innerHTML = tren12BulanCard() + jamCard(sel, r) + platformCard(sel) + (ann ? '' : kalenderCard(sel, r) + kalenderKeluarCard(sel) + bandingCard(sel) + anggaranCard(r)) +
      sec('⚡ Efisiensi operasional', 'Periode: ' + (ann ? 'satu tahun' : sel), grid([
        ['Bersih / jam on-bid', rp(r.rateJam), 'Bersih ÷ jam on-bid', 'text-emerald-700'], ['Bensin / KM', rp(r.bensinKm), 'Bensin ÷ KM'],
        ['Hasil bersih / KM', rp(r.hasilKm), 'Bersih ÷ KM'], ['Konsumsi BBM', r.liter > 0 ? r.kmL.toFixed(1) + ' KM/L' : '-', r.liter > 0 ? 'Isi jumlah liter agar akurat' : 'Tidak ada pembelian BBM'],
        ['Rasio operasional', r.rasio.toFixed(1) + '%', 'Biaya ÷ pendapatan kotor'], ['Hari aktif', r.aktif + ' hari', 'Rata-rata ' + rp(r.aktif ? r.net / r.aktif : 0) + '/hari']].concat(r.charging > 0 ? [['Biaya charging / KM', rp(r.km ? r.charging / r.km : 0), 'Charging ÷ KM'], ['Konsumsi listrik', r.kwh > 0 && r.km ? (r.kwh / r.km * 100).toFixed(1) + ' kWh/100 KM' : '-', 'Isi kWh saat mencatat charging']] : []))) +
      sec('🏆 Rekor periode ini', '', grid([
        ['Hari paling gacor', r.gacor ? tgl(r.gacor.d) : '-', r.gacor ? rp(r.gacor.v) : ''], ['Hasil/jam terbaik', r.topJam ? tgl(r.topJam.d) : '-', r.topJam ? rp(r.topJam.v) + '/jam' : ''],
        ['Jarak terjauh', r.topKm ? tgl(r.topKm.d) : '-', r.topKm ? kmFmt(r.topKm.v) : ''], ['Rata-rata jam/hari', jamFmt(r.aktif ? r.jam / r.aktif : 0), 'Per hari narik']])) +
      sec('🧾 Ke mana uang pergi', 'Total pengeluaran ' + rp(kp.tot), kp.html) +
      sec('📅 Rata-rata bersih per hari', 'Hari tersibuk: ' + mg.top, mg.svg) +
      energiCard(sel);
  }
  TAB_DIRTY[n] = false;
}

function render() {
  if (!DB) return;
  TAB_DIRTY = { beranda:true, riwayat:true, dompet:true, tour:true, cicilan:true, analisis:true };

  const nama = (DB.set && DB.set.nama) || 'Bli Gede';
  $('sapaUser').textContent = 'Halo, ' + nama + ' 👋';
  if (USER && USER.email) $('userBadge').textContent = USER.email + ' · Pro V18.5';

  isiDropdownDompetCepat();

  const sel = $('periode').value, ann = sel === 'ANNUAL', r = ringkas(sel);
  $('badge').textContent = ann ? 'Tahun ' + TAHUN : sel;
  $('net').textContent = rp(r.net);
  $('netSub').innerHTML = 'Kotor ' + rp(r.g) + ' − biaya narik ' + rp(r.g - r.net) + (ann ? '' : bandingHero(sel));
  const tg = ann ? targetTahun() : targetBulan(BULAN.indexOf(sel), TAHUN), pct = tg > 0 ? r.net / tg * 100 : 0;
  $('tgtLbl').textContent = 'Target ' + (TARGET_MANUAL > 0 ? '' : 'realistis ') + (ann ? 'tahunan ' : 'bulanan ') + rp(tg);
  const rin = (TARGET_MANUAL > 0 || ann) ? null : targetRinci(BULAN.indexOf(sel), TAHUN);
  const liburInfo = (!ann && (DB.set && DB.set.libur > 0)) ? ' · Jatah libur: <b>' + DB.set.libur + ' hari/bln</b>' : '';
  $('tgtNote').innerHTML = (TARGET_MANUAL > 0 ? 'Target manual dari ⚙️ Pengaturan.' : ann ? 'Jumlah target realistis 12 bulan. Atur manual di ⚙️ Pengaturan.' : '<b>Target realistis</b> = belanja pribadi rata-rata ' + rp(rin.p) + ' + cuci/servis ' + rp(rin.cs) + ' + cicilan bulan ini ' + rp(rin.cic) + ' + cadangan 10% ' + rp(rin.cad) + (rin.pm ? ' − pendapatan lain tercatat ' + rp(rin.pm) : '') + '. Dengan bersih sebesar ini, sisa ditabung tidak minus.' + (rin.min ? ' Batas minimal Rp1.000.000 dipakai karena kebutuhan bulan ini lebih kecil.' : '')) + liburInfo;
  $('tgtPct').textContent = pct.toFixed(1) + '%';
  $('tgtBar').style.width = Math.min(Math.max(pct, 0), 100) + '%';
  const sisaT = Math.max(0, tg - r.net); let cells, chip = null;
  if (ann) {
    const aktif = BULAN.filter(b => netBulan(b) > 0), gb = aktif.reduce((b, x) => netBulan(x) > (b ? netBulan(b) : 0) ? x : b, null);
    cells = [['Sisa target', rp(sisaT)], ['Rata-rata/bulan', rp(aktif.length ? r.net / aktif.length : 0)], ['Bulan gacor', gb || '-']];
  } else {
    const k = konteks(sel);
    const hariKerjaLewat = k.liburPlan > 0 ? Math.max(0, k.lewat - k.liburTerpakai) : k.lewat;
    const proy = hariKerjaLewat > 0 ? (r.net / hariKerjaLewat) * (k.liburPlan > 0 ? k.totalKerja : k.n) : 0;
    const lblSisa = k.sisa === 0 ? 'Sisa hari' : (k.liburPlan > 0 ? 'Min/hr (' + k.sisaKerja + ' hr kerja)' : 'Minimal/hari (' + k.sisa + ' hr)');
    const valSisa = k.sisa === 0 ? '0' : (k.sisaKerja > 0 ? rp(sisaT / k.sisaKerja) : (sisaT > 0 ? rp(sisaT) : 'Rp0'));
    cells = [['Sisa target', rp(sisaT)], [lblSisa, valSisa], ['Proyeksi akhir bulan', rp(k.sisa ? proy : r.net)]];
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
  const validTabs = ['beranda','riwayat','dompet','tour','cicilan','analisis'];
  if (validTabs.indexOf(n) < 0) n = 'beranda';
  CUR_TAB = n;
  try { sessionStorage.setItem('dash_active_tab', n); } catch (e) {}
  validTabs.forEach(t => {
    $('tab-' + t).classList.toggle('hidden', t !== n);
    $('nav-' + t).className = 'flex-1 flex flex-col items-center text-[9.5px] ' + (t === n ? 'text-emerald-700 font-bold' : 'text-slate-400 font-semibold');
    $('tnav-' + t).className = 'px-3.5 py-2 rounded-xl text-xs font-bold ' + (t === n ? 'bg-white text-emerald-800' : 'text-emerald-100 hover:bg-emerald-800');
  });
  if (TAB_DIRTY[n]) renderTabContent(n);
  window.scrollTo(0, 0);
}

// ===== NOTIFIKASI, PERBANDINGAN, INPUT CEPAT & TIMER =====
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
function bandingHero(sel) {
  const d = bandingData(sel);
  if (!d.b.net) return '';
  const lbl = d.isMtd ? '1–' + d.mtdDay + ' ' + d.nama.slice(0, 3) : d.nama;
  return ' · ' + dl(d.a.net, d.b.net, 1) + ' vs ' + lbl;
}
function bandingCard(sel) {
  const d = bandingData(sel), a = d.a, b = d.b, R = [['Hasil bersih',a.net,b.net,1,rp], ['Pendapatan kotor',a.g,b.g,1,rp], ['Belanja pribadi',a.pribadi,b.pribadi,0,rp], ['Bensin',a.bensin,b.bensin,0,rp], ['Jarak',a.km,b.km,1,kmFmt], ['Jam on-bid',a.jam,b.jam,1,jamFmt]];
  const sub = d.isMtd
    ? 'Perbandingan adil tgl 1–' + d.mtdDay + ' vs 1–' + d.mtdDay + ' ' + d.nama + ' (sebulan penuh ' + d.nama + ': ' + rp(d.bFull.net) + ')'
    : 'Angka dalam kurung = ' + d.nama;
  return sec('📊 Dibanding bulan lalu', sub, R.map(x => '<div class="flex justify-between items-center py-1.5 text-xs border-b border-slate-100 last:border-0"><span class="font-semibold">' + x[0] + '</span><span class="text-right"><b>' + x[4](x[1]) + '</b> <span class="text-slate-400">(' + x[4](x[2]) + ')</span> ' + dl(x[1], x[2], x[3]) + '</span></div>').join(''));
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
    loadData(true, true);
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
  const wid = $('tripM') ? $('tripM').value : walletPrimaryId();
  const wObj = getWallets().find(w => w.id === wid);
  const cleanKet = String(q.ket || '').replace(/\s*\$[^\s#@~$]+/g, '').trim();
  const ketFinal = (cleanKet + ' $' + wid).trim();
  try {
    const r = await API.add({tanggal:iso(new Date()), kategori:q.k, jenis:q.j, keterangan:ketFinal, nominal:q.n});
    if (!r.ok) throw new Error(r.error);
    toast('Tersimpan: ' + q.label + ' (' + (wObj ? wObj.n : wid) + ') ' + rp(q.n));
    loadData(true, true);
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
    loadData(true, true);
  } catch (er) { toast('Gagal: ' + er.message, true); }
  sibuk = false;
}

function renderHariIni() {
  const now = new Date(), h = iso(now), n = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const a = hitung(ALL.filter(t => t.d === h)), b = hitung(ALL.filter(t => t.d.slice(0, 7) === h.slice(0, 7)));
  const k = konteks(BULAN[now.getMonth()]);
  const sisaKalender = n - now.getDate() + 1;
  const sisaHariKerja = k.liburPlan > 0 ? Math.max(1, sisaKalender - k.sisaLibur) : sisaKalender;
  const perHari = Math.max(0, targetBulan(now.getMonth(), now.getFullYear()) - (b.net - a.net)) / sisaHariKerja;
  const kurang = Math.max(0, perHari - a.net), pct = perHari > 0 ? Math.min(100, Math.max(0, a.net / perHari * 100)) : 100;
  const chip = perHari <= 0 ? ['Target bulan aman ✓', 'bg-emerald-100 text-emerald-700'] : kurang ? ['Kurang ' + rp(kurang), 'bg-amber-100 text-amber-700'] : ['Target harian tercapai ✓', 'bg-emerald-100 text-emerald-700'];
  const ketHari = k.liburPlan > 0
    ? 'butuh ' + rp(perHari) + '/hari kerja (' + sisaHariKerja + ' hr kerja tersisa, sisa jatah libur ' + k.sisaLibur + ' hr)'
    : 'butuh ' + rp(perHari) + '/hari (' + sisaKalender + ' hari tersisa, termasuk hari ini)';
  $('hariIni').innerHTML = '<div class="flex justify-between items-center gap-2"><span class="lbl">📆 Hari ini · ' + HARI[now.getDay()] + ', ' + tgl(h) + '</span><span class="text-[10px] font-bold px-2.5 py-0.5 rounded-full ' + chip[1] + '">' + chip[0] + '</span></div>' +
    '<p class="text-2xl font-extrabold text-emerald-700 mt-1">' + rp(a.net) + '</p>' +
    '<p class="text-xs text-slate-500">Kotor ' + rp(a.g) + ' · ' + jumlahTrip(h) + ' trip' + (a.jam ? ' · ' + jamFmt(a.jam) + ' · ' + rp(a.net / a.jam) + '/jam' : '') + '</p>' +
    '<div class="h-2 bg-slate-100 rounded-full overflow-hidden mt-3"><div class="h-full bg-emerald-500 rounded-full" style="width:' + pct + '%"></div></div>' +
    '<p class="text-[11px] text-slate-500 mt-1.5">Agar target bulan ' + rp(targetBulan(now.getMonth(), now.getFullYear())) + ' tercapai: ' + (perHari > 0 ? ketHari : 'target sudah terlampaui') + '</p>';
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
