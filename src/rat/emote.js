export const EMOTE_TIME = 1.1;
export const EMOTE_ICONS = { success: '✨', fail: '❓' };
const SHAKE_TIME = 0.3;
const HOP_TIME = 0.35;

export function emoteFrame(kind, t, reduce) {
  if (!EMOTE_ICONS[kind] || t < 0 || t >= EMOTE_TIME) return { active: false, icon: '', alpha: 0, rise: 0, hop: 0, shake: 0 };
  const fadeIn = reduce ? 1 : Math.min(1, t / 0.12);
  const fadeOut = reduce ? 1 : Math.min(1, (EMOTE_TIME - t) / 0.25);
  const alpha = Math.min(fadeIn, fadeOut);
  const rise = reduce ? 0 : Math.min(1, t / EMOTE_TIME) * 0.35;
  const hop = !reduce && kind === 'success' && t < HOP_TIME ? Math.sin((t / HOP_TIME) * Math.PI) * 0.22 : 0;
  const shake = !reduce && kind === 'fail' && t < SHAKE_TIME ? Math.sin((t / SHAKE_TIME) * Math.PI * 3) * 0.3 : 0;
  return { active: true, icon: EMOTE_ICONS[kind], alpha, rise, hop, shake };
}

const em = { kind: '', t: -1, el: null, reduce: false, project: null, lastShake: 0 };

export function initEmote({ el, reduce, project }) {
  em.el = el;
  em.reduce = !!reduce;
  em.project = project;
}

export function emote(kind) {
  if (!EMOTE_ICONS[kind]) return;
  em.kind = kind;
  em.t = 0;
}

export function clearEmote() {
  em.t = -1;
  if (em.el) em.el.hidden = true;
}

export function updateEmote(dt, ratVisible, ratX, ratY, ratZ) {
  if (em.t < 0) return { hop: 0, shake: 0 };
  em.t += dt;
  const f = emoteFrame(em.kind, em.t, em.reduce);
  if (!f.active || !ratVisible) {
    clearEmote();
    return { hop: 0, shake: 0 };
  }
  if (em.el && em.project) {
    const p = em.project(ratX, ratY + 1.75 + f.rise + f.hop, ratZ);
    if (p) {
      em.el.hidden = false;
      em.el.textContent = f.icon;
      em.el.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) translate(-50%, -100%)`;
      em.el.style.opacity = String(f.alpha);
    } else em.el.hidden = true;
  }
  return { hop: f.hop, shake: f.shake };
}
