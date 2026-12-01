const KEY = 'drr-mock-db';
const SESSION_KEY = 'drr-mock-session';
const RECOVERY_KEY = 'drr-mock-recovery';
const FAIL_EQUIP_KEY = 'drr-mock-fail-equip';

const CATALOG = [
  ['fur_lilac', 'fur', 'Lilac', 0, 1],
  ['fur_snow', 'fur', 'Snow', 60, 2],
  ['fur_cocoa', 'fur', 'Cocoa', 60, 3],
  ['fur_peach', 'fur', 'Peach', 90, 4],
  ['fur_midnight', 'fur', 'Midnight', 120, 5],
  ['hat_party', 'hat', 'Party hat', 80, 10],
  ['hat_chef', 'hat', 'Chef hat', 120, 11],
  ['hat_top', 'hat', 'Top hat', 150, 12],
  ['hat_pirate', 'hat', 'Tricorn', 200, 13],
  ['hat_wizard', 'hat', 'Wizard hat', 220, 14],
  ['hat_crown', 'hat', 'Crown', 400, 15],
  ['face_round', 'face', 'Round glasses', 100, 20],
  ['face_sun', 'face', 'Sunglasses', 150, 21],
  ['face_monocle', 'face', 'Monocle', 180, 22],
  ['neck_bow', 'neck', 'Bow tie', 90, 30],
  ['neck_scarf', 'neck', 'Scarf', 130, 31],
  ['back_cape', 'back', 'Cape', 220, 40],
  ['back_pack', 'back', 'Backpack', 160, 41],
  ['fur_mint', 'fur', 'Mint', 70, 6],
  ['fur_berry', 'fur', 'Berry', 110, 7],
  ['fur_sunset', 'fur', 'Sunset', 200, 8],
  ['fur_golden', 'fur', 'Golden', 700, 9],
  ['hat_beanie', 'hat', 'Beanie', 90, 16],
  ['hat_cowboy', 'hat', 'Cowboy hat', 200, 17],
  ['hat_propeller', 'hat', 'Propeller cap', 240, 18],
  ['hat_headphones', 'hat', 'Headphones', 280, 19],
  ['hat_flowers', 'hat', 'Flower crown', 300, 20],
  ['hat_viking', 'hat', 'Viking helmet', 420, 21],
  ['hat_bubble', 'hat', 'Space helmet', 600, 22],
  ['face_heart', 'face', 'Heart glasses', 100, 23],
  ['face_3d', 'face', '3D glasses', 180, 24],
  ['face_star', 'face', 'Star shades', 260, 25],
  ['face_moustache', 'face', 'Moustache', 300, 26],
  ['neck_bandana', 'neck', 'Bandana', 70, 32],
  ['neck_bell', 'neck', 'Bell collar', 120, 33],
  ['neck_lei', 'neck', 'Lei', 260, 34],
  ['neck_pearls', 'neck', 'Pearls', 500, 35],
  ['back_balloon', 'back', 'Balloon', 150, 42],
  ['back_umbrella', 'back', 'Umbrella', 240, 43],
  ['back_butterfly', 'back', 'Butterfly wings', 450, 44],
  ['back_angel', 'back', 'Angel wings', 550, 45],
  ['back_jetpack', 'back', 'Jetpack', 800, 46],
  ['feet_slippers', 'feet', 'Fuzzy slippers', 70, 50],
  ['feet_rain', 'feet', 'Rain boots', 100, 51],
  ['feet_sneakers', 'feet', 'Sneakers', 140, 52],
  ['feet_wellies', 'feet', 'Duck wellies', 160, 53],
  ['feet_hiking', 'feet', 'Hiking boots', 220, 54],
  ['feet_cowboy', 'feet', 'Cowboy boots', 280, 55],
  ['feet_skates', 'feet', 'Roller skates', 450, 56],
  ['feet_moon', 'feet', 'Moon boots', 600, 57],
  ['jewelry_stud', 'jewelry', 'Gold studs', 60, 60],
  ['jewelry_friendship', 'jewelry', 'Friendship bracelet', 70, 61],
  ['jewelry_tailring', 'jewelry', 'Tail ring', 100, 62],
  ['jewelry_hoops', 'jewelry', 'Hoop earrings', 140, 63],
  ['jewelry_anklet', 'jewelry', 'Anklet', 180, 64],
  ['jewelry_bracelet', 'jewelry', 'Gold bangle', 240, 65],
  ['jewelry_chain', 'jewelry', 'Tiny chain', 380, 66],
  ['jewelry_gem', 'jewelry', 'Gem ear clips', 500, 67],
].map(([id, slot, name, price, sort]) => ({ id, slot, name, price, sort }));

