// ===== KONSTANTA & VARIABEL GLOBAL =====
const BULAN = ['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
const HARI = ['Minggu','Senin','Selasa','Rabu','Kamis','Jumat','Sabtu'];
const HARGA_BBM = 10000, HARGA_KWH = 2500, TARGET_DETAILING = 4000000;
const BBM = ['Pertalite','Pertamax','Pertamax Turbo','Dexlite','Pertamina Dex'];
const CHG = ['Rumah (AC)','SPKLU AC','SPKLU DC (cepat)','Lainnya'];
const KATS = ['ALL','GrabCar','GoCar','Pribadi','Keluarga','Tabungan'];
const BJ = ['Makan / Minum','Pengeluaran Lainnya','Kebutuhan Anak','Bensin','Charging / Listrik','Parkir','Tol / Bandara','Iuran / Fee Vendor'];
const DEF = [
  {ic:'⛽',label:'Bensin',k:'GrabCar',j:'Bensin',n:150000,ket:'Beli pertalite @Pertalite'},
  {ic:'🅿️',label:'Parkir',k:'GrabCar',j:'Parkir',n:5000,ket:'Parkir'},
  {ic:'🛣️',label:'Tol / bandara',k:'GrabCar',j:'Tol / Bandara',n:12000,ket:'Masuk bandara'}
];
const IKON = {
  'Charging / Listrik':'🔌','Sewa Mobil':'🚙','Bensin':'⛽','Parkir':'🅿️',
  'Tol / Bandara':'🛣️','Makan / Minum':'🍜','Cuci Mobil':'🧽',
  'Servis / Perawatan':'🔧','Kebutuhan Anak':'🧸','Pengeluaran Lainnya':'🛒',
  'Komisi':'💸','Iuran / Fee Vendor':'🎫'
};

let TAHUN = new Date().getFullYear(), TARGET_MANUAL = 0, RR = null;
let DB = null, ALL = [], TX = [], editRow = null, tick = null, kat = 'ALL', limit = 40, armed = null;
let QL = [], sibuk = false;

// ===== HELPER FORMAT & DOM =====
const $ = id => document.getElementById(id);
const rp = n => (n < 0 ? '-' : '') + 'Rp' + Math.round(Math.abs(n)).toLocaleString('id-ID');
const jamFmt = h => { const m = Math.round(h * 60); return Math.floor(m / 60) + ' Jam ' + (m % 60) + ' Menit'; };
const kmFmt = k => (Math.round(k * 10) / 10).toLocaleString('id-ID') + ' KM';
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const bulanDari = t => BULAN[+t.d.slice(5, 7) - 1];
const tgl = d => d.slice(8) + ' ' + BULAN[+d.slice(5, 7) - 1].slice(0, 3);
const pad = n => ('0' + n).slice(-2);
const iso = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());

function toast(msg, bad, keep) {
  const t = $('toast');
  t.innerHTML = '<div class="flex items-start justify-between gap-2"><span>' + esc(msg) + '</span>' + (keep ? '<span class="font-bold opacity-80 shrink-0">✕</span>' : '') + '</div>';
  t.onclick = () => t.classList.add('hidden');
  t.className = 'fixed top-3 left-3 right-3 z-[90] p-3.5 rounded-xl text-xs font-semibold shadow-xl cursor-pointer ' + (bad ? 'bg-rose-600 text-white' : 'bg-emerald-700 text-white');
  clearTimeout(toast.h);
  toast.h = setTimeout(() => t.classList.add('hidden'), keep ? 10000 : 4000);
}

// ===== INISIALISASI CLIENT SUPABASE & AUTH =====
let sb = null, USER = null, authMode = 'login';

