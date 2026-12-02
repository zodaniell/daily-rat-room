import { SUPABASE_URL, SUPABASE_ANON_KEY } from '../config.js';
import { dateKey, parseKey, difficultyFor } from './core/seed.js';
import { storage, blankStats, statsKey, loadStats } from './core/storage.js';
import { initRegistry, interactables } from './scene/builders.js';
import { buildBase, DOOR_POS } from './scene/base.js';
import { createStage, createKeyMesh, createHintArrow, createRoomRat } from './scene/stage.js';
import { createParticles } from './scene/particles.js';
import { THEME_MODULES, READY_THEME_IDS } from './themes/index.js';
import { applyOutfit } from './rat/outfits.js';
import { ensureAudio, sfx, isMuted, setMuted } from './audio/sfx.js';
import { initMusic, startMusic, applyMute } from './audio/music.js';
import { net, initServer, connectServer, recordStart } from './net/server.js';
import { authState, initAuth, readAuthError, setMode, showLoginMessage, friendlyAuthError, enterAfterAuth, onAuthSubmit, signOut, onPasswordRecovery, toggleMode } from './net/auth.js';
import { closet, initCloset, loadClosetData, layoutPreviewCamera, refreshUserLine, openCloset, closeCloset, buyTryOn } from './ui/closet.js';
import { THEMES } from './themes/data.js';
import { state, initState } from './game/state.js';
import { initGameplay, onTap, completeStep, askHint, applyHint, pauseGame, resumeGame } from './game/gameplay.js';
import { initResult, showResult, share } from './ui/result.js';
import { initHud, initTapList, fmt, toast, showClue, hideClue, markNote, renderSteps, setInventory, toggleNotes, initMarkerSettings } from './ui/hud.js';
import { initCode, buildPad } from './puzzles/code.js';
import { initPattern, buildPatternUi } from './puzzles/pattern.js';
import { initDial, buildDialUi } from './puzzles/ui/dial.js';
import { initWire, buildWireUi } from './puzzles/ui/wire.js';
import { initSort, buildSortUi } from './puzzles/ui/sort.js';
import { initMath, buildMathUi } from './puzzles/ui/math.js';
import { initSwitch, buildSwitchUi } from './puzzles/ui/switch.js';
import { initInput } from './game/input.js';
import { createLoop, shortest } from './game/loop.js';
import { generateRoom, isSolvable } from './core/generation.js';

const $ = (id) => document.getElementById(id);
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

const override = parseKey(new URLSearchParams(location.search).get('date'));
const today = override || new Date();
const todayKey = dateKey(today);
const yesterdayKey = dateKey(new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1));
const LAUNCH = new Date(2026, 0, 1);
const roomNumber =
  Math.round((new Date(today.getFullYear(), today.getMonth(), today.getDate()) - LAUNCH) / 86400000) + 1;
const weekday = today.getDay();

const room = generateRoom(todayKey, difficultyFor(weekday), READY_THEME_IDS);
const previewTheme = override ? new URLSearchParams(location.search).get('theme') : null;
if (previewTheme && THEMES[previewTheme] && THEME_MODULES[previewTheme]) room.theme = previewTheme;
const THEME = THEMES[room.theme];
const THEME_MODULE = THEME_MODULES[room.theme];
initState(room, THEME_MODULE.layout.ratStart.rotation ?? 0);
initRegistry(THEME);
initHud({ $, room, state, THEME });
let lightMats;
let lanterns;
let doorPivot;

const STATS_KEY = statsKey(override);
const serverMode = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
const syncRuns = serverMode && !override;
if (serverMode) $('loginScreen').hidden = false;
const stats = syncRuns ? blankStats() : loadStats(STATS_KEY);
initAuth({ $, enterGame, override, todayKey });
initServer({ storage, todayKey, yesterdayKey, syncRuns, stats, loadClosetData });
const saveStats = () => {
  if (!syncRuns) storage.set(STATS_KEY, JSON.stringify(stats));
};

setMuted(storage.get('drr-muted') === '1');
initMusic({ themeMusic: THEME_MODULE.music, dateKey: todayKey, step: () => state.step });
function updateMuteIcon() {
  $('muteBtn').textContent = isMuted() ? '🔇' : '🔊';
}

const { canvas, renderer, scene, camera, orbit, camFocus, rig } = createStage({ $, THEME, themeModule: THEME_MODULE, onResize: layoutPreviewCamera });
const keyMesh = createKeyMesh(scene);
const hintArrow = createHintArrow(scene);
const particles = createParticles({ scene, reduceMotion });

let rat = null;
let ratModel = null;
let clock = null;
let frame = null;

function startPlaying() {
  ensureAudio();
  startMusic();
  sfx.click();
  $('startScreen').hidden = true;
  $('hud').hidden = false;
  $('strip').hidden = false;
  renderSteps();
  state.phase = 'playing';
  clock.getDelta();
  if (syncRuns && net.session) recordStart();
}

