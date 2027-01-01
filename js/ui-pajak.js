// ===== MODUL REKAP BULANAN & TAHUNAN SPT PAJAK (CORETAX DJP) =====
let PAJAK_MODAL = null; // null | { tahun, tab: 'tahunan' | 'bulanan' | 'profil', bulanIdx, loading }
let PAJAK_YEAR_CACHE = {};

function getPajakProfil() {
  const saved = (typeof DB !== 'undefined' && DB && DB.set && DB.set.pajak_profile) || {};
  let local = {};
  try {
    local = JSON.parse(localStorage.getItem('dash_pajak_profile_v1') || '{}');
  } catch (e) {}
  const merged = Object.assign({
    nama: 'Gede Agus Aditya Dharma Serna Putra',
    npwp: '',
    klu: '49422 - Angkutan Bermotor Untuk Penumpang Umum / Online & Pariwisata',
    alamat: 'Ungasan, Kec. Kuta Selatan, Kab. Badung, Bali',
    skema: 'pp55'
  }, local, saved);
  return merged;
}

async function simpanPajakProfil(e) {
  e.preventDefault();
  const profil = {
    nama: ($('pjNama').value || '').trim() || 'Gede Agus Aditya Dharma Serna Putra',
    npwp: ($('pjNpwp').value || '').trim(),
    klu: ($('pjKlu').value || '').trim(),
    alamat: ($('pjAlamat').value || '').trim(),
    skema: $('pjSkema') ? $('pjSkema').value : 'pp55'
  };
  try {
    localStorage.setItem('dash_pajak_profile_v1', JSON.stringify(profil));
  } catch (err) {}

  if (typeof API !== 'undefined' && API.set) {
    try {
      const r = await API.set({ pajak_profile: profil });
      if (r && r.ok && typeof DB !== 'undefined' && DB && DB.set) {
        DB.set.pajak_profile = profil;
      }
    } catch (err) {}
  }
  toast('Identitas Wajib Pajak tersimpan ✅');
  if (PAJAK_MODAL) {
    PAJAK_MODAL.tab = 'tahunan';
    renderPajakModal();
  }
}

function getTxNomPajak(t) {
  if (!t) return 0;
  const raw = t.n ?? t.nominal ?? t.v ?? t.nom ?? t.a ?? 0;
  return Math.abs(Number(raw)) || 0;
}

async function muatTransaksiPajakTahun(tahun, force) {
  const yr = String(tahun);
  if (!force && PAJAK_YEAR_CACHE[yr]) return PAJAK_YEAR_CACHE[yr];

  if (typeof sb !== 'undefined' && sb && typeof USER !== 'undefined' && USER && USER.id) {
    try {
      let allRows = [];
      let from = 0;
      const step = 1000;
      while (true) {
        const { data, error } = await sb
          .from('transactions')
          .select('*')
          .gte('tanggal', yr + '-01-01')
          .lte('tanggal', yr + '-12-31')
          .order('tanggal', { ascending: true })
          .range(from, from + step - 1);
        if (error) throw error;
        if (!Array.isArray(data) || data.length === 0) break;
        allRows = allRows.concat(data);
        if (data.length < step) break;
        from += step;
      }
      const mapped = allRows.map(r => ({
        id: r.id,
        d: r.tanggal,
        k: r.kategori,
        j: r.jenis,
        ket: r.keterangan,
        n: Number(r.nominal) || 0
      }));
      PAJAK_YEAR_CACHE[yr] = mapped;
      return mapped;
    } catch (e) {
      // Fallback ke data lokal jika offline
    }
  }

  const localAll = (typeof ALL !== 'undefined' && Array.isArray(ALL)) ? ALL : [];
  return localAll.filter(t => String(t.d || t.tanggal || '').startsWith(yr + '-'));
}

function klasifikasiTxPajak(t) {
  const kat = String(t.k || t.kategori || '').trim().toLowerCase();
  const jns = String(t.j || t.jenis || '').trim().toLowerCase();

  // 1. Metrik non-rupiah (Jam On-Bid & Jarak KM)
  if (jns.includes('jam') || jns.includes('on-bid') || jns.includes('jarak') || jns === 'km' || jns.includes('(km)')) {
    return 'metric';
  }

  // 2. Mutasi internal / tabungan / transfer antar dompet
  if (
    kat.includes('tabungan') ||
    jns.includes('transfer') ||
    jns.includes('tarik tunai') ||
    jns.includes('setor tunai') ||
    jns.startsWith('setor ') ||
    jns.startsWith('tarik ')
  ) {
    return 'internal';
  }

  // 3. Peredaran Bruto Transportasi Online (GrabCar & GoCar)
  const isPendKotor =
    jns.includes('pendapatan kotor') ||
    jns === 'pendapatan' ||
    jns.includes('tarif') ||
    jns.includes('tips') ||
    ((kat === 'grabcar' || kat === 'gocar') && jns.includes('pendapatan'));

  if (isPendKotor) {
    if (kat === 'tour') return 'bruto_jasa';
    return 'bruto_ojol';
  }

  // 4. Peredaran Bruto Tour, Sewa/Les, Jasa IT/Freelance & Pendapatan Lain
  if (
    kat.includes('pendapatan') ||
    kat === 'tour' ||
    jns.includes('pendapatan lain') ||
    jns.includes('sewa') ||
    jns.includes('les') ||
    jns.includes('gaji') ||
    jns.includes('bonus') ||
    jns.includes('freelance')
  ) {
    return 'bruto_jasa';
  }

  // 5. Biaya Operasional Usaha (Komisi, BBM, Tol, Parkir, Cuci, Servis, Iuran)
  const isKatUsaha = kat === 'grabcar' || kat === 'gocar' || kat === 'tour' || kat.includes('operasional') || kat.includes('narik');
  const isJnsUsaha =
    jns.includes('komisi') || jns.includes('bbm') || jns.includes('bensin') || jns.includes('listrik') ||
    jns.includes('tol') || jns.includes('parkir') || jns.includes('iuran') || jns.includes('cuci') || jns.includes('servis');
  if (isKatUsaha || isJnsUsaha) {
    return 'biaya_usaha';
  }

  // 6. Pengeluaran Pribadi & Keluarga (dikecualikan dari SPT Usaha)
  return 'pribadi';
}

