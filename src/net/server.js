import { SUPABASE_URL, SUPABASE_ANON_KEY } from '../../config.js';

export const net = { sb: null, session: null, profile: null };

let deps = null;
export function initServer(d) {
  deps = d;
}

const loadPending = () => {
  try {
    const list = JSON.parse(deps.storage.get('drr-pending'));
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
};
const savePending = (list) => deps.storage.set('drr-pending', JSON.stringify(list));
const isRejection = (e) => /out of range|implausible|missing fields|not signed in|no profile/.test(e?.message || '');

async function flushPending() {
  const { sb, session } = net;
  const mine = loadPending().filter((r) => r.uid === session.user.id);
  const others = loadPending().filter((r) => r.uid !== session.user.id);
  const rest = [];
  for (const run of mine) {
    try {
      const { error } = await sb.rpc('submit_run', { p_date: run.date, p_time: run.time, p_hint: run.hint });
      if (error && !isRejection(error)) rest.push(run);
    } catch {
      rest.push(run);
    }
  }
  savePending([...others, ...rest]);
}

export async function submitRun(time, hint) {
  const run = { uid: net.session.user.id, date: deps.todayKey, time, hint };
  try {
    const { data, error } = await net.sb.rpc('submit_run', { p_date: run.date, p_time: run.time, p_hint: run.hint });
    if (error) throw error;
    return { ok: true, data };
  } catch (e) {
    if (!isRejection(e)) savePending([...loadPending(), run]);
    return { ok: false };
  }
}

export async function recordStart() {
  try {
    await net.sb.rpc('record_start', { p_date: deps.todayKey });
  } catch {}
}

export async function loadServerData() {
  const { sb, session } = net;
  await flushPending();
  const profileQuery = sb.from('profiles').select('*').eq('id', session.user.id).single();
  const runsQuery = deps.syncRuns
    ? sb.from('runs').select('play_date,time_seconds,hint_used').order('play_date', { ascending: false }).limit(500)
    : Promise.resolve({ data: [], error: null });
  const [p, r] = await Promise.all([profileQuery, runsQuery]);
  if (p.error) throw p.error;
  if (r.error) throw r.error;
  net.profile = p.data;
  await deps.loadClosetData(net.profile);
  if (!deps.syncRuns) return;
  const days = {};
  r.data.forEach((row) => {
    days[row.play_date] = { time: Number(row.time_seconds), hint: row.hint_used };
  });
  const alive = net.profile.last_played && net.profile.last_played >= deps.yesterdayKey;
  Object.assign(deps.stats, {
    days,
    best: net.profile.best_time === null ? null : Number(net.profile.best_time),
    streak: alive ? net.profile.streak : 0,
    longest: net.profile.longest_streak,
    total: net.profile.total_escapes,
    lastDate: net.profile.last_played,
  });
}

export async function connectServer(onPasswordRecovery) {
  const mod = await import('@supabase/supabase-js');
  net.sb = mod.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { flowType: 'implicit', persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
  });
  net.sb.auth.onAuthStateChange((event) => {
    if (event === 'PASSWORD_RECOVERY') onPasswordRecovery();
  });
}
