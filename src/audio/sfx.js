const audio = { ac: null, muted: false, noteFreq: null };

export const getAudioContext = () => audio.ac;
export const isMuted = () => audio.muted;
export const setMuted = (v) => {
  audio.muted = !!v;
};
export const setNoteFreq = (fn) => {
  audio.noteFreq = fn;
};

export function ensureAudio() {
  try {
    if (!audio.ac) audio.ac = new (window.AudioContext || window.webkitAudioContext)();
    if (audio.ac.state === 'suspended') audio.ac.resume();
  } catch {}
}
function tone(f0, f1, dur, type = 'sine', vol = 0.12, delay = 0) {
  const ac = audio.ac;
  if (!ac || audio.muted) return;
  const t0 = ac.currentTime + delay;
  const o = ac.createOscillator();
  const g = ac.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, t0);
  o.frequency.exponentialRampToValueAtTime(Math.max(f1, 1), t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(ac.destination);
  o.start(t0);
  o.stop(t0 + dur + 0.03);
}
export const sfx = {
  squeak() {
    tone(1100, 1750, 0.09, 'sine', 0.12);
    tone(1500, 2100, 0.07, 'sine', 0.08, 0.08);
  },
  click() {
    tone(520, 380, 0.05, 'square', 0.06);
  },
  buzz() {
    tone(150, 90, 0.3, 'sawtooth', 0.1);
  },
  chime() {
    [660, 880, 1320].forEach((f, i) => tone(f, f, 0.22, 'triangle', 0.14, i * 0.1));
  },
  pop() {
    tone(300, 900, 0.14, 'sine', 0.14);
  },
  note(i) {
    tone(audio.noteFreq(i), audio.noteFreq(i), 0.32, 'triangle', 0.15);
  },
  jingle() {
    [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone(f, f, 0.18, 'triangle', 0.13, i * 0.11));
  },
};