function hitungRekapPajakTahunan(tahun) {
  const yr = String(tahun);
  const list = PAJAK_YEAR_CACHE[yr] || [];
  const namaBulan = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
  ];

  const months = namaBulan.map((nama, idx) => ({
    idx: idx,
    kode: String(idx + 1).padStart(2, '0'),
    nama: nama,
    brutoOjol: 0,
    brutoJasa: 0,
    totalBruto: 0,
    kumulatifBruto: 0,
    dppPphFinal: 0,
    pphFinal: 0,
    biayaUsaha: 0,
    netoUsaha: 0,
    pribadi: 0,
    internal: 0,
    txUsaha: []
  }));

  list.forEach(t => {
    const dStr = String(t.d || t.tanggal || '');
    if (!dStr.startsWith(yr + '-')) return;
    const mIdx = parseInt(dStr.slice(5, 7), 10) - 1;
    if (mIdx < 0 || mIdx > 11) return;

    const nom = getTxNomPajak(t);
    if (nom <= 0) return;

    const jenisPajak = klasifikasiTxPajak(t);
    const m = months[mIdx];

    if (jenisPajak === 'bruto_ojol') {
      m.brutoOjol += nom;
      m.txUsaha.push(Object.assign({}, t, { _tipe: 'Bruto Transportasi Online', _nom: nom }));
    } else if (jenisPajak === 'bruto_jasa') {
      m.brutoJasa += nom;
      m.txUsaha.push(Object.assign({}, t, { _tipe: 'Bruto Tour / Jasa / Lainnya', _nom: nom }));
    } else if (jenisPajak === 'biaya_usaha') {
      m.biayaUsaha += nom;
    } else if (jenisPajak === 'pribadi') {
      m.pribadi += nom;
    } else if (jenisPajak === 'internal') {
      m.internal += nom;
    }
  });

  const BATAS_BEBAS_UMKM = 500000000;
  let kumulatifSebelum = 0;
  let totOjol = 0, totJasa = 0, totBruto = 0, totDpp = 0, totPph = 0, totBiaya = 0, totNeto = 0, totPribadi = 0;

  months.forEach(m => {
    m.totalBruto = m.brutoOjol + m.brutoJasa;
    const kumulatifSesudah = kumulatifSebelum + m.totalBruto;
    m.kumulatifBruto = kumulatifSesudah;

    if (kumulatifSesudah <= BATAS_BEBAS_UMKM) {
      m.dppPphFinal = 0;
    } else if (kumulatifSebelum >= BATAS_BEBAS_UMKM) {
      m.dppPphFinal = m.totalBruto;
    } else {
      m.dppPphFinal = kumulatifSesudah - BATAS_BEBAS_UMKM;
    }

    m.pphFinal = Math.round(m.dppPphFinal * 0.005);
    m.netoUsaha = m.totalBruto - m.biayaUsaha;
    kumulatifSebelum = kumulatifSesudah;

    totOjol += m.brutoOjol;
    totJasa += m.brutoJasa;
    totBruto += m.totalBruto;
    totDpp += m.dppPphFinal;
    totPph += m.pphFinal;
    totBiaya += m.biayaUsaha;
    totNeto += m.netoUsaha;
    totPribadi += m.pribadi;
  });

  const persenKuota = Math.min(100, Math.round((totBruto / BATAS_BEBAS_UMKM) * 1000) / 10);
  const sisaKuotaBebas = Math.max(0, BATAS_BEBAS_UMKM - totBruto);

  return {
    tahun: yr,
    months: months,
    totOjol: totOjol,
    totJasa: totJasa,
    totBruto: totBruto,
    totDpp: totDpp,
    totPph: totPph,
    totBiaya: totBiaya,
    totNeto: totNeto,
    totPribadi: totPribadi,
    batasBebas: BATAS_BEBAS_UMKM,
    persenKuota: persenKuota,
    sisaKuotaBebas: sisaKuotaBebas
  };
}

