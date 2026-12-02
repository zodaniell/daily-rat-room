import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { computeRooms, computeMelodies } from './golden/compute.mjs';
import { generateRoom, isSolvable } from '../src/core/generation.js';
import { difficultyFor, mulberry32, xmur3 } from '../src/core/seed.js';
import { registerThreeStub } from './golden/stub-three.mjs';
import { buildMelody } from '../src/audio/music.js';
import { validateTheme, validateHideTags } from '../src/themes/contract.js';
import { themeForDate, dayNumber } from '../src/themes/pick.js';
import { layoutCamera } from '../src/scene/camera.js';
import { KINDS } from '../src/puzzles/kinds/index.js';
import { renderStatement, propText, noteText } from '../src/puzzles/statements.js';
import { THEMES } from '../src/themes/data.js';
import { subRng } from '../src/core/seed.js';
import { clueCap } from '../src/core/generation.js';
import { notebookRows, nextTarget } from '../src/puzzles/notebook.js';
import { propLines } from '../src/puzzles/statements.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const fail = (msg) => {
  console.error(`FAIL: ${msg}`);
  process.exit(1);
};

const listJs = (dir) =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    if (e.name === 'node_modules' || e.name.startsWith('.')) return [];
    const p = path.join(dir, e.name);
    if (e.isDirectory()) return listJs(p);
    return /\.m?js$/.test(e.name) ? [p] : [];
  });

const files = listJs(root);
for (const f of files) {
  try {
    execFileSync(process.execPath, ['--check', f], { stdio: 'pipe' });
  } catch (e) {
    fail(`syntax check failed for ${path.relative(root, f)}\n${e.stderr}`);
  }
}
console.log(`syntax ok: ${files.length} files`);

registerThreeStub(files.filter((f) => f.includes(`${path.sep}src${path.sep}`)));

const golden = (name) => JSON.parse(fs.readFileSync(path.join(root, 'tests/golden', name), 'utf8'));

const rooms = computeRooms({ generateRoom, difficultyFor });
const goldenRooms = golden('rooms.json');
if (rooms.length !== goldenRooms.length) fail(`rooms count ${rooms.length} != golden ${goldenRooms.length}`);
rooms.forEach((r, i) => {
  if (JSON.stringify(r) !== JSON.stringify(goldenRooms[i])) {
    fail(`room differs for ${r.date}\n got:    ${JSON.stringify(r)}\n golden: ${JSON.stringify(goldenRooms[i])}`);
  }
});
console.log(`rooms match golden: ${rooms.length}`);

rooms.forEach((r) => {
  if (!isSolvable(r.room)) fail(`room not solvable for ${r.date}`);
});
console.log(`all ${rooms.length} rooms solvable`);

const ALL_THEMES = ['kitchen', 'lab', 'pantry', 'pirate', 'office', 'space', 'library', 'candy', 'treehouse'];
const DATE_COUNT = 420;
const dateAt = (i) => {
  const d = new Date(Date.UTC(2026, 0, 1 + i));
  return { key: `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`, day: d.getUTCDay() };
};
const kindCount = {};
const themeKind = {};
const weekdayKind = {};
const fedHist = {};
const tierHist = {};
const deduceMix = {};
let stepTotal = 0;
let demoted = 0;
let longestStmt = 0;
let longestProp = 0;
let longestKey = 0;
for (let i = 0; i < DATE_COUNT; i++) {
  const { key, day } = dateAt(i);
  const difficulty = difficultyFor(day);
  const room = generateRoom(key, difficulty, ALL_THEMES);
  if (JSON.stringify(room) !== JSON.stringify(generateRoom(key, difficulty, ALL_THEMES))) fail(`generateRoom not deterministic for ${key}`);
  if (!isSolvable(room)) fail(`room not solvable for ${key}`);
  if (room.v !== 2 || JSON.stringify(room.order) !== JSON.stringify(room.steps.map((s) => s.kind))) fail(`room shape wrong for ${key}`);
  const theme = THEMES[room.theme];
  let fed = 0;
  room.steps.forEach((step, si) => {
    const kind = KINDS[step.kind];
    if (!kind.enabled) fail(`disabled kind ${step.kind} drawn on ${key}`);
    if (kind.solutions(step).length !== 1) fail(`${step.kind} on ${key} has ${kind.solutions(step).length} solutions`);
    for (let j = 0; j < kind.stmtCount(step); j++) {
      if (kind.solutions(step, j).length < 2) fail(`statement ${j} of ${step.kind} on ${key} is not necessary`);
      const text = renderStatement(step, j, room.theme);
      if (!text || text.length > 90) fail(`statement too long or empty (${text.length}) for ${step.kind} on ${key} in ${room.theme}: ${text}`);
      if (step.kind === 'key') longestKey = Math.max(longestKey, text.length);
      else longestStmt = Math.max(longestStmt, text.length);
    }
    if (step.kind === 'deduce') {
      const eqs = step.stmts.filter((t) => t.k === 'eq').length;
      if (eqs > 1 || (step.tier === 2 && eqs > 0) || (step.tier === 0 && step.stmts.some((t) => ['absd', 'mul', 'prod', 'max', 'min', 'alldiff'].includes(t.k)))) fail(`deduce tier rules broken on ${key}`);
      for (const t of step.stmts) deduceMix[`${step.tier}:${t.k}`] = (deduceMix[`${step.tier}:${t.k}`] ?? 0) + 1;
    }
    if (kind.fed === 'clue') fed++;
    stepTotal++;
    if (step.tier < difficulty) demoted++;
    tierHist[step.tier] = (tierHist[step.tier] ?? 0) + 1;
    kindCount[step.kind] = (kindCount[step.kind] ?? 0) + 1;
    (themeKind[room.theme] ??= {})[step.kind] = (themeKind[room.theme][step.kind] ?? 0) + 1;
    (weekdayKind[day] ??= {})[step.kind] = (weekdayKind[day][step.kind] ?? 0) + 1;
    void si;
  });
  if (fed < 1 || fed > clueCap(difficulty)) fail(`clue-fed count ${fed} out of range on ${key}`);
  fedHist[fed] = (fedHist[fed] ?? 0) + 1;
  for (const id of ['clue1', 'clue2', 'clue3']) {
    const text = propText(room, id, room.theme);
    longestProp = Math.max(longestProp, text.length);
    if (text.length > 190) fail(`clue card too long (${text.length}) for ${id} on ${key} in ${room.theme}`);
  }
  if (!theme) fail(`unknown theme on ${key}`);
}
console.log(`generated ${DATE_COUNT} consecutive dates across ${ALL_THEMES.length} themes: all solvable, unique, every statement necessary, deterministic`);
console.log(`longest statement ${longestStmt}, longest key note ${longestKey}, longest clue card ${longestProp}`);
const demotionRate = demoted / stepTotal;
if (demotionRate >= 0.02) fail(`tier demotion rate ${(demotionRate * 100).toFixed(2)}% is not under 2%`);
const pct = (n) => `${((n / DATE_COUNT) * 100).toFixed(1)}%`;
console.log(`kind distribution (share of rooms): ${Object.keys(KINDS).filter((k) => KINDS[k].enabled).map((k) => `${k} ${pct(kindCount[k] ?? 0)}`).join(', ')}`);
console.log(`tier use: ${JSON.stringify(tierHist)}, demotion rate ${(demotionRate * 100).toFixed(2)}%, clue-fed count histogram ${JSON.stringify(fedHist)}`);
console.log(`deduce statement mix (tier:kind): ${JSON.stringify(deduceMix)}`);
for (const t of ALL_THEMES) console.log(`  ${t}: ${JSON.stringify(themeKind[t])}`);
const enabledIds = Object.keys(KINDS).filter((k) => KINDS[k].enabled);
for (const k of enabledIds) {
  if (kindCount[k] / DATE_COUNT < 0.08) fail(`kind ${k} appears in under 8% of rooms`);
  if (kindCount[k] / DATE_COUNT > 0.65) fail(`kind ${k} appears in over 65% of rooms`);
}
for (const t of ALL_THEMES) {
  const roomsOfTheme = Object.values(themeKind[t]).reduce((a, b) => a + b, 0) / 3;
  for (const k of enabledIds) {
    const w = THEMES[t].puzzle.weights[k];
    const n = themeKind[t][k] ?? 0;
    if (w > 0 && n === 0) fail(`theme ${t} never draws ${k} (weight ${w})`);
    if (w >= 3 && n / roomsOfTheme < 0.15) fail(`theme ${t} draws high-weight ${k} in only ${((n / roomsOfTheme) * 100).toFixed(0)}% of its rooms`);
  }
}
const weekdayTier = {};
for (let i = 0; i < 14; i++) {
  const { key, day } = dateAt(i);
  const r = generateRoom(key, difficultyFor(day), ALL_THEMES);
  const fedCount = r.steps.filter((s) => KINDS[s.kind].fed === 'clue').length;
  if (fedCount > clueCap(difficultyFor(day)) || r.difficulty !== difficultyFor(day)) fail(`weekday tier broken on ${key}`);
  weekdayTier[day] = r.difficulty;
}
console.log(`per-theme weights: high-weight kinds reach >= 15% of each theme's rooms, weekday tiers ${JSON.stringify(weekdayTier)}`);
for (const k of ['dial', 'wire', 'sort', 'math', 'switch']) if (!KINDS[k].enabled && kindCount[k]) fail(`disabled kind ${k} was drawn`);