const OLD_SERVER = typeof location !== 'undefined' && new URLSearchParams(location.search).has('oldcatalog');
const SLOTS = OLD_SERVER ? ['fur', 'hat', 'face', 'neck', 'back'] : ['fur', 'hat', 'face', 'neck', 'back', 'feet', 'jewelry'];
const liveCatalog = () => CATALOG.filter((i) => SLOTS.includes(i.slot));
const ZED_ID = '00000000-0000-4000-8000-00000000005e';

function emptyProfile(user, coins) {
  return {
    id: user.id,
    email: user.email,
    display_name: user.display_name,
    avatar_url: null,
    coins,
    streak: 0,
    longest_streak: 0,
    total_escapes: 0,
    best_time: null,
    last_played: null,
    outfit: {},
    created_at: new Date().toISOString(),
  };
}

function seed(coins = 120) {
  const user = { id: ZED_ID, email: 'zed@hubspot.com', password: 'password123', display_name: 'Zed', confirmed: true };
  return {
    users: [user],
    profiles: { [user.id]: emptyProfile(user, coins) },
    runs: [],
    inventory: [],
    signedIn: user.id,
  };
}

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  const db = seed();
  save(db);
  return db;
}

function save(db) {
  try {
    localStorage.setItem(KEY, JSON.stringify(db));
  } catch {}
}

const clone = (v) => JSON.parse(JSON.stringify(v));
const fail = (message) => ({ data: null, error: { message, status: 400 } });
const ok = (data) => ({ data, error: null });

function dayNumber(key) {
  return Math.round(Date.parse(key + 'T00:00:00Z') / 86400000);
}

function sessionFor(db, user) {
  return {
    access_token: 'mock-token-' + user.id,
    refresh_token: 'mock-refresh',
    token_type: 'bearer',
    expires_in: 3600,
    expires_at: Math.floor(Date.now() / 1000) + 3600,
    user: {
      id: user.id,
      email: user.email,
      user_metadata: { display_name: user.display_name },
      app_metadata: {},
      aud: 'authenticated',
      email_confirmed_at: user.confirmed ? new Date().toISOString() : null,
    },
  };
}

function currentUser(db) {
  return db.users.find((u) => u.id === db.signedIn) || null;
}

