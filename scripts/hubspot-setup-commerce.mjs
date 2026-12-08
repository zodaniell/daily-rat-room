import { DEAL_PROPERTIES, DEAL_PROPERTY_GROUP, SHOP_PIPELINE, buildProduct } from '../supabase/functions/hubspot-sync/mapping.js';

const need = ['HUBSPOT_TOKEN', 'SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY'];
const missing = need.filter((k) => !process.env[k]);
if (missing.length) {
  console.error(`Set ${missing.join(', ')}. The HubSpot token needs crm.schemas.deals.write, crm.objects.products.read, crm.objects.products.write and crm.objects.deals.write.`);
  process.exit(1);
}

const hs = async (method, path, body) => {
  const res = await fetch(`https://api.hubapi.com${path}`, {
    method,
    headers: { Authorization: `Bearer ${process.env.HUBSPOT_TOKEN}`, 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  return { status: res.status, text, json: text ? JSON.parse(text) : {} };
};

const sb = async (method, path, body) => {
  const base = process.env.SUPABASE_URL.replace(/\/$/, '');
  const res = await fetch(`${base}/rest/v1/${path}`, {
    method,
    headers: {
      apikey: process.env.SUPABASE_SERVICE_ROLE_KEY,
      Authorization: `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY}`,
      'Content-Type': 'application/json',
      Prefer: 'return=minimal',
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  return { status: res.status, text, json: text && res.headers.get('content-type')?.includes('json') ? JSON.parse(text) : null };
};

let failed = 0;
const report = (label, ok, detail = '') => {
  if (!ok) failed++;
  console.log(`${label}: ${ok ? 'ok' : `FAILED ${detail}`}`);
};

const group = await hs('POST', '/crm/v3/properties/deals/groups', DEAL_PROPERTY_GROUP);
report('deal property group', group.status === 201 || group.status === 409, `${group.status} ${group.text}`);

for (const p of DEAL_PROPERTIES) {
  const res = await hs('POST', '/crm/v3/properties/deals', { ...p, groupName: DEAL_PROPERTY_GROUP.name });
  report(`deal property ${p.name}`, res.status === 201 || res.status === 409, `${res.status} ${res.text}`);
}

const pipelines = await hs('GET', '/crm/v3/pipelines/deals');
if (pipelines.status !== 200) {
  report('pipelines', false, `${pipelines.status} ${pipelines.text}`);
  process.exit(1);
}
if (pipelines.json.results.some((p) => p.label === SHOP_PIPELINE.label)) {
  report(`pipeline "${SHOP_PIPELINE.label}"`, true);
} else {
  const res = await hs('POST', '/crm/v3/pipelines/deals', SHOP_PIPELINE);
  report(`pipeline "${SHOP_PIPELINE.label}" created`, res.status === 201, `${res.status} ${res.text}`);
}

const catalog = await sb('GET', 'shop_items?select=id,slot,name,price,hubspot_product_id&order=sort');
if (catalog.status !== 200) {
  report('read shop_items', false, `${catalog.status} ${catalog.text}`);
  process.exit(1);
}

for (const item of catalog.json) {
  const properties = buildProduct(item);
  let productId = item.hubspot_product_id;
  let res;
  if (productId) {
    res = await hs('PATCH', `/crm/v3/objects/products/${productId}`, { properties });
    if (res.status === 404) productId = null;
  }
  if (!productId) {
    const found = await hs('POST', '/crm/v3/objects/products/search', {
      filterGroups: [{ filters: [{ propertyName: 'hs_sku', operator: 'EQ', value: item.id }] }],
      limit: 1,
    });
    productId = found.status === 200 && found.json.results[0] ? found.json.results[0].id : null;
    res = productId
      ? await hs('PATCH', `/crm/v3/objects/products/${productId}`, { properties })
      : await hs('POST', '/crm/v3/objects/products', { properties });
    if (!productId && res.status === 201) productId = res.json.id;
  }
  const saved = productId && (res.status === 200 || res.status === 201);
  report(`product ${item.id}`, saved, `${res.status} ${res.text}`);
  if (saved && productId !== item.hubspot_product_id) {
    const link = await sb('PATCH', `shop_items?id=eq.${encodeURIComponent(item.id)}`, { hubspot_product_id: productId });
    report(`link ${item.id} -> ${productId}`, link.status === 204, `${link.status} ${link.text}`);
  }
}

process.exit(failed ? 1 : 0);
