/// <reference types="vite/client" />
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { createSupercarModel, type CarModel } from './carModel';
import { createSupercarModelV2 } from './carModelV2';
import { setupStudioEnvironment } from './environment';
import { initSupercarNavDropdown } from './navDropdown';
import { initCollapsiblePanel } from './panelToggle';

initCollapsiblePanel();

// Parâmetros de URL (?version=1|2, ?clean=1, ?embed=1, ?cam=ref|front|side|rear|top)
const urlParams = new URLSearchParams(window.location.search);
type SupercarVersion = '1' | '2';
let activeVersion: SupercarVersion = urlParams.get('version') === '2' ? '2' : '1';
const isCleanMode = urlParams.get('clean') === '1';
const isEmbedded = urlParams.get('embed') === '1';
const initialCamParam = urlParams.get('cam');

if (isEmbedded) {
  document.body.classList.add('is-embedded');
}

// Elementos do DOM
const canvas = document.getElementById('three-canvas') as HTMLCanvasElement;
const hudContainer = document.querySelector('.hud-container') as HTMLDivElement | null;
const btnFullscreen = document.getElementById('btn-fullscreen') as HTMLButtonElement | null;
const btnExitFullscreen = document.getElementById('btn-exit-fullscreen') as HTMLButtonElement | null;
const btnCompare = document.getElementById('btn-compare') as HTMLButtonElement;
const btnCloseDrawer = document.getElementById('btn-close-drawer') as HTMLButtonElement;
const drawer = document.getElementById('comparison-drawer') as HTMLDivElement;

const btnHeadlights = document.getElementById('btn-toggle-headlights') as HTMLButtonElement;
const btnUnderglow = document.getElementById('btn-toggle-underglow') as HTMLButtonElement;
const btnDoors = document.getElementById('btn-toggle-doors') as HTMLButtonElement;
const btnWheels = document.getElementById('btn-toggle-wheels') as HTMLButtonElement;
const btnAutoRotate = document.getElementById('btn-auto-rotate') as HTMLButtonElement;

// --- CONFIGURAÇÃO DO THREE.JS ---
const scene = new THREE.Scene();

const camera = new THREE.PerspectiveCamera(
  42,
  window.innerWidth / window.innerHeight,
  0.1,
  100
);

// Posição inicial da Câmera (Visão 3/4 idêntica à foto enviada!)
const targetCamPos = new THREE.Vector3(4.8, 1.6, 4.2);
const targetLookAt = new THREE.Vector3(0, 0.5, 0);
let isCameraTransitioning = false;

camera.position.copy(targetCamPos);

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
renderer.toneMappingExposure = 1.2;

// Orbit Controls para navegação 3D suave
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.05;
controls.maxPolarAngle = Math.PI / 2 - 0.02; // Não afunda no chão
controls.minDistance = 2.5;
controls.maxDistance = 12;
controls.target.copy(targetLookAt);
controls.update();

// --- INICIALIZAR AMBIENTE DE ESTÚDIO E MODELOS 3D ---
const studio = setupStudioEnvironment(scene);

// Mapa de ambiente procedural de estúdio (PMREM) exclusivo para reflexos realistas da Versão 2
function createStudioEnvMap(): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x10131a);

  // Softbox principal no teto (reflexo característico da foto de referência)
  const topSoftbox = new THREE.Mesh(
    new THREE.PlaneGeometry(14, 7),
    new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide })
  );
  topSoftbox.position.set(0, 6.5, 0);
  topSoftbox.rotation.x = Math.PI / 2;
  envScene.add(topSoftbox);

  // Faixas laterais de luz de estúdio para destacar vincos da carroceria
  const sideStripLeft = new THREE.Mesh(
    new THREE.PlaneGeometry(14, 1.4),
    new THREE.MeshBasicMaterial({ color: 0xdce8ff, side: THREE.DoubleSide })
  );
  sideStripLeft.position.set(0, 2.2, 7.5);
  sideStripLeft.rotation.y = Math.PI;
  envScene.add(sideStripLeft);

  const sideStripRight = new THREE.Mesh(
    new THREE.PlaneGeometry(14, 1.4),
    new THREE.MeshBasicMaterial({ color: 0xffe4d6, side: THREE.DoubleSide })
  );
  sideStripRight.position.set(0, 2.2, -7.5);
  envScene.add(sideStripRight);

  // Painel frontal suave para brilho nos faróis e grade cromada
  const frontStrip = new THREE.Mesh(
    new THREE.PlaneGeometry(8, 2.2),
    new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide })
  );
  frontStrip.position.set(8.5, 2.5, 0);
  frontStrip.rotation.y = -Math.PI / 2;
  envScene.add(frontStrip);

  // Painel traseiro frio (rim light)
  const rearStrip = new THREE.Mesh(
    new THREE.PlaneGeometry(8, 2.2),
    new THREE.MeshBasicMaterial({ color: 0x8bb6ff, side: THREE.DoubleSide })
  );
  rearStrip.position.set(-8.5, 2.8, 0);
  rearStrip.rotation.y = Math.PI / 2;
  envScene.add(rearStrip);

  const envRT = pmrem.fromScene(envScene, 0.04);
  pmrem.dispose();
  return envRT.texture;
}