async function bukaRekapPajakModal(tahun) {
  const defaultTahun = tahun || (typeof TAHUN !== 'undefined' ? String(TAHUN) : String(new Date().getFullYear() - 1));
  const curMonth = new Date().getMonth();
  const needLoad = !PAJAK_YEAR_CACHE[String(defaultTahun)];
  PAJAK_MODAL = {
    tahun: String(defaultTahun),
    tab: 'tahunan',
    bulanIdx: curMonth,
    loading: needLoad
  };
  renderPajakModal();
  if (needLoad) {
    await muatTransaksiPajakTahun(defaultTahun, false);
    if (PAJAK_MODAL && PAJAK_MODAL.tahun === String(defaultTahun)) {
      PAJAK_MODAL.loading = false;
      renderPajakModal();
    }
  }
}

function tutupPajakModal() {
  PAJAK_MODAL = null;
  renderPajakModal();
}

async function gantiTahunPajakModal(yr, forceRefresh) {
  if (!PAJAK_MODAL) return;
  PAJAK_MODAL.tahun = String(yr);
  PAJAK_MODAL.loading = true;
  renderPajakModal();
  await muatTransaksiPajakTahun(yr, !!forceRefresh);
  if (PAJAK_MODAL && PAJAK_MODAL.tahun === String(yr)) {
    PAJAK_MODAL.loading = false;
    renderPajakModal();
  }
}

function gantiTabPajakModal(t) {
  if (!PAJAK_MODAL) return;
  PAJAK_MODAL.tab = t;
  renderPajakModal();
}

function gantiBulanPajakModal(idx) {
  if (!PAJAK_MODAL) return;
  PAJAK_MODAL.bulanIdx = Number(idx) || 0;
  renderPajakModal();
}

function getOpsiTahunPajak() {
  const nowY = new Date().getFullYear();
  const setY = new Set([nowY, nowY - 1, nowY - 2]);
  if (typeof TAHUN !== 'undefined' && TAHUN) setY.add(Number(TAHUN));
  return Array.from(setY).sort((a, b) => b - a);
}

