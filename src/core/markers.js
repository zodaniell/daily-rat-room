export const MARKER_KEY = 'drr-markers';
export const MARKER_MODES = ['subtle', 'always', 'contrast'];
export const MODE_LABELS = { subtle: 'Subtle', always: 'Always show', contrast: 'High contrast' };
export const REVEAL_KEY = 't';
export const REVEAL_SECONDS = 3;
export const REVEAL_FADE_IN = 0.3;
export const REVEAL_FADE_OUT = 0.8;
export const IDLE_NUDGE_AT = 30;
export const IDLE_NUDGE_RAMP = 12;
export const IDLE_REVEAL_AT = 75;
export const TWINKLE_SECONDS = 1.2;
export const GLOW_PERIOD = 4.6;
export const GLOW_LOW = 0.16;
export const GLOW_HIGH = 0.42;
export const GLOW_STATIC = 0.28;
export const GLOW_ELASTIC_GAIN = 0.8;
export const TWINKLE_GAP_MIN = 8;
export const TWINKLE_GAP_MAX = 12;
export const TWINKLE_STATIC_ALPHA = 0.7;
export const GLOW_MIN_PX = 96;
export const GLOW_MAX_PX = 420;
export const STAR_MIN_PX = 18;
export const STAR_MAX_PX = 34;
export const RING_MIN_PX = 56;
export const RING_MAX_PX = 150;

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const smooth = (u) => u * u * (3 - 2 * u);
const lerp = (a, b, u) => a + (b - a) * u;

export function normalizeMode(v) {
  return MARKER_MODES.includes(v) ? v : 'subtle';
}

export function loadMarkerMode(store) {
  return normalizeMode(store.get(MARKER_KEY));
}

export function saveMarkerMode(store, mode) {
  const m = normalizeMode(mode);
  store.set(MARKER_KEY, m);
  return m;
}

export function nextMode(mode) {
  return MARKER_MODES[(MARKER_MODES.indexOf(normalizeMode(mode)) + 1) % MARKER_MODES.length];
}

export function elasticLevel(idle) {
  return smooth(clamp01((idle - IDLE_NUDGE_AT) / IDLE_NUDGE_RAMP));
}

export function glowAlpha(time, phase, elastic = 0, reduce = false) {
  const gain = 1 + GLOW_ELASTIC_GAIN * elastic;
  if (reduce) return GLOW_STATIC * (1 + 0.5 * elastic);
  const wave = 0.5 - 0.5 * Math.cos((time / GLOW_PERIOD) * Math.PI * 2 + phase);
  return lerp(GLOW_LOW, GLOW_HIGH, wave) * gain;
}

export function nextTwinkleGap(elastic, r) {
  return lerp(TWINKLE_GAP_MIN, TWINKLE_GAP_MAX, clamp01(r)) * (1 - 0.4 * clamp01(elastic));
}

export function twinkleAlpha(t) {
  if (t < 0 || t >= TWINKLE_SECONDS) return 0;
  const s = Math.sin((t / TWINKLE_SECONDS) * Math.PI);
  return s * s;
}

export function createTwinkle(r1, r2, elastic = 0) {
  const gap = nextTwinkleGap(elastic, r1);
  return { t: clamp01(r2) * gap, gap, corner: 0 };
}

export function stepTwinkle(tw, dt, elastic, rnd) {
  tw.t += dt;
  if (tw.t >= tw.gap) {
    tw.t = 0;
    tw.gap = nextTwinkleGap(elastic, rnd());
    tw.corner = Math.floor(rnd() * 4) % 4;
  }
  return twinkleAlpha(tw.t);
}

export function revealAlpha(t, reduce = false) {
  if (t < 0 || t >= REVEAL_SECONDS) return 0;
  if (reduce) return 1;
  const up = clamp01(t / REVEAL_FADE_IN);
  const down = clamp01((REVEAL_SECONDS - t) / REVEAL_FADE_OUT);
  return smooth(Math.min(up, down));
}

export function createFx(mode = 'subtle') {
  return { mode: normalizeMode(mode), idle: 0, reveal: -1, autoFired: false };
}

export function fxPoke(fx) {
  fx.idle = 0;
  fx.autoFired = false;
}

export function fxReveal(fx) {
  fx.reveal = 0;
}

export function fxStep(fx, dt, counting) {
  let auto = false;
  if (fx.reveal >= 0) {
    fx.reveal += dt;
    if (fx.reveal >= REVEAL_SECONDS) fx.reveal = -1;
  }
  if (!counting) return auto;
  fx.idle += dt;
  if (fx.idle >= IDLE_REVEAL_AT && !fx.autoFired) {
    fx.autoFired = true;
    fx.reveal = 0;
    auto = true;
  }
  return auto;
}

export function fxLayerAlpha(fx, reduce = false) {
  if (fx.mode !== 'subtle') return 1;
  return revealAlpha(fx.reveal, reduce);
}

export function fxElastic(fx) {
  return elasticLevel(fx.idle);
}

export function cueSizes(rectW, rectH) {
  const big = Math.max(rectW, rectH);
  return {
    glow: Math.min(GLOW_MAX_PX, Math.max(GLOW_MIN_PX, big * 1.9)),
    star: Math.min(STAR_MAX_PX, Math.max(STAR_MIN_PX, big * 0.2)),
    ring: Math.min(RING_MAX_PX, Math.max(RING_MIN_PX, big * 1.15)),
  };
}

export function twinkleCorner(index) {
  return [
    [0.78, 0.78],
    [-0.78, 0.7],
    [0.82, -0.2],
    [-0.8, -0.1],
  ][((index % 4) + 4) % 4];
}

export function listRank(id, type) {
  if (type === 'clue' || /^clue\d+$/.test(id)) return 0;
  if (id === 'note' || type === 'note') return 1;
  if (id === 'board' || type === 'board') return 2;
  if (type === 'hide' || /^hide[A-Z]$/.test(id)) return 3;
  if (id === 'door' || type === 'door') return 4;
  return 5;
}

export function orderTapList(items) {
  return items
    .map((it, i) => ({ it, i, r: listRank(it.id, it.type) }))
    .sort((a, b) => a.r - b.r || (a.r === 5 ? a.i - b.i : a.it.id.localeCompare(b.it.id, 'en', { numeric: true })))
    .map((x) => x.it);
}

export function tapLabel(item) {
  return item.seen ? `${item.label}, checked` : item.label;
}

export const fx = createFx();