let v2EnvMap: THREE.Texture | null = null;
try {
  v2EnvMap = createStudioEnvMap();
} catch {
  v2EnvMap = null;
}
const carModels: Partial<Record<SupercarVersion, CarModel>> = {};

function getOrCreateCar(version: SupercarVersion): CarModel {
  if (!carModels[version]) {
    carModels[version] = version === '2' ? createSupercarModelV2() : createSupercarModel();
  }
  return carModels[version]!;
}

let supercar: CarModel = getOrCreateCar(activeVersion);
scene.add(supercar.carGroup);
scene.environment = activeVersion === '2' ? v2EnvMap : null;

// --- ESTADOS DA APLICAÇÃO ---
let isHeadlightsOn = true;
let isUnderglowOn = false;
let isDoorsOpen = false;
let isWheelsSpinning = false;
let isAutoRotate = false;
let selectedPaintColor: number | null = null;

function applyStateToCar(model: CarModel) {
  if (selectedPaintColor !== null) {
    model.setPaintColor(selectedPaintColor);
  }
  model.setHeadlights(isHeadlightsOn);
  model.setUnderglow(isUnderglowOn, 0x00f0ff);
  model.setDoorsOpen(isDoorsOpen);
}

// Estado inicial das luzes
applyStateToCar(supercar);

// Modo limpo para capturas de comparação (?clean=1)
if (isCleanMode) {
  document.body.classList.add('is-fullscreen');
  if (hudContainer) hudContainer.inert = true;
  if (btnExitFullscreen) btnExitFullscreen.classList.add('hidden');
}

// Presets iniciais de câmera via URL (?cam=ref|front|side|rear|top)
if (initialCamParam === 'ref') {
  camera.fov = 34;
  camera.updateProjectionMatrix();
  camera.position.set(4.5, 1.05, 3.85);
  controls.target.set(0.05, 0.56, 0);
  controls.update();
} else if (initialCamParam === 'front') {
  camera.fov = 36;
  camera.updateProjectionMatrix();
  camera.position.set(4.6, 0.95, 0.0);
  controls.target.set(0, 0.52, 0);
  controls.update();
} else if (initialCamParam === 'side') {
  camera.fov = 35;
  camera.updateProjectionMatrix();
  camera.position.set(0.0, 1.0, 5.4);
  controls.target.set(0, 0.55, 0);
  controls.update();
} else if (initialCamParam === 'rear') {
  camera.fov = 36;
  camera.updateProjectionMatrix();
  camera.position.set(-4.4, 1.25, 3.4);
  controls.target.set(-0.1, 0.58, 0);
  controls.update();
} else if (initialCamParam === 'top') {
  camera.fov = 38;
  camera.updateProjectionMatrix();
  camera.position.set(0.8, 5.8, 2.2);
  controls.target.set(0, 0.4, 0);
  controls.update();
}

const btnPanelFullscreen = document.getElementById('btn-panel-fullscreen') as HTMLButtonElement | null;
const btnPanelCompare = document.getElementById('btn-panel-compare') as HTMLButtonElement | null;
const panelVersionButtons = document.querySelectorAll<HTMLButtonElement>('[data-panel-version]');

// --- MENU SUSPENSO DE VERSÕES NA NAVBAR ---
const navDropdown = initSupercarNavDropdown((version) => {
  switchSupercarVersion(version);
});

function syncPanelVersionUI(version: SupercarVersion) {
  panelVersionButtons.forEach((btn) => {
    btn.classList.toggle('active', btn.getAttribute('data-panel-version') === version);
  });
}