function submitRun(db, uid, args) {
  const { p_date: date, p_time: time, p_hint: hint } = args || {};
  if (date == null || time == null || hint == null) return fail('missing fields');
  if (time < 5 || time > 7200) return fail('implausible time');
  const t = Math.round(time * 10) / 10;
  const prof = db.profiles[uid];
  if (!prof) return fail('no profile');
  if (db.runs.some((r) => r.user_id === uid && r.play_date === date)) {
    return ok({
      already: true,
      coins_earned: 0,
      coins: prof.coins,
      streak: prof.streak,
      longest_streak: prof.longest_streak,
      total_escapes: prof.total_escapes,
      best_time: prof.best_time,
      is_new_best: false,
    });
  }
  const days = [...new Set([...db.runs.filter((r) => r.user_id === uid).map((r) => r.play_date), date])]
    .map(dayNumber)
    .sort((a, b) => b - a);
  let streak = 1;
  while (days.includes(days[0] - streak)) streak++;
  const speed = Math.round(25 * (1 - Math.min(t, 150) / 150));
  const earned = 50 + (hint ? 0 : 25) + speed + Math.min(streak, 7) * 5;
  const newBest = prof.best_time === null || t < prof.best_time;
  db.runs.push({ user_id: uid, play_date: date, time_seconds: t, hint_used: hint, coins_earned: earned, created_at: new Date().toISOString() });
  prof.coins += earned;
  prof.streak = streak;
  prof.longest_streak = Math.max(prof.longest_streak, streak);
  prof.total_escapes += 1;
  if (newBest) prof.best_time = t;
  prof.last_played = !prof.last_played || date > prof.last_played ? date : prof.last_played;
  return ok({
    already: false,
    coins_earned: earned,
    coins: prof.coins,
    streak: prof.streak,
    longest_streak: prof.longest_streak,
    total_escapes: prof.total_escapes,
    best_time: prof.best_time,
    is_new_best: newBest,
  });
}

function buyItem(db, uid, args) {
  const it = liveCatalog().find((i) => i.id === args?.p_item);
  if (!it) return fail('unknown item');
  const prof = db.profiles[uid];
  if (!prof) return fail('no profile');
  if (it.price === 0 || db.inventory.some((r) => r.user_id === uid && r.item_id === it.id)) return fail('already owned');
  if (prof.coins < it.price) return fail('not enough coins');
  db.inventory.push({ user_id: uid, item_id: it.id, bought_at: new Date().toISOString() });
  prof.coins -= it.price;
  return ok({ coins: prof.coins, item: it.id });
}

function equipItem(db, uid, args) {
  const slot = args?.p_slot;
  const item = args?.p_item ?? null;
  if (!slot || !SLOTS.includes(slot)) return fail('unknown slot');
  const prof = db.profiles[uid];
  if (!prof) return fail('no profile');
  if (item === null) {
    delete prof.outfit[slot];
    return ok(clone(prof.outfit));
  }
  const it = liveCatalog().find((i) => i.id === item);
  if (!it) return fail('unknown item');
  if (it.slot !== slot) return fail('wrong slot');
  if (it.price > 0 && !db.inventory.some((r) => r.user_id === uid && r.item_id === it.id)) return fail('not owned');
  prof.outfit[slot] = item;
  return ok(clone(prof.outfit));
}

class Query {
  constructor(rows) {
    this.rows = rows;
    this.cols = null;
    this.one = false;
  }
  select(cols) {
    if (cols && cols !== '*') this.cols = cols.split(',').map((c) => c.trim());
    return this;
  }
  eq(col, val) {
    this.rows = this.rows.filter((r) => r[col] === val);
    return this;
  }
  order(col, { ascending = true } = {}) {
    this.rows = [...this.rows].sort((a, b) => (a[col] < b[col] ? -1 : a[col] > b[col] ? 1 : 0) * (ascending ? 1 : -1));
    return this;
  }
  limit(n) {
    this.rows = this.rows.slice(0, n);
    return this;
  }
  single() {
    this.one = true;
    return this;
  }
  then(resolve, reject) {
    let rows = clone(this.rows);
    if (this.cols) rows = rows.map((r) => Object.fromEntries(this.cols.map((c) => [c, r[c]])));
    let result;
    if (this.one) {
      result = rows.length === 1 ? ok(rows[0]) : fail('JSON object requested, multiple (or no) rows returned');
    } else {
      result = ok(rows);
    }
    return Promise.resolve(result).then(resolve, reject);
  }
}

