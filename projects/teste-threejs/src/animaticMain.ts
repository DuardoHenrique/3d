import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  AnimaticSceneHandle,
  AnimaticSceneId,
  createAnimaticScene
} from './animaticScenes';
import { Software3DRenderer } from './software3dFallback';
import { initSupercarNavDropdown } from './navDropdown';

initSupercarNavDropdown();

if (new URLSearchParams(window.location.search).get('embed') === '1') {
  document.body.classList.add('is-embedded', 'is-embedded-subpage');
}

const FPS = 24;

// Elementos do DOM
const canvas = document.getElementById('three-canvas') as HTMLCanvasElement;
const sceneSubtitleEl = document.getElementById('scene-subtitle') as HTMLElement;
const frameBadgeEl = document.getElementById('frame-badge') as HTMLElement;
const rulerOverlay = document.getElementById('ruler-overlay') as HTMLDivElement;

const btnPlayPause = document.getElementById('btn-play-pause') as HTMLButtonElement;
const btnRestart = document.getElementById('btn-restart') as HTMLButtonElement;
const timeReadoutEl = document.getElementById('time-readout') as HTMLElement;
const timelineSlider = document.getElementById('timeline-slider') as HTMLInputElement;

const scaleSlider = document.getElementById('scale-slider') as HTMLInputElement;
const scaleValueEl = document.getElementById('scale-value') as HTMLElement;
const btnCameraMode = document.getElementById('btn-camera-mode') as HTMLButtonElement;
const btnRuler = document.getElementById('btn-ruler') as HTMLButtonElement;
const btnEstiloLight = document.getElementById('btn-estilo-light') as HTMLButtonElement;

const btnExportMp4 = document.getElementById('btn-export-mp4') as HTMLButtonElement;
const btnExportWebm = document.getElementById('btn-export-webm') as HTMLButtonElement;
const exportStatusEl = document.getElementById('export-status') as HTMLElement;

const btnEstiloModal = document.getElementById('btn-estilo-modal') as HTMLButtonElement;
const estiloDialog = document.getElementById('estilo-dialog') as HTMLDialogElement;
const mp4PreviewEmpty = document.getElementById('mp4-preview-empty') as HTMLDivElement;
const mp4PreviewVideo = document.getElementById('mp4-preview-video') as HTMLVideoElement;
const mp4DownloadLink = document.getElementById('mp4-download-link') as HTMLAnchorElement;

// --- DIAGNÓSTICO DE ERROS / WEBGL NA TELA ---
function showErrorBanner(title: string, detail: string) {
  let banner = document.getElementById('webgl-error-banner');
  if (!banner) {
    banner = document.createElement('div');
    banner.id = 'webgl-error-banner';
    banner.style.cssText =
      'position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:9999;max-width:520px;width:90%;background:rgba(24,14,18,0.95);color:#fff;border:1px solid #ff4d6d;border-radius:14px;padding:20px 24px;font-family:Inter,sans-serif;box-shadow:0 18px 48px rgba(0,0,0,0.8);';
    document.body.appendChild(banner);
  }
  banner.replaceChildren();
  const h3 = document.createElement('h3');
  h3.style.cssText = 'margin:0 0 8px;color:#ff6b81;font-size:16px;';
  h3.textContent = `⚠️ ${title}`;
  const p = document.createElement('p');
  p.style.cssText = 'margin:0;font-size:13px;line-height:1.5;color:#e5e7eb;white-space:pre-line;';
  p.textContent = detail;
  banner.append(h3, p);
}

window.addEventListener('error', (ev) => {
  showErrorBanner('Erro de execução na página 3D', ev.message || 'Erro desconhecido.');
});

window.addEventListener('unhandledrejection', (ev) => {
  const msg = ev.reason instanceof Error ? ev.reason.message : String(ev.reason);
  showErrorBanner('Erro assíncrono na página 3D', msg);
});

interface RendererLike {
  domElement: HTMLCanvasElement;
  setSize: (w: number, h: number) => void;
  setPixelRatio: (r: number) => void;
  render: (scene: THREE.Scene, camera: THREE.Camera) => void;
}

