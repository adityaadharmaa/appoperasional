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
  $('btnEye').textContent = show ? '🙈' : '👁️';
}

function cekConfig() {
  const c = (window.APP_CONFIG && typeof window.APP_CONFIG === 'object') ? window.APP_CONFIG : {};
  const url = (c.SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const key = (c.SUPABASE_ANON_KEY || '').trim();
  if (!window.APP_CONFIG) return {ok:false, msg:'File config.js belum ditemukan di GitHub atau terjadi salah ketik sintaks di config.js.'};
  if (!url || url.indexOf('https://') !== 0 || url.indexOf('xxxx') >= 0) return {ok:false, msg:'SUPABASE_URL di config.js belum valid.'};
  if (!key || key.indexOf('TEMPEL_') === 0) return {ok:false, msg:'SUPABASE_ANON_KEY di config.js masih placeholder (belum diisi Publishable Key).'};
  if (key.indexOf('sb_secret_') === 0) return {ok:false, msg:'Jangan pakai Secret Key (sb_secret_...). Ganti dengan Publishable Key (sb_publishable_...) di config.js.'};
  return {ok:true, url:url, key:key};
}

function initSupabase() {
  const cfg = cekConfig();
  if (!cfg.ok) return null;
  if (!sb) sb = window.supabase.createClient(cfg.url, cfg.key);
  return sb;
}

function setAuthMode(m) {
  authMode = m;
  $('tabLogin').className = m === 'login' ? 'py-2 rounded-lg bg-white text-emerald-800 shadow-sm' : 'py-2 rounded-lg text-slate-500';
  $('tabSignup').className = m === 'signup' ? 'py-2 rounded-lg bg-white text-emerald-800 shadow-sm' : 'py-2 rounded-lg text-slate-500';
  $('btnAuth').textContent = m === 'login' ? 'Masuk ke Dashboard' : 'Daftar Akun Baru';
  const cfg = cekConfig();
  setAuthMsg(cfg.ok ? '' : cfg.msg, false);
}

async function prosesAuth(e) {
  e.preventDefault();
  const cfg = cekConfig();
  if (!cfg.ok) {
    setAuthMsg(cfg.msg, false);
    toast(cfg.msg, true, true);
    return;
  }
  const client = initSupabase();
  const btn = $('btnAuth');
  btn.disabled = true;
  btn.textContent = 'Memproses...';
  setAuthMsg('', false);
  const email = $('aEmail').value.trim(), password = $('aPass').value;
  const timeout = new Promise((_, no) => setTimeout(() => no(new Error('TIMEOUT_AUTH')), 20000));
  try {
    if (authMode === 'signup') {
      const {data, error} = await Promise.race([client.auth.signUp({email, password}), timeout]);
      if (error) throw error;
      if (!data.session) {
        const okMsg = 'Pendaftaran berhasil! Cek inbox email untuk verifikasi (atau ketuk Confirm user di Supabase), lalu ketuk Masuk.';
        setAuthMsg(okMsg, true);
        toast(okMsg, false, true);
        setAuthMode('login');
      } else {
        USER = data.user;
        await loadData();
      }
    } else {
      const {data, error} = await Promise.race([client.auth.signInWithPassword({email, password}), timeout]);
      if (error) throw error;
      USER = data.user;
      await loadData();
    }
  } catch (err) {
    let msg = err.message || 'Gagal autentikasi.';
    if (msg === 'TIMEOUT_AUTH' || /failed to fetch|networkerror|load failed/i.test(msg)) {
      msg = 'Koneksi ke server Supabase lambat atau terputus. Periksa jaringan internet HP Anda lalu coba lagi.';
    } else if (/invalid login credentials/i.test(msg)) {
      msg = 'Email atau password salah! Tekan ikon 👁️ di kolom password untuk mengecek (waspada autofill sandi lama atau huruf pertama otomatis kapital).';
    } else if (/email not confirmed/i.test(msg)) {
      msg = 'Email belum diverifikasi! Buka Supabase > Authentication > Users > ketuk titik tiga di kanan email Anda > Confirm user.';
    } else if (/user already registered/i.test(msg)) {
      msg = 'Email ini sudah terdaftar. Silakan pindah ke tab "Masuk" di atas lalu login.';
    } else if (/rate limit|too many requests/i.test(msg)) {
      msg = 'Terlalu banyak percobaan masuk. Tunggu 1–2 menit lalu coba kembali.';
    } else if (/invalid api key/i.test(msg)) {
      msg = 'Invalid API Key: pastikan URL dan Publishable Key di config.js berasal dari proyek Supabase yang sama.';
    }
    setAuthMsg(msg, false);
    toast(msg, true, true);
  }
  btn.disabled = false;
  btn.textContent = authMode === 'login' ? 'Masuk ke Dashboard' : 'Daftar Akun Baru';
}

async function keluar() {
  if (sb) await sb.auth.signOut();
  DB = null; USER = null; ALL = []; TX = [];
  $('auth').classList.remove('hidden');
}

// ===== DAFTAR TUJUAN TABUNGAN DINAMIS =====
const DEFAULT_GOALS = [
  {n:'Dana Darurat', t:0, d:''},
  {n:'Uang Sekolah Anak', t:0, d:''},
  {n:'Detailing Mobil', t:TARGET_DETAILING, d:''}
];

function getGoalList() {
  const g = (DB && DB.set && DB.set.goals) || {};
  if (Array.isArray(g.list) && g.list.length) return g.list;
  const legacyKeys = ['Dana Darurat','Uang Sekolah Anak','Detailing Mobil'];
  const hasLegacy = legacyKeys.some(k => g[k] && (g[k].t > 0 || g[k].d));
  if (hasLegacy) {
    return legacyKeys.map(k => ({n:k, t:+(g[k] && g[k].t) || 0, d:(g[k] && g[k].d) || ''}));
  }
  return DEFAULT_GOALS.map(x => Object.assign({}, x));
}

// ===== OPERASI CRUD SUPABASE =====
const SET_DEFAULT = {nama:'Bli Gede', bills:[], budgets:{}, energi:{}, email:'', target:0, goals:{list:DEFAULT_GOALS}, jadwal:[]};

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
  async load() {
    const client = initSupabase();
    if (!client) throw new Error('Konfigurasi config.js belum diisi.');
    if (!USER) {
      const {data:{session}} = await client.auth.getSession();
      if (!session) throw new Error('Sesi berakhir, silakan masuk kembali.');
      USER = session.user;
    }
    const [rpcStats, setRes] = await Promise.all([
      this.loadStats(TAHUN),
      client.from('user_settings').select('settings,timer').eq('user_id', USER.id).maybeSingle()
    ]);

    let semua = [], off = 0;
    for (;;) {
      const {data, error} = await client.from('transactions').select('*').order('tanggal', {ascending:false}).order('id', {ascending:false}).range(off, off + 999);
      if (error) throw error;
      semua = semua.concat(data || []);
      if (!data || data.length < 1000) break;
      off += 1000;
    }
    const tx = semua.filter(r => r.tanggal).map(r => {
      const dStr = String(r.tanggal).slice(0, 10);
      const c = r.created_at ? new Date(r.created_at) : null;
      return {row:r.id, d:dStr, k:r.kategori || 'Pribadi', j:r.jenis || 'Pengeluaran Lainnya', ket:r.keterangan || '', n:Number(r.nominal) || 0, h:c && iso(c) === dStr ? c.getHours() : -1};
    });

    const warnSet = !!setRes.error;
    const st = setRes.data || null;
    const set = Object.assign({}, SET_DEFAULT, (st && st.settings) || {});
    return {ok:true, tx:tx, sewa:{}, set:set, timer:st ? Number(st.timer || 0) : 0, warnSet:warnSet, rpcStats:rpcStats};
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
  async bayar(idx) {
    const s = JSON.parse(JSON.stringify(DB.set)), x = (s.jadwal || [])[idx];
    if (!x) throw new Error('Cicilan tidak ditemukan.');
    const {data, error} = await sb.from('transactions').insert([{
      user_id:USER.id, tanggal:iso(new Date()), kategori:/^sewa/i.test(x.n) ? 'GrabCar' : 'Pribadi',
      jenis:/^sewa/i.test(x.n) ? 'Sewa Mobil' : 'Tagihan / Cicilan', keterangan:'Bayar ' + x.n, nominal:x.a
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