function setAuthMsg(msg, ok) {
  const el = $('aMsg');
  if (!msg) { el.className = 'hidden'; el.textContent = ''; return; }
  el.textContent = msg;
  el.className = 'text-xs text-center font-medium leading-relaxed p-2.5 rounded-xl border ' + (ok ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-rose-50 border-rose-200 text-rose-700');
}

function togglePassVis() {
  const p = $('aPass'), show = p.type === 'password';
  p.type = show ? 'text' : 'password';
  if ($('btnEye')) $('btnEye').textContent = show ? '🙈' : '👁️';
}

function setAuthMode(m) {
  authMode = m === 'signup' ? 'signup' : 'login';
  const isLogin = authMode === 'login';
  if ($('tabLogin')) $('tabLogin').className = 'py-2 rounded-lg ' + (isLogin ? 'bg-white text-emerald-800 shadow-sm' : 'text-slate-500');
  if ($('tabSignup')) $('tabSignup').className = 'py-2 rounded-lg ' + (!isLogin ? 'bg-white text-emerald-800 shadow-sm' : 'text-slate-500');
  if ($('btnAuth')) $('btnAuth').textContent = isLogin ? 'Masuk ke Dashboard' : 'Daftar Akun Baru';
  setAuthMsg('');
}

function cekConfig() {
  const cfg = window.APP_CONFIG || {};
  const url = String(cfg.SUPABASE_URL || '').trim();
  const key = String(cfg.SUPABASE_ANON_KEY || '').trim();
  if (!url || !key || key.indexOf('TEMPEL_') >= 0) {
    return { ok: false, msg: 'Konfigurasi config.js belum diisi dengan URL & Anon Key Supabase Anda.' };
  }
  return { ok: true, url: url, key: key };
}

function initSupabase() {
  if (sb) return sb;
  const cfg = cekConfig();
  if (!cfg.ok) return null;
  if (!window.supabase || !window.supabase.createClient) {
    throw new Error('Library Supabase gagal dimuat. Periksa koneksi internet Anda.');
  }
  sb = window.supabase.createClient(cfg.url, cfg.key);
  return sb;
}

async function prosesAuth(e) {
  e.preventDefault();
  setAuthMsg('');
  const client = initSupabase();
  if (!client) {
    setAuthMsg(cekConfig().msg, false);
    return;
  }
  const email = ($('aEmail').value || '').trim();
  const password = $('aPass').value || '';
  const btn = $('btnAuth');
  btn.disabled = true;
  btn.textContent = authMode === 'login' ? 'Memeriksa akun...' : 'Mendaftarkan...';
  try {
    if (authMode === 'signup') {
      const { data, error } = await client.auth.signUp({ email: email, password: password });
      if (error) throw error;
      if (!data.session) {
        setAuthMsg('Pendaftaran berhasil! Silakan cek inbox/spam email Anda untuk konfirmasi, lalu masuk.', true);
        setAuthMode('login');
        btn.disabled = false;
        return;
      }
      USER = data.user;
    } else {
      const { data, error } = await client.auth.signInWithPassword({ email: email, password: password });
      if (error) throw error;
      USER = data.user;
    }
    $('auth').classList.add('hidden');
    await loadData(false, true);
  } catch (err) {
    setAuthMsg(err.message || 'Gagal masuk ke akun.', false);
  }
  btn.disabled = false;
  btn.textContent = authMode === 'login' ? 'Masuk ke Dashboard' : 'Daftar Akun Baru';
}

async function keluar() {
  if (typeof stopRealtimeSync === 'function') stopRealtimeSync();
  try {
    if (sb) await sb.auth.signOut();
  } catch (e) {}
  USER = null;
  DB = null;
  resetTxCache();
  if (typeof clearMonthTransactionCache === 'function') clearMonthTransactionCache();
  if (typeof resetDompetRpcCache === 'function') resetDompetRpcCache();
  try {
    localStorage.removeItem('dash_cache_v2');
    localStorage.removeItem('dash_cache_v1');
  } catch (e) {}
  if ($('aPass')) $('aPass').value = '';
  setAuthMsg('');
  $('auth').classList.remove('hidden');
  toast('Anda telah keluar.');
}

// ===== TUJUAN TABUNGAN BAWAAN =====
const DEFAULT_GOALS = [
  { n: 'Dana Darurat', t: 5000000, d: '' },
  { n: 'Servis & Pajak Mobil', t: 3000000, d: '' }
];

function getGoalList() {
  const g = DB && DB.set && DB.set.goals;
  if (g && Array.isArray(g.list)) return g.list;
  if (Array.isArray(g)) return g;
  return DEFAULT_GOALS.slice();
}

// ===== OPERASI CRUD SUPABASE (LAZY PER BULAN) =====
const SET_DEFAULT = {nama:'Bli Gede', bills:[], budgets:{}, energi:{}, email:'', target:0, goals:{list:DEFAULT_GOALS}, jadwal:[]};
let TX_STORE = {};
let LOADED_YM = new Set();
let LAST_LOCAL_MUTATION = 0;

function markLocalMutation() {
  LAST_LOCAL_MUTATION = Date.now();
}

function resetTxCache() {
  TX_STORE = {};
  LOADED_YM = new Set();
}

function normalizeWalletRows(data) {
  if (!Array.isArray(data)) return null;
  return data.map(row => ({
    id: row.id,
    n: row.n,
    tipe: row.tipe,
    awal: Number(row.awal || 0),
    totalIn: Number(row.total_in ?? row.totalIn ?? 0),
    totalOut: Number(row.total_out ?? row.totalOut ?? 0),
    balance: Number(row.balance || 0)
  }));
}

function syncWalletState(normalizedWallets) {
  if (!normalizedWallets) return null;
  if (DB) DB.rpcWallets = normalizedWallets;
  window.appState = window.appState || {};
  window.appState.rpcWalletBalances = normalizedWallets;
  return normalizedWallets;
}

function invalidateTxByDates(...dates) {
  let validYmFound = false;
  dates.forEach(d => {
    if (!d) return;
    const ym = String(d).slice(0, 7);
    if (/^\d{4}-\d{2}$/.test(ym)) {
      LOADED_YM.delete(ym);
      if (typeof clearMonthTransactionCache === 'function') {
        clearMonthTransactionCache(+ym.slice(0, 4), +ym.slice(5, 7));
      }
      validYmFound = true;
    }
  });

  if (!validYmFound) {
    resetTxCache();
    if (typeof clearMonthTransactionCache === 'function') clearMonthTransactionCache();
  } else {
    Object.keys(TX_STORE).forEach(id => {
      const ym = String(TX_STORE[id].d || '').slice(0, 7);
      if (!LOADED_YM.has(ym)) delete TX_STORE[id];
    });
    syncAllFromStore();
  }
}

function mapTxRow(r) {
  const dStr = String(r.tanggal).slice(0, 10);
  const c = r.created_at ? new Date(r.created_at) : null;
  return {
    row: r.id,
    d: dStr,
    k: r.kategori || 'Pribadi',
    j: r.jenis || 'Pengeluaran Lainnya',
    ket: r.keterangan || '',
    n: Number(r.nominal) || 0,
    h: c && iso(c) === dStr ? c.getHours() : -1
  };
}

function syncAllFromStore() {
  ALL = Object.keys(TX_STORE)
    .map(k => TX_STORE[k])
    .sort((a, b) => b.d.localeCompare(a.d) || String(b.row).localeCompare(String(a.row), undefined, {numeric:true}));
  TX = ALL.filter(t => +t.d.slice(0, 4) === TAHUN);
  if (DB) DB.tx = ALL;
}

function daftarYmDibutuhkan(tahun, sel) {
  const need = new Set();
  const now = new Date();
  need.add(now.getFullYear() + '-' + pad(now.getMonth() + 1));

  if (sel === 'ANNUAL') {
    for (let m = 1; m <= 12; m++) need.add(tahun + '-' + pad(m));
  } else {
    const cleanSel = String(sel || '').trim().toLowerCase();
    const idx = BULAN.findIndex(b => b.toLowerCase() === cleanSel);
    const safeIdx = idx >= 0 ? idx : now.getMonth();
    need.add(tahun + '-' + pad(safeIdx + 1));
    const prevY = safeIdx === 0 ? tahun - 1 : tahun;
    const prevM = safeIdx === 0 ? 12 : safeIdx;
    need.add(prevY + '-' + pad(prevM));
  }
  return Array.from(need).sort();
}

function baris_(f) {
  const n = Number(f.nominal);
  if (isNaN(n)) throw new Error('Nominal tidak valid');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(f.tanggal)) throw new Error('Tanggal tidak valid');
  return {user_id:USER.id, tanggal:f.tanggal, kategori:f.kategori, jenis:f.jenis, keterangan:f.keterangan || '', nominal:n};
}

