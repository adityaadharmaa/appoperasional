// Vercel Serverless Function — berjalan otomatis setiap tgl 1 pukul 00:00 UTC (08:00 WITA)
export default async function handler(req, res) {
  const isTes = req.query && req.query.tes === '1';
  const targetUid = (req.query && req.query.uid) ? String(req.query.uid).trim() : '';

  if (process.env.CRON_SECRET && !isTes && req.headers.authorization !== `Bearer ${process.env.CRON_SECRET}`) {
    return res.status(401).json({ ok: false, error: 'Unauthorized' });
  }

  const SB_URL = process.env.SUPABASE_URL;
  const SB_SERVICE_KEY = process.env.SUPABASE_SERVICE_KEY;
  const RESEND_KEY = process.env.RESEND_API_KEY;

  if (!SB_URL || !SB_SERVICE_KEY || !RESEND_KEY) {
    return res.status(500).json({
      ok: false,
      error: 'Environment Variables (SUPABASE_URL, SUPABASE_SERVICE_KEY, RESEND_API_KEY) belum lengkap di pengaturan Vercel.'
    });
  }

  try {
    // Hitung bulan lalu berdasarkan waktu WITA (UTC+8)
    const nowWita = new Date(Date.now() + 8 * 3600 * 1000);
    let y = nowWita.getUTCFullYear();
    let m = nowWita.getUTCMonth(); // 0 = Jan -> bulan lalu Des tahun lalu
    if (req.query && req.query.bulan && req.query.tahun) {
      m = Number(req.query.bulan);
      y = Number(req.query.tahun);
    } else if (m === 0) {
      m = 12;
      y -= 1;
    }

    const BULAN = ['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
    const namaBulan = BULAN[m - 1];
    const ym = `${y}-${String(m).padStart(2, '0')}`;
    const lastDay = String(new Date(y, m, 0).getDate()).padStart(2, '0');
    const rp = n => (n < 0 ? '-' : '') + 'Rp' + Math.round(Math.abs(n)).toLocaleString('id-ID');

    const headers = {
      apikey: SB_SERVICE_KEY,
      Authorization: `Bearer ${SB_SERVICE_KEY}`,
      'Content-Type': 'application/json'
    };

    // 1. Ambil daftar user_settings (jika mode tes dengan uid, filter khusus akun tersebut)
    const urlSet = targetUid
      ? `${SB_URL}/rest/v1/user_settings?user_id=eq.${encodeURIComponent(targetUid)}&select=user_id,settings`
      : `${SB_URL}/rest/v1/user_settings?select=user_id,settings`;

    const rSet = await fetch(urlSet, { headers });
    const users = await rSet.json();
    if (!Array.isArray(users)) {
      throw new Error(users.message || 'Gagal membaca tabel user_settings di Supabase');
    }

    let terkirim = 0;
    let detailError = '';

    for (const u of users) {
      const s = u.settings || {};
      const emailTujuan = (s.email || '').trim();
      if (!emailTujuan || !emailTujuan.includes('@')) continue;

      // 2. Ambil seluruh transaksi milik user pada bulan lalu
      const rTx = await fetch(
        `${SB_URL}/rest/v1/transactions?user_id=eq.${u.user_id}&tanggal=gte.${ym}-01&tanggal=lte.${ym}-${lastDay}&select=*`,
        { headers }
      );
      const txs = await rTx.json();
      if (!Array.isArray(txs)) {
        detailError = txs.message || 'Gagal membaca tabel transactions';
        continue;
      }

      // 3. Hitung ringkasan operasional & keuangan
      let g = 0, bensin = 0, parkir = 0, tol = 0, komisi = 0, charging = 0, sewaMobil = 0;
      let cs = 0, km = 0, jam = 0, pribadi = 0, tagihan = 0, sewaLes = 0, lain = 0;
      const hariAktif = new Set();

      for (const t of txs) {
        const k = t.kategori || '', j = t.jenis || '', n = Number(t.nominal) || 0;
        if (/^Pendapatan (Tamu|Lain)/.test(j)) { lain += n; continue; }
        if (/sewa les/i.test(j)) { sewaLes += n; continue; }

        if (k === 'GrabCar' || k === 'GoCar') {
          if (j === 'Pendapatan Kotor') { g += n; if (n > 0) hariAktif.add(String(t.tanggal).slice(0, 10)); }
          else if (j === 'Bensin') bensin += n;
          else if (j === 'Parkir') parkir += n;
          else if (j === 'Tol / Bandara') tol += n;
          else if (j === 'Komisi') komisi += n;
          else if (j === 'Charging / Listrik') charging += n;
          else if (j === 'Sewa Mobil') sewaMobil += n;
          else if (j === 'Cuci Mobil' || j === 'Servis / Perawatan') cs += n;
          else if (j === 'Jarak (KM)') km += n;
          else if (j === 'Jam On-Bid') jam += n;
        } else if (k === 'Pribadi' || k === 'Keluarga') {
          if (j === 'Tagihan / Cicilan') tagihan += n;
          else pribadi += n;
        }
      }

      const biayaNarik = bensin + parkir + tol + komisi + charging + sewaMobil;
      const net = g - biayaNarik;
      const sisa = net + sewaLes + lain - cs - pribadi - tagihan;
      const nama = s.nama || 'Bli';

      // 4. Susun HTML Email Laporan Bulanan
      const html = `
        <div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;background:#f8fafc;padding:20px;border-radius:16px">
          <div style="background:#064e3b;color:#fff;padding:20px;border-radius:12px">
            <p style="margin:0;font-size:12px;color:#a7f3d0">DASHBOARD OPERASIONAL</p>
            <h2 style="margin:4px 0 0;font-size:20px">Laporan Bulanan · ${namaBulan} ${y}</h2>
          </div>
          <div style="background:#fff;padding:18px;border-radius:12px;margin-top:12px;border:1px solid #e2e8f0">
            <p style="margin:0 0 12px;font-size:13px;color:#334155">Halo <b>${nama}</b>, berikut rekap pembukuan operasional Anda selama <b>${namaBulan} ${y}</b>:</p>
            <table style="width:100%;border-collapse:collapse;font-size:13px">
              <tr><td style="padding:7px 0;color:#64748b">Pendapatan Kotor</td><td style="text-align:right;font-weight:bold">${rp(g)}</td></tr>
              <tr><td style="padding:7px 0;color:#64748b">Biaya Narik (BBM/Listrik/Tol/Sewa)</td><td style="text-align:right;color:#e11d48">-${rp(biayaNarik)}</td></tr>
              <tr style="background:#ecfdf5"><td style="padding:9px 6px;font-weight:bold;color:#065f46">Hasil Narik Bersih</td><td style="padding:9px 6px;text-align:right;font-weight:bold;color:#065f46;font-size:15px">${rp(net)}</td></tr>
              <tr><td style="padding:7px 0;color:#64748b">Hari Aktif / Jam / Jarak</td><td style="text-align:right">${hariAktif.size} hr · ${Math.round(jam * 10) / 10} jam · ${Math.round(km)} KM</td></tr>
              <tr><td style="padding:7px 0;color:#64748b">Pendapatan Lain & Sewa Les</td><td style="text-align:right;color:#059669">+${rp(sewaLes + lain)}</td></tr>
              <tr><td style="padding:7px 0;color:#64748b">Belanja Pribadi & Cicilan</td><td style="text-align:right;color:#e11d48">-${rp(pribadi + tagihan)}</td></tr>
              <tr><td style="padding:7px 0;color:#64748b">Cuci & Servis</td><td style="text-align:right;color:#e11d48">-${rp(cs)}</td></tr>
              <tr style="border-top:2px solid #cbd5e1"><td style="padding:10px 0;font-weight:bold">Sisa Bersih Ditabung</td><td style="padding:10px 0;text-align:right;font-weight:bold;font-size:15px;color:${sisa < 0 ? '#e11d48' : '#047857'}">${rp(sisa)}</td></tr>
            </table>
          </div>
          <p style="text-align:center;font-size:11px;color:#94a3b8;margin-top:14px">Dikirim otomatis setiap tanggal 1 oleh App Operasional</p>
        </div>
      `;

      // 5. Kirim lewat Resend API
      const rMail = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${RESEND_KEY}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          from: 'Operasional Driver <onboarding@resend.dev>',
          to: [emailTujuan],
          subject: `📊 Laporan Operasional ${namaBulan} ${y} — Bersih ${rp(net)}`,
          html
        })
      });

      if (rMail.ok) {
        terkirim++;
      } else {
        const errMail = await rMail.json().catch(() => ({}));
        const rawMsg = errMail.message || `Resend HTTP ${rMail.status}`;
        if (/only send testing emails to your own email address/i.test(rawMsg)) {
          detailError = 'Paket gratis Resend (onboarding@resend.dev) hanya mengizinkan kirim ke email pemilik akun Resend (gedeagusadityadharma@gmail.com). Untuk mengirim ke email lain, verifikasi domain sendiri di resend.com.';
        } else {
          detailError = rawMsg;
        }
      }
    }

    return res.status(200).json({
      ok: true,
      periode: `${namaBulan} ${y}`,
      emailTerkirim: terkirim,
      detail: detailError
    });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
}