if (KINDS.dial.enabled) {
  let dialRooms = 0;
  let dialSteps = 0;
  let dialDemoted = 0;
  let dialLongest = 0;
  const tierSeen = {};
  for (let i = 0; i < DATE_COUNT; i++) {
    const { key, day } = dateAt(i);
    const difficulty = difficultyFor(day);
    const room = generateRoom(key, difficulty, ALL_THEMES, { kinds: ['dial', 'lantern', 'key'] });
    const step = room.steps.find((s) => s.kind === 'dial');
    if (!step) fail(`forced dial draw has no dial on ${key}`);
    dialRooms++;
    const th = THEMES[room.theme];
    if (th.puzzle.dial.symbols.length !== 6 || th.puzzle.dial.rings.length !== 3) fail(`theme ${room.theme} dial symbols or rings wrong`);
    if (KINDS.dial.solutions(step).length !== 1) fail(`dial on ${key} not unique`);
    if (!KINDS.dial.isAnswer(step, step.solution) || KINDS.dial.isAnswer(step, step.start)) fail(`dial isAnswer wrong on ${key}`);
    if (step.start.filter((r, j) => r !== step.solution[j]).length < 2) fail(`dial start too close to solution on ${key}`);
    step.stmts.forEach((st, j) => {
      if (KINDS.dial.solutions(step, j).length < 2) fail(`dial statement ${j} not necessary on ${key}`);
      const text = renderStatement(step, j, room.theme);
      dialLongest = Math.max(dialLongest, text.length);
      if (!text || text.length > 90) fail(`dial statement length ${text.length} on ${key}: ${text}`);
    });
    const ats = step.stmts.filter((x) => x.k === 'at');
    const rels = step.stmts.filter((x) => x.k === 'rel');
    if (ats.length !== 1 || rels.length !== 2 || step.stmts.length !== 3) fail(`dial statement shape wrong on ${key}`);
    const touched = new Set([ats[0].ring, ...rels.flatMap((x) => [x.ringA, x.ringB])]);
    if (touched.size !== 3) fail(`dial statements do not span all rings on ${key}`);
    if (step.tier === 0 && (ats[0].ring !== 0 || ats[0].pos !== 0 || rels.some((x) => x.d !== 0 || x.ringA !== 0))) fail(`dial tier 0 shaping wrong on ${key}`);
    if (step.tier === 2 && (rels.some((x) => x.d === 0) || rels[0].ringA !== ats[0].ring || rels[1].ringA !== rels[0].ringB)) fail(`dial tier 2 shaping wrong on ${key}`);
    if (step.tier === 1 && rels.every((x) => x.d === 0)) fail(`dial tier 1 too easy on ${key}`);
    dialSteps++;
    if (step.tier < difficulty) dialDemoted++;
    tierSeen[step.tier] = (tierSeen[step.tier] ?? 0) + 1;
  }
  if (dialDemoted / dialSteps >= 0.02) fail(`dial demotion rate ${dialDemoted}/${dialSteps} is not under 2%`);
  if (!tierSeen[0] || !tierSeen[1]) fail('dial tiers 0 and 1 should both occur');
  const sample = generateRoom('2026-06-02', 2, ALL_THEMES, { kinds: ['dial', 'lantern', 'key'] }).steps.find((s) => s.kind === 'dial');
  const wrong = structuredClone(sample);
  wrong.stmts.pop();
  if (KINDS.dial.solutions(wrong).length < 2) fail('dial with a missing statement should be ambiguous');
  console.log(`dial: ${dialRooms} forced rooms x ${ALL_THEMES.length} themes unique and necessary, tiers ${JSON.stringify(tierSeen)}, demoted ${dialDemoted}, longest statement ${dialLongest}`);
}

if (KINDS.wire.enabled) {
  let wireRooms = 0;
  let wireSteps = 0;
  let wireDemoted = 0;
  let wireLongest = 0;
  const tierSeen = {};
  const stmtKinds = {};
  for (let i = 0; i < DATE_COUNT; i++) {
    const { key, day } = dateAt(i);
    const difficulty = difficultyFor(day);
    const room = generateRoom(key, difficulty, ALL_THEMES, { kinds: ['wire', 'lantern', 'key'] });
    const step = room.steps.find((s) => s.kind === 'wire');
    if (!step) fail(`forced wire draw has no wire on ${key}`);
    wireRooms++;
    const th = THEMES[room.theme];
    const w = th.puzzle.wire;
    if (!w || w.left.length !== 4 || w.right.length !== 4 || ![...w.left, ...w.right].every((x) => x.emoji && x.name)) fail(`theme ${room.theme} wire data wrong`);
    if (/hubspot|sprocket/i.test(JSON.stringify(w))) fail(`theme ${room.theme} wire data has a brand name`);
    if (KINDS.wire.solutions(step).length !== 1) fail(`wire on ${key} not unique`);
    if (!KINDS.wire.isAnswer(step, step.perm) || KINDS.wire.isAnswer(step, step.perm.map((_, j) => j))) fail(`wire isAnswer wrong on ${key}`);
    if (step.perm.every((v, j) => v === j)) fail(`wire perm is the identity on ${key}`);
    if (step.n !== (step.tier === 2 ? 4 : 3) || step.left.length !== step.n || step.right.length !== step.n || step.stmts.length !== 3) fail(`wire size wrong on ${key}`);
    if (new Set(step.left).size !== step.n || new Set(step.right).size !== step.n || step.left.some((v) => v >= step.n)) fail(`wire left/right ids wrong on ${key}`);
    if (!step.left.every((id, a) => step.right[step.perm[a]] === step.partner[id])) fail(`wire perm does not match left/right ids on ${key}`);
    if (step.partner.some((v, a) => v === a) || new Set(step.partner).size !== step.n) fail(`wire partner map is not a derangement on ${key}`);
    step.stmts.forEach((st, j) => {
      if (KINDS.wire.solutions(step, j).length < 2) fail(`wire statement ${j} not necessary on ${key}`);
      const text = renderStatement(step, j, room.theme);
      wireLongest = Math.max(wireLongest, text.length);
      if (!text || text.length > 90) fail(`wire statement length ${text.length} on ${key}: ${text}`);
      stmtKinds[st.k] = (stmtKinds[st.k] ?? 0) + 1;
      if (step.tier === 0 && !['pair', 'not', 'above'].includes(st.k)) fail(`wire tier 0 has statement ${st.k} on ${key}`);
      if (st.k === 'far' && step.n < 4) fail(`wire far statement with n=${step.n} on ${key}`);
    });
    if (step.tier === 2 && step.stmts.filter((x) => x.k === 'pair').length > 1) fail(`wire tier 2 has more than one pair statement on ${key}`);
    wireSteps++;
    if (step.tier < difficulty) wireDemoted++;
    tierSeen[step.tier] = (tierSeen[step.tier] ?? 0) + 1;
  }
  if (wireDemoted / wireSteps >= 0.02) fail(`wire demotion rate ${wireDemoted}/${wireSteps} is not under 2%`);
  if (!tierSeen[0] || !tierSeen[1]) fail('wire tiers 0 and 1 should both occur');
  const sample = generateRoom('2026-06-02', 2, ALL_THEMES, { kinds: ['wire', 'lantern', 'key'] }).steps.find((s) => s.kind === 'wire');
  const wrong = structuredClone(sample);
  wrong.stmts.pop();
  if (KINDS.wire.solutions(wrong).length < 2) fail('wire with a missing statement should be ambiguous');
  console.log(`wire: ${wireRooms} forced rooms x ${ALL_THEMES.length} themes unique and necessary, tiers ${JSON.stringify(tierSeen)}, demoted ${wireDemoted}, longest statement ${wireLongest}, statement mix ${JSON.stringify(stmtKinds)}`);
}

{
  let sortRooms = 0;
  let sortSteps = 0;
  let sortDemoted = 0;
  let sortLongest = 0;
  const tierSeen = {};
  const stmtKinds = {};
  const sortPools = [['before', 'right', 'first', 'last', 'at', 'notlast'], ['before', 'right', 'at', 'first', 'last', 'notlast'], ['before', 'right', 'notfirst', 'notlast', 'mid', 'first', 'last']];
  for (let i = 0; i < DATE_COUNT; i++) {
    const { key, day } = dateAt(i);
    const difficulty = difficultyFor(day);
    const room = generateRoom(key, difficulty, ALL_THEMES, { kinds: ['sort', 'lantern', 'key'] });
    const step = room.steps.find((s) => s.kind === 'sort');
    if (!step) fail(`forced sort draw has no sort on ${key}`);
    sortRooms++;
    const th = THEMES[room.theme];
    const sp = th.puzzle.sort;
    if (!sp || sp.items.length !== 5 || !sp.items.every((x) => x.emoji && x.name) || !sp.heading || !sp.start || !sp.end) fail(`theme ${room.theme} sort data wrong`);
    if (/hubspot|sprocket/i.test(JSON.stringify(sp))) fail(`theme ${room.theme} sort data has a brand name`);
    if (KINDS.sort.solutions(step).length !== 1) fail(`sort on ${key} not unique`);
    if (!KINDS.sort.isAnswer(step, step.order) || KINDS.sort.isAnswer(step, step.start)) fail(`sort isAnswer wrong on ${key}`);
    if (step.n !== 4 || step.order.length !== step.n || step.start.length !== step.n || step.items.length !== step.n) fail(`sort size wrong on ${key}`);
    if (new Set(step.items).size !== step.n || step.items.some((v) => v < 0 || v > 4)) fail(`sort items wrong on ${key}`);
    if (step.start.filter((v, j) => v !== step.order[j]).length < 3) fail(`sort start too close to the answer on ${key}`);
    if (step.stmts.length !== 3) fail(`sort statement count wrong on ${key}`);
    const directs = step.stmts.filter((x) => ['at', 'first', 'last'].includes(x.k)).length;
    if (step.tier >= 1 && directs > 1) fail(`sort tier ${step.tier} direct statements ${directs} on ${key}`);
    for (let j = 0; j < step.stmts.length; j++) {
      if (KINDS.sort.solutions(step, j).length < 2) fail(`sort statement ${j} not necessary on ${key}`);
      const text = renderStatement(step, j, room.theme);
      sortLongest = Math.max(sortLongest, text.length);
      if (!text || text.length > 90) fail(`sort statement length ${text.length} on ${key}: ${text}`);
      const st = step.stmts[j];
      if (!sortPools[step.tier].includes(st.k)) fail(`sort tier ${step.tier} has statement ${st.k} on ${key}`);
      stmtKinds[st.k] = (stmtKinds[st.k] ?? 0) + 1;
    }
    sortSteps++;
    if (step.tier < difficulty) sortDemoted++;
    tierSeen[step.tier] = (tierSeen[step.tier] ?? 0) + 1;
  }
  if (sortDemoted / sortSteps >= 0.02) fail(`sort demotion rate ${sortDemoted}/${sortSteps} is not under 2%`);
  if (!tierSeen[0] || !tierSeen[1]) fail('sort tiers 0 and 1 should both occur');
  const sample = generateRoom('2026-06-02', 2, ALL_THEMES, { kinds: ['sort', 'lantern', 'key'] }).steps.find((s) => s.kind === 'sort');
  const wrong = structuredClone(sample);
  wrong.stmts.pop();
  if (KINDS.sort.solutions(wrong).length < 2) fail('sort with a missing statement should be ambiguous');
  console.log(`sort: ${sortRooms} forced rooms x ${ALL_THEMES.length} themes unique and necessary, tiers ${JSON.stringify(tierSeen)}, demoted ${sortDemoted}, longest statement ${sortLongest}, statement mix ${JSON.stringify(stmtKinds)}`);
}

