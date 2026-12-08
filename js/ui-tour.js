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