let activeCanvas = canvas;
let isSoftwareMode = false;

function createRendererWithFallback(targetCanvas: HTMLCanvasElement): RendererLike {
  const forceSoftware = new URLSearchParams(window.location.search).has('software');
  const attempts: THREE.WebGLRendererParameters[] = forceSoftware
    ? []
    : [
        { canvas: targetCanvas, antialias: true, powerPreference: 'default' },
        { canvas: targetCanvas, antialias: true },
        { canvas: targetCanvas, antialias: false },
        { canvas: targetCanvas }
      ];

  for (const opts of attempts) {
    try {
      const glRenderer = new THREE.WebGLRenderer(opts);
      glRenderer.shadowMap.enabled = true;
      glRenderer.shadowMap.type = THREE.PCFSoftShadowMap;
      glRenderer.toneMapping = THREE.ACESFilmicToneMapping;
      glRenderer.toneMappingExposure = 1.08;
      return glRenderer;
    } catch {
      // Tenta próxima configuração WebGL antes de cair para Software 3D
    }
  }

  // Substitui o canvas virgem para garantir contexto 2D limpo sem WebGL
  const fallbackCanvas = document.createElement('canvas');
  fallbackCanvas.id = 'three-canvas';
  targetCanvas.replaceWith(fallbackCanvas);
  activeCanvas = fallbackCanvas;
  isSoftwareMode = true;
  return new Software3DRenderer(fallbackCanvas);
}

// --- CONFIGURAÇÃO THREE.JS ---
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 160);

const renderer = createRendererWithFallback(canvas);
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

const orbitControls = new OrbitControls(camera, renderer.domElement);
orbitControls.enableDamping = true;
orbitControls.dampingFactor = 0.06;
orbitControls.enabled = false;

// --- ESTADO DA ANIMAÇÃO ---
let activeHandle: AnimaticSceneHandle | null = null;
let currentTime = 0;
let isPlaying = true;
let isScriptedCamera = true;
let isRulerVisible = false;
let isEstiloLighting = true;
let scaleBoost = 1.0;
let isExporting = false;

function syncSliderVars(slider: HTMLInputElement) {
  slider.style.setProperty('--attr-min', slider.min || '0');
  slider.style.setProperty('--attr-max', slider.max || '100');
  slider.style.setProperty('--control-value', slider.value);
}

function loadScene(id: AnimaticSceneId) {
  if (activeHandle) {
    scene.remove(activeHandle.group);
    activeHandle.dispose();
  }
  activeHandle = createAnimaticScene(id);
  scene.add(activeHandle.group);
  scene.background = new THREE.Color(activeHandle.backgroundColor);
  scene.fog = activeHandle.fog;

  sceneSubtitleEl.textContent = isSoftwareMode
    ? `${activeHandle.subtitle} · [Modo Software 2D]`
    : activeHandle.subtitle;
  timelineSlider.max = activeHandle.duration.toString();
  currentTime = 0;
  syncSliderVars(timelineSlider);
  applyFrame(0);
}

function applyFrame(timeSeconds: number) {
  if (!activeHandle) return;
  const duration = activeHandle.duration;
  const clamped = ((timeSeconds % duration) + duration) % duration;

  const camFrame = activeHandle.update({
    time: clamped,
    duration,
    scaleBoost,
    estiloLighting: isEstiloLighting
  });

  if (isScriptedCamera) {
    camera.position.copy(camFrame.position);
    camera.lookAt(camFrame.lookAt);
    if (Math.abs(camera.fov - camFrame.fov) > 0.05) {
      camera.fov = camFrame.fov;
      camera.updateProjectionMatrix();
    }
    orbitControls.target.copy(camFrame.lookAt);
  } else {
    orbitControls.update();
  }

  // Atualiza HUD e slider acessível
  const totalFrames = Math.round(duration * FPS);
  const frameNum = Math.min(totalFrames, Math.floor(clamped * FPS) + 1);
  frameBadgeEl.textContent = `Quadro ${String(frameNum).padStart(4, '0')} / ${String(totalFrames).padStart(4, '0')} · ${FPS} fps`;
  timeReadoutEl.textContent = `${clamped.toFixed(2).padStart(5, '0')}s / ${duration.toFixed(2)}s`;

  timelineSlider.value = clamped.toFixed(3);
  timelineSlider.setAttribute('aria-valuetext', `${clamped.toFixed(2)} segundos`);
  syncSliderVars(timelineSlider);

  renderer.render(scene, camera);
}