function init() {
  ({ lightMats, lanterns, doorPivot } = buildBase({ THEME, scene, layout: THEME_MODULE.layout, custom: THEME_MODULE.base }));
  const ambient = THEME_MODULE.build({ THEME, layout: THEME_MODULE.layout });
  const roomRat = createRoomRat(scene, THEME_MODULE.layout.ratStart);
  rat = roomRat.rat;
  ratModel = roomRat.ratModel;
  ({ frame, clock } = createLoop({ $, reduceMotion, renderer, scene, camera, orbit, rig, camFocus, hintArrow, keyMesh, doorPivot, rat, ratParts: roomRat.ratParts, particles, ambient }));
  initCloset({ $, toast, state, reduceMotion, shortest, ratModel });
  initCode({ $, room, toast, completeStep });
  initDial({ $, THEME, toast, completeStep });
  initWire({ $, THEME, toast, completeStep });
  initSort({ $, THEME, toast, completeStep });
  initMath({ $, THEME, toast, completeStep });
  initSwitch({ $, THEME, toast, completeStep });
  initPattern({ $, room, lanterns, hideClue, completeStep, words: THEME.words });
  initResult({ $, override, todayKey, roomNumber, THEME, stats, fmt, toast, hideClue });
  initGameplay({ $, room, THEME, rat, interactables, camFocus, lightMats, keyMesh, hintArrow, DOOR_POS, reduceMotion, clock, stats, saveStats, todayKey, yesterdayKey, syncRuns, dust: particles.dust, burst: particles.burst, toast, showClue, hideClue, markNote, renderSteps, setInventory, lanterns });
  initInput({ $, canvas, camera, orbit, hideClue, onTap });
  initTapList(onTap);
  initMarkerSettings({ storage });
  buildPad();
  buildPatternUi();
  buildDialUi();
  buildWireUi();
  buildSortUi();
  buildMathUi();
  buildSwitchUi();
  $('roomLabel').innerHTML = `<span class="long">Room </span>#${roomNumber}`;
  $('startRoom').textContent = `Room #${roomNumber} · ${THEME.name}`;
  $('startFlavor').textContent = THEME.flavor;
  updateMuteIcon();
  $('muteBtn').addEventListener('click', () => {
    setMuted(!isMuted());
    storage.set('drr-muted', isMuted() ? '1' : '0');
    updateMuteIcon();
    applyMute();
    if (!isMuted()) {
      ensureAudio();
      startMusic();
      sfx.click();
    }
  });
  $('playBtn').addEventListener('click', startPlaying);
  $('clueClose').addEventListener('click', hideClue);
  $('notes').addEventListener('click', toggleNotes);
  $('shareBtn').addEventListener('click', share);
  $('hintBtn').addEventListener('click', askHint);
  $('confirmYes').addEventListener('click', applyHint);
  $('confirmNo').addEventListener('click', () => ($('confirmCard').hidden = true));
  $('pauseBtn').addEventListener('click', pauseGame);
  $('resumeBtn').addEventListener('click', resumeGame);
  $('newRoomBtn').addEventListener('click', () => location.reload());
  $('authForm').addEventListener('submit', onAuthSubmit);
  $('toggleMode').addEventListener('click', toggleMode);
  $('forgotBtn').addEventListener('click', () => setMode('reset'));
  $('signOutBtn').addEventListener('click', signOut);
  $('closetBtn').addEventListener('click', () => openCloset('start'));
  $('closetBtn2').addEventListener('click', () => openCloset('result'));
  $('closetBack').addEventListener('click', closeCloset);
  $('closetBuy').addEventListener('click', buyTryOn);

  window.__drr = { room, state, todayKey, roomNumber, generateRoom, isSolvable, difficultyFor, THEMES };
  frame();
  boot();
}

function enterGame() {
  $('startStreak').textContent = stats.streak > 0 ? `🔥 ${stats.streak}-day streak` : 'Escape today to start a streak!';
  if (net.profile) {
    refreshUserLine();
    $('startUser').hidden = false;
    $('signOutBtn').hidden = false;
    $('closetBtn').hidden = !closet.available;
    applyOutfit(ratModel, closet.outfit);
  }
  const done = stats.days[todayKey];
  if (done) {
    state.phase = 'won';
    state.step = 3;
    state.finalTime = done.time;
    state.doorT = 1;
    rat.visible = false;
    lightMats.forEach((m) => {
      m.color.set(0x59e08a);
      m.emissive.set(0x35d06a);
    });
    interactables.forEach((it) => it.sparkle && (it.sparkle.visible = false));
    $('startScreen').hidden = true;
    showResult(done.time, false);
  }
}

async function boot() {
  if (!serverMode) {
    enterGame();
    return;
  }
  try {
    const authError = readAuthError();
    authState.recovering = /(^|[#&])type=recovery/.test(location.hash);
    await connectServer(onPasswordRecovery);
    const { data } = await net.sb.auth.getSession();
    net.session = data.session;
    if (authState.recovering && net.session) {
      setMode('newpass');
      return;
    }
    if (!net.session) {
      setMode('signin', authError ? friendlyAuthError(authError) : undefined, authError ? 'err' : undefined);
      return;
    }
    await enterAfterAuth();
  } catch (e) {
    showLoginMessage('Could not reach the server. Check your connection and refresh to try again.', 'err');
  }
}

init();
