import * as THREE from 'three';
import { createWalk } from '../rat/walk.js';

export const HINT_PENALTY = 30;

let currentRoom = null;

export function initState(room, ratYaw = 0) {
  currentRoom = room;
  state.ratYaw = ratYaw;
}

export const state = {
  phase: 'start',
  started: false,
  paused: false,
  elapsed: 0,
  finalTime: 0,
  step: 0,
  hasKey: false,
  keyFound: false,
  noteSeen: false,
  boardSeen: false,
  hintUsed: false,
  doorT: 0,
  escapeT: 0,
  escapeFrom: new THREE.Vector3(),
  ratYaw: 0,
  hopT: -1,
  walk: createWalk(),
  entered: [],
  found: new Set(),
  notes: {},
  patInput: [],
  patPlaying: false,
  keyAnim: -1,
  keyFrom: new THREE.Vector3(),
  hintT: -1,
  coinsEarned: 0,
  syncPending: false,
};
export const isSolved = () => state.step >= 3;
export const currentStep = () => currentRoom.steps[state.step]?.kind;
export const currentStepData = () => currentRoom.steps[state.step];