function unduhCsvPajakCoretax() {
  if (!PAJAK_MODAL) return;
  const profil = getPajakProfil();
  const data = hitungRekapPajakTahunan(PAJAK_MODAL.tahun);

  const q = v => '"' + String(v ?? '').replace(/"/g, '""') + '"';
  const rows = [
    ['REKAPITULASI PEREDARAN BRUTO & PENGHITUNGAN PPh FINAL (PP 55/2022) - LAMPIRAN SPT TAHUNAN CORETAX'],
    ['Nama Wajib Pajak', profil.nama],
    ['NIK / NPWP 16 Digit', profil.npwp || '-'],
    ['KLU / Jenis Usaha', profil.klu],
    ['Alamat Usaha', profil.alamat],
    ['Tahun Pajak', data.tahun],
    [],
    [
      'Masa Pajak',
      'Bulan',
      'Bruto Transportasi Online (Rp)',
      'Bruto Tour / Jasa / Lainnya (Rp)',
      'Jumlah Peredaran Bruto (Rp)',
      'Akumulasi Peredaran Bruto (Rp)',
      'Bruto Kena Pajak Di Atas 500 Jt (Rp)',
      'PPh Final 0.5% Terutang (Rp)',
      'Biaya Operasional Usaha (Info) (Rp)',
      'Penghasilan Neto Usaha (Info) (Rp)'
    ]
  ];

  data.months.forEach(m => {
    rows.push([
      m.kode,
      m.nama,
      m.brutoOjol,
      m.brutoJasa,
      m.totalBruto,
      m.kumulatifBruto,
      m.dppPphFinal,
      m.pphFinal,
      m.biayaUsaha,
      m.netoUsaha
    ]);
  });

  rows.push([
    'TOTAL',
    'Setahun (' + data.tahun + ')',
    data.totOjol,
    data.totJasa,
    data.totBruto,
    data.totBruto,
    data.totDpp,
    data.totPph,
    data.totBiaya,
    data.totNeto
  ]);

  rows.push([]);
  rows.push(['Catatan: Transaksi pribadi/keluarga (' + rp(data.totPribadi) + ') dan mutasi transfer antar dompet telah dipisahkan sesuai ketentuan pencatatan Wajib Pajak Orang Pribadi.']);

  const csvContent = '\uFEFF' + rows.map(r => r.map(q).join(';')).join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'Rekap_Peredaran_Bruto_SPT_' + data.tahun + '.csv';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  toast('File CSV SPT Tahun ' + data.tahun + ' diunduh ✅');
}

function bangunHtmlCetakSpt(profil, data) {
  const tglCetak = new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
  const rowsHtml = data.months.map(m =>
    '<tr>' +
      '<td style="text-align:center;">' + m.kode + '</td>' +
      '<td>' + esc(m.nama) + ' ' + esc(data.tahun) + '</td>' +
      '<td style="text-align:right;">' + rp(m.brutoOjol) + '</td>' +
      '<td style="text-align:right;">' + rp(m.brutoJasa) + '</td>' +
      '<td style="text-align:right;font-weight:700;">' + rp(m.totalBruto) + '</td>' +
      '<td style="text-align:right;">' + rp(m.kumulatifBruto) + '</td>' +
      '<td style="text-align:right;font-weight:700;">' + rp(m.pphFinal) + '</td>' +
    '</tr>'
  ).join('');

  return '<div style="font-family:Arial,Helvetica,sans-serif;color:#0f172a;font-size:11px;line-height:1.45;">' +
    '<div style="border-bottom:2px solid #064e3b;padding-bottom:10px;margin-bottom:12px;">' +
      '<div style="font-size:14px;font-weight:800;color:#064e3b;text-transform:uppercase;">Rekapitulasi Peredaran Bruto dan Penghitungan PPh Final (PP 55/2022)</div>' +
      '<div style="font-size:11px;color:#475569;margin-top:2px;">Lampiran Pencatatan SPT Tahunan Pajak Penghasilan Wajib Pajak Orang Pribadi (Coretax DJP)</div>' +
    '</div>' +

    '<table style="width:100%;border-collapse:collapse;margin-bottom:12px;font-size:11px;">' +
      '<tr><td style="width:170px;padding:3px 0;color:#475569;">Nama Wajib Pajak</td><td style="padding:3px 0;font-weight:700;">: ' + esc(profil.nama) + '</td></tr>' +
      '<tr><td style="padding:3px 0;color:#475569;">NIK / NPWP (16 Digit)</td><td style="padding:3px 0;font-weight:700;">: ' + esc(profil.npwp || '-') + '</td></tr>' +
      '<tr><td style="padding:3px 0;color:#475569;">KLU / Kegiatan Usaha</td><td style="padding:3px 0;">: ' + esc(profil.klu) + '</td></tr>' +
      '<tr><td style="padding:3px 0;color:#475569;">Alamat Usaha / Domisili</td><td style="padding:3px 0;">: ' + esc(profil.alamat) + '</td></tr>' +
      '<tr><td style="padding:3px 0;color:#475569;">Tahun Pajak</td><td style="padding:3px 0;font-weight:700;">: ' + esc(data.tahun) + '</td></tr>' +
    '</table>' +

    '<table style="width:100%;border-collapse:collapse;font-size:10.5px;">' +
      '<thead>' +
        '<tr style="background:#064e3b;color:#ffffff;">' +
          '<th style="border:1px solid #cbd5e1;padding:6px 5px;width:38px;">Masa</th>' +
          '<th style="border:1px solid #cbd5e1;padding:6px 6px;text-align:left;">Bulan Pajak</th>' +
          '<th style="border:1px solid #cbd5e1;padding:6px 6px;text-align:right;">Bruto Transportasi Online</th>' +
          '<th style="border:1px solid #cbd5e1;padding:6px 6px;text-align:right;">Bruto Tour / Jasa Lain</th>' +
          '<th style="border:1px solid #cbd5e1;padding:6px 6px;text-align:right;">Jumlah Peredaran Bruto</th>' +
          '<th style="border:1px solid #cbd5e1;padding:6px 6px;text-align:right;">Akumulasi Bruto</th>' +
          '<th style="border:1px solid #cbd5e1;padding:6px 6px;text-align:right;">PPh Final 0,5%</th>' +
        '</tr>' +
      '</thead>' +
      '<tbody>' +
        rowsHtml +
        '<tr style="background:#ecfdf5;font-weight:800;">' +
          '<td colspan="2" style="border:1px solid #94a3b8;padding:7px 6px;">TOTAL SETAHUN (' + esc(data.tahun) + ')</td>' +
          '<td style="border:1px solid #94a3b8;padding:7px 6px;text-align:right;">' + rp(data.totOjol) + '</td>' +
          '<td style="border:1px solid #94a3b8;padding:7px 6px;text-align:right;">' + rp(data.totJasa) + '</td>' +
          '<td style="border:1px solid #94a3b8;padding:7px 6px;text-align:right;">' + rp(data.totBruto) + '</td>' +
          '<td style="border:1px solid #94a3b8;padding:7px 6px;text-align:right;">' + rp(data.totBruto) + '</td>' +
          '<td style="border:1px solid #94a3b8;padding:7px 6px;text-align:right;">' + rp(data.totPph) + '</td>' +
        '</tr>' +
      '</tbody>' +
    '</table>' +

    '<div style="margin-top:12px;padding:8px 10px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:6px;font-size:10px;color:#334155;">' +
      '<b>Keterangan Pencatatan:</b><br>' +
      '1. Berdasarkan PP 55 Tahun 2022, Wajib Pajak Orang Pribadi UMKM dengan peredaran bruto sampai dengan Rp500.000.000 dalam 1 (satu) tahun pajak tidak dikenai PPh Final (tarif 0%).<br>' +
      '2. Biaya operasional usaha tercatat sebesar <b>' + rp(data.totBiaya) + '</b> (penghasilan neto usaha <b>' + rp(data.totNeto) + '</b>). Pengeluaran pribadi/keluarga (<b>' + rp(data.totPribadi) + '</b>) dan mutasi transfer antar rekening telah dipisahkan dari pencatatan omzet usaha.' +
    '</div>' +

    '<div style="margin-top:22px;display:flex;justify-content:flex-end;">' +
      '<div style="width:230px;text-align:center;font-size:10.5px;">' +
        '<div>Badung, ' + esc(tglCetak) + '</div>' +
        '<div style="margin-top:2px;">Wajib Pajak,</div>' +
        '<div style="height:48px;"></div>' +
        '<div style="font-weight:700;text-decoration:underline;">' + esc(profil.nama) + '</div>' +
      '</div>' +
    '</div>' +
  '</div>';
}

function cetakPdfPajakCoretax() {
  if (!PAJAK_MODAL) return;
  const profil = getPajakProfil();
  const data = hitungRekapPajakTahunan(PAJAK_MODAL.tahun);
  const sheetHtml = bangunHtmlCetakSpt(profil, data);

  const printWin = window.open('', '_blank');
  if (printWin) {
    printWin.document.write(
      '<!doctype html><html><head><meta charset="utf-8"><title>Lampiran_SPT_Tahunan_' + esc(data.tahun) + '</title>' +
      '<style>@page{size:A4 portrait;margin:14mm;}body{margin:0;padding:0;}td,th{border:1px solid #cbd5e1;padding:5px 6px;}</style>' +
      '</head><body>' + sheetHtml + '</body></html>'
    );
    printWin.document.close();
    printWin.focus();
    setTimeout(() => {
      printWin.print();
    }, 250);
    return;
  }

  // Fallback cetak langsung di tab saat ini jika popup diblokir Chrome HP
  let styleEl = document.getElementById('pajakPrintStyle');
  if (!styleEl) {
    styleEl = document.createElement('style');
    styleEl.id = 'pajakPrintStyle';
    styleEl.textContent =
      '@media print {' +
        'body > *:not(#pajakPrintContainer) { display: none !important; }' +
        '#pajakPrintContainer { display: block !important; position: static !important; width: 100% !important; background: #fff !important; }' +
        '#pajakPrintContainer td, #pajakPrintContainer th { border: 1px solid #cbd5e1 !important; padding: 5px 6px !important; }' +
      '}';
    document.head.appendChild(styleEl);
  }
  let box = document.getElementById('pajakPrintContainer');
  if (!box) {
    box = document.createElement('div');
    box.id = 'pajakPrintContainer';
    box.className = 'hidden';
    document.body.appendChild(box);
  }
  box.innerHTML = sheetHtml;
  window.print();
}

if (typeof window !== 'undefined' && !window._pajakModalEscBound) {
  window._pajakModalEscBound = true;
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && PAJAK_MODAL) tutupPajakModal();
  });
}