export function createClient() {
  const listeners = new Set();
  const emit = (event, session) => listeners.forEach((fn) => fn(event, session));

  const hash = location.hash;
  if (/(^|[#&])type=recovery/.test(hash)) {
    const db = load();
    const id = localStorage.getItem(RECOVERY_KEY);
    const user = db.users.find((u) => u.id === id) || db.users[0];
    if (user) {
      db.signedIn = user.id;
      save(db);
      setTimeout(() => emit('PASSWORD_RECOVERY', sessionFor(db, user)), 0);
    }
  }

  const auth = {
    onAuthStateChange(fn) {
      listeners.add(fn);
      return { data: { subscription: { unsubscribe: () => listeners.delete(fn) } } };
    },
    async getSession() {
      const db = load();
      const user = currentUser(db);
      return { data: { session: user ? sessionFor(db, user) : null }, error: null };
    },
    async signInWithPassword({ email, password }) {
      const db = load();
      const user = db.users.find((u) => u.email === String(email).toLowerCase());
      if (!user || user.password !== password) return { data: { user: null, session: null }, error: { message: 'Invalid login credentials', status: 400 } };
      if (!user.confirmed) return { data: { user: null, session: null }, error: { message: 'Email not confirmed', status: 400 } };
      db.signedIn = user.id;
      save(db);
      const session = sessionFor(db, user);
      emit('SIGNED_IN', session);
      return { data: { user: session.user, session }, error: null };
    },
    async signUp({ email, password, options }) {
      const db = load();
      const addr = String(email).toLowerCase();
      if (!/@hubspot\.com$/.test(addr) && addr !== 'friend@gmail.com') {
        return { data: { user: null, session: null }, error: { message: 'Database error saving new user', status: 500 } };
      }
      if (db.users.some((u) => u.email === addr)) {
        return { data: { user: null, session: null }, error: { message: 'User already registered', status: 422 } };
      }
      const name = (options?.data?.display_name || '').trim() || addr.split('@')[0];
      const user = { id: crypto.randomUUID(), email: addr, password, display_name: name, confirmed: false };
      db.users.push(user);
      db.profiles[user.id] = emptyProfile(user, 0);
      save(db);
      return { data: { user: sessionFor(db, user).user, session: null }, error: null };
    },
    async resetPasswordForEmail(email) {
      const db = load();
      const user = db.users.find((u) => u.email === String(email).toLowerCase());
      if (user) localStorage.setItem(RECOVERY_KEY, user.id);
      return { data: {}, error: null };
    },
    async updateUser({ password }) {
      const db = load();
      const user = currentUser(db);
      if (!user) return { data: { user: null }, error: { message: 'Auth session missing!', status: 400 } };
      if (!password || password.length < 8) return { data: { user: null }, error: { message: 'Password should be at least 8 characters.', status: 422 } };
      user.password = password;
      save(db);
      const session = sessionFor(db, user);
      emit('USER_UPDATED', session);
      return { data: { user: session.user }, error: null };
    },
    async signOut() {
      const db = load();
      db.signedIn = null;
      save(db);
      emit('SIGNED_OUT', null);
      return { error: null };
    },
  };

  const tables = (db, uid) => ({
    profiles: () => Object.values(db.profiles).filter((p) => p.id === uid),
    runs: () => db.runs.filter((r) => r.user_id === uid),
    shop_items: () => liveCatalog(),
    inventory: () => db.inventory.filter((r) => r.user_id === uid),
  });

  return {
    auth,
    from(name) {
      const db = load();
      const user = currentUser(db);
      const t = tables(db, user?.id);
      if (!t[name]) return new Query([]);
      if (!user) return new Query([]);
      return new Query(t[name]());
    },
    async rpc(name, args) {
      const db = load();
      const user = currentUser(db);
      if (!user) return fail('not signed in');
      let result;
      if (name === 'submit_run') result = submitRun(db, user.id, args);
      else if (name === 'buy_item') result = buyItem(db, user.id, args);
      else if (name === 'equip_item') {
        if (localStorage.getItem(FAIL_EQUIP_KEY)) {
          localStorage.removeItem(FAIL_EQUIP_KEY);
          return fail('mock equip failure');
        }
        result = equipItem(db, user.id, args);
      } else return fail('function not found: ' + name);
      if (!result.error) save(db);
      return result;
    },
  };
}