// --- CONTROLES DE UI ---
const sceneButtons = document.querySelectorAll<HTMLButtonElement>('[data-scene]');
sceneButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    if (isExporting) return;
    sceneButtons.forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    const id = btn.getAttribute('data-scene') as AnimaticSceneId;
    if (id) loadScene(id);
  });
});

btnPlayPause.addEventListener('click', () => {
  isPlaying = !isPlaying;
  btnPlayPause.textContent = isPlaying ? '⏸ Pausar' : '▶ Reproduzir';
});

btnRestart.addEventListener('click', () => {
  currentTime = 0;
  applyFrame(0);
});

timelineSlider.addEventListener('input', () => {
  currentTime = parseFloat(timelineSlider.value);
  isPlaying = false;
  btnPlayPause.textContent = '▶ Reproduzir';
  applyFrame(currentTime);
});

function setScalePercent(pct: number) {
  scaleBoost = pct / 100;
  scaleSlider.value = String(pct);
  scaleValueEl.textContent = `${pct}%`;
  scaleSlider.setAttribute('aria-valuetext', `${pct} por cento`);
  syncSliderVars(scaleSlider);
  if (!isPlaying) applyFrame(currentTime);
}

scaleSlider.addEventListener('input', () => {
  setScalePercent(parseInt(scaleSlider.value, 10));
});

document.querySelectorAll<HTMLButtonElement>('[data-scale]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const val = parseInt(btn.getAttribute('data-scale') || '100', 10);
    setScalePercent(val);
  });
});

btnCameraMode.addEventListener('click', () => {
  isScriptedCamera = !isScriptedCamera;
  orbitControls.enabled = !isScriptedCamera;
  btnCameraMode.classList.toggle('active', isScriptedCamera);
  const span = btnCameraMode.querySelector('span');
  if (span) span.textContent = isScriptedCamera ? 'ON' : 'ÓRBITA';
});

btnRuler.addEventListener('click', () => {
  isRulerVisible = !isRulerVisible;
  rulerOverlay.classList.toggle('hidden', !isRulerVisible);
  btnRuler.classList.toggle('active', isRulerVisible);
  const span = btnRuler.querySelector('span');
  if (span) span.textContent = isRulerVisible ? 'ON' : 'OFF';
});

btnEstiloLight.addEventListener('click', () => {
  isEstiloLighting = !isEstiloLighting;
  btnEstiloLight.classList.toggle('active', isEstiloLighting);
  const span = btnEstiloLight.querySelector('span');
  if (span) span.textContent = isEstiloLighting ? 'ON' : 'OFF';
  if (!isPlaying) applyFrame(currentTime);
});

btnEstiloModal.addEventListener('click', () => {
  estiloDialog.showModal();
});
document.getElementById('btn-panel-estilo-modal')?.addEventListener('click', () => {
  estiloDialog.showModal();
});