{
  const ORDW = ['first', 'second', 'third', 'fourth', 'fifth'];
  const esc = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  let checked = 0;
  let betweenChecked = 0;
  for (let i = 0; i < DATE_COUNT; i++) {
    const { key, day } = dateAt(i);
    const room = generateRoom(key, difficultyFor(day), ALL_THEMES, { kinds: ['sort', 'lantern', 'key'] });
    const step = room.steps.find((x) => x.kind === 'sort');
    if (!step) continue;
    const reversed = step.order.slice().reverse();
    for (const themeId of ALL_THEMES) {
      const th = THEMES[themeId];
      const names = step.items.map((id) => { const it = th.puzzle.sort.items[id]; return `${it.emoji} ${it.name}`; });
      const N = names.map(esc).join('|');
      const nameRe = `(${N})`;
      const posIn = (order, nm) => order.indexOf(names.indexOf(nm));
      const interpret = (text, order) => {
        let m;
        const n = order.length;
        if ((m = text.match(new RegExp(`^${nameRe} sits after ${nameRe} and before ${nameRe}\\.$`)))) return posIn(order, m[2]) < posIn(order, m[1]) && posIn(order, m[1]) < posIn(order, m[3]);
        if ((m = text.match(new RegExp(`^${nameRe} comes somewhere before ${nameRe}\\.$`)))) return posIn(order, m[1]) < posIn(order, m[2]);
        if ((m = text.match(new RegExp(`^${nameRe} comes immediately after ${nameRe}\\.$`)))) return posIn(order, m[1]) === posIn(order, m[2]) + 1;
        if ((m = text.match(new RegExp(`^${nameRe} comes exactly (\\d+) places after ${nameRe}\\.$`)))) return posIn(order, m[1]) - posIn(order, m[3]) === Number(m[2]);
        if ((m = text.match(new RegExp(`^${nameRe} is (first|second|third|fourth|fifth|last)\\.$`)))) return posIn(order, m[1]) === (m[2] === 'last' ? n - 1 : ORDW.indexOf(m[2]));
        if ((m = text.match(new RegExp(`^${nameRe} is not first\\.$`)))) return posIn(order, m[1]) !== 0;
        if ((m = text.match(new RegExp(`^${nameRe} is not last\\.$`)))) return posIn(order, m[1]) !== n - 1;
        if ((m = text.match(new RegExp(`^${nameRe} is not at either end\\.$`)))) return posIn(order, m[1]) !== 0 && posIn(order, m[1]) !== n - 1;
        return null;
      };
      step.stmts.forEach((st, j) => {
        const text = KINDS.sort.render(st, step, th);
        const ans = interpret(text, step.order);
        if (ans === null) return fail(`sort statement text not understood by the reference reader on ${key}/${themeId}: ${text}`);
        if (!ans) fail(`sort statement text is false for the stored answer on ${key}/${themeId}: ${text}`);
        checked++;
        if (st.k === 'between') {
          betweenChecked++;
          if (!/ sits after .+ and before .+\.$/.test(text) || !text.includes(names[st.b]) || !text.includes(names[st.c])) fail(`sort between text must name both sides with directions on ${key}/${themeId}: ${text}`);
          if (interpret(text, reversed)) fail(`sort between text also admits the mirrored order on ${key}/${themeId}: ${text}`);
        }
        if (['before', 'right', 'gap'].includes(st.k) && interpret(text, reversed)) fail(`sort ${st.k} text also admits the mirrored order on ${key}/${themeId}: ${text}`);
        if (text.length > 90) fail(`sort statement longer than 90 on ${key}/${themeId}: ${text}`);
      });
    }
  }
  console.log(`sort wording: ${checked} rendered statements read back true for the answer, ${betweenChecked} between statements name both sides with directions`);
}

{
  let mathRooms = 0;
  let mathSteps = 0;
  let mathDemoted = 0;
  let mathLongest = 0;
  let checked = 0;
  const tierSeen = {};
  const stmtKinds = {};
  const mathPools = [['sum2', 'dbl'], ['sum2', 'dbl', 'diff', 'sum3'], ['sum2', 'dbl', 'diff', 'sum3']];
  const esc = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  for (let i = 0; i < DATE_COUNT; i++) {
    const { key, day } = dateAt(i);
    const difficulty = difficultyFor(day);
    const room = generateRoom(key, difficulty, ALL_THEMES, { kinds: ['math', 'lantern', 'key'] });
    const step = room.steps.find((s) => s.kind === 'math');
    if (!step) fail(`forced math draw has no math on ${key}`);
    mathRooms++;
    const th = THEMES[room.theme];
    const sp = th.puzzle.sort;
    if (!sp || sp.items.length !== 5 || !sp.items.every((x) => x.emoji && x.name)) fail(`theme ${room.theme} sort items wrong for math`);
    if (KINDS.math.solutions(step).length !== 1) fail(`math on ${key} not unique`);
    if (!KINDS.math.isAnswer(step, step.vals) || KINDS.math.isAnswer(step, [1, 1, 1].map((v, j) => (step.vals[j] === v ? v + 1 : v)))) fail(`math isAnswer wrong on ${key}`);
    if (step.vals.length !== 3 || step.vals.some((v) => !Number.isInteger(v) || v < 1 || v > 9)) fail(`math values out of range on ${key}`);
    if (step.items.length !== 3 || new Set(step.items).size !== 3 || step.items.some((v) => v < 0 || v > 4)) fail(`math items wrong on ${key}`);
    if (step.stmts.length !== 3) fail(`math statement count wrong on ${key}`);
    const names = step.items.map((id) => sp.items[id].emoji);
    step.stmts.forEach((st, j) => {
      if (KINDS.math.solutions(step, j).length < 2) fail(`math statement ${j} not necessary on ${key}`);
      if (!mathPools[step.tier].includes(st.k)) fail(`math tier ${step.tier} has statement ${st.k} on ${key}`);
      stmtKinds[`${step.tier}:${st.k}`] = (stmtKinds[`${step.tier}:${st.k}`] ?? 0) + 1;
      const text = renderStatement(step, j, room.theme);
      mathLongest = Math.max(mathLongest, text.length);
      if (!text || text.length > 90) fail(`math statement length ${text.length} on ${key}: ${text}`);
      const E = names.map(esc).join('|');
      const val = (nm) => step.vals[names.indexOf(nm)];
      let m;
      let ans = null;
      if ((m = text.match(new RegExp(`^(${E}) \\+ (${E}) \\+ (${E}) = (\\d+)\\.$`)))) ans = val(m[1]) + val(m[2]) + val(m[3]) === Number(m[4]);
      else if ((m = text.match(new RegExp(`^(${E}) \\+ (${E}) = (\\d+)\\.$`)))) ans = val(m[1]) + val(m[2]) === Number(m[3]);
      else if ((m = text.match(new RegExp(`^(${E}) - (${E}) = (\\d+)\\.$`)))) ans = val(m[1]) - val(m[2]) === Number(m[3]) && Number(m[3]) > 0;
      if (ans === null) fail(`math statement text not understood by the reference reader on ${key}: ${text}`);
      else if (!ans) fail(`math statement text is false for the stored answer on ${key}: ${text}`);
      checked++;
    });
    mathSteps++;
    if (step.tier < difficulty) mathDemoted++;
    tierSeen[step.tier] = (tierSeen[step.tier] ?? 0) + 1;
    if (step.tier === 0 && step.stmts.some((st) => st.k === 'diff' || st.k === 'sum3')) fail(`math tier 0 has a harder statement on ${key}`);
  }
  if (mathDemoted / mathSteps >= 0.02) fail(`math demotion rate ${mathDemoted}/${mathSteps} is not under 2%`);
  if (!tierSeen[0] || !tierSeen[1]) fail('math tiers 0 and 1 should both occur');
  const sample = generateRoom('2026-06-02', 2, ALL_THEMES, { kinds: ['math', 'lantern', 'key'] }).steps.find((s) => s.kind === 'math');
  const wrong = structuredClone(sample);
  wrong.stmts.pop();
  if (KINDS.math.solutions(wrong).length < 2) fail('math with a missing statement should be ambiguous');
  const again = generateRoom('2026-06-02', 2, ALL_THEMES, { kinds: ['math', 'lantern', 'key'] }).steps.find((s) => s.kind === 'math');
  if (JSON.stringify(again) !== JSON.stringify(sample)) fail('math generation not deterministic');
  console.log(`math: ${mathRooms} forced rooms x ${ALL_THEMES.length} themes unique and necessary, ${checked} statements read true, tiers ${JSON.stringify(tierSeen)}, demoted ${mathDemoted}, longest statement ${mathLongest}, statement mix ${JSON.stringify(stmtKinds)}`);
}

{
  let switchRooms = 0;
  let switchDemoted = 0;
  const tierSeen = {};
  const sizes = [[3, 4, 2, 3], [4, 5, 2, 3], [5, 6, 3, 4]];
  const popc = (m) => m.toString(2).replace(/0/g, '').length;
  const rankOk = (masks) => {
    const rows = masks.slice();
    let rank = 0;
    for (let bit = 0; bit < 8; bit++) {
      const idx = rows.findIndex((r, j) => j >= rank && (r >> bit) & 1);
      if (idx < 0) continue;
      [rows[rank], rows[idx]] = [rows[idx], rows[rank]];
      for (let j = 0; j < rows.length; j++) if (j !== rank && (rows[j] >> bit) & 1) rows[j] ^= rows[rank];
      rank++;
    }
    return rank === masks.length;
  };
  for (let i = 0; i < DATE_COUNT; i++) {
    const { key, day } = dateAt(i);
    const difficulty = difficultyFor(day);
    const room = generateRoom(key, difficulty, ALL_THEMES, { kinds: ['switch', 'deduce', 'key'] });
    const step = room.steps.find((s) => s.kind === 'switch');
    if (!step) fail(`forced switch draw has no switch on ${key}`);
    switchRooms++;
    const th = THEMES[room.theme];
    const sw = th.puzzle.switch;
    if (!sw || sw.switches.length < 5 || sw.lights.length < 6 || ![...sw.switches, ...sw.lights].every((x) => x.emoji && x.name)) fail(`theme ${room.theme} switch data wrong`);
    if (/hubspot|sprocket/i.test(JSON.stringify(sw))) fail(`theme ${room.theme} switch data has a brand name`);
    const [n, L, perLo, perHi] = sizes[step.tier];
    if (step.n !== n || step.L !== L || step.wiring.length !== n) fail(`switch size wrong for tier ${step.tier} on ${key}`);
    if (!rankOk(step.wiring)) fail(`switch wiring not full rank on ${key}`);
    if (step.wiring.some((m) => popc(m) < perLo || popc(m) > perHi || m >= 1 << L)) fail(`switch wiring density wrong on ${key}`);
    const sols = KINDS.switch.solutions(step);
    if (sols.length !== 1 || sols[0].join() !== step.press.join()) fail(`switch on ${key} has ${sols.length} solutions`);
    if (step.goal === step.start || step.press.length < 2 || step.press.length > perHi) fail(`switch press or goal wrong on ${key}`);
    if (KINDS.switch.isAnswer(step, [])) fail(`switch start already solved on ${key}`);
    for (let a = 0; a < n; a++) if (KINDS.switch.isAnswer(step, [a])) fail(`single switch ${a} solves the puzzle on ${key}`);
    if (!KINDS.switch.isAnswer(step, step.press) || !KINDS.switch.isAnswer(step, step.press.slice().reverse())) fail(`switch isAnswer wrong on ${key}`);
    if (step.stmts.length !== 0 || KINDS.switch.stmtCount(step) !== 0 || KINDS.switch.fed !== 'self') fail('switch should be self-fed with no statements');
    if (step.tier < difficulty) switchDemoted++;
    tierSeen[step.tier] = (tierSeen[step.tier] ?? 0) + 1;
  }
  if (switchDemoted / switchRooms >= 0.02) fail(`switch demotion rate ${switchDemoted}/${switchRooms} is not under 2%`);
  if (!tierSeen[0] || !tierSeen[1]) fail('switch tiers 0 and 1 should both occur');
  console.log(`switch: ${switchRooms} forced rooms x ${ALL_THEMES.length} themes unique, full rank, tiers ${JSON.stringify(tierSeen)}, demoted ${switchDemoted}`);
}

