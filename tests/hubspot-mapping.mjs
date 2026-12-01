import assert from 'node:assert/strict';
import { buildProperties, PROPERTIES } from '../supabase/functions/hubspot-sync/mapping.js';

const props = buildProperties({
  user: { id: 'u1', email: 'Ann@Example.com', created_at: '2026-11-01T10:00:00Z', email_confirmed_at: '2026-11-01T10:05:00Z', last_sign_in_at: '2026-12-01T08:00:00Z' },
  profile: { display_name: 'Ann', avatar_url: null, coins: 120, streak: 3, longest_streak: 5, total_escapes: 7, best_time: 61.5, last_played: '2026-11-30', outfit: { hat: 'hat_party', fur: 'fur_snow' } },
  runs: [
    { play_date: '2026-11-29', hint_used: true, coins_earned: 70, created_at: '2026-11-29T09:00:00Z' },
    { play_date: '2026-11-30', hint_used: false, coins_earned: 100, created_at: '2026-11-30T09:30:00Z' },
  ],
  starts: [
    { play_date: '2026-11-29', started_at: '2026-11-29T08:55:00Z' },
    { play_date: '2026-11-30', started_at: '2026-11-30T09:20:00Z' },
    { play_date: '2026-12-01', started_at: '2026-12-01T08:01:00Z' },
  ],
  items: ['hat_party', 'fur_snow'],
});

assert.equal(props.email, 'ann@example.com');
assert.equal(props.rat_signup_date, '2026-11-01T10:00:00.000Z');
assert.equal(props.rat_last_sign_in, '2026-12-01T08:00:00.000Z');
assert.equal(props.rat_hints_used, 1);
assert.equal(props.rat_last_started_at, '2026-12-01T08:01:00.000Z');
assert.equal(props.rat_last_completed_at, '2026-11-30T09:30:00.000Z');
assert.equal(props.rat_rooms_started, 3);
assert.equal(props.rat_rooms_abandoned, 1);
assert.equal(props.rat_total_coins_earned, 170);
assert.equal(props.rat_items_owned, 'fur_snow;hat_party');
assert.equal(props.rat_items_owned_count, 2);
assert.equal(props.rat_outfit_hat, 'hat_party');
assert.ok(!('rat_avatar_url' in props));
assert.ok(!('rat_outfit_face' in props));

const defined = new Set(PROPERTIES.map((p) => p.name));
for (const key of Object.keys(props)) {
  if (key.startsWith('rat_')) assert.ok(defined.has(key), `${key} has no property definition`);
}
assert.equal(defined.size, PROPERTIES.length, 'duplicate property names');
console.log('hubspot mapping ok');
