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
  try {
    if (sb) await sb.auth.signOut();
  } catch (e) {}
  USER = null;
  DB = null;
  resetTxCache();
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

function resetTxCache() {
  TX_STORE = {};
  LOADED_YM = new Set();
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
}

function daftarYmDibutuhkan(tahun, sel) {
  const need = new Set();
  const now = new Date();
  need.add(now.getFullYear() + '-' + pad(now.getMonth() + 1));

  if (sel === 'ANNUAL') {
    for (let m = 1; m <= 12; m++) need.add(tahun + '-' + pad(m));
  } else {
    const idx = Math.max(0, BULAN.indexOf(sel));
    need.add(tahun + '-' + pad(idx + 1));
    const prevY = idx === 0 ? tahun - 1 : tahun;
    const prevM = idx === 0 ? 12 : idx;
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
    } catch (e) {}
    return null;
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

    // Kelompokkan bulan yang berurutan menjadi satu rentang kueri agar hemat request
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
    const sel = selPeriode || ($('periode') ? $('periode').value : BULAN[new Date().getMonth()]);
    if (forceReset) resetTxCache();

    const [rpcStats, setRes, walletRes] = await Promise.all([
      this.loadStats(TAHUN),
      client.from('user_settings').select('settings,timer').eq('user_id', USER.id).maybeSingle(),
      client.rpc('get_wallet_balances').then(r => r.error ? null : r.data).catch(() => null),
      this.ensurePeriod(TAHUN, sel, false)
    ]);

    const warnSet = !!setRes.error;
    const st = setRes.data || null;
    const set = Object.assign({}, SET_DEFAULT, (st && st.settings) || {});
    return {ok:true, tx:ALL, sewa:{}, set:set, timer:st ? Number(st.timer || 0) : 0, warnSet:warnSet, rpcStats:rpcStats, rpcWallets:walletRes};
  },
  async add(f) {
    const {error} = await sb.from('transactions').insert([baris_(f)]);
    if (error) throw error;
    return {ok:true};
  },
  async edit(row, lama, f) {
    const b = baris_(f); delete b.user_id;
    const {error} = await sb.from('transactions').update(b).eq('id', row);
    if (error) throw error;
    return {ok:true};
  },
  async del(row) {
    const {error} = await sb.from('transactions').delete().eq('id', row);
    if (error) throw error;
    return {ok:true};
  },
  async set(x) {
    const s = Object.assign({}, DB.set, x);
    const {error} = await sb.from('user_settings').upsert({user_id:USER.id, settings:s, timer:DB.timer || 0, updated_at:new Date().toISOString()});
    if (error) throw error;
    return {ok:true};
  },
  async tMulai() {
    if (DB.timer) return {ok:true};
    const {error} = await sb.from('user_settings').upsert({user_id:USER.id, settings:DB.set || SET_DEFAULT, timer:Date.now(), updated_at:new Date().toISOString()});
    if (error) throw error;
    return {ok:true};
  },
  async tBatal() {
    const {error} = await sb.from('user_settings').upsert({user_id:USER.id, settings:DB.set || SET_DEFAULT, timer:0, updated_at:new Date().toISOString()});
    if (error) throw error;
    return {ok:true};
  },
  async tSelesai() {
    const t = DB.timer;
    if (!t) throw new Error('Timer belum dimulai.');
    const mulai = new Date(t), selesai = new Date(), jam = Math.round((selesai - mulai) / 36e5 * 100) / 100;
    const {error} = await sb.from('transactions').insert([{
      user_id:USER.id, tanggal:iso(mulai), kategori:'GrabCar', jenis:'Jam On-Bid',
      keterangan:'Timer ' + pad(mulai.getHours()) + ':' + pad(mulai.getMinutes()) + '-' + pad(selesai.getHours()) + ':' + pad(selesai.getMinutes()), nominal:jam
    }]);
    if (error) throw error;
    await sb.from('user_settings').upsert({user_id:USER.id, settings:DB.set || SET_DEFAULT, timer:0, updated_at:new Date().toISOString()});
    return {ok:true, jam:jam};
  },
    async bayar(idx, wid) {
    const s = JSON.parse(JSON.stringify(DB.set)), x = (s.jadwal || [])[idx];
    if (!x) throw new Error('Cicilan tidak ditemukan.');
    const targetWid = resolveWalletId(wid);
    const {data, error} = await sb.from('transactions').insert([{
      user_id:USER.id, tanggal:iso(new Date()), kategori:/^sewa/i.test(x.n) ? 'GrabCar' : 'Pribadi',
      jenis:/^sewa/i.test(x.n) ? 'Sewa Mobil' : 'Tagihan / Cicilan',
      keterangan:'Bayar ' + x.n + ' $' + targetWid, nominal:x.a
    }]).select('id').single();
    if (error) throw error;
    x.p = 1; x.t = data ? data.id : 0;
    const {error:e2} = await sb.from('user_settings').upsert({user_id:USER.id, settings:s, timer:DB.timer || 0, updated_at:new Date().toISOString()});
    if (e2) throw e2;
    return {ok:true};
  },
  async batal(idx) {
    const s = JSON.parse(JSON.stringify(DB.set)), x = (s.jadwal || [])[idx];
    if (!x || !x.p) throw new Error('Cicilan ini belum berstatus lunas.');
    if (x.t) { await sb.from('transactions').delete().eq('id', x.t); }
    x.p = 0; delete x.t;
    const {error} = await sb.from('user_settings').upsert({user_id:USER.id, settings:s, timer:DB.timer || 0, updated_at:new Date().toISOString()});
    if (error) throw error;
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
    if (typeof supabaseClient !== 'undefined' && supabaseClient) return supabaseClient;
    if (typeof sb !== 'undefined' && sb) return sb;
    if (typeof _supabase !== 'undefined' && _supabase) return _supabase;
    if (window.supabaseClient) return window.supabaseClient;
    if (window.sb) return window.sb;
    if (window._supabase) return window._supabase;
    if (window.supabase && typeof window.supabase.rpc === 'function') return window.supabase;
    throw new Error('Supabase client tidak ditemukan');
  }

  window.fetchWalletBalancesRPC = async function () {
    const client = getClient();
    const { data, error } = await client.rpc('get_wallet_balances');
    if (error) throw error;

    window.appState = window.appState || {};
    window.appState.rpcWalletBalances = (data || []).map((row) => ({
      id: row.id,
      n: row.n,
      tipe: row.tipe,
      awal: Number(row.awal || 0),
      totalIn: Number(row.total_in || 0),
      totalOut: Number(row.total_out || 0),
      balance: Number(row.balance || 0),
    }));

    return window.appState.rpcWalletBalances;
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
    const client = getClient();
    const { data, error } = await client.rpc('adjust_wallet_balance', {
      p_wallet_id: walletId,
      p_target_balance: Number(targetBalance),
    });
    if (error) throw error;
    await window.fetchWalletBalancesRPC();
    return data;
  };
})();