{
  const allEnabled = Object.keys(KINDS).filter((k) => KINDS[k].enabled);
  const nbs = (over = {}) => ({ step: 0, found: new Set(), notes: {}, noteSeen: false, boardSeen: false, hasKey: false, ...over });
  const clueFedIds = allEnabled.filter((k) => KINDS[k].fed === 'clue');
  let checked = 0;
  let noKey = 0;
  let noLantern = 0;
  const exercise = (room) => {
    const theme = THEMES[room.theme];
    for (const id of ['clue1', 'clue2', 'clue3']) {
      const text = propText(room, id, theme);
      if (!text) fail(`empty prop text ${id} on ${room.theme}`);
      if (!propLines(room, id, theme).length) fail(`clue prop ${id} carries no statement on ${room.theme}`);
    }
    for (let stepIdx = 0; stepIdx <= 3; stepIdx++) {
      const found = new Set(['clue1', 'clue2', 'clue3'].slice(0, stepIdx));
      const notes = {};
      room.steps.forEach((st, si) => {
        if (KINDS[st.kind].fed === 'clue') notes[si] = st.stmts.map((_, j) => j).slice(0, stepIdx);
      });
      const st = nbs({ step: stepIdx, found, notes, noteSeen: stepIdx % 2 === 0, boardSeen: stepIdx % 2 === 1 });
      const rows = notebookRows(room, st, theme);
      if (!Array.isArray(rows) || rows.some((r) => !r.slots.length)) fail('notebook rows malformed');
      const target = nextTarget(room, st);
      if (typeof target !== 'string' || !target) fail('nextTarget returned nothing');
      if (['note', 'board'].includes(target) && !room.steps.some((s) => (target === 'note' ? s.kind === 'key' : s.kind === 'lantern'))) fail(`nextTarget points at ${target} but the room has no such step`);
      if (target.startsWith('hide') && !room.steps.some((s) => s.kind === 'key')) fail('nextTarget points at a hide spot without a key step');
    }
  };
  for (let i = 0; i < DATE_COUNT; i++) {
    const { key, day } = dateAt(i);
    const difficulty = difficultyFor(day);
    const room = generateRoom(key, difficulty, ALL_THEMES);
    exercise(room);
    checked++;
    if (!room.steps.some((s) => s.kind === 'key')) noKey++;
    if (!room.steps.some((s) => s.kind === 'lantern')) noLantern++;
    if (clueFedIds.length >= 3) {
      const triple = clueFedIds.slice(0, 3);
      const steps = triple.map((k) => KINDS[k].gen(subRng(key, 0, `robust${k}`), difficulty, THEMES[room.theme]));
      const clueMap = { clue1: [], clue2: [], clue3: [] };
      steps.forEach((step, si) => ['clue1', 'clue2', 'clue3'].forEach((id, j) => clueMap[id].push({ step: si, stmt: j })));
      const synthetic = { v: 2, theme: room.theme, difficulty, steps, clueMap, order: triple };
      exercise(synthetic);
      checked++;
    }
  }
  console.log(`robustness: ${checked} rooms (including all-clue-fed synthetic rooms) pass notebook, nextTarget and prop text; ${noKey} real rooms without a key step, ${noLantern} without a lantern step`);
}

{
  for (const t of ALL_THEMES) {
    const errs = validateHideTags(THEMES[t], t);
    if (errs.length) fail(errs.join('; '));
  }
  console.log(`hide tags contract: ${ALL_THEMES.length} themes, every pair of hides differs in >= 2 tags, weights 0-4, key voice present`);
  const themeRooms = {};
  const tierSeen = {};
  let keyRooms = 0;
  let keyDemoted = 0;
  let longestKeyStmt = 0;
  let revCount = 0;
  let hardLantern = 0;
  for (let i = 0; i < DATE_COUNT; i++) {
    const { key, day } = dateAt(i);
    const difficulty = difficultyFor(day);
    const room = generateRoom(key, difficulty, ALL_THEMES, { kinds: ['deduce', 'lantern', 'key'] });
    (themeRooms[room.theme] ??= new Set()).add(key);
    const step = room.steps.find((s) => s.kind === 'key');
    if (step) {
      keyRooms++;
      tierSeen[`${difficulty}:${step.tier}`] = (tierSeen[`${difficulty}:${step.tier}`] ?? 0) + 1;
      if (step.tier < difficulty) keyDemoted++;
      if (step.tier === 0 && step.stmts.length !== 1) fail(`key tier 0 on ${key} must have one direct line`);
      if (step.tier > 0) {
        const th = THEMES[room.theme];
        if (step.stmts.length !== 2 && step.stmts.length !== 3) fail(`key tier ${step.tier} on ${key} has ${step.stmts.length} statements`);
        if (JSON.stringify(step.tags) !== JSON.stringify(th.hideTags)) fail(`key tags on ${key} do not match the theme`);
        if (KINDS.key.solutions(step).length !== 1 || KINDS.key.solutions(step)[0] !== step.hide) fail(`key deduction on ${key} (${room.theme}) is not unique`);
        step.stmts.forEach((_, j) => {
          if (KINDS.key.solutions(step, j).length < 2) fail(`key statement ${j} on ${key} (${room.theme}) is not necessary`);
          const text = renderStatement(step, j, room.theme);
          if (!text || text.length > 60) fail(`key statement too long (${text.length}) on ${key} in ${room.theme}`);
          longestKeyStmt = Math.max(longestKeyStmt, text.length);
        });
        const note = noteText(room, step, th);
        if (note.split('\n').length > 3) fail(`key note on ${key} has more than 3 lines`);
      }
    }
    const lan = room.steps.find((s) => s.kind === 'lantern');
    if (lan) {
      if (lan.reverse) {
        revCount++;
        if (difficulty !== 2 || lan.seq.length !== 4) fail(`reverse lantern only on difficulty 2 with length 4 (${key})`);
        const ans = KINDS.lantern.answer(lan);
        if (JSON.stringify(ans) !== JSON.stringify(lan.seq.slice().reverse())) fail(`reverse lantern answer wrong on ${key}`);
        if (KINDS.lantern.isAnswer(lan, lan.seq) && new Set(lan.seq).size > 0 && JSON.stringify(lan.seq) !== JSON.stringify(ans)) fail(`forward input accepted for reverse lantern on ${key}`);
        if (!KINDS.lantern.isAnswer(lan, ans)) fail(`reversed input rejected on ${key}`);
      } else if (!KINDS.lantern.isAnswer(lan, lan.seq)) fail(`forward lantern rejected on ${key}`);
      if (difficulty === 2) hardLantern++;
    }
  }
  for (const t of ALL_THEMES) if (!themeRooms[t]) fail(`theme ${t} never drawn in the forced key checks`);
  if (keyDemoted / keyRooms >= 0.02) fail(`key tier demotion rate ${((keyDemoted / keyRooms) * 100).toFixed(2)}% is not under 2%`);
  if (!tierSeen['1:1'] || !tierSeen['0:0']) fail(`key tiers not all exercised: ${JSON.stringify(tierSeen)}`);
  if (revCount) fail(`reverse lanterns should not appear while there is no hard tier: ${revCount}`);
  console.log(`key deduction: ${keyRooms} forced rooms unique, every statement necessary, longest ${longestKeyStmt} chars, tiers ${JSON.stringify(tierSeen)}, demotions ${keyDemoted}`);
  console.log(`reverse lantern: ${revCount}/${hardLantern} hard-day lanterns reversed, answers backwards`);

  const flipped = structuredClone(generateRoom('2026-03-04', 2, ALL_THEMES, { kinds: ['deduce', 'lantern', 'key'] }));
  const kStep = flipped.steps.find((s) => s.kind === 'key');
  if (kStep && kStep.tier > 0) {
    kStep.hide = ['hideA', 'hideB', 'hideC'].find((h) => h !== kStep.hide);
    if (isSolvable(flipped)) fail('isSolvable accepted a key step whose hide is not the unique deduction');
    kStep.stmts = [kStep.stmts[0]];
    if (isSolvable(flipped)) fail('isSolvable accepted an under-determined key step');
  }
  const revRoom = (() => {
    for (let i = 0; i < DATE_COUNT; i++) {
      const { key } = dateAt(i);
      const r = generateRoom(key, 2, ALL_THEMES, { kinds: ['deduce', 'lantern', 'key'] });
      if (r.steps.some((s) => s.kind === 'lantern' && s.reverse)) return structuredClone(r);
    }
    return null;
  })();
  if (!revRoom) fail('no reverse lantern room found');
  revRoom.steps.find((s) => s.kind === 'lantern').seq.push(0);
  if (isSolvable(revRoom)) fail('isSolvable accepted a reverse lantern of length 5');
  console.log('isSolvable rejects wrong key hides, thin key notes and long reverse lanterns');
}

const filtered = generateRoom('2026-06-02', 0, ALL_THEMES, { kinds: ['deduce', 'lantern', 'key'] });
if (!isSolvable(filtered)) fail('generateRoom with a kinds filter is not solvable');
let threw = false;
try {
  generateRoom('2026-06-02', 0, ALL_THEMES, { kinds: ['deduce', 'lantern'] });
} catch {
  threw = true;
}
if (!threw) fail('generateRoom with fewer than three enabled kinds should throw');
const a = subRng('k', 0, 'step0')();
if (a !== subRng('k', 0, 'step0')() || a === subRng('k', 0, 'step1')() || a === subRng('k', 1, 'step0')()) fail('subRng is not deterministic and label-sensitive');
const base = generateRoom('2026-03-04', 2, ALL_THEMES);
const mixedOrder = base.steps.findIndex((s) => s.kind === 'lantern');
const again = generateRoom('2026-03-04', 2, ALL_THEMES);
if (JSON.stringify(base.steps[mixedOrder]) !== JSON.stringify(again.steps[mixedOrder])) fail('sub-rng streams are not independent');
const broken = structuredClone(base);
const deduceStep = broken.steps.find((s) => s.kind === 'deduce');
deduceStep.stmts.pop();
if (isSolvable(broken)) fail('isSolvable accepted a deduce step with a missing statement');
const dup = structuredClone(base);
const dd = dup.steps.find((s) => s.kind === 'deduce');
dd.stmts[2] = { ...dd.stmts[0] };
if (isSolvable(dup)) fail('isSolvable accepted a deduce step with a redundant statement');
console.log('sub-rng, kind filter and isSolvable negative cases ok');

