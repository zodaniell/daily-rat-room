import { xmur3, mulberry32, shuffle } from '../core/seed.js';

const DAY_MS = 86400000;

export function dayNumber(dateKey) {
  const [y, m, d] = dateKey.split('-').map(Number);
  return Math.floor(Date.UTC(y, m - 1, d) / DAY_MS);
}

function rawBag(sortedIds, cycle) {
  return shuffle(sortedIds.slice(), mulberry32(xmur3(`theme-bag#${cycle}#${sortedIds.join(',')}`)()));
}

function bagFor(sortedIds, cycle) {
  const bag = rawBag(sortedIds, cycle);
  if (sortedIds.length >= 3) {
    const prev = rawBag(sortedIds, cycle - 1);
    if (bag[0] === prev[prev.length - 1]) [bag[0], bag[1]] = [bag[1], bag[0]];
  }
  return bag;
}

export function themeForDate(dateKey, readyIds) {
  const ids = [...new Set(readyIds)].sort();
  if (ids.length === 0) throw new Error('No ready themes');
  if (ids.length === 1) return ids[0];
  const n = dayNumber(dateKey);
  if (ids.length === 2) return ids[((n % 2) + 2) % 2];
  const k = ids.length;
  const cycle = Math.floor(n / k);
  return bagFor(ids, cycle)[((n % k) + k) % k];
}
