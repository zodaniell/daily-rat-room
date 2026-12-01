import * as THREE from 'three';
import { mat, cyl } from '../scene/builders.js';
import { createRatModel } from '../rat/model.js';
import { ITEM_UI, OUTFIT_SLOTS, applyOutfit, visibleSlotTabs } from '../rat/outfits.js';
import { ensureAudio, sfx } from '../audio/sfx.js';
import { net } from '../net/server.js';

let $;
let toast;
let state;
let reduceMotion;
let shortest;
let ratModel;
export function initCloset(d) {
  ({ $, toast, state, reduceMotion, shortest, ratModel } = d);
}

export const preview = { scene: null, cam: null, model: null };

export const closet = {
  available: false,
  open: false,
  slot: 'hat',
  items: [],
  owned: new Set(),
  outfit: {},
  tryOn: null,
  returnTo: 'start',
  queue: Promise.resolve(),
  busy: false,
  yawTarget: 0.5,
  holdT: 0,
  dragging: false,
  dragX: 0,
};
export async function loadClosetData(profile) {
  closet.outfit = profile.outfit && typeof profile.outfit === 'object' ? { ...profile.outfit } : {};
  try {
    const [cat, inv] = await Promise.all([
      net.sb.from('shop_items').select('id,slot,name,price,sort').order('sort', { ascending: true }),
      net.sb.from('inventory').select('item_id'),
    ]);
    if (!cat.error && !inv.error && cat.data?.length) {
      closet.items = cat.data.filter((i) => typeof i?.id === 'string' && OUTFIT_SLOTS.includes(i.slot) && Object.hasOwn(ITEM_UI, i.id) && i.id.startsWith(`${i.slot}_`));
      closet.owned = new Set(inv.data.map((r) => r.item_id));
      closet.available = closet.items.length > 0;
    }
  } catch {}
}

export function layoutPreviewCamera() {
  if (!preview.cam) return;
  const aspect = window.innerWidth / window.innerHeight;
  preview.cam.aspect = aspect;
  preview.cam.fov = aspect < 1 ? 50 : 42;
  preview.cam.updateProjectionMatrix();
  const dist = aspect < 1 ? 7.6 : 6.4;
  preview.cam.position.set(0, 1.9, dist);
  preview.cam.lookAt(0, aspect < 1 ? -0.35 : -0.15, 0);
}

function ensurePreview() {
  if (preview.scene) return;
  preview.scene = new THREE.Scene();
  preview.scene.background = new THREE.Color(0x2b2640);
  preview.scene.add(new THREE.HemisphereLight(0xfff1e0, 0x4a4068, 1.15));
  const light = new THREE.DirectionalLight(0xffe2b8, 2.0);
  light.position.set(2, 5, 4);
  preview.scene.add(light);
  const stage = new THREE.Mesh(cyl(1.5, 1.6, 0.18, 40), mat(0x5b4b7a));
  stage.position.y = -0.09;
  preview.scene.add(stage);
  const ring = new THREE.Mesh(cyl(1.15, 1.15, 0.02, 40), mat(0xf59fb7));
  ring.position.y = 0.005;
  preview.scene.add(ring);
  preview.model = createRatModel();
  preview.model.rat.position.set(0, 0.03, 0);
  preview.model.rat.rotation.y = 0.5;
  preview.scene.add(preview.model.rat);
  preview.cam = new THREE.PerspectiveCamera(40, 1, 0.1, 50);
  layoutPreviewCamera();
}

export function updatePreview(dt, time) {
  const r = preview.model.rat;
  if (!closet.dragging) {
    if (closet.holdT > 0) {
      closet.holdT -= dt;
      r.rotation.y += shortest(closet.yawTarget - r.rotation.y) * Math.min(1, dt * 6);
    } else if (!reduceMotion) {
      r.rotation.y += dt * 0.5;
    }
  }
  if (reduceMotion) return;
  r.scale.set(1, 1 + Math.sin(time * 3) * 0.02, 1);
  preview.model.ratParts.tail.rotation.y = Math.sin(time * 2.6) * 0.18;
  preview.model.ratParts.ears.forEach((e) => {
    e.ear.rotation.z = e.base + Math.sin(time * 2.2 + e.s) * 0.06;
  });
}

const itemById = (id) => closet.items.find((i) => i.id === id);
const isOwned = (it) => it.price === 0 || closet.owned.has(it.id);