const withKinds = (from, kinds) => {
  for (let i = from; i < from + 200; i++) {
    const room = generateRoom(dateAt(i % DATE_COUNT).key, 2, ALL_THEMES, { kinds });
    if (kinds.every((k) => room.steps.some((s) => s.kind === k))) return room;
  }
  return null;
};
const nbBase = withKinds(0, ['deduce', 'lantern', 'key']);
const nbOther = withKinds(300, ['deduce', 'lantern', 'key']);
const nbKey = nbBase.steps.find((s) => s.kind === 'key') ?? nbOther.steps.find((s) => s.kind === 'key');
const nbLantern = nbBase.steps.find((s) => s.kind === 'lantern') ?? nbOther.steps.find((s) => s.kind === 'lantern');
const dedA = structuredClone(nbBase.steps.find((s) => s.kind === 'deduce'));
const dedB = structuredClone(nbOther.steps.find((s) => s.kind === 'deduce'));
if (!nbKey || !nbLantern || !dedA || !dedB) fail('could not assemble fake two-clue room');
const fakeTheme = THEMES.kitchen;
const fake = {
  v: 2,
  theme: 'kitchen',
  difficulty: 2,
  steps: [dedA, nbKey, dedB],
  clueMap: { clue1: [{ step: 0, stmt: 2 }, { step: 2, stmt: 0 }], clue2: [{ step: 0, stmt: 0 }, { step: 2, stmt: 1 }], clue3: [{ step: 0, stmt: 1 }, { step: 2, stmt: 2 }] },
};
for (const id of ['clue1', 'clue2', 'clue3']) {
  const lines = propLines(fake, id, fakeTheme);
  if (lines.length !== 2 || !lines.every((l) => l.startsWith(`${KINDS.deduce.icon} `))) fail(`two-clue prop ${id} lines wrong: ${JSON.stringify(lines)}`);
  const text = propText(fake, id, fakeTheme);
  if (!lines.every((l) => text.includes(l))) fail(`two-clue prop ${id} text misses a line`);
}
const nbState = (over = {}) => ({ step: 0, found: new Set(), notes: {}, noteSeen: false, boardSeen: false, hasKey: false, ...over });
let rows = notebookRows(fake, nbState(), fakeTheme);
if (rows.length !== 3 || rows.map((r) => r.kind).join() !== 'deduce,key,deduce') fail('notebook rows should follow door order');
if (!rows[0].current || rows[1].current || new Set(rows.map((r) => r.color)).size !== 3) fail('notebook current flag or colours wrong');
if (!rows.every((r) => r.slots.every((sl) => sl.text === '?' && !sl.found))) fail('notebook should start with ? slots');
rows = notebookRows(fake, nbState({ notes: { 0: [2], 2: [0, 2] }, noteSeen: true }), fakeTheme);
if (rows[0].slots[2].text !== renderStatement(dedA, 2, fakeTheme) || rows[0].slots[0].text !== '?') fail('notebook row 0 slots wrong');
if (rows[2].slots.filter((sl) => sl.found).length !== 2) fail('notebook row 2 found count wrong');
if (rows[1].slots[0].text === '?' || !rows[1].slots[0].found) fail('key row should show the note once seen');
const tgt = (over) => nextTarget(fake, nbState(over));
if (tgt({}) !== 'clue1') fail(`nextTarget deduce should be clue1, got ${tgt({})}`);
if (tgt({ found: new Set(['clue1']) }) !== 'clue2') fail('nextTarget should move to the next unfound clue');
if (tgt({ found: new Set(['clue1', 'clue2', 'clue3']) }) !== 'door') fail('nextTarget should be door when all clues found');
if (tgt({ step: 1 }) !== 'note' || tgt({ step: 1, noteSeen: true }) !== nbKey.hide || tgt({ step: 1, noteSeen: true, hasKey: true }) !== 'door') fail('nextTarget key chain wrong');
if (tgt({ step: 2 }) !== 'clue1' || tgt({ step: 2, found: new Set(['clue1']) }) !== 'clue2') fail('nextTarget second deduce wrong');
const lanternRoom = { ...fake, steps: [nbLantern, nbKey, dedA], clueMap: { clue1: [{ step: 2, stmt: 0 }], clue2: [{ step: 2, stmt: 1 }], clue3: [{ step: 2, stmt: 2 }] } };
if (nextTarget(lanternRoom, nbState()) !== 'board' || nextTarget(lanternRoom, nbState({ boardSeen: true })) !== 'door') fail('nextTarget lantern wrong');
const lrows = notebookRows(lanternRoom, nbState({ boardSeen: true }), fakeTheme);
if (lrows[0].slots.length !== 1 || !lrows[0].slots[0].found) fail('lantern notebook row wrong');
const selfRoom = { ...fake, steps: [{ kind: 'switch' }, dedA, nbKey] };
KINDS.switch.fed = 'self';
if (nextTarget(selfRoom, nbState()) !== 'door' || notebookRows(selfRoom, nbState(), fakeTheme).some((r) => r.kind === 'switch')) fail('self-fed step should target the door and have no row');
console.log('two clue-fed room: prop lines, notebook rows and nextTarget ok');


const addDaysEarly = (n) => {
  const d = new Date(Date.UTC(2026, 0, 1 + n));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
};
const THEME_FILES = ['kitchen', 'lab', 'pantry', 'pirate'];
const registered = {};
for (const key of THEME_FILES) {
  const mod = await import(`../src/themes/${key}.js`);
  registered[key] = mod[`${key}Theme`];
  const errors = validateTheme(registered[key], key);
  if (errors.length) fail(`theme contract violated\n${errors.join('\n')}`);
}
console.log(`themes valid: ${THEME_FILES.length}`);

const { THEME_MODULES, READY_THEME_IDS } = await import('../src/themes/index.js');
for (const key of THEME_FILES) {
  if (typeof THEME_MODULES[key].ready !== 'boolean') fail(`theme ${key} ready flag must be a boolean`);
  if (THEME_MODULES[key].ready !== true) fail(`theme ${key} should be ready`);
}
const officeMod = await import('../src/themes/office.js');
const officeErrors = validateTheme(officeMod.officeTheme, 'office');
if (officeErrors.length) fail(`theme contract violated\n${officeErrors.join('\n')}`);
if (officeMod.officeTheme.ready !== true) fail('theme office should be ready');
const spaceMod = await import('../src/themes/space.js');
const spaceErrors = validateTheme(spaceMod.spaceTheme, 'space');
if (spaceErrors.length) fail(`theme contract violated\n${spaceErrors.join('\n')}`);
if (spaceMod.spaceTheme.ready !== true) fail('theme space should be ready');
if (THEME_MODULES.space !== spaceMod.spaceTheme) fail('space theme must be registered in THEME_MODULES');
const libraryMod = await import('../src/themes/library.js');
const libraryErrors = validateTheme(libraryMod.libraryTheme, 'library');
if (libraryErrors.length) fail(`theme contract violated\n${libraryErrors.join('\n')}`);
if (libraryMod.libraryTheme.ready !== true) fail('theme library should be ready');
if (THEME_MODULES.library !== libraryMod.libraryTheme) fail('library theme must be registered in THEME_MODULES');
const candyMod = await import('../src/themes/candy.js');
const candyErrors = validateTheme(candyMod.candyTheme, 'candy');
if (candyErrors.length) fail(`theme contract violated\n${candyErrors.join('\n')}`);
if (candyMod.candyTheme.ready !== true) fail('theme candy should be ready');
if (THEME_MODULES.candy !== candyMod.candyTheme) fail('candy theme must be registered in THEME_MODULES');
const treehouseMod = await import('../src/themes/treehouse.js');
const treehouseErrors = validateTheme(treehouseMod.treehouseTheme, 'treehouse');
if (treehouseErrors.length) fail(`theme contract violated\n${treehouseErrors.join('\n')}`);
if (treehouseMod.treehouseTheme.ready !== true) fail('theme treehouse should be ready');
if (THEME_MODULES.treehouse !== treehouseMod.treehouseTheme) fail('treehouse theme must be registered in THEME_MODULES');
const expectedReady = ['kitchen', 'lab', 'pantry', 'pirate', 'office', 'space', 'library', 'candy', 'treehouse'];
if (JSON.stringify([...READY_THEME_IDS].sort()) !== JSON.stringify([...expectedReady].sort())) fail(`READY_THEME_IDS must be ${expectedReady.join(', ')}, got ${READY_THEME_IDS.join(', ')}`);
const yearReady = Array.from({ length: 365 }, (_, i) => themeForDate(addDaysEarly(i), READY_THEME_IDS));
for (const id of READY_THEME_IDS) if (!yearReady.includes(id)) fail(`theme ${id} never appears in a year of the rotation`);
for (let i = 1; i < yearReady.length; i++) if (yearReady[i] === yearReady[i - 1]) fail(`ready rotation repeats a theme on day ${i}`);
console.log(`ready rotation: ${READY_THEME_IDS.length} themes all appear in a year, no repeats`);

const addDays = (n) => {
  const d = new Date(Date.UTC(2026, 0, 1 + n));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
};
const allIds = ['kitchen', 'lab', 'pantry', 'pirate', 'garage', 'attic', 'library', 'garden', 'arcade', 'beach', 'castle'];
for (const k of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]) {
  const ids = allIds.slice(0, k);
  const seq = Array.from({ length: 366 }, (_, i) => themeForDate(addDays(i), ids));
  const again = Array.from({ length: 366 }, (_, i) => themeForDate(addDays(i), ids.slice().reverse()));
  if (JSON.stringify(seq) !== JSON.stringify(again)) fail(`theme pick depends on id order for ${k} themes`);
  const counts = Object.fromEntries(ids.map((id) => [id, 0]));
  for (const t of seq) {
    if (!(t in counts)) fail(`picked unknown theme ${t}`);
    counts[t]++;
  }
  const expected = 366 / k;
  for (const id of ids) {
    if (counts[id] < Math.floor(expected) - 1 || counts[id] > Math.ceil(expected) + 1) fail(`uneven spread for ${k} themes: ${id} ${counts[id]} vs ${expected.toFixed(2)}`);
  }
  if (k > 1) {
    for (let i = 1; i < seq.length; i++) {
      if (seq[i] === seq[i - 1]) fail(`theme repeats on consecutive days ${addDays(i - 1)} and ${addDays(i)} with ${k} themes`);
    }
  }
}
if (dayNumber('2026-01-02') - dayNumber('2026-01-01') !== 1) fail('dayNumber not consecutive');
console.log('theme picker: 366 days x 1-11 themes even, no repeats, deterministic');

