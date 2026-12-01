import { PGlite } from '@electric-sql/pglite';

export async function runScenarios(sql) {
const db = new PGlite();
await db.exec(`
create role anon nologin; create role authenticated nologin; create role service_role nologin;
create schema auth;
create table auth.users (id uuid primary key default gen_random_uuid(), email text, raw_user_meta_data jsonb not null default '{}', raw_app_meta_data jsonb not null default '{}');
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
grant usage on schema auth to anon, authenticated;
grant usage on schema public to anon, authenticated;
`);
const migrations = Array.isArray(sql) ? sql : [{ name: 'all', sql }];
for (const m of migrations) {
  try {
    await db.exec(m.sql);
  } catch (e) {
    if (/extension "[^"]+" is not available/.test(e.message)) console.log(`skipped ${m.name} (extension unavailable in PGlite)`);
    else throw e;
  }
}

const results = [];
const check = (name, ok, extra = '') => results.push({ name, ok: !!ok, extra: ok ? '' : String(extra) });
const tryq = async (f) => { try { return { v: await f() }; } catch (e) { return { err: e.message }; } };
const as = async (uid, role = 'authenticated') => {
  await db.exec(`reset role; select set_config('request.jwt.claim.sub', '${uid ?? ''}', false); set role ${role};`);
};
const root = async () => db.exec('reset role;');

let r = await tryq(() => db.query(`insert into auth.users (email) values ('stranger@x.com')`));
check('any valid email can sign up', !r.err, r.err);

await db.query(`insert into public.allowed_emails (email, note) values ('a@x.com','A'), ('b@x.com','B')`);
r = await tryq(() => db.query(`insert into public.allowed_emails (email) values ('Mixed@X.com')`));
check('allowlist must be lowercase', !!r.err, 'accepted mixed case');

const a = (await db.query(`insert into auth.users (email, raw_user_meta_data) values ('A@X.com', '{"full_name":"Ann Rat","avatar_url":"http://a/p.png"}') returning id`)).rows[0].id;
const b = (await db.query(`insert into auth.users (email) values ('b@x.com') returning id`)).rows[0].id;
const pa = (await db.query(`select * from public.profiles where id = '${a}'`)).rows[0];
check('profile auto-created with Google name', pa && pa.display_name === 'Ann Rat' && pa.email === 'a@x.com' && pa.coins === 0, JSON.stringify(pa));
const pb = (await db.query(`select * from public.profiles where id = '${b}'`)).rows[0];
check('display name falls back to email prefix', pb && pb.display_name === 'b', JSON.stringify(pb));

const today = (await db.query(`select current_date::text d, (current_date-1)::text y, (current_date-2)::text y2, (current_date-5)::text y5, (current_date+1)::text t1, (current_date+3)::text t3`)).rows[0];
const submit = async (uid, date, time, hint) => {
  await as(uid);
  const x = await tryq(() => db.query(`select public.submit_run('${date}'::date, ${time}, ${hint}) as r`));
  await root();
  return x.err ? { err: x.err } : x.v.rows[0].r;
};

await as(null, 'anon');
r = await tryq(() => db.query(`select public.submit_run('${today.d}'::date, 60, false)`));
check('anon cannot call submit_run', r.err && /permission denied/.test(r.err), r.err);
await root();
r = await submit('', today.d, 60, false);
check('no uid is rejected', r.err, JSON.stringify(r));

let x = await submit(a, today.y, 60, false);
check('first run: coins = 50 + 25 + 15 + 5 = 95', x.coins_earned === 95 && x.streak === 1 && x.is_new_best === true && x.already === false, JSON.stringify(x));
x = await submit(a, today.y, 10, false);
check('same date twice is idempotent (no extra coins)', x.already === true && x.coins_earned === 0 && x.coins === 95, JSON.stringify(x));
x = await submit(a, today.d, 45.26, true);
check('next day extends streak, hint skips 25 bonus', x.streak === 2 && x.coins_earned === 50 + 0 + 17 + 10 && x.is_new_best === true && x.best_time === 45.3, JSON.stringify(x));
x = await submit(a, today.y2, 200, false);
check('backfilled earlier day joins the streak, best unchanged', x.streak === 3 && x.coins_earned === 50 + 25 + 0 + 15 && x.is_new_best === false && x.best_time === 45.3 && x.longest_streak === 3, JSON.stringify(x));
const profA = (await db.query(`select * from public.profiles where id='${a}'`)).rows[0];
check('profile totals add up', profA.total_escapes === 3 && profA.coins === 95 + 77 + 90 && profA.streak === 3, JSON.stringify(profA));
check('last_played is the latest date', String(profA.last_played).includes(new Date().getFullYear().toString()), profA.last_played);

for (const [label, d, t] of [['future date', today.t3, 60], ['stale date', today.y5, 60], ['too-fast time', today.d, 2], ['absurd time', today.d, 9999]]) {
  x = await submit(b, d, t, false);
  check(`rejects ${label}`, !!x.err, JSON.stringify(x));
}
x = await submit(b, today.t1, 80, false);
check('tomorrow (timezone slack) accepted', !x.err && x.streak === 1 && x.coins_earned === 50 + 25 + 12 + 5, JSON.stringify(x));
x = await submit(b, today.y, 30, false);
check('gap in days: streak is the latest unbroken run (1)', x.streak === 1, JSON.stringify(x));

x = await submit(b, today.d, 400, true);
check('filling the gap joins three days; slow hinted run earns base + streak', x.coins_earned === 50 + 0 + 0 + 15 && x.streak === 3, JSON.stringify(x));

await as(a);
let seen = (await db.query(`select id from public.profiles`)).rows.map((p) => p.id);
check('user sees only own profile', seen.length === 1 && seen[0] === a, JSON.stringify(seen));
seen = (await db.query(`select user_id from public.runs`)).rows;
check('user sees only own runs', seen.length === 3 && seen.every((s) => s.user_id === a), JSON.stringify(seen));
const blockedRead = async (q) => { try { return (await db.query(q)).rows.length === 0; } catch { return true; } };
check('allowlist is invisible to players', await blockedRead(`select * from public.allowed_emails`));
const upd = await tryq(() => db.query(`update public.profiles set coins = 999999 where id = '${a}'`));
const coinsNow = (await db.query(`select coins from public.profiles where id = '${a}'`)).rows[0].coins;
check('player cannot edit own coins', (upd.err || upd.v.affectedRows === 0) && coinsNow === profA.coins, `${upd.err} ${coinsNow}`);
r = await tryq(() => db.query(`insert into public.runs (user_id, play_date, time_seconds, coins_earned) values ('${a}', current_date - 30, 10, 99999)`));
check('player cannot insert runs directly', !!r.err, 'insert allowed');
r = await tryq(() => db.query(`insert into public.allowed_emails (email) values ('self@x.com')`));
check('player cannot add themselves to allowlist', !!r.err, 'insert allowed');
const del = await tryq(() => db.query(`delete from public.runs where user_id = '${a}'`));
const runsLeft = (await db.query(`select count(*)::int n from public.runs`)).rows[0].n;
check('player cannot delete runs', (del.err || del.v.affectedRows === 0) && runsLeft === 3, `${del.err} ${runsLeft}`);
await root();

const addUser = (email, provider) => tryq(() => db.query(`insert into auth.users (email, raw_app_meta_data) values ($1, $2::jsonb) returning id`, [email, JSON.stringify(provider ? { provider } : {})]));
for (const e of ['zsobin@hubspot.com', 'ZSobin@HubSpot.com', 'someone.else@hubspot.com']) {
  const x = await addUser(e, 'email');
  check(`hubspot address auto-allowed: ${e}`, !x.err, x.err);
}
const hsProfiles = (await db.query(`select email from public.profiles where lower(email) = 'zsobin@hubspot.com'`)).rows;
check('hubspot users got profiles with lowercased email', hsProfiles.length >= 1 && hsProfiles.every((p) => p.email === p.email.toLowerCase()), JSON.stringify(hsProfiles));
for (const e of ['a@hubspot.com@evil.com', 'a b@hubspot.com', '@hubspot.com', 'hubspot.com']) {
  const x = await addUser(e, 'email');
  check(`rejects malformed address: ${e}`, !!x.err, 'was accepted');
}
for (const e of ['a@hubspot.com.evil.com', 'a@evilhubspot.com', 'a@sub.hubspot.com']) {
  const x = await addUser(e, 'email');
  check(`accepts any well-formed address: ${e}`, !x.err, x.err);
}
let y = await addUser(null, 'email');
check('null email rejected', !!y.err, 'accepted');
y = await addUser('other@gmail.com', 'email');
check('non-hubspot, not invited: allowed (sign-up is open)', !y.err, y.err);
y = await addUser('pwned@hubspot.com', 'google');
check('google sign-up is rejected', !!y.err && /email/i.test(y.err), y.err);
y = await addUser('nometa@hubspot.com', null);
check('missing provider metadata does not lock hubspot users out', !y.err, y.err);
y = await addUser('other@gmail.com', 'github');
check('other providers are rejected', !!y.err, 'accepted');
y = await addUser('other@gmail.com', 'google');
check('google sign-up is rejected', !!y.err, 'accepted');
const uid = (await db.query(`select id from auth.users where email = 'zsobin@hubspot.com'`)).rows[0].id;
await as(uid);
check('players cannot read the domain list', await blockedRead(`select * from public.allowed_domains`));
r = await tryq(() => db.query(`insert into public.allowed_domains (domain) values ('gmail.com')`));
check('players cannot add a domain', !!r.err, 'inserted');
await root();
r = await tryq(() => db.query(`insert into public.allowed_domains (domain) values ('Gmail.com')`));
check('domains must be lowercase', !!r.err, 'accepted');
const hsRun = await submit(uid, today.d, 50, false);
check('auto-allowed hubspot user can submit a run', !hsRun.err && hsRun.coins_earned > 0, JSON.stringify(hsRun));
await db.query(`delete from public.allowed_domains where domain = 'hubspot.com'`);
y = await addUser('late@hubspot.com', 'email');
check('removing the domain row does not block sign-up (it is open)', !y.err, y.err);

const meta = async (email, m) => tryq(() => db.query(`insert into auth.users (email, raw_user_meta_data) values ($1, $2::jsonb) returning id`, [email, JSON.stringify(m)]));
await db.query(`insert into public.allowed_domains (domain) values ('hubspot.com') on conflict do nothing`);
await meta('named@hubspot.com', { display_name: '  Zed the Rat  ' });
await meta('long@hubspot.com', { display_name: 'A very very long display name indeed' });
await meta('blank@hubspot.com', { display_name: '   ' });
await meta('<script>@hubspot.com', {});
const names = Object.fromEntries((await db.query(`select email, display_name from public.profiles where email in ('named@hubspot.com','long@hubspot.com','blank@hubspot.com')`)).rows.map((p) => [p.email, p.display_name]));
check('chosen display name is trimmed', names['named@hubspot.com'] === 'Zed the Rat', JSON.stringify(names));
check('display name is capped at 24 characters', names['long@hubspot.com'].length <= 24 && names['long@hubspot.com'].startsWith('A very very long'), JSON.stringify(names));
check('blank display name falls back to the email prefix', names['blank@hubspot.com'] === 'blank', JSON.stringify(names));

await as(null, 'anon');
for (const t of ['profiles', 'runs', 'allowed_emails', 'allowed_domains']) {
  check(`anon cannot read ${t}`, await blockedRead(`select * from public.${t}`));
}
await as(uid);
check('signed-in player CAN read their own profile', (await db.query(`select id from public.profiles`)).rows.length === 1);
check('signed-in player CAN read runs', (await db.query(`select * from public.runs`)).rows.length >= 0);
r = await tryq(() => db.query(`insert into public.profiles (id, email, display_name) values (gen_random_uuid(), 'x@x.com', 'x')`));
check('player cannot create profiles', !!r.err, 'inserted');
await root();

await root();
await db.query(`update public.profiles set coins = 500 where id = '${uid}'`);
const callAs = async (u, sql, role = 'authenticated') => { await as(u, role); const r = await tryq(() => db.query(sql)); await root(); return r; };
const fnRow = (r) => r.v?.rows?.[0]?.r;
const cat = (await db.query(`select count(*)::int n, sum(case when price = 0 then 1 else 0 end)::int free from public.shop_items`)).rows[0];
check('catalog has 42 items and exactly one free default', cat.n === 42 && cat.free === 1, JSON.stringify(cat));
let q = await callAs(uid, `select public.buy_item('hat_party') r`);
check('buying a hat works and charges the price', fnRow(q)?.coins === 420, JSON.stringify(q));
q = await callAs(uid, `select public.buy_item('hat_party') r`);
check('cannot buy the same item twice', /already owned/.test(q.err), q.err);
q = await callAs(uid, `select public.buy_item('fur_lilac') r`);
check('free default cannot be bought', /already owned/.test(q.err), q.err);
q = await callAs(uid, `select public.buy_item('nope') r`);
check('unknown item rejected', /unknown item/.test(q.err), q.err);
q = await callAs(uid, `select public.buy_item('hat_crown') r`);
check('buying the crown leaves 20 coins', fnRow(q)?.coins === 20, JSON.stringify(q));
q = await callAs(uid, `select public.buy_item('hat_top') r`);
check('cannot buy without enough coins', /not enough coins/.test(q.err), q.err);
const bal = (await db.query(`select coins from public.profiles where id = '${uid}'`)).rows[0].coins;
check('failed purchase left coins untouched', bal === 20, bal);
q = await callAs(uid, `select public.equip_item('hat', 'hat_party') r`);
check('equipping an owned item works', fnRow(q)?.hat === 'hat_party', JSON.stringify(q));
q = await callAs(uid, `select public.equip_item('hat', 'hat_top') r`);
check('cannot equip an item you do not own', /not owned/.test(q.err), q.err);
q = await callAs(uid, `select public.equip_item('face', 'hat_party') r`);
check('cannot put an item in the wrong slot', /wrong slot/.test(q.err), q.err);
q = await callAs(uid, `select public.equip_item('feet', 'hat_party') r`);
check('unknown slot rejected', /unknown slot/.test(q.err), q.err);
q = await callAs(uid, `select public.equip_item('fur', 'fur_lilac') r`);
check('free default fur can be equipped without owning', fnRow(q)?.fur === 'fur_lilac' && fnRow(q)?.hat === 'hat_party', JSON.stringify(q));
q = await callAs(uid, `select public.equip_item('hat', null) r`);
check('taking an item off removes only that slot', fnRow(q)?.hat === undefined && fnRow(q)?.fur === 'fur_lilac', JSON.stringify(q));
q = await callAs(uid, `select item_id from public.inventory order by item_id`);
check('player sees their own inventory', q.v?.rows.map((r) => r.item_id).join() === 'hat_crown,hat_party', JSON.stringify(q.v?.rows));
q = await callAs(b, `select item_id from public.inventory`);
check("other players cannot see someone else's inventory", q.v?.rows.length === 0, JSON.stringify(q.v?.rows));
q = await callAs(b, `select count(*)::int n from public.shop_items`);
check('any signed-in player can read the catalog', q.v?.rows[0].n === 42, JSON.stringify(q));
q = await callAs(null, `select count(*)::int n from public.shop_items`, 'anon');
check('signed-out users cannot read the catalog', !!q.err, 'readable');
q = await callAs(null, `select public.buy_item('hat_party') r`, 'anon');
check('signed-out users cannot buy', !!q.err, 'allowed');
await db.query(`update public.profiles set coins = 10 where id = '${b}'`);
q = await callAs(b, `select public.buy_item('hat_party') r`);
check('a player with too few coins cannot buy', /not enough coins/.test(q.err), q.err);
q = await callAs(uid, `insert into public.inventory (user_id, item_id) values ('${uid}', 'hat_top')`);
check('player cannot give themselves items directly', !!q.err, 'inserted');
q = await callAs(uid, `update public.profiles set outfit = '{"hat":"hat_top"}'::jsonb where id = '${uid}'`);
const outfitNow = (await db.query(`select outfit from public.profiles where id = '${uid}'`)).rows[0].outfit;
check('player cannot edit their outfit directly', (q.err || q.v?.affectedRows === 0) && outfitNow.hat === undefined, JSON.stringify(outfitNow));
q = await callAs(uid, `insert into public.shop_items (id, slot, name, price) values ('hat_free', 'hat', 'Free', 0)`);
check('player cannot change the catalog', !!q.err, 'inserted');
q = await callAs(uid, `update public.shop_items set price = 0 where id = 'hat_crown'`);
const crownPrice = (await db.query(`select price from public.shop_items where id = 'hat_crown'`)).rows[0].price;
check('player cannot change a price', (q.err || q.v?.affectedRows === 0) && crownPrice === 400, crownPrice);

const catRows = (await db.query(`select id, slot, name, price, sort from public.shop_items order by sort`)).rows;
const slots = ['fur', 'hat', 'face', 'neck', 'back'];
check('every catalog row has an allowed slot, a name, and an id prefixed by its slot', catRows.every((i) => slots.includes(i.slot) && i.name.trim() && i.id.startsWith(i.slot + '_')), JSON.stringify(catRows.filter((i) => !slots.includes(i.slot))));
check('every priced item costs more than zero and ids are unique', catRows.filter((i) => i.id !== 'fur_lilac').every((i) => i.price > 0) && new Set(catRows.map((i) => i.id)).size === catRows.length);
const oldPrices = { fur_snow: 60, fur_cocoa: 60, fur_peach: 90, fur_midnight: 120, hat_party: 80, hat_chef: 120, hat_top: 150, hat_pirate: 200, hat_wizard: 220, hat_crown: 400, face_round: 100, face_sun: 150, face_monocle: 180, neck_bow: 90, neck_scarf: 130, back_cape: 220, back_pack: 160 };
check('prices of the original items are unchanged', Object.entries(oldPrices).every(([id, p]) => catRows.find((i) => i.id === id)?.price === p));
const total = catRows.reduce((n, i) => n + i.price, 0);
check('whole catalog costs between 8000 and 10000 coins', total >= 8000 && total <= 10000, total);
check('cheap items exist for the first escapes', catRows.filter((i) => i.price > 0 && i.price <= 100).length >= 5);

await root();
await db.query(`update public.profiles set coins = 1000 where id = '${b}'`);
q = await callAs(b, `select public.buy_item('hat_beanie') r`);
check('buying a new item works and charges its price', fnRow(q)?.coins === 910 && fnRow(q)?.item === 'hat_beanie', JSON.stringify(q));
q = await callAs(b, `select public.buy_item('hat_beanie') r`);
check('cannot buy a new item twice', /already owned/.test(q.err), q.err);
q = await callAs(b, `select public.buy_item('back_jetpack') r`);
check('a showpiece can be bought with enough coins', fnRow(q)?.coins === 110, JSON.stringify(q));
q = await callAs(b, `select public.buy_item('fur_golden') r`);
check('a new item fails without enough coins and leaves coins alone', /not enough coins/.test(q.err) && (await db.query(`select coins from public.profiles where id = '${b}'`)).rows[0].coins === 110, q.err);
q = await callAs(b, `select public.equip_item('hat', 'hat_beanie') r`);
check('equip accepts an owned new item', fnRow(q)?.hat === 'hat_beanie', JSON.stringify(q));
q = await callAs(b, `select public.equip_item('back', 'back_jetpack') r`);
check('equip accepts a second owned new item in another slot', fnRow(q)?.back === 'back_jetpack' && fnRow(q)?.hat === 'hat_beanie', JSON.stringify(q));
q = await callAs(b, `select public.equip_item('hat', 'hat_viking') r`);
check('equip rejects a new item that is not owned', /not owned/.test(q.err), q.err);
q = await callAs(b, `select public.equip_item('face', 'hat_beanie') r`);
check('equip rejects a new item in the wrong slot', /wrong slot/.test(q.err), q.err);
q = await callAs(null, `select public.buy_item('hat_beanie') r`, 'anon');
check('signed-out users cannot buy a new item', !!q.err, 'allowed');
q = await callAs(null, `select public.equip_item('hat', 'hat_beanie') r`, 'anon');
check('signed-out users cannot equip', !!q.err, 'allowed');
for (const [label, role, who] of [['player', 'authenticated', b], ['signed-out user', 'anon', null]]) {
  q = await callAs(who, `insert into public.shop_items (id, slot, name, price) values ('hat_sneaky', 'hat', 'Sneaky', 1)`, role);
  check(`${label} cannot insert catalog rows`, !!q.err, 'inserted');
  q = await callAs(who, `update public.shop_items set price = 1 where id = 'back_jetpack'`, role);
  check(`${label} cannot change a new item's price`, (q.err || q.v?.affectedRows === 0) && (await db.query(`select price from public.shop_items where id = 'back_jetpack'`)).rows[0].price === 800, q.err);
  q = await callAs(who, `delete from public.shop_items where id = 'hat_beanie'`, role);
  check(`${label} cannot delete catalog rows`, (q.err || q.v?.affectedRows === 0) && (await db.query(`select 1 from public.shop_items where id = 'hat_beanie'`)).rows.length === 1, q.err);
}
return results;
}
