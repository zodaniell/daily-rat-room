import { clamp, xmur3, mulberry32 } from '../core/seed.js';
import { getAudioContext, isMuted, setNoteFreq } from './sfx.js';

export const midiHz = (m) => 440 * Math.pow(2, (m - 69) / 12);
const MUSIC_VOL = 0.6;

export const MUSIC = {
  kitchen: {
    bpm: 112, spb: 16, root: 60, reg: 12, third: 4, swing: 0.2,
    scale: [0, 2, 4, 7, 9],
    prog: [[0, 4, 7], [-3, 0, 4], [5, 9, 12], [7, 11, 14]],
    bass: { 0: 'r', 6: 'f', 8: 'r', 12: 'f' },
    lead: { type: 'triangle', cut: 3400, attack: 0.008, len: 1.6, vol: 0.11 },
    density: 0.62, kick: [0, 8], hat: [2, 6, 10, 14], arp: [0, 3, 6, 9, 12], pad: 0.03,
  },
  lab: {
    bpm: 122, spb: 16, root: 57, reg: 12, third: 3, swing: 0,
    scale: [0, 3, 5, 7, 10],
    prog: [[0, 3, 7], [-2, 2, 5], [-4, 0, 3], [-2, 2, 5]],
    bass: { 0: 'r', 2: 'r', 4: 'r', 6: 'r', 8: 'r', 10: 'r', 12: 'r', 14: 'r' },
    lead: { type: 'square', cut: 1700, attack: 0.005, len: 1.2, vol: 0.06 },
    density: 0.7, kick: [0, 4, 8, 12], hat: [2, 6, 10, 14], arp: [0, 2, 4, 6, 8, 10, 12, 14], pad: 0.025,
  },
  pantry: {
    bpm: 84, spb: 16, root: 62, reg: 24, third: 3, swing: 0,
    scale: [0, 2, 3, 5, 7, 8, 11],
    prog: [[0, 3, 7], [-4, 0, 3], [5, 8, 12], [7, 11, 14]],
    bass: { 0: 'r', 8: 'f' },
    lead: { type: 'sine', cut: 5200, attack: 0.004, len: 3.2, vol: 0.12, partial: 2 },
    density: 0.5, kick: [], hat: [], arp: [0, 4, 8, 12], pad: 0.04,
  },
  pirate: {
    bpm: 128, spb: 12, root: 57, reg: 12, third: 3, swing: 0,
    scale: [0, 2, 3, 5, 7, 8, 10],
    prog: [[0, 3, 7], [-2, 2, 5], [0, 3, 7], [-5, -1, 2]],
    bass: { 0: 'r', 4: 'f', 8: 'f' },
    lead: { type: 'sawtooth', cut: 1500, attack: 0.03, len: 2.2, vol: 0.055 },
    density: 0.55, kick: [0], hat: [4, 8], arp: [0, 4, 8], pad: 0.03,
  },
};
let MUS = null;
let dateKeyValue = '';
let getStep = () => 0;

export function initMusic({ theme, dateKey, step }) {
  MUS = MUSIC[theme];
  dateKeyValue = dateKey;
  getStep = step;
  setNoteFreq(lanternFreq);
}

export const lanternFreq = (i) => midiHz(MUS.root + 12 + [0, MUS.third, 7, 12][i]);

export function buildMelody(cfg, rand) {
  const base = cfg.root + cfg.reg - 12;
  const pool = [];
  for (let o = 0; o < 3; o++) cfg.scale.forEach((n) => pool.push(base + 12 * o + n));
  const bars = cfg.prog.length * 2;
  const mel = new Array(bars * cfg.spb).fill(null);
  const pcs = (bar) => cfg.prog[bar % cfg.prog.length].map((c) => ((c % 12) + 12) % 12);
  const pc = (m) => (((m - cfg.root) % 12) + 12) % 12;
  const nearestChordTone = (idx, bar) => {
    const set = pcs(bar);
    for (let off = 0; off < pool.length; off++) {
      for (const dir of [1, -1]) {
        const j = idx + off * dir;
        if (j >= 0 && j < pool.length && set.includes(pc(pool[j]))) return j;
      }
    }
    return idx;
  };
  const steps = [-2, -1, -1, 0, 1, 1, 2];
  let idx = cfg.scale.length + 2;
  for (let bar = 0; bar < bars; bar++) {
    if (bar === 4 || bar === 5) {
      for (let s = 0; s < cfg.spb; s++) mel[bar * cfg.spb + s] = mel[(bar - 4) * cfg.spb + s];
      continue;
    }
    for (let s = 0; s < cfg.spb; s += 2) {
      const strong = s === 0 || s === cfg.spb / 2;
      if (s === 0) {
        idx = nearestChordTone(idx, bar);
        mel[bar * cfg.spb + s] = pool[idx];
      } else if (rand() < cfg.density) {
        idx = clamp(idx + steps[Math.floor(rand() * steps.length)], 0, pool.length - 1);
        if (strong) idx = nearestChordTone(idx, bar);
        mel[bar * cfg.spb + s] = pool[idx];
      }
    }
  }
  const lastBar = (bars - 1) * cfg.spb;
  for (let s = 0; s < cfg.spb; s++) mel[lastBar + s] = null;
  mel[lastBar] = cfg.root + cfg.reg;
  return mel;
}

const music = { bus: null, timer: 0, nextTime: 0, stepIdx: 0, level: 1, melody: null, noise: null, arpN: 0 };