const near = (a, b) => Math.abs(a - b) < 1e-9;
const todayLayout = (w, h) => {
  const aspect = w / h;
  const scale = Math.min(2.1, Math.max(1, 1.2 / aspect));
  return { position: [7 * scale, 5.8 * (0.85 + 0.15 * scale), 9 * scale], target: [0, 1.7, 0], fov: aspect < 1 ? 55 : 45 };
};
for (const key of THEME_FILES) {
  for (const [w, h] of [[1440, 900], [1920, 1080], [1100, 1000], [844, 390], [390, 844], [360, 800], [768, 1024], [320, 900]]) {
    const got = layoutCamera(registered[key], w, h);
    const want = todayLayout(w, h);
    const ok = near(got.fov, want.fov) && got.position.every((v, i) => near(v, want.position[i])) && got.target.every((v, i) => near(v, want.target[i]));
    if (!ok) fail(`layoutCamera differs from legacy framing for ${key} at ${w}x${h}`);
  }
}
const probe = { camera: { landscape: { position: [1, 2, 3], target: [0, 0, 0], fov: 40 }, portrait: { position: [4, 5, 6], target: [1, 1, 1], fov: 70 }, fit: { ref: 1, min: 1, max: 1 } } };
const wide = layoutCamera(probe, 200, 100);
if (wide.fov !== 40 || wide.position.join() !== '1,2,3') fail('layoutCamera landscape profile not used for wide screens');
const tall = layoutCamera(probe, 100, 200);
if (tall.fov !== 70 || tall.position.join() !== '4,5,6' || tall.target.join() !== '1,1,1') fail('layoutCamera portrait profile not used for tall screens');
const bad = { ...registered.kitchen, camera: structuredClone(registered.kitchen.camera), lighting: structuredClone(registered.kitchen.lighting) };
delete bad.camera.portrait;
delete bad.lighting.hemi;
if (validateTheme(bad, 'bad').length < 2) fail('validateTheme accepted missing camera or lighting');
console.log('layoutCamera matches legacy framing: 4 themes x 8 viewports');

const MUSIC = Object.fromEntries(THEME_FILES.map((k) => [k, registered[k].music]));
const melodies = computeMelodies({ buildMelody, MUSIC, mulberry32, xmur3 });
const goldenMelodies = golden('melodies.json');
for (const theme of Object.keys(goldenMelodies)) {
  for (const date of Object.keys(goldenMelodies[theme])) {
    if (JSON.stringify(melodies[theme]?.[date]) !== JSON.stringify(goldenMelodies[theme][date])) {
      fail(`melody differs for ${theme} ${date}`);
    }
  }
}
if (JSON.stringify(Object.keys(melodies)) !== JSON.stringify(Object.keys(goldenMelodies))) fail('melody themes differ');
console.log(`melodies match golden: ${Object.keys(goldenMelodies).length} themes x 20 dates`);

const officeCfg = officeMod.officeTheme.music;
const officeMel = (date) => buildMelody(officeCfg, mulberry32(xmur3(`${date}#music`)()));
const officeA = officeMel('2026-03-01');
if (JSON.stringify(officeA) !== JSON.stringify(officeMel('2026-03-01'))) fail('office melody is not deterministic');
if (JSON.stringify(officeA) === JSON.stringify(officeMel('2026-03-02'))) fail('office melody does not vary by date');
if (officeA.length !== officeCfg.prog.length * 2 * officeCfg.spb || officeA.filter((n) => n !== null).length < 8) fail('office melody is malformed');
console.log('office melody: deterministic, varies by date');
const spaceCfg = spaceMod.spaceTheme.music;
const spaceMel = (date) => buildMelody(spaceCfg, mulberry32(xmur3(`${date}#music`)()));
const spaceA = spaceMel('2026-03-01');
if (JSON.stringify(spaceA) !== JSON.stringify(spaceMel('2026-03-01'))) fail('space melody is not deterministic');
if (JSON.stringify(spaceA) === JSON.stringify(spaceMel('2026-03-02'))) fail('space melody does not vary by date');
if (spaceA.length !== spaceCfg.prog.length * 2 * spaceCfg.spb || spaceA.filter((n) => n !== null).length < 8) fail('space melody is malformed');
console.log('space melody: deterministic, varies by date');
const libraryCfg = libraryMod.libraryTheme.music;
const libraryMel = (date) => buildMelody(libraryCfg, mulberry32(xmur3(`${date}#music`)()));
const libraryA = libraryMel('2026-03-01');
if (JSON.stringify(libraryA) !== JSON.stringify(libraryMel('2026-03-01'))) fail('library melody is not deterministic');
if (JSON.stringify(libraryA) === JSON.stringify(libraryMel('2026-03-02'))) fail('library melody does not vary by date');
if (libraryA.length !== libraryCfg.prog.length * 2 * libraryCfg.spb || libraryA.filter((n) => n !== null).length < 8) fail('library melody is malformed');
console.log('library melody: deterministic, varies by date');
const candyCfg = candyMod.candyTheme.music;
const candyMel = (date) => buildMelody(candyCfg, mulberry32(xmur3(`${date}#music`)()));
const candyA = candyMel('2026-03-01');
if (JSON.stringify(candyA) !== JSON.stringify(candyMel('2026-03-01'))) fail('candy melody is not deterministic');
if (JSON.stringify(candyA) === JSON.stringify(candyMel('2026-03-02'))) fail('candy melody does not vary by date');
if (candyA.length !== candyCfg.prog.length * 2 * candyCfg.spb || candyA.filter((n) => n !== null).length < 8) fail('candy melody is malformed');
console.log('candy melody: deterministic, varies by date');
const treehouseCfg = treehouseMod.treehouseTheme.music;
const treehouseMel = (date) => buildMelody(treehouseCfg, mulberry32(xmur3(`${date}#music`)()));
const treehouseA = treehouseMel('2026-03-01');
if (JSON.stringify(treehouseA) !== JSON.stringify(treehouseMel('2026-03-01'))) fail('treehouse melody is not deterministic');
if (JSON.stringify(treehouseA) === JSON.stringify(treehouseMel('2026-03-02'))) fail('treehouse melody does not vary by date');
if (treehouseA.length !== treehouseCfg.prog.length * 2 * treehouseCfg.spb || treehouseA.filter((n) => n !== null).length < 8) fail('treehouse melody is malformed');
console.log('treehouse melody: deterministic, varies by date');

