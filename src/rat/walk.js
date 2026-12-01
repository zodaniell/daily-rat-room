export const WALK_SPEED = 5.5;
export const WALK_MIN = 0.25;
export const WALK_MAX = 1.0;
export const STAND_BASE = 0.9;
export const DEFAULT_RADIUS = 0.5;
export const BOX_MARGIN = 0.8;
export const DOOR_STAND = 1.2;
export const HOP_RATE = 5;

export const clampNum = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

export function createWalk() {
  return { active: false, fromX: 0, fromZ: 0, toX: 0, toZ: 0, t: 0, dur: 0, yaw: 0, hopPhase: 0, onArrive: null };
}

export function walkBounds(walkRect, points, margin = BOX_MARGIN) {
  if (walkRect) return { minX: walkRect.minX, maxX: walkRect.maxX, minZ: walkRect.minZ, maxZ: walkRect.maxZ };
  const xs = points.map((p) => p.x);
  const zs = points.map((p) => p.z);
  return { minX: Math.min(...xs) - margin, maxX: Math.max(...xs) + margin, minZ: Math.min(...zs) - margin, maxZ: Math.max(...zs) + margin };
}

export function clampToBounds(p, b) {
  return { x: clampNum(p.x, b.minX, b.maxX), z: clampNum(p.z, b.minZ, b.maxZ) };
}

export function inBlocked(p, blocked) {
  return !!blocked && blocked.some((r) => p.x >= r[0] && p.x <= r[1] && p.z >= r[2] && p.z <= r[3]);
}

export function standPoint(target, from, radius, bounds, blocked = null) {
  const dx = from.x - target.x;
  const dz = from.z - target.z;
  const len = Math.hypot(dx, dz);
  const ux = len < 1e-6 ? 0 : dx / len;
  const uz = len < 1e-6 ? 1 : dz / len;
  const base = STAND_BASE + (radius ?? DEFAULT_RADIUS);
  const at = (d) => clampToBounds({ x: target.x + ux * d, z: target.z + uz * d }, bounds);
  const first = at(base);
  if (!inBlocked(first, blocked)) return first;
  const a0 = Math.atan2(uz, ux);
  let best = null;
  let bestScore = Infinity;
  for (let d = base; d <= base + 1.5; d += 0.15) {
    for (let k = 0; k < 24; k++) {
      const a = a0 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * (Math.PI / 12);
      const p = clampToBounds({ x: target.x + Math.cos(a) * d, z: target.z + Math.sin(a) * d }, bounds);
      if (inBlocked(p, blocked)) continue;
      const score = Math.hypot(p.x - target.x, p.z - target.z) + Math.abs(a - a0) * 0.8;
      if (score < bestScore) {
        bestScore = score;
        best = p;
      }
    }
  }
  if (best) return best;
  for (let d = base + 0.1; d <= base + 4; d += 0.1) {
    const p = at(d);
    if (!inBlocked(p, blocked)) return p;
  }
  for (let d = base - 0.1; d >= 0; d -= 0.1) {
    const p = at(d);
    if (!inBlocked(p, blocked)) return p;
  }
  return first;
}

export function doorStandPoint(door, bounds, front = DOOR_STAND, blocked = null) {
  const p = clampToBounds({ x: door.x, z: door.z + front }, bounds);
  if (!inBlocked(p, blocked)) return p;
  for (let f = front + 0.1; f <= front + 3; f += 0.1) {
    const q = clampToBounds({ x: door.x, z: door.z + f }, bounds);
    if (!inBlocked(q, blocked)) return q;
  }
  return p;
}

export function walkDuration(dist) {
  if (dist <= 1e-6) return 0;
  return clampNum(dist / WALK_SPEED, WALK_MIN, WALK_MAX);
}

export function startWalk(w, from, to, { reduce = false, onArrive = null } = {}) {
  w.fromX = from.x;
  w.fromZ = from.z;
  w.toX = to.x;
  w.toZ = to.z;
  const dist = Math.hypot(to.x - from.x, to.z - from.z);
  w.dur = reduce ? 0 : walkDuration(dist);
  w.t = 0;
  w.onArrive = onArrive;
  w.active = true;
  if (dist > 1e-6) w.yaw = Math.atan2(to.x - from.x, to.z - from.z);
  return w;
}

export function stepWalk(w, dt) {
  if (!w.active) return { x: w.toX, z: w.toZ, yaw: w.yaw, moving: false, done: false };
  w.t += dt;
  w.hopPhase += dt * HOP_RATE * Math.PI;
  if (w.dur <= 0 || w.t >= w.dur) {
    w.active = false;
    const cb = w.onArrive;
    w.onArrive = null;
    return { x: w.toX, z: w.toZ, yaw: w.yaw, moving: false, done: true, cb };
  }
  const u = w.t / w.dur;
  return { x: w.fromX + (w.toX - w.fromX) * u, z: w.fromZ + (w.toZ - w.fromZ) * u, yaw: w.yaw, moving: true, done: false };
}

export function hopHeight(w) {
  return Math.abs(Math.sin(w.hopPhase)) * 0.12;
}

export function cancelWalk(w) {
  w.active = false;
  w.onArrive = null;
}
