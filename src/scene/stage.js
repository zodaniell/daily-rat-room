import * as THREE from 'three';
import { layoutCamera } from './camera.js';
import { sceneRef, mat, cyl } from './builders.js';
import { createRatModel } from '../rat/model.js';

export function createStage({ $, THEME, themeModule, onResize }) {
  const canvas = $('scene');
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  } catch (err) {
    $('startScreen').hidden = true;
    $('noWebgl').hidden = false;
    throw err;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  sceneRef.scene = scene;
  const { camera: camProfile, lighting } = themeModule;
  scene.background = new THREE.Color(lighting.background);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', `#${lighting.background.toString(16).padStart(6, '0')}`);
  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
  const orbit = { az: 0, cur: 0, limit: camProfile.orbit.azLimit, speed: camProfile.orbit.dragSpeed, sway: camProfile.orbit.sway };
  const camFocus = { pos: new THREE.Vector3(), t: 99 };
  const rig = {
    target: new THREE.Vector3(),
    base: new THREE.Vector3(),
    angle: 0,
    radius: 0,
  };

  function resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    renderer.setSize(w, h, false);
    const view = layoutCamera(themeModule, w, h);
    camera.aspect = w / h;
    camera.fov = view.fov;
    camera.updateProjectionMatrix();
    rig.target.set(view.target[0], view.target[1], view.target[2]);
    rig.base.set(view.position[0], view.position[1], view.position[2]);
    rig.angle = Math.atan2(view.position[0] - view.target[0], view.position[2] - view.target[2]);
    rig.radius = Math.hypot(view.position[0] - view.target[0], view.position[2] - view.target[2]);
    onResize();
  }
  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', resize);
  resize();

  scene.add(new THREE.HemisphereLight(lighting.hemi[0], lighting.hemi[1], lighting.hemi[2]));
  const keyLight = new THREE.DirectionalLight(lighting.key.color, lighting.key.intensity);
  keyLight.position.set(lighting.key.position[0], lighting.key.position[1], lighting.key.position[2]);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.left = -7;
  keyLight.shadow.camera.right = 7;
  keyLight.shadow.camera.top = 7;
  keyLight.shadow.camera.bottom = -7;
  keyLight.shadow.camera.near = 1;
  keyLight.shadow.camera.far = 25;
  keyLight.shadow.bias = -0.0005;
  scene.add(keyLight);

  return { canvas, renderer, scene, camera, orbit, camFocus, rig };
}

export function createKeyMesh(scene) {
  const keyMesh = new THREE.Group();
  const gold = mat(0xffd75e, { metalness: 0.6, roughness: 0.3, emissive: 0xaa7a10, emissiveIntensity: 0.4 });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.04, 8, 16), gold);
  ring.position.y = 0.3;
  keyMesh.add(ring);
  const shaft = new THREE.Mesh(cyl(0.035, 0.035, 0.45, 8), gold);
  shaft.position.y = 0;
  keyMesh.add(shaft);
  [-0.14, -0.05].forEach((ty) => {
    const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.05, 0.05), gold);
    tooth.position.set(0.08, ty - 0.06, 0);
    keyMesh.add(tooth);
  });
  keyMesh.visible = false;
  scene.add(keyMesh);
  return keyMesh;
}

export function createHintArrow(scene) {
  const hintArrow = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.45, 12), new THREE.MeshBasicMaterial({ color: 0xffe27a }));
  hintArrow.rotation.x = Math.PI;
  hintArrow.visible = false;
  scene.add(hintArrow);
  return hintArrow;
}

export function createRoomRat(scene, start) {
  const ratModel = createRatModel();
  const rat = ratModel.rat;
  rat.position.set(start.position[0], start.position[1], start.position[2]);
  rat.rotation.y = start.rotation ?? 0;
  scene.add(rat);
  return { ratModel, rat, ratParts: ratModel.ratParts };
}