const walkMod = await import('../src/rat/walk.js');
const emoteMod = await import('../src/rat/emote.js');
const nearE = (a, b, e = 1e-6) => Math.abs(a - b) < e;
{
  const B = { minX: -3, maxX: 3, minZ: -2, maxZ: 3 };
  const sp = walkMod.standPoint({ x: 0, z: -1 }, { x: 0, z: 2 }, undefined, B);
  if (!nearE(sp.x, 0) || !nearE(sp.z, -1 + 1.4)) fail(`standPoint default pull wrong ${JSON.stringify(sp)}`);
  const sr = walkMod.standPoint({ x: 0, z: -1 }, { x: 0, z: 2 }, 1.5, B);
  if (!nearE(sr.z, -1 + 2.4)) fail('standPoint ignores radius');
  const sc = walkMod.standPoint({ x: 2.9, z: -1.9 }, { x: 8, z: -9 }, 0.5, B);
  if (sc.x > B.maxX || sc.z < B.minZ || sc.x < B.minX || sc.z > B.maxZ) fail('standPoint not clamped');
  const same = walkMod.standPoint({ x: 1, z: 1 }, { x: 1, z: 1 }, 0.5, B);
  if (!nearE(same.x, 1) || !nearE(same.z, 1 + 1.4)) fail('standPoint with rat on target should pull toward +z');
  const blocked = [[-0.5, 0.5, 0.2, 0.8]];
  const sb = walkMod.standPoint({ x: 0, z: -1 }, { x: 0, z: 2 }, 0.5, B, blocked);
  if (sb.x >= -0.5 && sb.x <= 0.5 && sb.z >= 0.2 && sb.z <= 0.8) fail('standPoint left inside blocked rect');
  const bb = walkMod.walkBounds(null, [{ x: -1, z: 0 }, { x: 2, z: 3 }]);
  if (!nearE(bb.minX, -1.8) || !nearE(bb.maxX, 2.8) || !nearE(bb.minZ, -0.8) || !nearE(bb.maxZ, 3.8)) fail('walkBounds fallback box wrong');
  const wr = walkMod.walkBounds({ minX: -1, maxX: 1, minZ: -1, maxZ: 1 }, [{ x: 9, z: 9 }]);
  if (wr.maxX !== 1 || wr.minZ !== -1) fail('walkBounds ignores layout.walk');
  const ds = walkMod.doorStandPoint({ x: 2.4, z: -3.86 }, { minX: -3, maxX: 3, minZ: -2.6, maxZ: 3 });
  if (!nearE(ds.x, 2.4) || !nearE(ds.z, -2.6)) fail('doorStandPoint should clamp 1.2 in front of the door to the walk rect');
  const ds2 = walkMod.doorStandPoint({ x: 2.4, z: -3.86 }, { minX: -3, maxX: 3, minZ: -4, maxZ: 3 });
  if (!nearE(ds2.z, -3.86 + 1.2)) fail('doorStandPoint should stand 1.2 in front of the door');
  if (walkMod.walkDuration(0.5) !== 0.25 || !nearE(walkMod.walkDuration(3.3), 0.6) || walkMod.walkDuration(20) !== 1) fail('walkDuration clamp wrong');
  const w = walkMod.createWalk();
  let arrivedAt = null;
  walkMod.startWalk(w, { x: 0, z: 0 }, { x: 3.3, z: 0 }, { onArrive: () => (arrivedAt = 'x') });
  let r = walkMod.stepWalk(w, 0.3);
  if (!r.moving || !nearE(r.x, 1.65, 1e-3) || !nearE(r.yaw, Math.PI / 2)) fail(`walk progression wrong ${JSON.stringify(r)}`);
  walkMod.startWalk(w, { x: r.x, z: r.z }, { x: r.x, z: 2 }, { onArrive: () => (arrivedAt = 'retarget') });
  if (!nearE(w.fromX, 1.65, 1e-3) || !nearE(w.toX, 1.65, 1e-3) || w.t !== 0) fail('retarget must restart from the current position');
  r = walkMod.stepWalk(w, 0.1);
  if (!r.moving || arrivedAt) fail('retarget fired the old arrival or ended too early');
  r = walkMod.stepWalk(w, 2);
  if (!r.done || r.cb == null || !nearE(r.z, 2)) fail('walk should finish at the target with a callback');
  r.cb();
  if (arrivedAt !== 'retarget') fail('only the latest onArrive may fire');
  if (w.active || walkMod.stepWalk(w, 1).done) fail('walk must not fire twice');
  walkMod.startWalk(w, { x: 0, z: 0 }, { x: 3, z: 3 }, { reduce: true, onArrive: () => {} });
  r = walkMod.stepWalk(w, 0);
  if (!r.done || !nearE(r.x, 3) || !nearE(r.z, 3) || r.moving) fail('reduced motion must snap to the stand point');
  walkMod.startWalk(w, { x: 0, z: 0 }, { x: 3, z: 3 }, { onArrive: () => {} });
  walkMod.cancelWalk(w);
  if (w.active || w.onArrive || walkMod.stepWalk(w, 5).done) fail('cancelWalk must drop the arrival');
  walkMod.startWalk(w, { x: 0, z: 0 }, { x: 0, z: 0 }, {});
  if (!walkMod.stepWalk(w, 0.01).done) fail('zero-length walk should arrive immediately');
  w.hopPhase = Math.PI / 2;
  if (!nearE(walkMod.hopHeight(w), 0.12)) fail('hop bob height wrong');
  console.log('walk helpers: stand point, clamp, blocked, duration, progression, retarget, reduced motion, cancel');
}
{
  const f0 = emoteMod.emoteFrame('success', 0.17, false);
  if (!f0.active || f0.icon !== '✨' || f0.hop <= 0 || f0.shake !== 0) fail('success emote frame wrong');
  const f1 = emoteMod.emoteFrame('fail', 0.1, false);
  if (!f1.active || f1.icon !== '❓' || Math.abs(f1.shake) <= 0 || Math.abs(f1.shake) > 0.3 + 1e-9 || f1.hop !== 0) fail('fail emote frame wrong');
  if (emoteMod.emoteFrame('fail', 0.4, false).shake !== 0) fail('head shake must end after 0.3 s');
  if (!emoteMod.emoteFrame('fail', 1.0999, false).active || emoteMod.emoteFrame('fail', 1.1, false).active) fail('emote lasts 1.1 s');
  const rm = emoteMod.emoteFrame('success', 0.2, true);
  if (!rm.active || rm.hop !== 0 || rm.shake !== 0 || rm.rise !== 0 || rm.alpha !== 1) fail('reduced motion emote must be a static icon');
  if (emoteMod.emoteFrame('shrug', 0.2, false).active) fail('unknown emote kind must be inactive');
  const px = emoteMod.updateEmote(0.1, true, 0, 0, 0);
  if (px.hop !== 0 || px.shake !== 0) fail('updateEmote without an emote must be idle');
  console.log('emote timeline: success hop, fail shake, 1.1 s, reduced motion static');
}
{
  const { walk: _w, ...rest } = THEME_MODULES.kitchen.layout;
  void _w;
  const good = validateTheme(THEME_MODULES.kitchen, 'kitchen');
  if (good.length) fail(`kitchen should validate: ${good.join('; ')}`);
  const withWalk = (walk) => ({ ...THEME_MODULES.kitchen, layout: { ...THEME_MODULES.kitchen.layout, walk } });
  const bad = [
    [{ minX: 1, maxX: -1, minZ: 0, maxZ: 1 }, 'minX >= maxX'],
    [{ minX: -1, maxX: 1, minZ: 2, maxZ: 1 }, 'minZ >= maxZ'],
    [{ minX: -1, maxX: 1, minZ: 0 }, 'missing maxZ'],
    [{ minX: -1, maxX: 1, minZ: 0, maxZ: 1 }, 'ratStart outside'],
    [{ minX: -9, maxX: 9, minZ: -9, maxZ: 9, blocked: [[1, 0, 0, 1]] }, 'bad blocked'],
    [{ minX: -9, maxX: 9, minZ: -9, maxZ: 9, stand: { nope: [0, 0] } }, 'bad stand id'],
    [{ minX: -9, maxX: 9, minZ: -9, maxZ: 9, stand: { clue1: [99, 0] } }, 'stand outside'],
  ];
  for (const [walk, label] of bad) if (!validateTheme(withWalk(walk), 'bad').length) fail(`validateTheme accepted layout.walk with ${label}`);
  if (validateTheme(withWalk(undefined), 'ok').length) fail('layout.walk must stay optional');
  if (validateTheme(withWalk({ minX: -9, maxX: 9, minZ: -9, maxZ: 9, blocked: [[0, 1, 0, 1]], stand: { clue1: [0, 0] } }), 'ok').length) fail('valid layout.walk rejected');
  const slotIds = ['clue1', 'clue2', 'clue3', 'hideA', 'hideB', 'hideC', 'note', 'board', 'door'];
  let blockedStands = 0;
  let standChecks = 0;
  for (const id of Object.keys(THEME_MODULES)) {
    const L = THEME_MODULES[id].layout;
    if (!L.walk) fail(`${id} needs layout.walk`);
    const bounds = walkMod.walkBounds(L.walk, []);
    for (const slot of slotIds) {
      const pos = L[slot].position;
      const target = { x: pos[0], z: pos[2] };
      const from = { x: L.ratStart.position[0], z: L.ratStart.position[2] };
      const p = slot === 'door' ? walkMod.doorStandPoint(target, bounds, undefined, L.walk.blocked) : walkMod.standPoint(target, from, undefined, bounds, L.walk.blocked);
      if (p.x < bounds.minX - 1e-9 || p.x > bounds.maxX + 1e-9 || p.z < bounds.minZ - 1e-9 || p.z > bounds.maxZ + 1e-9) fail(`${id} ${slot} stand point outside walk rect`);
      standChecks++;
      if (walkMod.inBlocked(p, L.walk.blocked)) blockedStands++;
    }
  }
  console.log(`layout.walk: ${Object.keys(THEME_MODULES).length} themes validated, stand points inside the floor rectangle (${blockedStands} of ${standChecks} left inside a prop)`);
}
{
  const ids = new Set(['clue1', 'clue2', 'clue3', 'note', 'board', 'door', 'hideA', 'hideB', 'hideC']);
  let walks = 0;
  for (let i = 0; i < DATE_COUNT; i++) {
    const { key, day } = dateAt(i);
    const room = generateRoom(key, difficultyFor(day), ALL_THEMES);
    const st = { step: 0, found: new Set(), notes: {}, noteSeen: false, boardSeen: false, hasKey: false };
    for (let idx = 0; idx < 3; idx++) {
      st.step = idx;
      const step = room.steps[idx];
      const kind = KINDS[step.kind];
      const seen = [];
      for (let n = 0; n < 8; n++) {
        const t = nextTarget(room, st);
        if (!ids.has(t)) fail(`nextTarget returned ${t} on ${key}`);
        seen.push(t);
        if (t === 'door') break;
        if (seen.indexOf(t) !== seen.length - 1) fail(`nextTarget repeated ${t} on ${key} step ${idx}`);
        if (t.startsWith('clue')) {
          if (kind.fed !== 'clue' || !room.clueMap[t].some((e) => e.step === idx)) fail(`nextTarget pointed at clue ${t} with nothing for step ${idx} on ${key}`);
          st.found.add(t);
        } else if (t === 'note') st.noteSeen = true;
        else if (t === 'board') st.boardSeen = true;
        else st.hasKey = true;
      }
      if (seen[seen.length - 1] !== 'door') fail(`nextTarget never reached the door on ${key} step ${idx}`);
      if (kind.fed === 'clue') {
        const needed = Object.keys(room.clueMap).filter((id) => room.clueMap[id].some((e) => e.step === idx));
        if (!needed.every((id) => st.found.has(id))) fail(`door hinted before all clue props for step ${idx} on ${key}`);
      } else if (kind.fed === 'note') {
        if (seen.join() !== `note,${step.hide},door`) fail(`key hint order wrong on ${key}: ${seen.join()}`);
      } else if (kind.fed === 'board') {
        if (seen.join() !== 'board,door') fail(`lantern hint order wrong on ${key}: ${seen.join()}`);
      } else if (seen.join() !== 'door') fail(`self-fed step should hint the door on ${key}`);
      st.hasKey = false;
      walks++;
    }
  }
  console.log(`hints: nextTarget walks every step of ${DATE_COUNT} rooms (${walks} steps) prop by prop to the door`);
}