const API = {
  async loadStats(tahun) {
    if (!sb) return null;
    try {
      const {data, error} = await sb.rpc('get_dashboard_stats', { p_tahun: tahun });
      if (!error && data && data.ok) return data;
    } catch (e) {
      console.warn('[API.loadStats] Gagal memuat stats RPC:', e);
    }
    return null;
  },
  async loadWallets() {
    const client = initSupabase();
    if (!client) return null;
    try {
      const {data, error} = await client.rpc('get_wallet_balances');
      if (error) {
        console.warn('[API.loadWallets] RPC get_wallet_balances error:', error.message || error);
        return null;
      }
      return syncWalletState(normalizeWalletRows(data));
    } catch (e) {
      console.warn('[API.loadWallets] Exception:', e);
      return null;
    }
  },
  async fetchRange(startDate, endDate) {
    let semua = [], off = 0;
    for (;;) {
      const {data, error} = await sb.from('transactions')
        .select('*')
        .gte('tanggal', startDate)
        .lte('tanggal', endDate)
        .order('tanggal', {ascending:false})
        .order('id', {ascending:false})
        .range(off, off + 999);
      if (error) throw error;
      semua = semua.concat(data || []);
      if (!data || data.length < 1000) break;
      off += 1000;
    }
    return semua.filter(r => r.tanggal).map(mapTxRow);
  },
  async ensurePeriod(tahun, sel, forceReset) {
    const client = initSupabase();
    if (!client) throw new Error('Konfigurasi config.js belum diisi.');
    if (forceReset) resetTxCache();

    const needed = daftarYmDibutuhkan(tahun, sel);
    const missing = needed.filter(ym => !LOADED_YM.has(ym));
    if (!missing.length) {
      syncAllFromStore();
      return;
    }

    const ranges = [];
    for (const ym of missing) {
      const [yy, mm] = ym.split('-').map(Number);
      const lastD = new Date(yy, mm, 0).getDate();
      const s = ym + '-01';
      const e = ym + '-' + pad(lastD);
      const prev = ranges[ranges.length - 1];
      if (prev && prev.nextYm === ym) {
        prev.end = e;
        prev.yms.push(ym);
        prev.nextYm = (mm === 12 ? (yy + 1) + '-01' : yy + '-' + pad(mm + 1));
      } else {
        ranges.push({
          start: s,
          end: e,
          yms: [ym],
          nextYm: (mm === 12 ? (yy + 1) + '-01' : yy + '-' + pad(mm + 1))
        });
      }
    }

    const hasil = await Promise.all(ranges.map(rg => this.fetchRange(rg.start, rg.end)));
    hasil.forEach((rows, idx) => {
      rows.forEach(t => { TX_STORE[String(t.row)] = t; });
      ranges[idx].yms.forEach(ym => LOADED_YM.add(ym));
    });
    syncAllFromStore();
  },
  async loadAllForExport() {
    const client = initSupabase();
    if (!client) throw new Error('Konfigurasi config.js belum diisi.');
    let semua = [], off = 0;
    for (;;) {
      const {data, error} = await client.from('transactions')
        .select('*')
        .order('tanggal', {ascending:false})
        .order('id', {ascending:false})
        .range(off, off + 999);
      if (error) throw error;
      semua = semua.concat(data || []);
      if (!data || data.length < 1000) break;
      off += 1000;
    }
    return semua.filter(r => r.tanggal).map(mapTxRow);
  },
  async load(selPeriode, forceReset) {
    const client = initSupabase();
    if (!client) throw new Error('Konfigurasi config.js belum diisi.');
    if (!USER) {
      const {data:{session}} = await client.auth.getSession();
      if (!session) throw new Error('Sesi berakhir, silakan masuk kembali.');
      USER = session.user;
    }
    if (typeof initRealtimeSync === 'function') initRealtimeSync();

    const sel = selPeriode || ($('periode') ? $('periode').value : BULAN[new Date().getMonth()]);
    if (forceReset) {
      resetTxCache();
      if (typeof clearMonthTransactionCache === 'function') clearMonthTransactionCache();
    }

    const [rpcStats, setRes, rpcWallets] = await Promise.all([
      this.loadStats(TAHUN),
      client.from('user_settings').select('settings,timer').eq('user_id', USER.id).maybeSingle(),
      this.loadWallets(),
      this.ensurePeriod(TAHUN, sel, false)
    ]);

    const warnSet = !!setRes.error;
    const st = setRes.data || null;
    const set = Object.assign({}, SET_DEFAULT, (st && st.settings) || {});
    return {ok:true, tx:ALL, sewa:{}, set:set, timer:st ? Number(st.timer || 0) : 0, warnSet:warnSet, rpcStats:rpcStats, rpcWallets:rpcWallets};
  },
  async add(f) {
    markLocalMutation();
    const payload = baris_(f);
    const {data, error} = await sb.from('transactions').insert([payload]).select('*').single();
    if (error) throw error;
    if (data && data.id != null) {
      const mapped = mapTxRow(data);
      const ym = mapped.d.slice(0, 7);
      if (LOADED_YM.has(ym)) {
        TX_STORE[String(mapped.row)] = mapped;
        syncAllFromStore();
      }
      if (typeof clearMonthTransactionCache === 'function') {
        clearMonthTransactionCache(+ym.slice(0, 4), +ym.slice(5, 7));
      }
    } else {
      invalidateTxByDates(payload.tanggal);
    }
    await this.loadWallets();
    return {ok:true};
  },
  async edit(row, lama, f) {
    markLocalMutation();
    const b = baris_(f); delete b.user_id;
    const oldTx = TX_STORE[String(row)];
    const {data, error} = await sb.from('transactions').update(b).eq('id', row).select('*').single();
    if (error) throw error;
    invalidateTxByDates(oldTx && oldTx.d, lama && lama.d, b.tanggal);
    if (data && data.id != null) {
      const mapped = mapTxRow(data);
      if (LOADED_YM.has(mapped.d.slice(0, 7))) {
        TX_STORE[String(mapped.row)] = mapped;
        syncAllFromStore();
      }
    }
    await this.loadWallets();
    return {ok:true};
  },
  async del(row) {
    markLocalMutation();
    const oldTx = TX_STORE[String(row)];
    const {error} = await sb.from('transactions').delete().eq('id', row);
    if (error) throw error;
    delete TX_STORE[String(row)];
    if (oldTx && oldTx.d && typeof clearMonthTransactionCache === 'function') {
      const ym = oldTx.d.slice(0, 7);
      clearMonthTransactionCache(+ym.slice(0, 4), +ym.slice(5, 7));
    }
    syncAllFromStore();
    await this.loadWallets();
    return {ok:true};
  },
  async set(x) {
    markLocalMutation();
    const s = Object.assign({}, DB.set, x);
    const {error} = await sb.from('user_settings').upsert({user_id:USER.id, settings:s, timer:DB.timer || 0, updated_at:new Date().toISOString()});
    if (error) throw error;
    if (DB) DB.set = s;
    return {ok:true};
  },
  async tMulai() {
    if (DB.timer) return {ok:true};
    markLocalMutation();
    const nowTs = Date.now();
    const {error} = await sb.from('user_settings').upsert({user_id:USER.id, settings:DB.set || SET_DEFAULT, timer:nowTs, updated_at:new Date().toISOString()});
    if (error) throw error;
    if (DB) DB.timer = nowTs;
    return {ok:true};
  },
  async tBatal() {
    markLocalMutation();
    const {error} = await sb.from('user_settings').upsert({user_id:USER.id, settings:DB.set || SET_DEFAULT, timer:0, updated_at:new Date().toISOString()});
    if (error) throw error;
    if (DB) DB.timer = 0;
    return {ok:true};
  },
  async tSelesai() {
    const t = DB.timer;
    if (!t) throw new Error('Timer belum dimulai.');
    markLocalMutation();
    const mulai = new Date(t), selesai = new Date(), jam = Math.round((selesai - mulai) / 36e5 * 100) / 100;
    const tglMulai = iso(mulai);
    const {data, error} = await sb.from('transactions').insert([{
      user_id:USER.id, tanggal:tglMulai, kategori:'GrabCar', jenis:'Jam On-Bid',
      keterangan:'Timer ' + pad(mulai.getHours()) + ':' + pad(mulai.getMinutes()) + '-' + pad(selesai.getHours()) + ':' + pad(selesai.getMinutes()), nominal:jam
    }]).select('*').single();
    if (error) throw error;
    const {error: e2} = await sb.from('user_settings').upsert({user_id:USER.id, settings:DB.set || SET_DEFAULT, timer:0, updated_at:new Date().toISOString()});
    if (e2) throw e2;
    if (DB) DB.timer = 0;
    if (data && data.id != null) {
      const mapped = mapTxRow(data);
      if (LOADED_YM.has(mapped.d.slice(0, 7))) {
        TX_STORE[String(mapped.row)] = mapped;
        syncAllFromStore();
      }
    } else {
      invalidateTxByDates(tglMulai);
    }
    return {ok:true, jam:jam};
  },
  async bayar(idx, wid) {
    const s = JSON.parse(JSON.stringify(DB.set)), x = (s.jadwal || [])[idx];
    if (!x) throw new Error('Cicilan tidak ditemukan.');
    markLocalMutation();
    const targetWid = typeof resolveWalletId === 'function' ? resolveWalletId(wid) : (wid || 'cash');
    const tglBayar = iso(new Date());
    const {data, error} = await sb.from('transactions').insert([{
      user_id:USER.id, tanggal:tglBayar, kategori:/^sewa/i.test(x.n) ? 'GrabCar' : 'Pribadi',
      jenis:/^sewa/i.test(x.n) ? 'Sewa Mobil' : 'Tagihan / Cicilan',
      keterangan:'Bayar ' + x.n + ' $' + targetWid, nominal:x.a
    }]).select('*').single();
    if (error) throw error;
    x.p = 1; x.t = data ? data.id : 0;
    const {error:e2} = await sb.from('user_settings').upsert({user_id:USER.id, settings:s, timer:DB.timer || 0, updated_at:new Date().toISOString()});
    if (e2) throw e2;
    if (DB) DB.set = s;
    if (data && data.id != null) {
      const mapped = mapTxRow(data);
      if (LOADED_YM.has(mapped.d.slice(0, 7))) {
        TX_STORE[String(mapped.row)] = mapped;
        syncAllFromStore();
      }
    } else {
      invalidateTxByDates(tglBayar);
    }
    await this.loadWallets();
    return {ok:true};
  },
  async batal(idx) {
    const s = JSON.parse(JSON.stringify(DB.set)), x = (s.jadwal || [])[idx];
    if (!x || !x.p) throw new Error('Cicilan ini belum berstatus lunas.');
    markLocalMutation();
    if (x.t) {
      const oldTx = TX_STORE[String(x.t)];
      const {error: delErr} = await sb.from('transactions').delete().eq('id', x.t);
      if (delErr) throw delErr;
      delete TX_STORE[String(x.t)];
      invalidateTxByDates(oldTx && oldTx.d);
    }
    x.p = 0; delete x.t;
    const {error} = await sb.from('user_settings').upsert({user_id:USER.id, settings:s, timer:DB.timer || 0, updated_at:new Date().toISOString()});
    if (error) throw error;
    if (DB) DB.set = s;
    await this.loadWallets();
    return {ok:true};
  }
};

