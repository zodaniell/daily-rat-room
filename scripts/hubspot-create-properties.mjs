import { PROPERTIES, PROPERTY_GROUP } from '../supabase/functions/hubspot-sync/mapping.js';

const token = process.env.HUBSPOT_TOKEN;
if (!token) {
  console.error('Set HUBSPOT_TOKEN to a private app token with crm.schemas.contacts.write.');
  process.exit(1);
}

const api = async (method, path, body) => {
  const res = await fetch(`https://api.hubapi.com${path}`, {
    method,
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  return { status: res.status, text: await res.text() };
};

const group = await api('POST', '/crm/v3/properties/contacts/groups', PROPERTY_GROUP);
if (group.status !== 201 && group.status !== 409) {
  console.error(`group failed: ${group.status} ${group.text}`);
  process.exit(1);
}

let failed = 0;
for (const p of PROPERTIES) {
  const res = await api('POST', '/crm/v3/properties/contacts', { ...p, groupName: PROPERTY_GROUP.name });
  let state = res.status === 201 ? 'created' : `FAILED ${res.status} ${res.text}`;
  if (res.status === 409) {
    const upd = await api('PATCH', `/crm/v3/properties/contacts/${p.name}`, { label: p.label, description: p.description });
    state = upd.status === 200 ? 'exists (label updated)' : `FAILED ${upd.status} ${upd.text}`;
  }
  if (state.startsWith('FAILED')) failed++;
  console.log(`${p.name}: ${state}`);
}
process.exit(failed ? 1 : 0);
