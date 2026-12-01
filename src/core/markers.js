export const MARKER_BASE = 0.5;
export const MARKER_MIN_PX = 19;
export const MARKER_MAX_PX = 30;
export const SEEN_SCALE = 0.75;
export const HIGHLIGHT_SCALE = 1.9;

const ORDER = ['clue', 'note', 'board', 'hide', 'door'];

export function markerPixels(worldSize, dist, fovDeg, viewH) {
  if (!(dist > 0) || !(viewH > 0)) return 0;
  return (worldSize * viewH) / (2 * dist * Math.tan((fovDeg * Math.PI) / 360));
}

export function markerWorldSize({ dist, fovDeg, viewH, base = MARKER_BASE, minPx = MARKER_MIN_PX, maxPx = MARKER_MAX_PX }) {
  const px = markerPixels(base, dist, fovDeg, viewH);
  if (px <= 0) return base;
  const clamped = Math.min(maxPx, Math.max(minPx, px));
  return base * (clamped / px);
}

export function markerState({ seen, active }) {
  if (active) return seen ? 'seen-active' : 'unseen-active';
  return seen ? 'seen' : 'unseen';
}

export function markerScaleFor(state) {
  return state.startsWith('seen') ? SEEN_SCALE : 1;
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

export function chipPosition(sx, sy, chipW, chipH, viewW, viewH, margin = 8) {
  const x = Math.min(viewW - margin - chipW / 2, Math.max(margin + chipW / 2, sx));
  let y = sy - 30 - chipH;
  if (y < margin) y = Math.min(viewH - margin - chipH, sy + 30);
  return { x, y };
}