// ============================================================================
// EXTENSION: RPC Saldo Aktif Lintas Bulan & Deduplikasi Transaksi Bulanan
// ============================================================================
(function () {
  let monthFetchSeq = 0;
  const monthlyCache = new Map();

  function getClient() {
    if (typeof sb !== 'undefined' && sb) return sb;
    if (typeof initSupabase === 'function') {
      const c = initSupabase();
      if (c) return c;
    }
    if (window.sb) return window.sb;
    if (window.supabase && typeof window.supabase.rpc === 'function') return window.supabase;
    throw new Error('Supabase client tidak ditemukan');
  }

  window.fetchWalletBalancesRPC = async function () {
    const client = getClient();
    const { data, error } = await client.rpc('get_wallet_balances');
    if (error) throw error;
    return syncWalletState(normalizeWalletRows(data || []));
  };

  window.fetchTransactionsDeduped = async function (year, month, forceRefresh = false) {
    const seq = ++monthFetchSeq;
    const mm = String(month).padStart(2, '0');
    const key = `${year}-${mm}`;

    if (!forceRefresh && monthlyCache.has(key)) {
      const cached = monthlyCache.get(key);
      window.appState = window.appState || {};
      window.appState.currentMonthTransactions = cached;
      return cached;
    }

    const client = getClient();
    const startDate = `${year}-${mm}-01`;
    const nextM = Number(month) === 12 ? 1 : Number(month) + 1;
    const nextY = Number(month) === 12 ? Number(year) + 1 : Number(year);
    const endDate = `${nextY}-${String(nextM).padStart(2, '0')}-01`;

    const { data, error } = await client
      .from('transactions')
      .select('id, tanggal, kategori, jenis, keterangan, nominal, created_at')
      .gte('tanggal', startDate)
      .lt('tanggal', endDate)
      .order('tanggal', { ascending: false })
      .order('id', { ascending: false });

    if (seq !== monthFetchSeq) return null;
    if (error) throw error;

    const dedupMap = new Map();
    for (const row of data || []) {
      dedupMap.set(row.id, {
        ...row,
        nominal: Number(row.nominal || 0),
      });
    }

    const cleanRows = Array.from(dedupMap.values());
    monthlyCache.set(key, cleanRows);

    window.appState = window.appState || {};
    window.appState.currentMonthTransactions = cleanRows;
    return cleanRows;
  };

  window.clearMonthTransactionCache = function (year, month) {
    if (year && month) {
      monthlyCache.delete(`${year}-${String(month).padStart(2, '0')}`);
    } else {
      monthlyCache.clear();
    }
  };

  window.saveWalletAdjustmentRPC = async function (walletId, targetBalance) {
    markLocalMutation();
    const client = getClient();
    const { data, error } = await client.rpc('adjust_wallet_balance', {
      p_wallet_id: walletId,
      p_target_balance: Number(targetBalance),
    });
    if (error) throw error;
    const now = new Date();
    invalidateTxByDates(iso(now));
    await window.fetchWalletBalancesRPC();
    return data;
  };
})();

