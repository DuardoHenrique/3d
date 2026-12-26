import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { createRubikCube, Axis } from './rubikCube';
import { initSupercarNavDropdown } from './navDropdown';

initSupercarNavDropdown();

if (new URLSearchParams(window.location.search).get('embed') === '1') {
  document.body.classList.add('is-embedded', 'is-embedded-subpage');
}

// Elementos DOM
const canvas = document.getElementById('three-canvas') as HTMLCanvasElement;
const btnCompare = document.getElementById('btn-compare') as HTMLButtonElement;
const btnCloseDrawer = document.getElementById('btn-close-drawer') as HTMLButtonElement;
const drawer = document.getElementById('comparison-drawer') as HTMLDivElement;

const btnScramble = document.getElementById('btn-scramble') as HTMLButtonElement;
const btnReset = document.getElementById('btn-reset') as HTMLButtonElement;
const moveCounterEl = document.getElementById('move-counter') as HTMLElement;

// --- THREE.JS SCENE SETUP ---
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x1a1d24);
scene.fog = new THREE.FogExp2(0x1a1d24, 0.015);

const camera = new THREE.PerspectiveCamera(
  40,
  window.innerWidth / window.innerHeight,
  0.1,
  100
);
camera.position.set(4.5, 4.0, 5.5);

const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  powerPreference: 'high-performance'
});

renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.6;

// Orbit Controls
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.05;
controls.target.set(0, 0, 0);
controls.maxDistance = 15;
controls.minDistance = 3;
controls.update();

// --- AMBIENTE DE ILUMINAÇÃO DE ESTÚDIO CLARO ---
const ambientLight = new THREE.AmbientLight(0xffffff, 2.0);
scene.add(ambientLight);

const keyLight = new THREE.DirectionalLight(0xffffff, 4.0);
keyLight.position.set(6, 8, 6);
keyLight.castShadow = true;
keyLight.shadow.mapSize.width = 2048;
keyLight.shadow.mapSize.height = 2048;
scene.add(keyLight);

const frontLight = new THREE.DirectionalLight(0xffffff, 2.5);
frontLight.position.set(0, 2, 8);
scene.add(frontLight);

const fillLight = new THREE.DirectionalLight(0x7090ff, 2.0);
fillLight.position.set(-6, -4, -6);
scene.add(fillLight);

// Chão Pedestal
const floorGeo = new THREE.PlaneGeometry(30, 30);
const floorMat = new THREE.MeshStandardMaterial({
  color: 0x252934,
  roughness: 0.3,
  metalness: 0.5
});
const floor = new THREE.Mesh(floorGeo, floorMat);
floor.rotation.x = -Math.PI / 2;
floor.position.y = -2.2;
floor.receiveShadow = true;
scene.add(floor);

// Sombra de contato
const shadowPlaneGeo = new THREE.PlaneGeometry(6, 6);
const shadowPlaneMat = new THREE.ShadowMaterial({ opacity: 0.4 });
const shadowPlane = new THREE.Mesh(shadowPlaneGeo, shadowPlaneMat);
shadowPlane.rotation.x = -Math.PI / 2;
shadowPlane.position.y = -2.19;
shadowPlane.receiveShadow = true;
scene.add(shadowPlane);

// --- CRIAR CUBO MÁGICO ---
const rubik = createRubikCube(scene);

// --- ATUALIZAÇÃO DA INTERFACE ---
function updateCounter() {
  if (moveCounterEl) {
    moveCounterEl.textContent = rubik.getMoveCount().toString();
  }
}

// --- BOTÕES E EVENTOS ---

// 1. Embaralhar
btnScramble.addEventListener('click', () => {
  btnScramble.disabled = true;
  btnScramble.style.opacity = '0.6';
  rubik.scramble(20, () => {
    btnScramble.disabled = false;
    btnScramble.style.opacity = '1.0';
    updateCounter();
  });
});

// 2. Resetar
btnReset.addEventListener('click', () => {
  rubik.reset();
  updateCounter();
});

// 3. Botões de Movimento da Face
const moveButtons = document.querySelectorAll<HTMLButtonElement>('.btn-move');
moveButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    const axis = btn.getAttribute('data-axis') as Axis;
    const slice = parseInt(btn.getAttribute('data-slice') || '1', 10);
    const dir = parseInt(btn.getAttribute('data-dir') || '1', 10);

    if (axis) {
      rubik.rotateFace(axis, slice, dir, () => {
        updateCounter();
      });
    }
  });
});

// 4. Teclas do Teclado (U, D, L, R, F, B)
window.addEventListener('keydown', (e) => {
  const key = e.key.toUpperCase();
  const shift = e.shiftKey;
  const dir = shift ? 1 : -1;

  switch (key) {
    case 'U':
      rubik.rotateFace('y', 1, dir, updateCounter);
      break;
    case 'D':
      rubik.rotateFace('y', -1, -dir, updateCounter);
      break;
    case 'R':
      rubik.rotateFace('x', 1, dir, updateCounter);
      break;
    case 'L':
      rubik.rotateFace('x', -1, -dir, updateCounter);
      break;
    case 'F':
      rubik.rotateFace('z', 1, dir, updateCounter);
      break;
    case 'B':
      rubik.rotateFace('z', -1, -dir, updateCounter);
      break;
  }
});

// 5. Comparação lado a lado
btnCompare.addEventListener('click', () => {
  drawer.classList.remove('hidden');
});
document.getElementById('btn-panel-compare')?.addEventListener('click', () => {
  drawer.classList.remove('hidden');
});
btnCloseDrawer.addEventListener('click', () => {
  drawer.classList.add('hidden');
});

// --- RENDER LOOP ---
function animate() {
  requestAnimationFrame(animate);
  controls.update();
  renderer.render(scene, camera);
}

animate();

// --- RESIZE ---
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