function switchSupercarVersion(version: SupercarVersion) {
  if (version === activeVersion) return;
  scene.remove(supercar.carGroup);
  activeVersion = version;
  supercar = getOrCreateCar(version);
  applyStateToCar(supercar);
  scene.add(supercar.carGroup);
  scene.environment = version === '2' ? v2EnvMap : null;
  navDropdown.syncVersionUI(version);
  syncPanelVersionUI(version);

  const nextUrl = new URL(window.location.href);
  nextUrl.searchParams.set('version', version);
  window.history.replaceState({}, '', nextUrl.toString());

  if (window.parent && window.parent !== window) {
    window.parent.postMessage({ type: 'supercar-version-changed', version }, '*');
  }
}

navDropdown.syncVersionUI(activeVersion);
syncPanelVersionUI(activeVersion);

window.addEventListener('message', (event) => {
  if (event.data?.type === 'set-supercar-version') {
    const version = event.data.version;
    if (version === '1' || version === '2') {
      switchSupercarVersion(version);
    }
  }
});

panelVersionButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    const version = btn.getAttribute('data-panel-version');
    if (version === '1' || version === '2') {
      switchSupercarVersion(version);
    }
  });
});

// --- EVENTOS DA INTERFACE (UI) ---

// 1. Alternar Gaveta de Comparação
btnCompare.addEventListener('click', () => {
  drawer.classList.remove('hidden');
});
btnPanelCompare?.addEventListener('click', () => {
  drawer.classList.remove('hidden');
});
btnCloseDrawer.addEventListener('click', () => {
  drawer.classList.add('hidden');
});

// 2. Cores da Pintura
const colorButtons = document.querySelectorAll<HTMLButtonElement>('.color-btn');
colorButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    colorButtons.forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    const colorHex = btn.getAttribute('data-color');
    if (colorHex) {
      selectedPaintColor = parseInt(colorHex, 16);
      supercar.setPaintColor(selectedPaintColor);
    }
  });
});

// 3. Botão Faróis
btnHeadlights.addEventListener('click', () => {
  isHeadlightsOn = !isHeadlightsOn;
  supercar.setHeadlights(isHeadlightsOn);
  btnHeadlights.classList.toggle('active', isHeadlightsOn);
  const statusSpan = btnHeadlights.querySelector('span');
  if (statusSpan) statusSpan.textContent = isHeadlightsOn ? 'ON' : 'OFF';
});

// 4. Botão Underglow Neon
btnUnderglow.addEventListener('click', () => {
  isUnderglowOn = !isUnderglowOn;
  supercar.setUnderglow(isUnderglowOn, 0x00f0ff);
  btnUnderglow.classList.toggle('active', isUnderglowOn);
  const statusSpan = btnUnderglow.querySelector('span');
  if (statusSpan) statusSpan.textContent = isUnderglowOn ? 'ON' : 'OFF';
});

// 5. Botão Portas Asas
btnDoors.addEventListener('click', () => {
  isDoorsOpen = !isDoorsOpen;
  supercar.setDoorsOpen(isDoorsOpen);
  btnDoors.classList.toggle('active', isDoorsOpen);
  const statusSpan = btnDoors.querySelector('span');
  if (statusSpan) statusSpan.textContent = isDoorsOpen ? 'ABERTAS' : 'FECHADAS';
});

// 6. Botão Rotação das Rodas
btnWheels.addEventListener('click', () => {
  isWheelsSpinning = !isWheelsSpinning;
  btnWheels.classList.toggle('active', isWheelsSpinning);
  const statusSpan = btnWheels.querySelector('span');
  if (statusSpan) statusSpan.textContent = isWheelsSpinning ? 'ON' : 'OFF';
});

// 7. Presets do Estúdio
const presetButtons = document.querySelectorAll<HTMLButtonElement>('.preset-btn');
presetButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    presetButtons.forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    const preset = btn.getAttribute('data-preset') as 'darkStudio' | 'cyberpunk' | 'sunlight';
    if (preset) {
      studio.setPreset(preset);
    }
  });
});

// 8. Presets de Câmera
const cameraButtons = document.querySelectorAll<HTMLButtonElement>('.cam-btn');
cameraButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    cameraButtons.forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');

    const camPreset = btn.getAttribute('data-cam');
    if (camPreset === 'original') {
      moveCamera(new THREE.Vector3(4.8, 1.6, 4.2), new THREE.Vector3(0, 0.5, 0));
    } else if (camPreset === 'side') {
      moveCamera(new THREE.Vector3(0, 1.2, 5.2), new THREE.Vector3(0, 0.5, 0));
    } else if (camPreset === 'rear') {
      moveCamera(new THREE.Vector3(-4.5, 1.8, -2.5), new THREE.Vector3(-1.0, 0.8, 0));
    } else if (camPreset === 'wheel') {
      moveCamera(new THREE.Vector3(2.2, 0.7, 2.0), new THREE.Vector3(1.35, 0.44, 0.95));
    }
  });
});

