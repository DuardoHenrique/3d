import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { createTireModel } from './tireModel';
import { initSupercarNavDropdown } from './navDropdown';

initSupercarNavDropdown();

if (new URLSearchParams(window.location.search).get('embed') === '1') {
  document.body.classList.add('is-embedded', 'is-embedded-subpage');
}

// DOM Elements
const canvas = document.getElementById('three-canvas') as HTMLCanvasElement;
const btnToggleSpin = document.getElementById('btn-toggle-spin') as HTMLButtonElement;
const btnAutoRotate = document.getElementById('btn-auto-rotate') as HTMLButtonElement;
const btnCompare = document.getElementById('btn-compare') as HTMLButtonElement;
const btnCloseDrawer = document.getElementById('btn-close-drawer') as HTMLButtonElement;
const drawer = document.getElementById('comparison-drawer') as HTMLDivElement;

// --- SCENE SETUP (ILUMINAÇÃO DE ESTÚDIO ALTA VISIBILIDADE & ESTILO CINEMATOGRÁFICO) ---
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x181b22);
scene.fog = new THREE.FogExp2(0x181b22, 0.015);

const camera = new THREE.PerspectiveCamera(
  42,
  window.innerWidth / window.innerHeight,
  0.1,
  100
);
camera.position.set(3.2, 1.8, 3.8);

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
renderer.toneMappingExposure = 1.8;

// OrbitControls com liberdade 360° completa
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.05;
controls.target.set(0, 0, 0);
controls.minDistance = 2.0;
controls.maxDistance = 10;
controls.autoRotate = true;
controls.autoRotateSpeed = 2.0;
controls.update();

// --- ILUMINAÇÃO CINEMATOGRÁFICA DE ALTA VISIBILIDADE ---
const ambientLight = new THREE.AmbientLight(0xffffff, 2.2);
scene.add(ambientLight);

// Key Light principal
const keyLight = new THREE.DirectionalLight(0xffffff, 4.5);
keyLight.position.set(5, 6, 6);
keyLight.castShadow = true;
keyLight.shadow.mapSize.width = 2048;
keyLight.shadow.mapSize.height = 2048;
scene.add(keyLight);

// Fill Light direta na frente do pneu
const frontLight = new THREE.DirectionalLight(0xffffff, 3.2);
frontLight.position.set(0, 2, 8);
scene.add(frontLight);

// Luz superior
const topLight = new THREE.DirectionalLight(0xffffff, 2.5);
topLight.position.set(0, 10, 0);
scene.add(topLight);

// Luz de contorno azulada (Rim Light estilizada da imagem de referência)
const rimLight = new THREE.SpotLight(0x77aaff, 4.5);
rimLight.position.set(-6, 5, -6);
scene.add(rimLight);

// Chão de estúdio claro e reflexivo
const floorGeo = new THREE.PlaneGeometry(30, 30);
const floorMat = new THREE.MeshStandardMaterial({
  color: 0x222630,
  metalness: 0.6,
  roughness: 0.25
});
const floor = new THREE.Mesh(floorGeo, floorMat);
floor.rotation.x = -Math.PI / 2;
floor.position.y = -1.5;
floor.receiveShadow = true;
scene.add(floor);

// Sombra de contato
const shadowPlaneGeo = new THREE.PlaneGeometry(4, 4);
const shadowPlaneMat = new THREE.ShadowMaterial({ opacity: 0.45 });
const shadowPlane = new THREE.Mesh(shadowPlaneGeo, shadowPlaneMat);
shadowPlane.rotation.x = -Math.PI / 2;
shadowPlane.position.y = -1.49;
shadowPlane.receiveShadow = true;
scene.add(shadowPlane);

// --- MODELO DO PNEU ROAD WARRIOR A/T ---
const tire = createTireModel();
scene.add(tire.group);

// --- ESTADOS & INTERFACE ---
let isSpinning = false;
let isAutoRotate = true;

// Seletor de Cores da Roda
const colorButtons = document.querySelectorAll<HTMLButtonElement>('.color-btn');
colorButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    colorButtons.forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');

    const colorHex = btn.getAttribute('data-color');
    if (colorHex) {
      tire.setRimColor(parseInt(colorHex, 16));
    }
  });
});

// Botão Rotação do Pneu
btnToggleSpin.addEventListener('click', () => {
  isSpinning = !isSpinning;
  btnToggleSpin.classList.toggle('active', isSpinning);
  const span = btnToggleSpin.querySelector('span');
  if (span) span.textContent = isSpinning ? 'ON' : 'OFF';
});

// Botão Auto-Rotate 360° da Câmera
btnAutoRotate.addEventListener('click', () => {
  isAutoRotate = !isAutoRotate;
  btnAutoRotate.classList.toggle('active', isAutoRotate);
  controls.autoRotate = isAutoRotate;
  const span = btnAutoRotate.querySelector('span');
  if (span) span.textContent = isAutoRotate ? 'ON' : 'OFF';
});

// Comparação Lado a Lado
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
const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);

  const delta = clock.getDelta();
  tire.updateRotation(delta, isSpinning);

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