// ============================================================================
// EXTENSION: SUPABASE REALTIME SYNC (SINKRONISASI LIVE ANTAR-PERANGKAT)
// ============================================================================
(function () {
  let rtChannel = null;
  let rtUserId = null;
  let rtTimer = null;
  let rtNeedStats = false;
  let rtNeedWallets = false;

  function triggerUiRefresh(isRemoteChange) {
    if (typeof render === 'function') {
      render();
    } else if (typeof renderAll === 'function') {
      renderAll();
    } else if (typeof loadData === 'function') {
      loadData(false, false);
    }
    if (isRemoteChange && typeof toast === 'function') {
      toast('🔄 Data tersinkron otomatis');
    }
  }

  function scheduleRealtimeRefresh(needWallets, needStats, isRemoteChange) {
    if (needWallets) rtNeedWallets = true;
    if (needStats) rtNeedStats = true;
    clearTimeout(rtTimer);
    rtTimer = setTimeout(async () => {
      const doWallets = rtNeedWallets;
      const doStats = rtNeedStats;
      rtNeedWallets = false;
      rtNeedStats = false;

      try {
        const tasks = [];
        if (doWallets) tasks.push(API.loadWallets());
        if (doStats) {
          tasks.push(
            API.loadStats(TAHUN).then(st => {
              if (st && DB) DB.rpcStats = st;
            })
          );
        }
        if (tasks.length) await Promise.all(tasks);
      } catch (e) {
        console.warn('[Realtime] Gagal memperbarui agregat:', e);
      }

      triggerUiRefresh(isRemoteChange);
    }, 450);
  }

  function handleTransactionChange(payload) {
    const evt = payload.eventType;
    const isRemote = Date.now() - LAST_LOCAL_MUTATION > 1800;

    if (evt === 'INSERT' || evt === 'UPDATE') {
      const r = payload.new;
      if (!r || r.id == null) return;
      if (r.user_id && USER && r.user_id !== USER.id) return;
      const mapped = mapTxRow(r);
      const ym = mapped.d.slice(0, 7);

      if (payload.old && payload.old.tanggal) {
        const oldYm = String(payload.old.tanggal).slice(0, 7);
        if (oldYm !== ym && typeof clearMonthTransactionCache === 'function') {
          clearMonthTransactionCache(+oldYm.slice(0, 4), +oldYm.slice(5, 7));
        }
      }

      if (LOADED_YM.has(ym)) {
        TX_STORE[String(mapped.row)] = mapped;
        syncAllFromStore();
      }
      if (typeof clearMonthTransactionCache === 'function') {
        clearMonthTransactionCache(+ym.slice(0, 4), +ym.slice(5, 7));
      }
      scheduleRealtimeRefresh(true, true, isRemote);
    } else if (evt === 'DELETE') {
      const oldRow = payload.old;
      if (!oldRow || oldRow.id == null) return;
      if (oldRow.user_id && USER && oldRow.user_id !== USER.id) return;
      const existing = TX_STORE[String(oldRow.id)];
      delete TX_STORE[String(oldRow.id)];

      if (existing && existing.d && typeof clearMonthTransactionCache === 'function') {
        const ym = existing.d.slice(0, 7);
        clearMonthTransactionCache(+ym.slice(0, 4), +ym.slice(5, 7));
      } else if (typeof clearMonthTransactionCache === 'function') {
        clearMonthTransactionCache();
      }
      syncAllFromStore();
      scheduleRealtimeRefresh(true, true, isRemote);
    }
  }

  function handleSettingsChange(payload) {
    const r = payload.new;
    if (!r || !DB) return;
    if (r.user_id && USER && r.user_id !== USER.id) return;
    const isRemote = Date.now() - LAST_LOCAL_MUTATION > 1800;
    if (r.settings) DB.set = Object.assign({}, SET_DEFAULT, r.settings);
    if (r.timer !== undefined) DB.timer = Number(r.timer || 0);
    scheduleRealtimeRefresh(false, false, isRemote);
  }

  window.stopRealtimeSync = function () {
    clearTimeout(rtTimer);
    if (rtChannel && sb) {
      try {
        sb.removeChannel(rtChannel);
      } catch (e) {}
    }
    rtChannel = null;
    rtUserId = null;
  };

  window.initRealtimeSync = function (forceReconnect) {
    const client = initSupabase();
    if (!client || !USER || !USER.id) return;
    if (rtChannel && rtUserId === USER.id && !forceReconnect) return;

    window.stopRealtimeSync();
    rtUserId = USER.id;

    rtChannel = client
      .channel('dash-live-' + USER.id)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'transactions' },
        handleTransactionChange
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'user_settings', filter: 'user_id=eq.' + USER.id },
        handleSettingsChange
      )
      .subscribe((status) => {
        if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          console.warn('[Realtime] Koneksi terputus (' + status + '), mencoba ulang...');
          setTimeout(() => {
            if (USER && USER.id === rtUserId) window.initRealtimeSync(true);
          }, 4000);
        }
      });
  };

  // Otomatis sambung ulang jika aplikasi sempat di-minimize di HP (pindah ke app ojol)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && USER && USER.id && sb) {
      const state = rtChannel && rtChannel.state;
      if (!rtChannel || state === 'closed' || state === 'errored') {
        window.initRealtimeSync(true);
        if (typeof loadData === 'function') loadData(false, false);
      }
    }
  });
})();
