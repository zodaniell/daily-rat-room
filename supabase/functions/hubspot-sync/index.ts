import { createClient } from 'npm:@supabase/supabase-js@2';
import { buildProperties, buildDeal, buildLineItem, purchaseKey, SHOP_PIPELINE } from './mapping.js';

const HUBSPOT = 'https://api.hubapi.com';
const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false },
});

async function hubspot(path: string, body?: unknown, method = 'POST', attempt = 0): Promise<Response> {
  const res = await fetch(`${HUBSPOT}${path}`, {
    method,
    headers: { Authorization: `Bearer ${Deno.env.get('HUBSPOT_TOKEN')}`, 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (res.status === 429 && attempt < 2) {
    const wait = Number(res.headers.get('Retry-After') ?? 2);
    await new Promise((r) => setTimeout(r, wait * 1000));
    return hubspot(path, body, method, attempt + 1);
  }
  return res;
}

async function hubspotJson(path: string, body?: unknown, method = 'POST') {
  const res = await hubspot(path, body, method);
  if (!res.ok) throw new Error(`HubSpot ${method} ${path} ${res.status}: ${await res.text()}`);
  return res.status === 204 ? {} : await res.json();
}

let shopPipeline: { pipelineId: string; stageId: string } | null | undefined;

async function findShopPipeline() {
  if (shopPipeline !== undefined) return shopPipeline;
  const { results } = await hubspotJson('/crm/v3/pipelines/deals', undefined, 'GET');
  const pipeline = results.find((p: any) => p.label === SHOP_PIPELINE.label);
  const stage = pipeline && pipeline.stages.find((st: any) => st.label === SHOP_PIPELINE.stages[0].label);
  shopPipeline = pipeline && stage ? { pipelineId: pipeline.id, stageId: stage.id } : null;
  return shopPipeline;
}

async function contactIdsByEmail(emails: string[]) {
  const out = new Map<string, string>();
  const data = await hubspotJson('/crm/v3/objects/contacts/batch/read', {
    idProperty: 'email',
    properties: ['email'],
    inputs: emails.map((id) => ({ id })),
  });
  for (const row of data.results ?? []) out.set(String(row.properties.email).toLowerCase(), row.id);
  return out;
}

async function syncPurchases(users: any[], profiles: any[], inventory: any[]) {
  const pending = inventory.filter((row) => !row.hubspot_deal_id);
  if (!pending.length) return 0;
  const target = await findShopPipeline();
  if (!target) {
    console.warn(`no "${SHOP_PIPELINE.label}" deal pipeline in HubSpot; run scripts/hubspot-setup-commerce.mjs`);
    return 0;
  }
  const { data: items, error } = await sb.from('shop_items').select('*');
  if (error) throw new Error(error.message);
  const contacts = await contactIdsByEmail(users.map((u) => String(u.email).toLowerCase()));
  let recorded = 0;
  for (const purchase of pending) {
    const user = users.find((u) => u.id === purchase.user_id);
    const item = items!.find((i) => i.id === purchase.item_id);
    const contactId = user && contacts.get(String(user.email).toLowerCase());
    if (!item || !contactId) continue;
    const properties = buildDeal({
      profile: profiles.find((p) => p.id === purchase.user_id),
      item,
      purchase,
      pipelineId: target.pipelineId,
      stageId: target.stageId,
    });
    const upsert = await hubspotJson('/crm/v3/objects/deals/batch/upsert', {
      inputs: [{ idProperty: 'rat_purchase_key', id: purchaseKey(purchase.user_id, purchase.item_id), properties }],
    });
    const deal = upsert.results[0];
    if (deal.new) {
      await hubspotJson('/crm/v3/objects/line_items', buildLineItem({ item, purchase, dealId: deal.id }));
    }
    await hubspotJson(`/crm/v4/objects/deals/${deal.id}/associations/default/contacts/${contactId}`, undefined, 'PUT');
    const { error: saveError } = await sb
      .from('inventory')
      .update({ hubspot_deal_id: deal.id })
      .eq('user_id', purchase.user_id)
      .eq('item_id', purchase.item_id);
    if (saveError) throw new Error(saveError.message);
    recorded++;
  }
  return recorded;
}

async function syncUsers(users: any[]) {
  const confirmed = users.filter((u) => u.email && u.email_confirmed_at);
  let synced = 0;
  let deals = 0;
  for (let i = 0; i < confirmed.length; i += 100) {
    const chunk = confirmed.slice(i, i + 100);
    const ids = chunk.map((u) => u.id);
    const [profiles, runs, inventory, starts] = await Promise.all([
      sb.from('profiles').select('*').in('id', ids),
      sb.from('runs').select('user_id, play_date, hint_used, coins_earned, created_at').in('user_id', ids),
      sb.from('inventory').select('user_id, item_id, bought_at, price_paid, hubspot_deal_id').in('user_id', ids),
      sb.from('starts').select('user_id, play_date, started_at').in('user_id', ids),
    ]);
    for (const r of [profiles, runs, inventory, starts]) if (r.error) throw new Error(r.error.message);

    const inputs = chunk.map((user) => {
      const properties = buildProperties({
        user,
        profile: profiles.data!.find((p) => p.id === user.id),
        runs: runs.data!.filter((r) => r.user_id === user.id),
        starts: starts.data!.filter((r) => r.user_id === user.id),
        items: inventory.data!.filter((r) => r.user_id === user.id).map((r) => r.item_id),
      });
      return { idProperty: 'email', id: properties.email, properties };
    });
    const res = await hubspot('/crm/v3/objects/contacts/batch/upsert', { inputs });
    if (!res.ok) throw new Error(`HubSpot ${res.status}: ${await res.text()}`);
    synced += inputs.length;
    deals += await syncPurchases(chunk, profiles.data!, inventory.data!);
  }
  return { synced, deals };
}

async function allUsers() {
  const users: any[] = [];
  for (let page = 1; ; page++) {
    const { data, error } = await sb.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw new Error(error.message);
    users.push(...data.users);
    if (data.users.length < 200) return users;
  }
}

Deno.serve(async (req) => {
  if (req.headers.get('x-webhook-secret') !== Deno.env.get('HUBSPOT_SYNC_SECRET')) {
    return new Response('forbidden', { status: 403 });
  }
  try {
    const { user_id, backfill } = await req.json();
    let users: any[];
    if (backfill === true) {
      users = await allUsers();
    } else {
      const { data, error } = await sb.auth.admin.getUserById(String(user_id));
      if (error) throw new Error(error.message);
      users = [data.user];
    }
    return Response.json(await syncUsers(users));
  } catch (e) {
    console.error('hubspot-sync failed', e);
    return new Response(String((e as Error).message), { status: 502 });
  }
});