{
  const m = await import('../src/core/markers.js');
  const ok = (c, msg) => c || fail(msg);
  const mem = {};
  const store = { get: (k) => mem[k] ?? null, set: (k, v) => (mem[k] = v) };
  ok(m.MARKER_KEY === 'drr-markers', 'settings key');
  ok(m.loadMarkerMode(store) === 'subtle', 'default mode is subtle');
  store.set('drr-markers', 'junk');
  ok(m.loadMarkerMode(store) === 'subtle', 'junk falls back to subtle');
  for (const mode of ['always', 'contrast', 'subtle']) {
    m.saveMarkerMode(store, mode);
    ok(mem['drr-markers'] === mode && m.loadMarkerMode(store) === mode, `mode ${mode} round trips`);
  }
  ok(m.saveMarkerMode(store, 'nope') === 'subtle' && mem['drr-markers'] === 'subtle', 'saving junk stores subtle');
  ok(m.nextMode('subtle') === 'always' && m.nextMode('always') === 'contrast' && m.nextMode('contrast') === 'subtle' && m.nextMode('x') === 'always', 'mode cycle');
  ok(m.elasticLevel(0) === 0 && m.elasticLevel(29.9) === 0 && m.elasticLevel(30) === 0, 'no elastic before 30 s');
  ok(m.elasticLevel(m.IDLE_NUDGE_AT + m.IDLE_NUDGE_RAMP) === 1 && m.elasticLevel(200) === 1, 'elastic saturates at 1');
  ok(m.elasticLevel(34) > 0 && m.elasticLevel(34) < m.elasticLevel(40), 'elastic ramps up');
  for (let t = 0; t < 20; t += 0.37) {
    const a0 = m.glowAlpha(t, 1.3, 0);
    ok(a0 >= m.GLOW_LOW - 1e-9 && a0 <= m.GLOW_HIGH + 1e-9, `glow alpha ${a0} out of range`);
    ok(m.glowAlpha(t, 1.3, 1) > a0 - 1e-9, 'elastic glow is not weaker');
  }
  ok(Math.abs(m.glowAlpha(0, 0, 0) - m.GLOW_LOW) < 1e-9 && Math.abs(m.glowAlpha(m.GLOW_PERIOD / 2, 0, 0) - m.GLOW_HIGH) < 1e-9, 'glow breathes between low and high');
  ok(Math.abs(m.glowAlpha(0, 0, 0) - m.glowAlpha(m.GLOW_PERIOD, 0, 0)) < 1e-9, 'glow period is 4.6 s');
  ok(m.glowAlpha(1, 0, 0, true) === m.glowAlpha(3, 2, 0, true) && m.glowAlpha(1, 0, 0, true) === m.GLOW_STATIC, 'reduced motion glow is static');
  ok(m.glowAlpha(1, 0, 1, true) > m.GLOW_STATIC, 'reduced motion glow still nudges');
  ok(m.GLOW_HIGH * (1 + m.GLOW_ELASTIC_GAIN) < 0.8, 'elastic glow stays gentle');
  ok(m.nextTwinkleGap(0, 0) === 8 && m.nextTwinkleGap(0, 1) === 12, 'twinkle gap 8 to 12 s');
  ok(m.nextTwinkleGap(1, 0.5) < m.nextTwinkleGap(0, 0.5) && m.nextTwinkleGap(1, 0) >= 4.8 - 1e-9, 'elastic twinkles come sooner');
  ok(m.twinkleAlpha(-1) === 0 && m.twinkleAlpha(0) === 0 && m.twinkleAlpha(m.TWINKLE_SECONDS) === 0 && m.twinkleAlpha(m.TWINKLE_SECONDS / 2) === 1, 'twinkle fades in and out over 1.2 s');
  {
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const tw = m.createTwinkle(rnd(), rnd(), 0);
    let starts = 0;
    let lit = 0;
    let gapMin = Infinity;
    let gapMax = 0;
    let lastStart = null;
    for (let t = 0; t < 600; t += 0.05) {
      const before = tw.t;
      const a = m.stepTwinkle(tw, 0.05, 0, rnd);
      if (tw.t < before) {
        starts++;
        if (lastStart !== null) {
          gapMin = Math.min(gapMin, t - lastStart);
          gapMax = Math.max(gapMax, t - lastStart);
        }
        lastStart = t;
        ok(tw.corner >= 0 && tw.corner < 4, 'twinkle corner index');
      }
      if (a > 0) lit++;
    }
    ok(starts >= 45 && starts <= 75, `twinkle count ${starts} per 10 minutes`);
    ok(gapMin >= 7.9 && gapMax <= 12.1, `twinkle gaps ${gapMin} to ${gapMax} outside 8 to 12 s`);
    ok(lit * 0.05 / 600 < 0.2, 'a prop twinkles less than 20 percent of the time');
  }
  ok(m.revealAlpha(-1) === 0 && m.revealAlpha(m.REVEAL_SECONDS) === 0 && m.revealAlpha(1.5) === 1, 'reveal alpha shape');
  ok(m.revealAlpha(0.05) > 0 && m.revealAlpha(0.05) < 1 && m.revealAlpha(2.9) > 0 && m.revealAlpha(2.9) < 1, 'reveal fades in and out');
  ok(m.revealAlpha(0.05, true) === 1 && m.revealAlpha(2.95, true) === 1 && m.revealAlpha(3, true) === 0, 'reduced motion reveal is a step');
  {
    const fx = m.createFx();
    ok(fx.mode === 'subtle' && m.fxLayerAlpha(fx) === 0, 'fresh state shows no layer');
    ok(m.fxStep(fx, 29, true) === false && m.fxElastic(fx) === 0, 'quiet before 30 s');
    m.fxStep(fx, 10, true);
    ok(m.fxElastic(fx) > 0, 'nudge after 30 s');
    ok(m.fxStep(fx, 30, false) === false && fx.idle === 39, 'time does not count while blocked');
    let autos = 0;
    for (let i = 0; i < 60; i++) autos += m.fxStep(fx, 1, true) ? 1 : 0;
    ok(autos === 1 && fx.autoFired, 'auto reveal fires exactly once at 75 s');
    ok(fx.reveal >= 0 || fx.idle > 75, 'auto reveal started');
    m.fxPoke(fx);
    ok(fx.idle === 0 && !fx.autoFired && m.fxElastic(fx) === 0, 'a tap resets the idle timer and re-arms the auto reveal');
    m.fxReveal(fx);
    ok(m.fxLayerAlpha(fx, true) === 1, 'manual reveal shows the layer');
    m.fxStep(fx, 2.9, false);
    ok(fx.reveal >= 0, 'reveal still running at 2.9 s');
    m.fxStep(fx, 0.2, false);
    ok(fx.reveal === -1 && m.fxLayerAlpha(fx) === 0, 'reveal ends after 3 s');
    fx.mode = 'always';
    ok(m.fxLayerAlpha(fx) === 1, 'always mode keeps the layer on');
    fx.mode = 'contrast';
    ok(m.fxLayerAlpha(fx) === 1, 'high contrast keeps the layer on');
  }
  for (const [w, h] of [[10, 10], [60, 80], [300, 200], [900, 700]]) {
    const z = m.cueSizes(w, h);
    ok(z.star >= m.STAR_MIN_PX && z.star <= m.STAR_MAX_PX, `star size ${z.star}`);
    ok(z.ring >= m.RING_MIN_PX && z.ring <= m.RING_MAX_PX, `ring size ${z.ring}`);
    ok(z.glow >= m.GLOW_MIN_PX && z.glow <= m.GLOW_MAX_PX, `glow size ${z.glow}`);
    ok(z.ring >= 44, 'ring is a comfortable touch size');
  }
  ok(new Set([0, 1, 2, 3].map((i) => m.twinkleCorner(i).join())).size === 4 && m.twinkleCorner(-1).length === 2, 'four distinct twinkle corners');
  const ordered = m.orderTapList([
    { id: 'sofa', type: 'flavour' }, { id: 'door', type: 'door' }, { id: 'hideB', type: 'hide' }, { id: 'clue3', type: 'clue' },
    { id: 'board', type: 'board' }, { id: 'hideA', type: 'hide' }, { id: 'note', type: 'note' }, { id: 'clue1', type: 'clue' },
    { id: 'window', type: 'flavor' }, { id: 'clue2', type: 'clue' },
  ]).map((x) => x.id).join();
  ok(ordered === 'clue1,clue2,clue3,note,board,hideA,hideB,door,sofa,window', `tap list order wrong: ${ordered}`);
  ok(m.tapLabel({ label: 'fridge', seen: false }) === 'fridge', 'unseen label plain');
  ok(m.tapLabel({ label: 'fridge', seen: true }) === 'fridge, checked', 'seen label says checked');
  console.log('markers: settings, glow and twinkle schedule, idle nudge, reveal, sizes, list order, labels');
}

{
  const { ITEM_UI, ALL_FURS, OUTFIT_SLOTS, SLOT_TABS, visibleSlotTabs } = await import('../src/rat/outfits.js');
  const sqlDir = path.join(root, 'supabase');
  const sqlIds = new Map();
  for (const f of fs.readdirSync(sqlDir).filter((n) => n.endsWith('.sql')).sort()) {
    const text = fs.readFileSync(path.join(sqlDir, f), 'utf8');
    for (const ins of text.matchAll(/insert into public\.shop_items[^;]*?values([^;]*);/gi)) {
      for (const m of ins[1].matchAll(/\(\s*'([a-z0-9_]+)'\s*,\s*'([a-z]+)'\s*,\s*'((?:[^']|'')*)'\s*,\s*(\d+)\s*(?:,\s*(\d+)\s*)?\)/g)) {
        if (sqlIds.has(m[1])) fail(`shop item ${m[1]} is inserted twice (${f})`);
        sqlIds.set(m[1], { slot: m[2], name: m[3], price: Number(m[4]), file: f });
      }
    }
  }
  if (sqlIds.size < 40) fail(`only found ${sqlIds.size} shop items in supabase/*.sql`);
  for (const [id, it] of sqlIds) {
    if (!Object.hasOwn(ITEM_UI, id)) fail(`shop item ${id} (${it.file}) has no client renderer in ITEM_UI`);
    if (!id.startsWith(`${it.slot}_`)) fail(`shop item ${id} id does not start with its slot ${it.slot}`);
    if (!OUTFIT_SLOTS.includes(it.slot)) fail(`shop item ${id} has unknown slot ${it.slot}`);
    if (it.slot === 'fur' ? !ALL_FURS[id] : typeof ITEM_UI[id].build !== 'function') fail(`shop item ${id} renderer is incomplete`);
    if (typeof ITEM_UI[id].icon !== 'string' && it.slot !== 'fur') fail(`shop item ${id} has no emoji icon`);
    if (it.price < 0 || (it.price === 0 && id !== 'fur_lilac')) fail(`shop item ${id} has a bad price ${it.price}`);
  }
  for (const id of Object.keys(ITEM_UI)) if (!sqlIds.has(id)) fail(`client renderer ${id} has no row in supabase/*.sql`);
  const total = [...sqlIds.values()].reduce((n, i) => n + i.price, 0);
  if (total < 12000 || total > 13500) fail(`catalog total ${total} is outside 12000-13500`);
  const slotCounts = {};
  for (const it of sqlIds.values()) slotCounts[it.slot] = (slotCounts[it.slot] || 0) + 1;
  for (const sl of OUTFIT_SLOTS) if (!slotCounts[sl]) fail(`slot ${sl} has no shop items`);
  if (slotCounts.feet !== 8 || slotCounts.jewelry !== 8) fail('expected 8 feet and 8 jewelry items');
  if (SLOT_TABS.map((t) => t.id).join() !== OUTFIT_SLOTS.join()) fail('tab list and slot list differ');
  if (SLOT_TABS.some((t) => !t.label || !t.icon)) fail('a slot tab has no label or icon');
  const mk = (slot) => ({ id: `${slot}_x`, slot });
  if (visibleSlotTabs([]).length || visibleSlotTabs(undefined).length) fail('empty catalog should show no tabs');
  const oldTabs = visibleSlotTabs(['fur', 'hat', 'face', 'neck', 'back'].map(mk)).map((t) => t.id).join();
  if (oldTabs !== 'fur,hat,face,neck,back') fail(`old server tabs wrong: ${oldTabs}`);
  if (visibleSlotTabs(OUTFIT_SLOTS.map(mk)).length !== 7) fail('full catalog should show 7 tabs');
  if (visibleSlotTabs(['hat', 'jewelry'].map(mk)).map((t) => t.id).join() !== 'hat,jewelry') fail('tabs should hide empty slots and keep order');
  const mockText = fs.readFileSync(path.join(root, 'tests', 'dev', 'mock-supabase.js'), 'utf8');
  const mockIds = new Map();
  for (const m of mockText.matchAll(/^\s*\[\s*'([a-z0-9_]+)'\s*,\s*'([a-z]+)'\s*,\s*'([^']*)'\s*,\s*(\d+)\s*,\s*(\d+)\s*\],?$/gm)) mockIds.set(m[1], { slot: m[2], name: m[3], price: Number(m[4]) });
  if (mockIds.size !== sqlIds.size) fail(`mock catalog has ${mockIds.size} items but SQL has ${sqlIds.size}`);
  for (const [id, it] of sqlIds) {
    const mk = mockIds.get(id);
    if (!mk || mk.slot !== it.slot || mk.name !== it.name || mk.price !== it.price) fail(`mock catalog differs from SQL for ${id}`);
  }
  console.log(`closet: ${sqlIds.size} shop items in SQL all have renderers and vice versa, catalog total ${total} coins`);
}

console.log('all checks passed');