// --- EXPORTAÇÃO MP4 VIA FFMPEG (quadros/%04d.jpg) ---
btnExportMp4.addEventListener('click', async () => {
  if (!activeHandle || isExporting) return;
  isExporting = true;
  const prevPlaying = isPlaying;
  isPlaying = false;
  btnExportMp4.disabled = true;
  btnExportWebm.disabled = true;

  const totalFrames = Math.round(activeHandle.duration * FPS);

  try {
    const resetRes = await fetch('/api/animatic/reset', { method: 'POST' });
    if (!resetRes.ok) {
      throw new Error('Exportação MP4 (FFmpeg) disponível apenas rodando localmente (npm run dev). Em hospedagem estática, use "Gravar WebM no Navegador".');
    }

    for (let i = 0; i < totalFrames; i++) {
      const frameIndex = String(i + 1).padStart(4, '0');
      const t = i / FPS;
      applyFrame(t);

      const dataUrl = activeCanvas.toDataURL('image/jpeg', 0.92);
      const blob = await (await fetch(dataUrl)).blob();

      exportStatusEl.textContent = `Salvando quadros/${frameIndex}.jpg (${i + 1}/${totalFrames})...`;
      const res = await fetch(`/api/animatic/frame?index=${frameIndex}`, {
        method: 'POST',
        headers: { 'Content-Type': 'image/jpeg' },
        body: blob
      });
      if (!res.ok) throw new Error(`Erro ao gravar quadro ${frameIndex}`);
    }

    exportStatusEl.textContent = 'Rodando ffmpeg -framerate 24 -i quadros/%04d.jpg primeiro-teste.mp4...';
    const renderRes = await fetch('/api/animatic/render-mp4', { method: 'POST' });
    const data = (await renderRes.json()) as { ok?: boolean; url?: string; error?: string };
    if (!renderRes.ok || !data.url) {
      throw new Error(data.error || 'Erro ao executar FFmpeg.');
    }

    const cacheBustedUrl = `${data.url}?t=${Date.now()}`;
    mp4PreviewEmpty.classList.add('hidden');
    mp4PreviewVideo.src = cacheBustedUrl;
    mp4PreviewVideo.classList.remove('hidden');
    mp4DownloadLink.href = cacheBustedUrl;
    mp4DownloadLink.classList.remove('hidden');

    exportStatusEl.textContent = '✅ primeiro-teste.mp4 gerado com FFmpeg! Abrindo preview...';
    estiloDialog.showModal();
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Erro desconhecido';
    exportStatusEl.textContent = `⚠️ ${msg} Use "Gravar WebM no Navegador" como alternativa.`;
  } finally {
    isExporting = false;
    isPlaying = prevPlaying;
    btnExportMp4.disabled = false;
    btnExportWebm.disabled = false;
  }
});

// --- EXPORTAÇÃO DIRETA NO NAVEGADOR (MediaRecorder WebM) ---
btnExportWebm.addEventListener('click', () => {
  if (!activeHandle || isExporting) return;
  if (typeof MediaRecorder === 'undefined' || !activeCanvas.captureStream) {
    exportStatusEl.textContent = '⚠️ MediaRecorder não suportado neste navegador.';
    return;
  }

  isExporting = true;
  btnExportMp4.disabled = true;
  btnExportWebm.disabled = true;
  currentTime = 0;
  isPlaying = true;
  btnPlayPause.textContent = '⏸ Pausar';

  const stream = activeCanvas.captureStream(FPS);
  const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
    ? 'video/webm;codecs=vp9'
    : 'video/webm';
  const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 6_000_000 });
  const chunks: Blob[] = [];

  recorder.ondataavailable = (e) => {
    if (e.data.size > 0) chunks.push(e.data);
  };

  recorder.onstop = () => {
    const blob = new Blob(chunks, { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeHandle?.id || 'animatic'}-teste.webm`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    exportStatusEl.textContent = '✅ Vídeo .webm gravado e baixado com sucesso!';
    isExporting = false;
    btnExportMp4.disabled = false;
    btnExportWebm.disabled = false;
  };

  recorder.start();
  exportStatusEl.textContent = '🔴 Gravando 10s em tempo real (WebM)...';
  setTimeout(() => {
    if (recorder.state === 'recording') recorder.stop();
  }, activeHandle.duration * 1000);
});

// --- RESIZE E LOOP PRINCIPAL ---
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

syncSliderVars(scaleSlider);
syncSliderVars(timelineSlider);
try {
  loadScene('mamute');
} catch (err) {
  const msg = err instanceof Error ? err.message : String(err);
  showErrorBanner('Falha ao carregar cena 3D', msg);
}

let lastTimestamp = performance.now();
function animate(now: number) {
  requestAnimationFrame(animate);
  const delta = Math.min((now - lastTimestamp) / 1000, 0.1);
  lastTimestamp = now;

  if (!isExporting) {
    if (isPlaying && activeHandle) {
      currentTime = (currentTime + delta) % activeHandle.duration;
    }
    applyFrame(currentTime);
  }
}

requestAnimationFrame(animate);
