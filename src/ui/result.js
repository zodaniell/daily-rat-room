import { pad2 } from '../core/seed.js';
import { net } from '../net/server.js';
import { closet, renderCoinsLine } from './closet.js';
import { state } from '../game/state.js';
import { closePad } from '../puzzles/code.js';

let $, override, todayKey, roomNumber, stats, fmt, toast, hideClue;

export function initResult(d) {
  ({ $, override, todayKey, roomNumber, stats, fmt, toast, hideClue } = d);
}

export const starsFor = (time, hint) => (!hint && time <= 90 ? 3 : time <= 180 ? 2 : 1);

const shortTime = (t) => {
  const s = Math.floor(t);
  return `${Math.floor(s / 60)}:${pad2(s % 60)}`;
};

let countdownTimer = 0;
function tickCountdown() {
  const now = new Date();
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const ms = next - now;
  if (ms <= 0 && !override) {
    clearInterval(countdownTimer);
    $('countdownLine').hidden = true;
    $('newRoomBtn').hidden = false;
    return;
  }
  const s = Math.max(0, Math.floor(ms / 1000));
  $('countdown').textContent = `${pad2(Math.floor(s / 3600))}:${pad2(Math.floor((s % 3600) / 60))}:${pad2(s % 60)}`;
}
export function showResult(time, newBest) {
  $('hud').hidden = true;
  $('strip').hidden = true;
  $('inv').hidden = true;
  closePad();
  $('confirmCard').hidden = true;
  hideClue();
  const hint = stats.days[todayKey]?.hint ?? state.hintUsed;
  const stars = starsFor(time, hint);
  const starsEl = $('resultStars');
  starsEl.innerHTML = '';
  [1, 2, 3].forEach((n) => {
    const s = document.createElement('span');
    s.textContent = '⭐';
    if (n > stars) s.className = 'off';
    starsEl.appendChild(s);
  });
  starsEl.setAttribute('aria-label', `${stars} of 3 stars`);
  $('resultTime').textContent = fmt(time);
  $('resultHint').textContent = stars === 3 ? 'No hint, under 1:30. Perfect!' : 'For 3 stars: no hint, under 1:30.';
  $('resultFlag').hidden = !newBest;
  renderCoinsLine();
  $('closetBtn2').hidden = !(closet.available && net.profile);
  $('statBest').textContent = stats.best === null ? '-' : fmt(stats.best);
  $('statStreak').textContent = stats.streak;
  $('statTotal').textContent = stats.total;
  $('resultScreen').hidden = false;
  tickCountdown();
  clearInterval(countdownTimer);
  countdownTimer = setInterval(tickCountdown, 500);
}

function shareText() {
  const day = stats.days[todayKey];
  const t = day?.time ?? state.finalTime;
  const hint = day?.hint ?? state.hintUsed;
  return `🐀 Daily Rat Room #${roomNumber}\n${'⭐'.repeat(starsFor(t, hint))} ${shortTime(t)}\n🔓🔓🔓`;
}
export async function share() {
  const text = shareText();
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
    } catch {}
    ta.remove();
  }
  toast('Copied!');
}