function renderPajakModal() {
  let host = document.getElementById('pajakModalOverlay');
  if (!PAJAK_MODAL) {
    if (host) host.remove();
    return;
  }
  if (!host) {
    host = document.createElement('div');
    host.id = 'pajakModalOverlay';
    document.body.appendChild(host);
  }

  const profil = getPajakProfil();
  const data = hitungRekapPajakTahunan(PAJAK_MODAL.tahun);
  const tahunOpts = getOpsiTahunPajak().map(y =>
    '<option value="' + y + '"' + (String(y) === String(PAJAK_MODAL.tahun) ? ' selected' : '') + '>' + y + '</option>'
  ).join('');

  let contentHtml = '';
  if (PAJAK_MODAL.loading) {
    contentHtml =
      '<div class="py-10 text-center space-y-2">' +
        '<div class="text-2xl animate-pulse">🧾</div>' +
        '<p class="text-xs font-bold text-slate-700">Menghitung rekap peredaran bruto Tahun ' + esc(PAJAK_MODAL.tahun) + '...</p>' +
        '<p class="text-[11px] text-slate-400">Memisahkan pendapatan usaha & pengeluaran pribadi.</p>' +
      '</div>';
  } else if (PAJAK_MODAL.tab === 'profil') {
    contentHtml =
      '<form onsubmit="simpanPajakProfil(event)" class="space-y-3">' +
        '<div class="bg-sky-50 border border-sky-100 rounded-xl p-3 text-[11px] text-sky-900">' +
          'Identitas di bawah akan dicetak otomatis pada kop <b>Lampiran Rekapitulasi Peredaran Bruto SPT Tahunan Coretax</b>.' +
        '</div>' +
        '<div>' +
          '<label class="lbl">Nama Lengkap Wajib Pajak (Sesuai KTP / Coretax) *</label>' +
          '<input id="pjNama" type="text" required value="' + esc(profil.nama) + '" class="inp mt-1 font-semibold">' +
        '</div>' +
        '<div class="grid grid-cols-1 sm:grid-cols-2 gap-2">' +
          '<div>' +
            '<label class="lbl">NIK / NPWP 16 Digit</label>' +
            '<input id="pjNpwp" type="text" inputmode="numeric" value="' + esc(profil.npwp) + '" placeholder="Contoh: 5103050307030001" class="inp mt-1 font-bold">' +
          '</div>' +
          '<div>' +
            '<label class="lbl">Skema Penghitungan</label>' +
            '<select id="pjSkema" class="inp mt-1">' +
              '<option value="pp55"' + (profil.skema === 'pp55' ? ' selected' : '') + '>PP 55/2022 (UMKM OP 0,5% · Bebas ≤500 Jt)</option>' +
              '<option value="nppn"' + (profil.skema === 'nppn' ? ' selected' : '') + '>NPPN (Norma Penghasilan Neto)</option>' +
            '</select>' +
          '</div>' +
        '</div>' +
        '<div>' +
          '<label class="lbl">KLU / Kegiatan Usaha Utama</label>' +
          '<input id="pjKlu" type="text" value="' + esc(profil.klu) + '" class="inp mt-1">' +
        '</div>' +
        '<div>' +
          '<label class="lbl">Alamat Usaha / Domisili</label>' +
          '<input id="pjAlamat" type="text" value="' + esc(profil.alamat) + '" class="inp mt-1">' +
        '</div>' +
        '<div class="grid grid-cols-2 gap-2 pt-1">' +
          '<button type="button" onclick="gantiTabPajakModal(\'tahunan\')" class="py-2.5 rounded-xl bg-slate-100 text-slate-600 text-xs font-bold">Kembali</button>' +
          '<button type="submit" class="py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-bold shadow-sm">Simpan Identitas WP</button>' +
        '</div>' +
      '</form>';
  } else if (PAJAK_MODAL.tab === 'bulanan') {
    const m = data.months[PAJAK_MODAL.bulanIdx] || data.months[0];
    const blnOpts = data.months.map((item, i) =>
      '<option value="' + i + '"' + (i === m.idx ? ' selected' : '') + '>' + item.kode + ' - ' + item.nama + ' ' + data.tahun + '</option>'
    ).join('');

    const txListHtml = m.txUsaha.length === 0
      ? '<p class="text-xs text-slate-400 text-center py-6">Tidak ada pendapatan bruto usaha pada bulan ' + esc(m.nama) + ' ' + esc(data.tahun) + '.</p>'
      : m.txUsaha.map(tx =>
          '<div class="flex justify-between items-center py-2 border-b border-slate-100 last:border-0 text-[11px]">' +
            '<div class="min-w-0 pr-2">' +
              '<p class="font-bold text-slate-800 truncate">' + esc(tx.k || '-') + ' · ' + esc(tx.j || '-') + '</p>' +
              '<p class="text-[10px] text-slate-400 truncate">' + esc(tx.d || '') + (tx.ket ? ' · ' + esc(tx.ket) : '') + '</p>' +
            '</div>' +
            '<span class="font-extrabold text-emerald-700 shrink-0">+' + rp(tx._nom) + '</span>' +
          '</div>'
        ).join('');

    contentHtml =
      '<div class="space-y-3">' +
        '<div class="flex items-center justify-between gap-2 bg-slate-50 p-2.5 rounded-xl border border-slate-100">' +
          '<span class="text-xs font-bold text-slate-600">Masa Pajak:</span>' +
          '<select onchange="gantiBulanPajakModal(this.value)" class="text-xs font-bold text-emerald-900 bg-white border border-slate-200 rounded-lg px-2.5 py-1.5">' + blnOpts + '</select>' +
        '</div>' +

        '<div class="grid grid-cols-2 gap-2">' +
          '<div class="rounded-2xl bg-emerald-50 border border-emerald-100 p-3">' +
            '<p class="text-[10px] font-bold text-emerald-800">Peredaran Bruto ' + esc(m.nama) + '</p>' +
            '<p class="text-lg font-extrabold text-emerald-900 mt-0.5">' + rp(m.totalBruto) + '</p>' +
            '<p class="text-[10px] text-emerald-700 mt-1">Ojol: <b>' + singkat(m.brutoOjol) + '</b> · Tour/Jasa: <b>' + singkat(m.brutoJasa) + '</b></p>' +
          '</div>' +
          '<div class="rounded-2xl bg-amber-50 border border-amber-100 p-3">' +
            '<p class="text-[10px] font-bold text-amber-800">PPh Final 0,5% Bulan Ini</p>' +
            '<p class="text-lg font-extrabold text-amber-950 mt-0.5">' + rp(m.pphFinal) + '</p>' +
            '<p class="text-[10px] text-amber-800 mt-1">Akumulasi s/d ' + esc(m.nama.slice(0, 3)) + ': <b>' + singkat(m.kumulatifBruto) + '</b></p>' +
          '</div>' +
        '</div>' +

        '<div class="rounded-2xl border border-slate-200 p-3 space-y-1.5 text-[11px]">' +
          '<div class="flex justify-between"><span class="text-slate-500">Biaya Operasional Usaha (Info):</span><b class="text-rose-600">-' + rp(m.biayaUsaha) + '</b></div>' +
          '<div class="flex justify-between"><span class="text-slate-500">Penghasilan Neto Usaha (Info):</span><b class="text-slate-800">' + rp(m.netoUsaha) + '</b></div>' +
          '<div class="flex justify-between pt-1 border-t border-slate-100"><span class="text-slate-400">Belanja Pribadi (Dikecualikan SPT):</span><span class="text-slate-500">' + rp(m.pribadi) + '</span></div>' +
        '</div>' +

        '<div>' +
          '<p class="text-[10.5px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">Rincian Pemasukan Bruto Usaha (' + m.txUsaha.length + ' transaksi)</p>' +
          '<div class="max-h-52 overflow-y-auto rounded-2xl border border-slate-100 bg-slate-50/60 px-3 py-1">' + txListHtml + '</div>' +
        '</div>' +
      '</div>';
  } else {
    // Tab: tahunan (Rekap 12 Bulan SPT Coretax)
    const tableRows = data.months.map(m =>
      '<tr class="border-b border-slate-100 hover:bg-slate-50 cursor-pointer" onclick="PAJAK_MODAL.bulanIdx=' + m.idx + ';gantiTabPajakModal(\'bulanan\')">' +
        '<td class="py-2 px-1.5 font-bold text-slate-700">' + esc(m.nama.slice(0, 3)) + '</td>' +
        '<td class="py-2 px-1.5 text-right text-slate-600">' + singkat(m.brutoOjol) + '</td>' +
        '<td class="py-2 px-1.5 text-right text-slate-600">' + singkat(m.brutoJasa) + '</td>' +
        '<td class="py-2 px-1.5 text-right font-extrabold text-emerald-800">' + rp(m.totalBruto) + '</td>' +
        '<td class="py-2 px-1.5 text-right font-bold ' + (m.pphFinal > 0 ? 'text-rose-600' : 'text-slate-500') + '">' + rp(m.pphFinal) + '</td>' +
      '</tr>'
    ).join('');

    contentHtml =
      '<div class="space-y-3">' +
        '<div class="rounded-2xl bg-emerald-900 text-white p-3.5 space-y-2">' +
          '<div class="flex justify-between items-start gap-2">' +
            '<div>' +
              '<p class="text-[10.5px] text-emerald-200 font-semibold">Total Peredaran Bruto Usaha (' + esc(data.tahun) + ')</p>' +
              '<p class="text-2xl font-extrabold mt-0.5">' + rp(data.totBruto) + '</p>' +
            '</div>' +
            '<div class="text-right">' +
              '<span class="text-[10px] px-2 py-0.5 rounded-full bg-emerald-800 text-emerald-100 font-bold">PPh Final: ' + rp(data.totPph) + '</span>' +
              '<p class="text-[10px] text-emerald-200 mt-1">Kuota Bebas 500 Jt: <b>' + data.persenKuota + '%</b></p>' +
            '</div>' +
          '</div>' +
          '<div class="h-2 bg-emerald-950/60 rounded-full overflow-hidden">' +
            '<div class="h-full bg-amber-400 rounded-full" style="width:' + data.persenKuota + '%"></div>' +
          '</div>' +
          '<div class="grid grid-cols-2 gap-2 pt-1 text-[10.5px] text-emerald-200">' +
            '<div>Transportasi Online: <b class="text-white">' + rp(data.totOjol) + '</b></div>' +
            '<div class="text-right">Tour / Jasa / Lain: <b class="text-white">' + rp(data.totJasa) + '</b></div>' +
          '</div>' +
        '</div>' +

        '<div class="rounded-2xl bg-amber-50/80 border border-amber-200/80 px-3 py-2.5 flex justify-between items-center gap-2 text-[11px]">' +
          '<div class="min-w-0">' +
            '<p class="font-bold text-amber-950 truncate">WP: ' + esc(profil.nama) + '</p>' +
            '<p class="text-[10px] text-amber-800 truncate">NIK/NPWP: <b>' + esc(profil.npwp || 'Belum diisi') + '</b> · Sisa kuota bebas pajak: <b>' + singkat(data.sisaKuotaBebas) + '</b></p>' +
          '</div>' +
          '<button type="button" onclick="gantiTabPajakModal(\'profil\')" class="shrink-0 px-2.5 py-1.5 rounded-lg bg-white border border-amber-300 text-amber-900 font-bold text-[10.5px]">✏️ Edit WP</button>' +
        '</div>' +

        '<div class="rounded-2xl border border-slate-200 overflow-hidden">' +
          '<div class="overflow-x-auto max-h-60">' +
            '<table class="w-full text-[11px] border-collapse">' +
              '<thead class="bg-slate-100 text-slate-600 sticky top-0">' +
                '<tr>' +
                  '<th class="py-2 px-1.5 text-left font-bold">Bln</th>' +
                  '<th class="py-2 px-1.5 text-right font-bold">Ojol</th>' +
                  '<th class="py-2 px-1.5 text-right font-bold">Tour/Lain</th>' +
                  '<th class="py-2 px-1.5 text-right font-bold">Bruto SPT</th>' +
                  '<th class="py-2 px-1.5 text-right font-bold">PPh 0,5%</th>' +
                '</tr>' +
              '</thead>' +
              '<tbody>' + tableRows + '</tbody>' +
              '<tfoot class="bg-emerald-50 font-extrabold text-emerald-950 border-t border-emerald-200">' +
                '<tr>' +
                  '<td class="py-2 px-1.5">TOT</td>' +
                  '<td class="py-2 px-1.5 text-right">' + singkat(data.totOjol) + '</td>' +
                  '<td class="py-2 px-1.5 text-right">' + singkat(data.totJasa) + '</td>' +
                  '<td class="py-2 px-1.5 text-right">' + rp(data.totBruto) + '</td>' +
                  '<td class="py-2 px-1.5 text-right">' + rp(data.totPph) + '</td>' +
                '</tr>' +
              '</tfoot>' +
            '</table>' +
          '</div>' +
        '</div>' +

        '<p class="text-[10px] text-slate-400">Ketuk salah satu baris bulan untuk melihat rincian transaksinya. Belanja pribadi (' + rp(data.totPribadi) + ') & transfer dompet otomatis dikecualikan.</p>' +

        '<div class="grid grid-cols-2 gap-2 pt-0.5">' +
          '<button type="button" onclick="unduhCsvPajakCoretax()" class="py-2.5 rounded-xl bg-sky-50 text-sky-800 border border-sky-200 text-xs font-bold">📊 Unduh CSV SPT</button>' +
          '<button type="button" onclick="cetakPdfPajakCoretax()" class="py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-bold shadow-sm">🖨️ Cetak / PDF SPT</button>' +
        '</div>' +
      '</div>';
  }

  host.className = 'fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[1px] flex items-end sm:items-center justify-center p-0 sm:p-4';
  host.onclick = function (e) {
    if (e.target === host) tutupPajakModal();
  };
  host.innerHTML =
    '<div class="bg-white w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl p-5 shadow-2xl space-y-3.5 max-h-[92vh] overflow-y-auto">' +
      '<div class="flex justify-between items-center pb-2.5 border-b border-slate-100">' +
        '<div>' +
          '<h3 class="font-bold text-sm text-slate-900">🧾 Rekap Pajak Tahunan & Bulanan (SPT Coretax)</h3>' +
          '<p class="text-[10.5px] text-slate-400">Lampiran Peredaran Bruto PP 55/2022 · Usaha terpisah dari pribadi.</p>' +
        '</div>' +
        '<button type="button" onclick="tutupPajakModal()" class="w-7 h-7 rounded-full bg-slate-100 text-slate-500 font-bold text-xs flex items-center justify-center">✕</button>' +
      '</div>' +

      '<div class="flex flex-wrap items-center justify-between gap-2">' +
        '<div class="flex bg-slate-100 p-0.5 rounded-xl text-[11px] font-bold">' +
          '<button type="button" onclick="gantiTabPajakModal(\'tahunan\')" class="px-2.5 py-1 rounded-lg ' + (PAJAK_MODAL.tab === 'tahunan' ? 'bg-white text-emerald-800 shadow-sm' : 'text-slate-500') + '">12 Bulan</button>' +
          '<button type="button" onclick="gantiTabPajakModal(\'bulanan\')" class="px-2.5 py-1 rounded-lg ' + (PAJAK_MODAL.tab === 'bulanan' ? 'bg-white text-emerald-800 shadow-sm' : 'text-slate-500') + '">Per Bulan</button>' +
          '<button type="button" onclick="gantiTabPajakModal(\'profil\')" class="px-2.5 py-1 rounded-lg ' + (PAJAK_MODAL.tab === 'profil' ? 'bg-white text-emerald-800 shadow-sm' : 'text-slate-500') + '">Identitas WP</button>' +
        '</div>' +
        '<div class="flex items-center gap-1.5">' +
          '<select onchange="gantiTahunPajakModal(this.value, false)" class="text-xs font-bold text-slate-700 bg-slate-50 border border-slate-200 rounded-lg px-2 py-1">' + tahunOpts + '</select>' +
          '<button type="button" onclick="gantiTahunPajakModal(PAJAK_MODAL.tahun, true)" title="Muat ulang data dari server" class="px-2 py-1 rounded-lg bg-slate-100 text-slate-600 text-xs font-bold">🔄</button>' +
        '</div>' +
      '</div>' +

      contentHtml +
    '</div>';
}