// Transição suave de Câmera
function moveCamera(newPos: THREE.Vector3, newLookAt: THREE.Vector3) {
  targetCamPos.copy(newPos);
  targetLookAt.copy(newLookAt);
  isCameraTransitioning = true;
}

// Cancelar transição automática quando o usuário gira ou dá zoom manualmente (360° livre)
controls.addEventListener('start', () => {
  isCameraTransitioning = false;
  cameraButtons.forEach((b) => b.classList.remove('active'));
});

// 9. Auto-rotate
btnAutoRotate.addEventListener('click', () => {
  isAutoRotate = !isAutoRotate;
  btnAutoRotate.classList.toggle('active', isAutoRotate);
  const statusSpan = btnAutoRotate.querySelector('span');
  if (statusSpan) statusSpan.textContent = isAutoRotate ? 'ON' : 'OFF';
});

// 10. Modo Tela Cheia (apenas objeto 3D + botão de voltar)
let isImmersiveFullscreen = false;
let wasNativeFullscreen = false;

function updateRendererSize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
}

function setImmersiveFullscreen(active: boolean) {
  isImmersiveFullscreen = active;
  document.body.classList.toggle('is-fullscreen', active);

  if (hudContainer) {
    hudContainer.inert = active;
  }
  if (btnExitFullscreen) {
    btnExitFullscreen.classList.toggle('hidden', !active);
  }

  if (active) {
    btnExitFullscreen?.focus();
  } else {
    btnFullscreen?.focus();
  }

  requestAnimationFrame(updateRendererSize);
}

async function enterFullscreen() {
  setImmersiveFullscreen(true);
  if (document.fullscreenEnabled && !document.fullscreenElement) {
    try {
      await document.documentElement.requestFullscreen();
      wasNativeFullscreen = true;
    } catch {
      wasNativeFullscreen = false;
    }
  }
}

async function exitFullscreen() {
  if (document.fullscreenElement) {
    try {
      await document.exitFullscreen();
    } catch {
      // Fallback tratado abaixo
    }
  }
  wasNativeFullscreen = false;
  setImmersiveFullscreen(false);
}

btnFullscreen?.addEventListener('click', () => {
  void enterFullscreen();
});

btnPanelFullscreen?.addEventListener('click', () => {
  void enterFullscreen();
});

btnExitFullscreen?.addEventListener('click', () => {
  void exitFullscreen();
});

document.addEventListener('fullscreenchange', () => {
  const inNativeFullscreen = Boolean(document.fullscreenElement);
  if (inNativeFullscreen) {
    wasNativeFullscreen = true;
    if (!isImmersiveFullscreen) {
      setImmersiveFullscreen(true);
    }
  } else if (wasNativeFullscreen) {
    wasNativeFullscreen = false;
    if (isImmersiveFullscreen) {
      setImmersiveFullscreen(false);
    }
  }
  updateRendererSize();
});

window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && isImmersiveFullscreen && !document.fullscreenElement) {
    void exitFullscreen();
  }
});

// --- ANIMAÇÃO LOOP ---
const clock = new THREE.Clock();
let animationFrameId = 0;

function animate() {
  animationFrameId = requestAnimationFrame(animate);

  const delta = clock.getDelta();

  // Atualizar animações do modelo (portas, rodas)
  supercar.updateAnimation(delta, isWheelsSpinning);

  // Interpolar posição da câmera somente durante transição de preset
  if (isCameraTransitioning) {
    camera.position.lerp(targetCamPos, 0.08);
    controls.target.lerp(targetLookAt, 0.08);

    if (
      camera.position.distanceToSquared(targetCamPos) < 0.0004 &&
      controls.target.distanceToSquared(targetLookAt) < 0.0004
    ) {
      camera.position.copy(targetCamPos);
      controls.target.copy(targetLookAt);
      isCameraTransitioning = false;
    }
  }

  // Rotação Automática
  if (isAutoRotate) {
    controls.autoRotate = true;
    controls.autoRotateSpeed = 2.0;
  } else {
    controls.autoRotate = false;
  }

  controls.update();
  renderer.render(scene, camera);
}

animate();

// --- REDIMENSIONAMENTO DE TELA ---
window.addEventListener('resize', updateRendererSize);

// Evita perda de contexto WebGL durante HMR do Vite
if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    cancelAnimationFrame(animationFrameId);
    controls.dispose();
    v2EnvMap?.dispose();
    renderer.dispose();
  });
}