function voice(type, freq, t, dur, { vol = 0.1, attack = 0.01, cut = 0, q = 0.7, detune = 0 } = {}) {
  const ac = getAudioContext();
  const o = ac.createOscillator();
  const g = ac.createGain();
  o.type = type;
  o.frequency.value = freq;
  if (detune) o.detune.value = detune;
  let node = o;
  if (cut) {
    const f = ac.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = cut;
    f.Q.value = q;
    o.connect(f);
    node = f;
  }
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + dur);
  node.connect(g).connect(music.bus);
  o.start(t);
  o.stop(t + attack + dur + 0.05);
}
function hat(t, vol) {
  const ac = getAudioContext();
  const src = ac.createBufferSource();
  src.buffer = music.noise;
  const hp = ac.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = 7500;
  const g = ac.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
  src.connect(hp).connect(g).connect(music.bus);
  src.start(t, Math.random() * 0.3);
  src.stop(t + 0.07);
}
function kick(t, vol = 0.2) {
  const ac = getAudioContext();
  const o = ac.createOscillator();
  const g = ac.createGain();
  o.type = 'sine';
  o.frequency.setValueAtTime(130, t);
  o.frequency.exponentialRampToValueAtTime(45, t + 0.13);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
  o.connect(g).connect(music.bus);
  o.start(t);
  o.stop(t + 0.2);
}

function playStep(i, t0) {
  const cfg = MUS;
  const total = cfg.prog.length * 2 * cfg.spb;
  const pos = i % total;
  const bar = Math.floor(pos / cfg.spb);
  const s = pos % cfg.spb;
  const chord = cfg.prog[bar % cfg.prog.length];
  const stepDur = 60 / cfg.bpm / 4;
  const t = t0 + (cfg.swing && s % 4 === 2 ? stepDur * cfg.swing : 0);
  const layer = getStep();

  if (s === 0) {
    chord.forEach((c, k) => {
      voice('sine', midiHz(cfg.root - 12 + c), t, stepDur * cfg.spb * 0.95, { vol: cfg.pad, attack: 0.35, cut: 900 });
      voice('triangle', midiHz(cfg.root - 12 + c), t, stepDur * cfg.spb * 0.95, { vol: cfg.pad * 0.6, attack: 0.45, cut: 700, detune: k * 4 - 4 });
    });
  }
  const b = cfg.bass[s];
  if (b !== undefined) {
    const n = b === 'r' ? chord[0] : chord[2];
    voice('triangle', midiHz(cfg.root - 24 + n), t, stepDur * 2.2, { vol: 0.16, attack: 0.01, cut: 600 });
  }
  const m = music.melody[pos];
  if (m !== null && m !== undefined) {
    const L = cfg.lead;
    voice(L.type, midiHz(m), t, stepDur * L.len, { vol: L.vol, attack: L.attack, cut: L.cut });
    if (L.partial) voice('sine', midiHz(m) * L.partial, t, stepDur * 1.2, { vol: L.vol * 0.35, attack: 0.003 });
  }
  if (layer >= 1 && cfg.arp.includes(s)) {
    const k = music.arpN++ % 3;
    voice('triangle', midiHz(cfg.root + 12 + chord[k] + (k === 2 ? 12 : 0)), t, stepDur * 1.1, { vol: 0.035, attack: 0.004, cut: 4200 });
  }
  if (cfg.kick.includes(s)) kick(t, layer >= 2 ? 0.24 : 0.18);
  if (cfg.hat.includes(s)) hat(t, 0.03);
  if (layer >= 2 && cfg.spb === 16 && s % 2 === 1 && cfg.hat.length) hat(t, 0.014);
}

function scheduleMusic() {
  const ac = getAudioContext();
  if (!ac || isMuted() || !music.bus || ac.state !== 'running') return;
  const cfg = MUS;
  const stepDur = 60 / cfg.bpm / 4;
  if (music.nextTime < ac.currentTime - 0.5) music.nextTime = ac.currentTime + 0.05;
  while (music.nextTime < ac.currentTime + 0.3) {
    playStep(music.stepIdx, music.nextTime);
    music.nextTime += stepDur;
    music.stepIdx++;
  }
}
export function setMusicLevel(level) {
  const ac = getAudioContext();
  music.level = level;
  if (music.bus && ac) music.bus.gain.setTargetAtTime(isMuted() ? 0 : MUSIC_VOL * level, ac.currentTime, 0.12);
}
export function startMusic() {
  const ac = getAudioContext();
  if (!ac || music.bus) return;
  try {
    music.bus = ac.createGain();
    music.bus.gain.value = isMuted() ? 0 : MUSIC_VOL * music.level;
    const comp = ac.createDynamicsCompressor();
    music.bus.connect(comp).connect(ac.destination);
    music.noise = ac.createBuffer(1, Math.floor(ac.sampleRate * 0.5), ac.sampleRate);
    const data = music.noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    music.melody = buildMelody(MUS, mulberry32(xmur3(`${dateKeyValue}#music`)()));
    music.nextTime = ac.currentTime + 0.1;
    music.timer = setInterval(scheduleMusic, 40);
  } catch {}
}
export function applyMute() {
  const ac = getAudioContext();
  if (!music.bus || !ac) return;
  music.bus.gain.setTargetAtTime(isMuted() ? 0 : MUSIC_VOL * music.level, ac.currentTime, 0.05);
  if (!isMuted()) music.nextTime = ac.currentTime + 0.1;
}
