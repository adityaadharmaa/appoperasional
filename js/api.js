// ============================================================================
// PATCH js/api.js — Deduplikasi Transaksi & RPC Saldo Aktif
// ============================================================================

let monthFetchSeq = 0;

// Cache terpisah per key "YYYY-MM" agar bulan tidak saling menimpa atau terduplikasi
const monthlyTransactionsCache = new Map();

/**
 * Ambil saldo aktif kumulatif seluruh dompet dari RPC Supabase.
 * Kebal terhadap perpindahan dropdown bulan/tahun.
 */
async function fetchWalletBalances() {
  const { data, error } = await supabaseClient.rpc('get_wallet_balances');
  if (error) {
    console.error('[API] Gagal memuat saldo aktif dompet:', error);
    throw error;
  }

  window.appState = window.appState || {};
  window.appState.walletBalances = (data || []).map((row) => ({
    id: row.id,
    n: row.n,
    tipe: row.tipe, // 'bank' | 'ewallet' | 'cash'
    awal: Number(row.awal || 0),
    totalIn: Number(row.total_in || 0),
    totalOut: Number(row.total_out || 0),
    balance: Number(row.balance || 0),
  }));

  return window.appState.walletBalances;
}

/**
 * Ambil transaksi bulan terpilih dengan Sequence Guard & Deduplikasi ID.
 */
async function fetchTransactionsByMonth(year, month, forceRefresh = false) {
  const currentSeq = ++monthFetchSeq;
  const paddedMonth = String(month).padStart(2, '0');
  const cacheKey = `${year}-${paddedMonth}`;

  if (!forceRefresh && monthlyTransactionsCache.has(cacheKey)) {
    const cached = monthlyTransactionsCache.get(cacheKey);
    window.appState = window.appState || {};
    window.appState.currentMonthTransactions = cached;
    return cached;
  }

  const startDate = `${year}-${paddedMonth}-01`;
  const nextMonth = month === 12 ? 1 : month + 1;
  const nextYear = month === 12 ? year + 1 : year;
  const endDate = `${nextYear}-${String(nextMonth).padStart(2, '0')}-01`;

  const { data, error } = await supabaseClient
    .from('transactions')
    .select('id, tanggal, kategori, jenis, keterangan, nominal, created_at')
    .gte('tanggal', startDate)
    .lt('tanggal', endDate)
    .order('tanggal', { ascending: false })
    .order('id', { ascending: false });

  // Abaikan respons lama jika user sudah pindah ke bulan lain
  if (currentSeq !== monthFetchSeq) {
    return null;
  }

  if (error) {
    console.error('[API] Gagal memuat transaksi bulan ' + cacheKey, error);
    throw error;
  }

  // Deduplikasi ketat berdasarkan primary key `id`
  const dedupedMap = new Map();
  for (const row of data || []) {
    dedupedMap.set(row.id, {
      ...row,
      nominal: Number(row.nominal || 0),
    });
  }

  const cleanList = Array.from(dedupedMap.values());
  monthlyTransactionsCache.set(cacheKey, cleanList);

  window.appState = window.appState || {};
  window.appState.currentMonthTransactions = cleanList;
  return cleanList;
}

/**
 * Panggil setiap kali ada tambah / edit / hapus transaksi agar cache bulan
 * dan saldo kumulatif langsung sinkron.
 */
async function invalidateAndSyncBalances(year, month) {
  const cacheKey = `${year}-${String(month).padStart(2, '0')}`;
  monthlyTransactionsCache.delete(cacheKey);
  await Promise.all([
    fetchTransactionsByMonth(year, month, true),
    fetchWalletBalances(),
  ]);
}

/**
 * Kalibrasi saldo dompet via RPC `adjust_wallet_balance`
 */
async function saveWalletAdjustment(walletId, targetBalance) {
  const { data, error } = await supabaseClient.rpc('adjust_wallet_balance', {
    p_wallet_id: walletId,
    p_target_balance: Number(targetBalance),
  });

  if (error) {
    console.error('[API] Gagal kalibrasi saldo:', error);
    throw error;
  }

  await fetchWalletBalances();
  return data;
}
