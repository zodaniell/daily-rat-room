export const PROPERTY_GROUP = { name: 'daily_rat_room', label: 'Daily Rat Room' };

const text = (name, label, description) => ({ name, label, description, type: 'string', fieldType: 'text' });
const number = (name, label, description) => ({ name, label, description, type: 'number', fieldType: 'number' });
const datetime = (name, label, description) => ({ name, label, description, type: 'datetime', fieldType: 'date' });
const date = (name, label, description) => ({ name, label, description, type: 'date', fieldType: 'date' });

export const PROPERTIES = [
  text('rat_user_id', 'Rat user ID', 'Supabase user id for this player.'),
  text('rat_display_name', 'Rat display name', 'Name shown in the game.'),
  text('rat_avatar_url', 'Rat avatar URL', 'Avatar image URL, if any.'),
  datetime('rat_signup_date', 'Rat sign-up date', 'When the player created their account.'),
  datetime('rat_email_confirmed_at', 'Rat email confirmed at', 'When the player confirmed their email.'),
  datetime('rat_last_sign_in', 'Rat last sign-in', 'Most recent sign-in.'),
  number('rat_coins', 'Rat coins', 'Current coin balance.'),
  number('rat_current_streak', 'Rat current streak', 'Consecutive days escaped.'),
  number('rat_longest_streak', 'Rat longest streak', 'Longest run of consecutive days escaped.'),
  number('rat_total_escapes', 'Rat total escapes', 'Rooms escaped.'),
  number('rat_best_time_seconds', 'Rat best time (seconds)', 'Fastest escape.'),
  date('rat_last_played', 'Rat last played', 'Date of the most recent completed escape.'),
  datetime('rat_last_started_at', 'Rat last started', 'When the player last pressed Start on a room.'),
  datetime('rat_last_completed_at', 'Rat last completed', 'When the player last escaped a room.'),
  number('rat_rooms_started', 'Rat rooms started', 'Days the player pressed Start, finished or not.'),
  number('rat_rooms_abandoned', 'Rat rooms started, not finished', 'Days started with no escape recorded.'),
  number('rat_hints_used', 'Rat runs with hints', 'Escapes where a hint was used.'),
  number('rat_total_coins_earned', 'Rat total coins earned', 'Coins earned from escapes, before spending.'),
  text('rat_outfit_fur', 'Rat outfit: fur', 'Equipped fur colour item id.'),
  text('rat_outfit_hat', 'Rat outfit: hat', 'Equipped hat item id.'),
  text('rat_outfit_face', 'Rat outfit: face', 'Equipped glasses item id.'),
  text('rat_outfit_neck', 'Rat outfit: neck', 'Equipped neck item id.'),
  text('rat_outfit_back', 'Rat outfit: back', 'Equipped back item id.'),
  number('rat_items_owned_count', 'Rat items owned', 'Number of closet items bought.'),
  text('rat_items_owned', 'Rat items owned (list)', 'Closet item ids, separated by semicolons.'),
];

const iso = (v) => (v ? new Date(v).toISOString() : undefined);

export function buildProperties({ user, profile, runs = [], items = [], starts = [] }) {
  const outfit = (profile && profile.outfit) || {};
  const sorted = [...items].sort();
  const latest = (rows, key) => rows.map((r) => r[key]).filter(Boolean).sort().pop();
  const finished = new Set(runs.map((r) => r.play_date));
  const startedDays = new Set(starts.map((s) => s.play_date));
  const props = {
    email: String(user.email).toLowerCase(),
    firstname: profile && profile.display_name,
    rat_user_id: user.id,
    rat_display_name: profile && profile.display_name,
    rat_avatar_url: profile && profile.avatar_url,
    rat_signup_date: iso(user.created_at),
    rat_email_confirmed_at: iso(user.email_confirmed_at),
    rat_last_sign_in: iso(user.last_sign_in_at),
    rat_coins: profile && profile.coins,
    rat_current_streak: profile && profile.streak,
    rat_longest_streak: profile && profile.longest_streak,
    rat_total_escapes: profile && profile.total_escapes,
    rat_best_time_seconds: profile && profile.best_time,
    rat_last_played: profile && profile.last_played,
    rat_last_started_at: iso(latest(starts, 'started_at')),
    rat_last_completed_at: iso(latest(runs, 'created_at')),
    rat_rooms_started: startedDays.size,
    rat_rooms_abandoned: [...startedDays].filter((d) => !finished.has(d)).length,
    rat_hints_used: runs.filter((r) => r.hint_used).length,
    rat_total_coins_earned: runs.reduce((sum, r) => sum + (r.coins_earned || 0), 0),
    rat_outfit_fur: outfit.fur,
    rat_outfit_hat: outfit.hat,
    rat_outfit_face: outfit.face,
    rat_outfit_neck: outfit.neck,
    rat_outfit_back: outfit.back,
    rat_items_owned_count: sorted.length,
    rat_items_owned: sorted.join(';'),
  };
  return Object.fromEntries(Object.entries(props).filter(([, v]) => v !== undefined && v !== null));
}

export const SHOP_PIPELINE = {
  label: 'Rat Shop',
  displayOrder: 0,
  stages: [{ label: 'Purchased', displayOrder: 0, metadata: { isClosed: 'true', probability: '1.0' } }],
};

export const DEAL_PROPERTY_GROUP = { name: 'daily_rat_room', label: 'Daily Rat Room' };

export const DEAL_PROPERTIES = [
  { name: 'rat_purchase_key', label: 'Rat purchase key', description: 'Player id and item id, so a purchase is only recorded once.', type: 'string', fieldType: 'text', hasUniqueValue: true },
  { name: 'rat_item_id', label: 'Rat item ID', description: 'Closet item id.', type: 'string', fieldType: 'text' },
  { name: 'rat_item_slot', label: 'Rat item slot', description: 'Where the item is worn.', type: 'string', fieldType: 'text' },
];

const SLOT_LABELS = { fur: 'fur colour', hat: 'hat', face: 'glasses', neck: 'neck', back: 'back' };

export function buildProduct(item) {
  return {
    name: item.name,
    hs_sku: item.id,
    price: String(item.price),
    description: `Daily Rat Room closet item (${SLOT_LABELS[item.slot] || item.slot}). Priced in coins, 1 coin = 1 USD.`,
  };
}

export function purchaseKey(userId, itemId) {
  return `${userId}:${itemId}`;
}

export function buildDeal({ profile, item, purchase, pipelineId, stageId }) {
  const price = purchase.price_paid ?? item.price;
  return {
    dealname: `${(profile && profile.display_name) || 'A rat'} bought ${item.name}`,
    amount: String(price),
    pipeline: pipelineId,
    dealstage: stageId,
    closedate: new Date(purchase.bought_at).toISOString(),
    rat_purchase_key: purchaseKey(purchase.user_id, purchase.item_id),
    rat_item_id: item.id,
    rat_item_slot: item.slot,
  };
}

export function buildLineItem({ item, purchase, dealId }) {
  const price = purchase.price_paid ?? item.price;
  const properties = { name: item.name, quantity: '1', price: String(price) };
  if (item.hubspot_product_id) properties.hs_product_id = item.hubspot_product_id;
  return {
    properties,
    associations: [{ to: { id: dealId }, types: [{ associationCategory: 'HUBSPOT_DEFINED', associationTypeId: 20 }] }],
  };
}
