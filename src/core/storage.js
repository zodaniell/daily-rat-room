const memStore = {};
export const storage = {
  get(k) {
    try {
      return localStorage.getItem(k);
    } catch {
      return memStore[k] ?? null;
    }
  },
  set(k, v) {
    try {
      localStorage.setItem(k, v);
    } catch {
      memStore[k] = v;
    }
  },
};

export const blankStats = () => ({ days: {}, best: null, streak: 0, longest: 0, total: 0, lastDate: null });

export const statsKey = (override) => (override ? 'drr-stats-test' : 'drr-stats');

export function loadStats(key) {
  try {
    const s = JSON.parse(storage.get(key));
    if (s && typeof s === 'object') return { ...blankStats(), ...s };
  } catch {}
  return blankStats();
}