// ===== PENEMPATAN OTOMATIS TOMBOL REKAP SPT DI BERANDA =====
function pasangTombolRekapPajak() {
  if (document.getElementById('btnRekapSptBeranda')) return;
  const waBtn = Array.from(document.querySelectorAll('button')).find(b =>
    (b.textContent || '').includes('Kirim laporan ringkas ke WhatsApp')
  );
  if (waBtn && waBtn.parentElement) {
    const btn = document.createElement('button');
    btn.id = 'btnRekapSptBeranda';
    btn.type = 'button';
    btn.onclick = function () {
      const yr = (typeof TAHUN !== 'undefined' && TAHUN) ? String(TAHUN) : String(new Date().getFullYear() - 1);
      bukaRekapPajakModal(yr);
    };
    btn.className = 'w-full mt-2.5 py-3 px-4 rounded-2xl bg-emerald-50 text-emerald-900 border border-emerald-200 text-xs font-extrabold flex items-center justify-center gap-2 shadow-sm';
    btn.innerHTML = '<span>🧾 Rekap Tahunan & Bulanan Pajak (SPT Coretax)</span>';
    waBtn.insertAdjacentElement('afterend', btn);
  }
}

if (typeof window !== 'undefined' && !window._pajakBtnObserverBound) {
  window._pajakBtnObserverBound = true;
  const obs = new MutationObserver(() => pasangTombolRekapPajak());
  if (document.body) {
    obs.observe(document.body, { childList: true, subtree: true });
    pasangTombolRekapPajak();
  } else {
    document.addEventListener('DOMContentLoaded', () => {
      obs.observe(document.body, { childList: true, subtree: true });
      pasangTombolRekapPajak();
    });
  }
}
