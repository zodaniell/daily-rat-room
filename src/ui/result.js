import { pad2 } from '../core/seed.js';
import { net } from '../net/server.js';
import { closet, renderCoinsLine } from './closet.js';
import { state, HINT_PENALTY } from '../game/state.js';
import { closePad } from '../puzzles/code.js';
import { closePattern } from '../puzzles/pattern.js';

let $, override, todayKey, roomNumber, THEME, stats, fmt, toast, hideClue;

export function initResult(d) {
  ({ $, override, todayKey, roomNumber, THEME, stats, fmt, toast, hideClue } = d);
}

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
  closePattern();
  $('confirmCard').hidden = true;
  hideClue();
  const hint = stats.days[todayKey]?.hint ?? state.hintUsed;
  $('resultTime').textContent = fmt(time);
  $('resultHint').textContent = hint ? `Hint used (+${HINT_PENALTY}s)` : 'No hint. Nicely done!';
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
  return `🐀 Daily Rat Room #${roomNumber} ${THEME.emoji}\n⏱ ${fmt(t)} (${hint ? `hint +${HINT_PENALTY}s` : 'no hint'})\n🔥 Streak: ${stats.streak}`;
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