function previewOutfit() {
  const o = { ...closet.outfit };
  const t = closet.tryOn && itemById(closet.tryOn);
  if (t) o[t.slot] = t.id;
  return o;
}
function refreshPreview() {
  applyOutfit(preview.model, previewOutfit());
}

export function refreshUserLine() {
  if (net.profile) $('startUser').textContent = `${net.profile.display_name}  ·  🪙 ${net.profile.coins}`;
}
export function renderCoinsLine() {
  const el = $('resultCoins');
  if (state.syncPending) {
    el.textContent = 'Saved on this device. It will sync when you are back online.';
    el.hidden = false;
  } else if (net.profile) {
    el.textContent = state.coinsEarned > 0 ? `+${state.coinsEarned} 🪙  ·  ${net.profile.coins} total` : `🪙 ${net.profile.coins} total`;
    el.hidden = false;
  } else {
    el.hidden = true;
  }
}

function friendlyShopError(raw) {
  const msg = String(raw || '');
  if (/not enough coins/i.test(msg)) return 'Not enough coins yet. Escape more rooms to earn them!';
  if (/already owned/i.test(msg)) return 'You already own that.';
  return 'Could not do that. Please try again.';
}

function renderClosetAction() {
  const buy = $('closetBuy');
  const note = $('closetNote');
  const it = closet.tryOn && itemById(closet.tryOn);
  if (!it) {
    buy.hidden = true;
    note.textContent = 'Tap an item to try it on.';
    return;
  }
  const need = it.price - net.profile.coins;
  note.textContent = need > 0 ? `${it.name} costs 🪙 ${it.price}. You need ${need} more.` : `${it.name}: 🪙 ${it.price}`;
  buy.hidden = false;
  buy.disabled = need > 0 || closet.busy;
  buy.textContent = `Buy for 🪙 ${it.price}`;
}

function renderCloset() {
  $('closetCoins').textContent = `🪙 ${net.profile.coins}`;
  const tabs = $('closetTabs');
  const grid = $('closetGrid');
  const tabFocus = [...tabs.children].indexOf(document.activeElement);
  const itemFocus = [...grid.children].indexOf(document.activeElement);
  const tabScroll = tabs.scrollLeft;
  tabs.innerHTML = '';
  const slotTabs = visibleSlotTabs(closet.items);
  if (!slotTabs.some((t) => t.id === closet.slot) && slotTabs.length) closet.slot = slotTabs[0].id;
  slotTabs.forEach((sl) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'tab' + (sl.id === closet.slot ? ' on' : '');
    b.textContent = `${sl.icon} ${sl.label}`;
    b.setAttribute('role', 'tab');
    b.setAttribute('aria-selected', sl.id === closet.slot ? 'true' : 'false');
    b.tabIndex = 0;
    b.addEventListener('click', () => {
      closet.slot = sl.id;
      closet.tryOn = null;
      refreshPreview();
      renderCloset();
      tabs.querySelector('.tab.on')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      tabs.querySelector('.tab.on')?.focus({ preventScroll: true });
    });
    b.addEventListener('keydown', (e) => {
      const dir = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (!dir) return;
      const sibs = [...tabs.children];
      const next = sibs[(sibs.indexOf(b) + dir + sibs.length) % sibs.length];
      e.preventDefault();
      next.focus();
    });
    tabs.appendChild(b);
  });
  tabs.scrollLeft = tabScroll;
  updateTabCues();
  grid.innerHTML = '';
  const items = closet.items.filter((i) => i.slot === closet.slot);
  if (closet.slot !== 'fur') items.unshift({ id: null, slot: closet.slot, name: 'None', price: 0 });
  items.forEach((it) => {
    const worn = closet.outfit[it.slot] ?? (it.slot === 'fur' ? 'fur_lilac' : null);
    const equipped = worn === it.id;
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'item' + (equipped ? ' equipped' : '') + (closet.tryOn && closet.tryOn === it.id ? ' selected' : '') + (it.id && !isOwned(it) ? ' locked' : '');
    const look = it.id ? ITEM_UI[it.id] : null;
    const icon = document.createElement('span');
    icon.className = 'icon';
    if (look && look.color !== undefined) {
      icon.classList.add('swatch');
      icon.style.background = `#${look.color.toString(16).padStart(6, '0')}`;
    } else {
      icon.textContent = look?.icon ?? '🚫';
    }
    const name = document.createElement('span');
    name.className = 'name';
    name.textContent = it.name;
    const status = document.createElement('span');
    status.className = 'status';
    const owned = !it.id || isOwned(it);
    status.textContent = equipped ? '✓ Wearing' : owned ? '● Owned' : `🔒 🪙 ${it.price}`;
    icon.setAttribute('aria-hidden', 'true');
    b.setAttribute('aria-pressed', equipped ? 'true' : 'false');
    b.setAttribute('aria-label', `${it.name}, ${equipped ? 'wearing' : owned ? 'owned' : `locked, costs ${it.price} coins`}`);
    b.append(icon, name, status);
    b.addEventListener('click', () => onItemTap(it));
    grid.appendChild(b);
  });
  if (tabFocus >= 0) tabs.children[tabFocus]?.focus({ preventScroll: true });
  if (itemFocus >= 0) grid.children[itemFocus]?.focus({ preventScroll: true });
  renderClosetAction();
}

