// ============================================================================
// PATCH js/ui-dompet.js — Sinkronisasi Struktur `wallets` & Mode Bulan
// ============================================================================

let dompetMode = 'aktif'; // 'aktif' (Saldo Aktif RPC) | 'bulan' (Arus Kas Bulan Ini)

function toggleDompetMode(mode) {
  dompetMode = mode;
  renderDompetTab();
}

/**
 * Hitung pergerakan dompet khusus bulan aktif (ketika user klik pill nama bulan, mis. "Desember")
 */
function computeMonthlyWalletFlow() {
  const wallets = window.appState?.walletBalances || [];
  const trxList = window.appState?.currentMonthTransactions || [];
  const primaryId = wallets[0]?.id || 'Bank';

  const map = new Map();
  for (const w of wallets) {
    map.set(w.id, {
      ...w,
      awal: 0,
      totalIn: 0,
      totalOut: 0,
      balance: 0,
    });
  }

  const findWallet = (tag) => {
    const key = (tag || primaryId).toLowerCase();
    for (const [wId, obj] of map.entries()) {
      if (wId.toLowerCase() === key || wId.toLowerCase().startsWith(key)) {
        return obj;
      }
    }
    return map.get(primaryId);
  };

  for (const t of trxList) {
    if (t.jenis === 'Jarak (KM)' || t.jenis === 'Jam On-Bid') continue;
    const amt = Number(t.nominal || 0);
    const ket = t.keterangan || '';

    // Cek transfer antar dompet: $GoPay->Bank
    const tfMatch = ket.match(/\$([A-Za-z0-9_]+)->([A-Za-z0-9_]+)/);
    if (tfMatch) {
      const fromW = findWallet(tfMatch[1]);
      const toW = findWallet(tfMatch[2]);
      if (fromW) {
        fromW.totalOut += amt;
        fromW.balance -= amt;
      }
      if (toW) {
        toW.totalIn += amt;
        toW.balance += amt;
      }
      continue;
    }

    if (t.jenis === 'Transfer Dompet') continue;

    // Cek tag dompet tunggal: $Bank, $Tunai, $GoPay
    const tagMatch = ket.match(/\$([A-Za-z0-9_]+)/);
    const targetW = findWallet(tagMatch ? tagMatch[1] : primaryId);
    if (!targetW) continue;

    if ((t.jenis || '').startsWith('Pendapatan')) {
      targetW.totalIn += amt;
      targetW.balance += amt;
    } else {
      targetW.totalOut += amt;
      targetW.balance -= amt;
    }
  }

  return Array.from(map.values());
}

/**
 * Render UI Tab Dompet & Ringkasan Beranda
 */
function renderDompetTab() {
  const wallets =
    dompetMode === 'aktif'
      ? window.appState?.walletBalances || []
      : computeMonthlyWalletFlow();

  let totalAll = 0;
  let totalBank = 0;
  let totalEwallet = 0;
  let totalTunai = 0;

  for (const w of wallets) {
    totalAll += w.balance;
    if (w.tipe === 'bank') totalBank += w.balance;
    else if (w.tipe === 'ewallet') totalEwallet += w.balance;
    else if (w.tipe === 'cash' || w.tipe === 'tunai') totalTunai += w.balance;
  }

  // Update angka ringkasan atas
  const elTotal = document.getElementById('dompet-total-saldo');
  if (elTotal) elTotal.textContent = formatRupiahSigned(totalAll);

  const elBank = document.getElementById('dompet-total-bank');
  const elEwallet = document.getElementById('dompet-total-ewallet');
  const elTunai = document.getElementById('dompet-total-tunai');
  if (elBank) elBank.textContent = formatRupiahSigned(totalBank);
  if (elEwallet) elEwallet.textContent = formatRupiahSigned(totalEwallet);
  if (elTunai) elTunai.textContent = formatRupiahSigned(totalTunai);

  // Render daftar kartu dompet
  const container = document.getElementById('wallet-list-container');
  if (!container) return;

  container.innerHTML = wallets
    .map((w, idx) => {
      const penyesuaianText =
        dompetMode === 'aktif' && w.awal !== 0
          ? `Penyesuaian ${formatShortIdr(w.awal)} · `
          : '';
      const infoBaris = `${penyesuaianText}Masuk +${formatShortIdr(w.totalIn)} · Keluar -${formatShortIdr(w.totalOut)}`;
      const isMinus = w.balance < 0;

      return `
        <div class="wallet-card" data-wallet-id="${w.id}">
          <div class="flex justify-between items-start">
            <div>
              <div class="font-semibold flex items-center gap-1.5">
                <span>${w.n}</span>
                ${idx === 0 ? '<span class="badge-utama">Utama</span>' : ''}
              </div>
              <div class="text-xs text-slate-500 mt-1">${infoBaris}</div>
            </div>
            <div class="font-bold text-lg ${isMinus ? 'text-red-600' : ''}">
              ${formatRupiahSigned(w.balance)}
            </div>
          </div>
          <div class="flex justify-between items-center mt-3 pt-2 border-t text-xs">
            <div class="flex gap-3">
              <button onclick="openQuickCatat('${w.id}')">+ Catat</button>
              <button onclick="openAdjustModal('${w.id}', ${w.balance})">⚖️ Sesuaikan</button>
            </div>
            <div class="flex gap-3">
              <button onclick="openEditWallet('${w.id}')">✏️ Edit</button>
              <button onclick="deleteWallet('${w.id}')">🗑️ Hapus</button>
            </div>
          </div>
        </div>
      `;
    })
    .join('');
}

async function submitAdjustWallet(walletId, targetSaldo) {
  try {
    await saveWalletAdjustment(walletId, targetSaldo);
    renderDompetTab();
    if (typeof renderBeranda === 'function') renderBeranda();
    closeModal();
  } catch (err) {
    alert('Gagal menyimpan penyesuaian saldo: ' + err.message);
  }
}

function formatRupiahSigned(val) {
  const num = Math.round(Number(val) || 0);
  const formatted = Math.abs(num).toLocaleString('id-ID');
  return num < 0 ? `-Rp${formatted}` : `Rp${formatted}`;
}

function formatShortIdr(val) {
  const abs = Math.abs(Math.round(Number(val) || 0));
  if (abs >= 1_000_000) return `${(abs / 1_000_000).toFixed(2).replace('.', ',')}jt`;
  if (abs >= 1_000) return `${Math.round(abs / 1_000)}rb`;
  return String(abs);
}
