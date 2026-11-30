const DB_KEY = 'drr-mock-db';
const RECOVERY_KEY = 'drr-mock-recovery';
const FAIL_EQUIP_KEY = 'drr-mock-fail-equip';
const COLLAPSED_KEY = 'drr-mock-panel-collapsed';
const ZED_ID = '00000000-0000-4000-8000-00000000005e';

function readDb() {
  try {
    return JSON.parse(localStorage.getItem(DB_KEY));
  } catch {
    return null;
  }
}

function writeDb(db) {
  localStorage.setItem(DB_KEY, JSON.stringify(db));
}

function signInZed(coins) {
  const db = readDb() || { users: [], profiles: {}, runs: [], inventory: [], signedIn: null };
  let user = db.users.find((u) => u.id === ZED_ID);
  if (!user) {
    user = { id: ZED_ID, email: 'zed@hubspot.com', password: 'password123', display_name: 'Zed', confirmed: true };
    db.users.push(user);
  }
  user.confirmed = true;
  db.profiles[ZED_ID] = {
    id: ZED_ID,
    email: user.email,
    display_name: 'Zed',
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
  db.runs = db.runs.filter((r) => r.user_id !== ZED_ID);
  db.inventory = db.inventory.filter((r) => r.user_id !== ZED_ID);
  db.signedIn = ZED_ID;
  writeDb(db);
  location.reload();
}

function signOutMock() {
  const db = readDb();
  if (db) {
    db.signedIn = null;
    writeDb(db);
  }
  location.reload();
}

function forceWin() {
  const s = window.__drr && window.__drr.state;
  if (!s) return;
  s.phase = 'escaping';
  s.escapeT = 1.9;
  s.finalTime = 73.4;
  s.elapsed = 73.4;
  s.started = true;
}

function failNextEquip() {
  localStorage.setItem(FAIL_EQUIP_KEY, '1');
}

function confirmAll() {
  const db = readDb();
  if (!db) return;
  db.users.forEach((u) => {
    u.confirmed = true;
  });
  writeDb(db);
}

function openRecovery() {
  const db = readDb();
  const user = db && (db.users.find((u) => u.id === db.signedIn) || db.users[0]);
  if (!user) return;
  localStorage.setItem(RECOVERY_KEY, user.id);
  const url = new URL(location.href);
  url.hash = 'type=recovery&access_token=mock';
  location.href = url.toString();
  location.reload();
}

function resetAll() {
  Object.keys(localStorage)
    .filter((k) => k.startsWith('drr-'))
    .forEach((k) => localStorage.removeItem(k));
  const url = new URL(location.href);
  url.hash = '';
  location.href = url.toString();
  location.reload();
}

const actions = [
  ['Sign in as Zed (0 coins)', () => signInZed(0)],
  ['Sign in as Zed (2000 coins)', () => signInZed(2000)],
  ['Sign out', signOutMock],
  ['Force win', forceWin],
  ['Fail next equip save', failNextEquip],
  ['Confirm all emails', confirmAll],
  ['Open recovery link', openRecovery],
  ['Reset all mock data', resetAll],
];

const root = document.createElement('div');
root.style.cssText =
  'position:fixed;top:64px;left:6px;z-index:2147483000;font:10px/1.2 system-ui,sans-serif;color:#fff;display:flex;flex-direction:column;align-items:flex-start;gap:3px;';
const toggle = document.createElement('button');
const body = document.createElement('div');
body.style.cssText = 'display:flex;flex-direction:column;gap:2px;background:rgba(0,0,0,.75);padding:4px;border-radius:5px;';
const btnCss = 'font:inherit;padding:2px 5px;border:1px solid #888;border-radius:3px;background:#222;color:#fff;cursor:pointer;text-align:left;';
toggle.style.cssText = btnCss;
toggle.setAttribute('aria-label', 'Toggle mock panel');

function collapsed() {
  try {
    return localStorage.getItem(COLLAPSED_KEY) === '1';
  } catch {
    return false;
  }
}

function render() {
  const c = collapsed();
  body.hidden = c;
  body.style.display = c ? 'none' : 'flex';
  toggle.textContent = c ? 'mock +' : 'mock -';
}

toggle.addEventListener('click', () => {
  try {
    localStorage.setItem(COLLAPSED_KEY, collapsed() ? '0' : '1');
  } catch {}
  render();
});

actions.forEach(([label, fn]) => {
  const b = document.createElement('button');
  b.textContent = label;
  b.style.cssText = btnCss;
  b.addEventListener('click', fn);
  body.appendChild(b);
});

root.append(toggle, body);
document.body.appendChild(root);
render();