function updateTabCues() {
  const tabs = $('closetTabs');
  if (!tabs) return;
  const max = tabs.scrollWidth - tabs.clientWidth;
  tabs.classList.toggle('more-left', tabs.scrollLeft > 4);
  tabs.classList.toggle('more-right', max > 4 && tabs.scrollLeft < max - 4);
}
let tabCuesBound = false;
function bindTabCues() {
  if (tabCuesBound) return;
  tabCuesBound = true;
  $('closetTabs').addEventListener('scroll', updateTabCues, { passive: true });
  window.addEventListener('resize', updateTabCues);
}

function onItemTap(it) {
  ensureAudio();
  sfx.pop();
  closet.slot = it.slot;
  if (!it.id || isOwned(it)) {
    closet.tryOn = null;
    equip(it.slot, it.id);
  } else {
    closet.tryOn = it.id;
    refreshPreview();
    renderCloset();
  }
  closet.yawTarget = ITEM_UI[it.id]?.yaw ?? 0.5;
  closet.holdT = 2.4;
}

function equip(slot, itemId) {
  if (!visibleSlotTabs(closet.items).some((t) => t.id === slot)) return;
  const prev = closet.outfit[slot];
  if (itemId) closet.outfit[slot] = itemId;
  else delete closet.outfit[slot];
  net.profile.outfit = { ...closet.outfit };
  applyOutfit(ratModel, closet.outfit);
  refreshPreview();
  renderCloset();
  closet.queue = closet.queue
    .then(async () => {
      const { error } = await net.sb.rpc('equip_item', { p_slot: slot, p_item: itemId });
      if (!error) return;
      if (prev) closet.outfit[slot] = prev;
      else delete closet.outfit[slot];
      net.profile.outfit = { ...closet.outfit };
      applyOutfit(ratModel, closet.outfit);
      if (closet.open) {
        refreshPreview();
        renderCloset();
      }
      toast('Could not save that outfit. Please try again.');
    })
    .catch(() => {});
}

export async function buyTryOn() {
  const it = closet.tryOn && itemById(closet.tryOn);
  if (!it || closet.busy) return;
  closet.busy = true;
  renderClosetAction();
  try {
    const { data, error } = await net.sb.rpc('buy_item', { p_item: it.id });
    if (error) throw error;
    net.profile.coins = data.coins;
    closet.owned.add(it.id);
    closet.tryOn = null;
    sfx.chime();
    toast(`You bought the ${it.name.toLowerCase()}!`);
    equip(it.slot, it.id);
  } catch (e) {
    toast(friendlyShopError(e?.message));
  } finally {
    closet.busy = false;
    renderCloset();
  }
}

export function openCloset(returnTo) {
  if (!closet.available || !net.profile) return;
  ensurePreview();
  bindTabCues();
  closet.open = true;
  closet.returnTo = returnTo;
  closet.tryOn = null;
  $('startScreen').hidden = true;
  $('resultScreen').hidden = true;
  $('closetScreen').hidden = false;
  preview.model.rat.rotation.y = 0.5;
  closet.yawTarget = 0.5;
  closet.holdT = 1.5;
  applyOutfit(preview.model, closet.outfit);
  renderCloset();
  const on = $('closetTabs').querySelector('.tab.on');
  if (on) $('closetTabs').scrollLeft = on.offsetLeft - ($('closetTabs').clientWidth - on.offsetWidth) / 2;
  updateTabCues();
  layoutPreviewCamera();
}
export function closeCloset() {
  closet.open = false;
  closet.tryOn = null;
  $('closetScreen').hidden = true;
  $(closet.returnTo === 'result' ? 'resultScreen' : 'startScreen').hidden = false;
  refreshUserLine();
  renderCoinsLine();
}
