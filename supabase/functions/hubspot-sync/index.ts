import { createClient } from 'npm:@supabase/supabase-js@2';
import { buildProperties } from './mapping.js';

const HUBSPOT = 'https://api.hubapi.com';
const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false },
});

async function hubspot(path: string, body: unknown, attempt = 0): Promise<Response> {
  const res = await fetch(`${HUBSPOT}${path}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${Deno.env.get('HUBSPOT_TOKEN')}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (res.status === 429 && attempt < 2) {
    const wait = Number(res.headers.get('Retry-After') ?? 2);
    await new Promise((r) => setTimeout(r, wait * 1000));
    return hubspot(path, body, attempt + 1);
  }
  return res;
}

async function syncUsers(users: any[]) {
  const confirmed = users.filter((u) => u.email && u.email_confirmed_at);
  let synced = 0;
  for (let i = 0; i < confirmed.length; i += 100) {
    const chunk = confirmed.slice(i, i + 100);
    const ids = chunk.map((u) => u.id);
    const [profiles, runs, inventory, starts] = await Promise.all([
      sb.from('profiles').select('*').in('id', ids),
      sb.from('runs').select('user_id, play_date, hint_used, coins_earned, created_at').in('user_id', ids),
      sb.from('inventory').select('user_id, item_id').in('user_id', ids),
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
  }
  return synced;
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
    const synced = await syncUsers(users);
    return Response.json({ synced });
  } catch (e) {
    console.error('hubspot-sync failed', e);
    return new Response(String((e as Error).message), { status: 502 });
  }
});
