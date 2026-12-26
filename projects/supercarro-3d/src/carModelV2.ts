import * as THREE from 'three';
import type { CarModel } from './carModel';

// ============================================================================
// UTILITÁRIOS MATEMÁTICOS & TEXTURAS PROCEDURAIS (img2threejs)
// ============================================================================

/**
 * Interpolação Monotone Cubic Hermite (Fritsch-Carlson) para perfis suaves C1
 * sem oscilações (overshoot) — ideal para superfícies automotivas classe A.
 */
function createMonotoneSpline(knots: [number, number][]): (x: number) => number {
  const sorted = [...knots].sort((a, b) => a[0] - b[0]);
  const n = sorted.length;
  const xs = sorted.map((k) => k[0]);
  const ys = sorted.map((k) => k[1]);

  const d: number[] = new Array(n - 1);
  for (let i = 0; i < n - 1; i++) {
    d[i] = (ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]);
  }

  const m: number[] = new Array(n);
  m[0] = d[0];
  m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) {
    if (d[i - 1] * d[i] <= 0) {
      m[i] = 0;
    } else {
      const w1 = 2 * (xs[i + 1] - xs[i]) + (xs[i] - xs[i - 1]);
      const w2 = (xs[i + 1] - xs[i]) + 2 * (xs[i] - xs[i - 1]);
      m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]);
    }
  }

  return (x: number): number => {
    if (x <= xs[0]) return ys[0];
    if (x >= xs[n - 1]) return ys[n - 1];

    let lo = 0;
    let hi = n - 2;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (x < xs[mid]) hi = mid - 1;
      else if (x > xs[mid + 1]) lo = mid + 1;
      else {
        lo = mid;
        break;
      }
    }

    const h = xs[lo + 1] - xs[lo];
    const t = (x - xs[lo]) / h;
    const t2 = t * t;
    const t3 = t2 * t;
    const h00 = 2 * t3 - 3 * t2 + 1;
    const h10 = t3 - 2 * t2 + t;
    const h01 = -2 * t3 + 3 * t2;
    const h11 = t3 - t2;

    return h00 * ys[lo] + h10 * h * m[lo] + h01 * ys[lo + 1] + h11 * h * m[lo + 1];
  };
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Textura procedural de fibra de carbono (trama twill 2x2) via CanvasTexture.
 */
function createCarbonFiberTextures(): {
  map: THREE.CanvasTexture | null;
  bumpMap: THREE.CanvasTexture | null;
} {
  if (typeof document === 'undefined') return { map: null, bumpMap: null };

  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d');

  if (!ctx || !bCtx) return { map: null, bumpMap: null };

  const cell = 8;
  for (let y = 0; y < size; y += cell) {
    for (let x = 0; x < size; x += cell) {
      const ix = Math.floor(x / cell);
      const iy = Math.floor(y / cell);
      const phase = (ix + iy) % 4;
      const isWarp = phase < 2;

      const grad = isWarp
        ? ctx.createLinearGradient(x, y, x + cell, y)
        : ctx.createLinearGradient(x, y, x, y + cell);

      if (isWarp) {
        grad.addColorStop(0, '#16171c');
        grad.addColorStop(0.5, '#343740');
        grad.addColorStop(1, '#141519');
      } else {
        grad.addColorStop(0, '#0f1014');
        grad.addColorStop(0.5, '#252830');
        grad.addColorStop(1, '#0e0f13');
      }
      ctx.fillStyle = grad;
      ctx.fillRect(x, y, cell, cell);

      bCtx.fillStyle = isWarp ? '#b8b8b8' : '#3c3c3c';
      bCtx.fillRect(x, y, cell, cell);
    }
  }

  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(16, 16);
  map.colorSpace = THREE.SRGBColorSpace;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(16, 16);

  return { map, bumpMap };
}

/**
 * Textura procedural de disco de freio perfurado e ranhurado via CanvasTexture.
 */
function createBrakeDiscTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;

  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const cx = size / 2;
  const cy = size / 2;

  ctx.fillStyle = '#a4aab2';
  ctx.fillRect(0, 0, size, size);

  // Ranhuras concêntricas metálicas
  for (let r = 82; r < 248; r += 3) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle = r % 6 === 0 ? 'rgba(245,248,252,0.28)' : 'rgba(55,60,68,0.24)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }

  // Chapéu central escuro
  ctx.beginPath();
  ctx.arc(cx, cy, 88, 0, Math.PI * 2);
  ctx.fillStyle = '#2a2d34';
  ctx.fill();

  // Furos de ventilação em espiral (drilled rotor)
  const spokes = 14;
  for (let s = 0; s < spokes; s++) {
    const baseAngle = (s / spokes) * Math.PI * 2;
    for (let k = 0; k < 4; k++) {
      const r = 116 + k * 30;
      const a = baseAngle + k * 0.08;
      const px = cx + Math.cos(a) * r;
      const py = cy + Math.sin(a) * r;
      ctx.beginPath();
      ctx.arc(px, py, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = '#181a1f';
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Gera uma malha paramétrica espelhada (ambos os lados +Z e -Z) com normais
 * garantidamente voltadas para fora.
 */
function buildSymmetricLoftGeometry(
  nx: number,
  ns: number,
  sampleFn: (ix: number, is: number) => [number, number, number]
): THREE.BufferGeometry {
  const gridSize = nx * ns;
  const positions = new Float32Array(gridSize * 2 * 3);
  const uvs = new Float32Array(gridSize * 2 * 2);

  for (let ix = 0; ix < nx; ix++) {
    const u = ix / (nx - 1);
    for (let is = 0; is < ns; is++) {
      const v = is / (ns - 1);
      const [x, y, z] = sampleFn(ix, is);

      const idxPos = ix * ns + is;
      positions[idxPos * 3] = x;
      positions[idxPos * 3 + 1] = y;
      positions[idxPos * 3 + 2] = z;
      uvs[idxPos * 2] = u;
      uvs[idxPos * 2 + 1] = v;

      const idxNeg = gridSize + idxPos;
      positions[idxNeg * 3] = x;
      positions[idxNeg * 3 + 1] = y;
      positions[idxNeg * 3 + 2] = -z;
      uvs[idxNeg * 2] = u;
      uvs[idxNeg * 2 + 1] = v;
    }
  }

  const indices: number[] = [];
  for (let ix = 0; ix < nx - 1; ix++) {
    for (let is = 0; is < ns - 1; is++) {
      const a = ix * ns + is;
      const b = (ix + 1) * ns + is;
      const c = (ix + 1) * ns + (is + 1);
      const d = ix * ns + (is + 1);
      indices.push(a, d, b, b, d, c);

      const an = gridSize + a;
      const bn = gridSize + b;
      const cn = gridSize + c;
      const dn = gridSize + d;
      indices.push(an, bn, dn, bn, cn, dn);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Gera uma superfície loftada simples (um único lado) a partir de grade (nx x ns).
 */
function buildSingleSideLoftGeometry(
  nx: number,
  ns: number,
  sampleFn: (ix: number, is: number) => [number, number, number],
  flipWinding = false
): THREE.BufferGeometry {
  const positions = new Float32Array(nx * ns * 3);
  const uvs = new Float32Array(nx * ns * 2);

  for (let ix = 0; ix < nx; ix++) {
    const u = ix / (nx - 1);
    for (let is = 0; is < ns; is++) {
      const v = is / (ns - 1);
      const [x, y, z] = sampleFn(ix, is);
      const idx = ix * ns + is;
      positions[idx * 3] = x;
      positions[idx * 3 + 1] = y;
      positions[idx * 3 + 2] = z;
      uvs[idx * 2] = u;
      uvs[idx * 2 + 1] = v;
    }
  }

  const indices: number[] = [];
  for (let ix = 0; ix < nx - 1; ix++) {
    for (let is = 0; is < ns - 1; is++) {
      const a = ix * ns + is;
      const b = (ix + 1) * ns + is;
      const c = (ix + 1) * ns + (is + 1);
      const d = ix * ns + (is + 1);
      if (flipWinding) {
        indices.push(a, b, d, b, c, d);
      } else {
        indices.push(a, d, b, b, d, c);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// ============================================================================
// CONSTANTES DIMENSIONAIS DO SUPERCARRO V2
// ============================================================================

const FRONT_WHEEL_X = 1.34;
const FRONT_WHEEL_Y = 0.36;
const FRONT_WHEEL_R = 0.36;
const FRONT_ARCH_R = 0.398; // folga esportiva justa (~3.8cm)

const REAR_WHEEL_X = -1.32;
const REAR_WHEEL_Y = 0.37;
const REAR_WHEEL_R = 0.37;
const REAR_ARCH_R = 0.410; // folga esportiva justa (~4.0cm)

const TRACK_FRONT_Z = 0.855;
const TRACK_REAR_Z = 0.865;

// ============================================================================
// PERFIS COMPARTILHADOS DA CARROCERIA (PARA ALINHAMENTO PERFEITO DE PEÇAS)
// ============================================================================

const BODY_PROFILES = {
  // Linha central do capô ultra suave (arco frontal contínuo, zero ponta em "V" em z=0!)
  yCenter: createMonotoneSpline([
    [-2.20, 0.56],
    [-2.12, 0.77],
    [-1.82, 0.825],
    [-1.40, 0.845],
    [-0.85, 0.835],
    [0.20, 0.795],
    [0.86, 0.772],
    [1.30, 0.758],
    [1.72, 0.652],
    [2.02, 0.528],
    [2.16, 0.438],
    [2.24, 0.358],
  ]),

  // Ombros / topo dos paralamas (quinas dianteiras suavemente arredondadas)
  yShoulder: createMonotoneSpline([
    [-2.20, 0.55],
    [-2.10, 0.76],
    [-1.74, 0.835],
    [-1.32, 0.868],
    [-0.80, 0.842],
    [-0.35, 0.798],
    [0.40, 0.782],
    [0.88, 0.785],
    [1.34, 0.784], // ombro dianteiro arredondado e elegante
    [1.76, 0.662],
    [2.02, 0.532],
    [2.16, 0.438],
    [2.24, 0.355],
  ]),

  // Largura máxima lateral (+Z) — envolve melhor o pneu dianteiro na vista frontal
  zMax: createMonotoneSpline([
    [-2.20, 0.62],
    [-2.08, 0.88],
    [-1.78, 0.975],
    [-1.32, 1.02],
    [-0.78, 1.00],
    [-0.52, 0.89],
    [-0.12, 0.93],
    [0.55, 0.945],
    [0.95, 0.968],
    [1.34, 0.992],
    [1.76, 0.948], // envolve totalmente a borda externa do pneu dianteiro
    [2.02, 0.825],
    [2.16, 0.655],
    [2.24, 0.465],
  ]),

  // Borda inferior antes dos recortes de roda
  yBaseBottom: createMonotoneSpline([
    [-2.20, 0.31],
    [-2.02, 0.23],
    [-1.74, 0.155],
    [-0.88, 0.145],
    [0.88, 0.14],
    [1.78, 0.135],
    [2.12, 0.135],
    [2.24, 0.16],
  ]),
};

function getWheelArchBottomY(x: number, baseBottomY: number): number {
  let y = baseBottomY;

  const dxF = Math.abs(x - FRONT_WHEEL_X);
  if (dxF < FRONT_ARCH_R) {
    const archY = FRONT_WHEEL_Y + Math.sqrt(FRONT_ARCH_R * FRONT_ARCH_R - dxF * dxF);
    y = Math.max(y, archY);
  }

  const dxR = Math.abs(x - REAR_WHEEL_X);
  if (dxR < REAR_ARCH_R) {
    const archY = REAR_WHEEL_Y + Math.sqrt(REAR_ARCH_R * REAR_ARCH_R - dxR * dxR);
    y = Math.max(y, archY);
  }

  return y;
}

/**
 * Avalia um ponto [x, y, z] na superfície principal da carroceria (+Z)
 * para t em [0 (centro topo) .. 1 (borda inferior)].
 */
function sampleMainBodyPoint(x: number, t: number): [number, number, number] {
  const yCenter = BODY_PROFILES.yCenter(x);
  const yShoulder = BODY_PROFILES.yShoulder(x);
  const zMax = BODY_PROFILES.zMax(x);
  const yBaseBottom = BODY_PROFILES.yBaseBottom(x);
  const yBottom = getWheelArchBottomY(x, yBaseBottom);

  const noseTaper = smoothstep(2.12, 2.24, x);
  const tailTaper = smoothstep(-2.12, -2.20, x);
  const endTaper = Math.max(noseTaper, tailTaper);

  // Vinco lateral esculpido subindo da parte inferior dianteira até a entrada lateral
  const doorZone =
    smoothstep(-0.70, -0.44, x) * (1 - smoothstep(-0.10, 0.62, x));

  let y: number;
  let z: number;

  if (t <= 0.36) {
    const u = t / 0.36;
    // Smootherstep C2 (1ª e 2ª derivadas = 0 em z=0 -> capô 100% liso sem ponta em "V"!)
    const zShoulder = zMax * 0.76;
    z = zShoulder * u;

    const u3 = u * u * u;
    const hoodBlend = u3 * (10 - 15 * u + 6 * u * u);
    const crown = Math.pow(Math.sin(u * Math.PI), 2) * 0.005 * (1 - endTaper);
    y = yCenter + (yShoulder - yCenter) * hoodBlend + crown;
  } else if (t <= 0.66) {
    // Arco elíptico mais amplo e arredondado para os ombros dos paralamas dianteiros
    const u = (t - 0.36) / 0.30;
    const zShoulder = zMax * 0.76;
    const yMid = Math.max(yBottom + 0.04, yShoulder - (yShoulder - yBaseBottom) * 0.36);

    const angle = u * Math.PI * 0.5;
    z = zShoulder + (zMax - zShoulder) * Math.sin(angle);
    y = yShoulder - (yShoulder - yMid) * (1 - Math.cos(angle));
  } else {
    const u = (t - 0.66) / 0.34;
    const yMid = Math.max(yBottom + 0.04, yShoulder - (yShoulder - yBaseBottom) * 0.36);

    const inArch = yBottom > yBaseBottom + 0.02;
    const undercut = inArch ? 0.020 : 0.082 + doorZone * 0.11;
    const zBottom = Math.max(0.22, zMax - undercut);

    // Vinco longitudinal amplo e perfeitamente suave na porta (sem picos/manchas pontuais!)
    const diagTargetU = clamp(0.72 - (0.60 - x) * 0.36, 0.22, 0.82);
    const doorMask =
      !inArch && x > -0.68 && x < 0.70
        ? smoothstep(0.70, 0.12, x) * smoothstep(-0.68, -0.26, x)
        : 0;
    const ridge = Math.exp(-Math.pow((u - diagTargetU) / 0.22, 2)) * 0.026 * doorMask;
    const hollow = Math.exp(-Math.pow((u - (diagTargetU - 0.24)) / 0.26, 2)) * -0.016 * doorMask;
    const crease = Math.sin(u * Math.PI) * (inArch ? 0.01 : -0.036 * doorZone + 0.010) + ridge + hollow;
    z = zMax + (zBottom - zMax) * Math.pow(u, 1.22) + crease;
    y = yMid + (yBottom - yMid) * u;
  }

  if (yBottom > yBaseBottom + 0.01 && t > 0.55) {
    y = Math.max(y, yBottom);
  }

  // Recuo limpo da boca frontal (abaixo do lábio superior do bico) para eliminar 100% do clipping da grade e entradas laterais
  let outX = x;
  if (x > 2.02 && y < 0.40) {
    const lowerMask = smoothstep(0.40, 0.31, y) * smoothstep(2.02, 2.20, x);
    outX -= lowerMask * 0.14;
  }

  return [outX, y, Math.max(0, z)];
}

/**
 * Amostra ponto e normal externa unitária na superfície principal (+Z ou -Z).
 */
function sampleMainBodyPointAndNormal(
  x: number,
  t: number,
  side = 1
): { point: THREE.Vector3; normal: THREE.Vector3 } {
  const epsX = 0.008;
  const epsT = 0.008;
  const p = sampleMainBodyPoint(x, t);
  const px = sampleMainBodyPoint(clamp(x + epsX, -2.20, 2.24), t);
  const pt = sampleMainBodyPoint(x, clamp(t + epsT, 0, 1));

  const dX = new THREE.Vector3(px[0] - p[0], px[1] - p[1], px[2] - p[2]);
  const dT = new THREE.Vector3(pt[0] - p[0], pt[1] - p[1], pt[2] - p[2]);
  // dT x dX aponta para fora no lado +Z (+Y no topo, +Z na lateral, +X na frente)
  const n = new THREE.Vector3().crossVectors(dT, dX).normalize();

  return {
    point: new THREE.Vector3(p[0], p[1], p[2] * side),
    normal: new THREE.Vector3(n.x, n.y, n.z * side),
  };
}

// ============================================================================
// CONSTRUÇÃO DA CARROCERIA ESCULPIDA (LOFT PARAMÉTRICO)
// ============================================================================

function buildDenseXStations(): number[] {
  const raw: number[] = [];

  for (let i = 0; i <= 7; i++) {
    raw.push(-2.20 + (i / 7) * 0.38);
  }
  for (let i = 1; i <= 20; i++) {
    const t = i / 20;
    const angle = Math.PI * (1 - t);
    raw.push(REAR_WHEEL_X + Math.cos(angle) * (REAR_ARCH_R + 0.055));
  }
  for (let i = 1; i <= 18; i++) {
    raw.push(-0.84 + (i / 18) * 1.70);
  }
  for (let i = 1; i <= 20; i++) {
    const t = i / 20;
    const angle = Math.PI * (1 - t);
    raw.push(FRONT_WHEEL_X + Math.cos(angle) * (FRONT_ARCH_R + 0.055));
  }
  for (let i = 1; i <= 12; i++) {
    raw.push(1.80 + (i / 12) * 0.44); // até 2.24
  }

  raw.sort((a, b) => a - b);
  const stations: number[] = [raw[0]];
  for (let i = 1; i < raw.length; i++) {
    if (raw[i] - stations[stations.length - 1] > 0.007) {
      stations.push(raw[i]);
    }
  }
  return stations;
}

function createSculptedMainBody(paintMaterial: THREE.MeshPhysicalMaterial): THREE.Mesh {
  const xStations = buildDenseXStations();
  const nx = xStations.length;
  const ns = 32;

  const geo = buildSymmetricLoftGeometry(nx, ns, (ix, is) => {
    const x = xStations[ix];
    const t = is / (ns - 1);
    return sampleMainBodyPoint(x, t);
  });

  const mesh = new THREE.Mesh(geo, paintMaterial);
  mesh.name = 'SculptedMainBody';
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

// ============================================================================
// CABINE FASTBACK, TETO, COLUNAS E VIDROS (SEM BLOCOS FLUTUANTES NO TETO!)
// ============================================================================

function createGreenhouse(
  paintMaterial: THREE.MeshPhysicalMaterial,
  glassMaterial: THREE.MeshPhysicalMaterial,
  trimMaterial: THREE.MeshStandardMaterial
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'Greenhouse';

  const roofCenterY = createMonotoneSpline([
    [-1.78, 0.84],
    [-1.35, 0.96],
    [-0.88, 1.10],
    [-0.35, 1.182],
    [0.05, 1.172],
    [0.32, 1.122],
    [0.65, 0.96],
    [0.94, 0.775],
  ]);

  const roofHalfWidth = createMonotoneSpline([
    [-1.78, 0.54],
    [-1.35, 0.52],
    [-0.88, 0.52],
    [-0.35, 0.555],
    [0.15, 0.58],
    [0.55, 0.64],
    [0.94, 0.71],
  ]);

  const beltWidth = createMonotoneSpline([
    [-1.78, 0.76],
    [-1.25, 0.82],
    [-0.65, 0.81],
    [0.0, 0.79],
    [0.55, 0.79],
    [0.94, 0.77],
  ]);

  const beltY = createMonotoneSpline([
    [-1.78, 0.81],
    [-1.25, 0.835],
    [-0.65, 0.815],
    [0.0, 0.79],
    [0.55, 0.78],
    [0.94, 0.765],
  ]);

  // 1. Teto Pintado contínuo
  const roofGeo = buildSymmetricLoftGeometry(22, 10, (ix, is) => {
    const x = -0.92 + (ix / 21) * (0.28 - -0.92);
    const v = is / 9;
    const z = roofHalfWidth(x) * v;
    const crownDrop = v * v * 0.042;
    const y = roofCenterY(x) - crownDrop;
    return [x, y, z];
  });
  const roofMesh = new THREE.Mesh(roofGeo, paintMaterial);
  roofMesh.castShadow = true;
  roofMesh.receiveShadow = true;
  group.add(roofMesh);

  // 2. Arcos laterais da cabine (Coluna A -> Arco teto -> Coluna C)
  for (const side of [1, -1]) {
    const pillarPoints: THREE.Vector3[] = [];
    const steps = 26;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const x = -1.76 + t * (0.94 - -1.76);
      const z = roofHalfWidth(x) * side;
      const y = roofCenterY(x) - 0.04;
      pillarPoints.push(new THREE.Vector3(x, y, z));
    }
    const pillarCurve = new THREE.CatmullRomCurve3(pillarPoints);
    const pillarGeo = new THREE.TubeGeometry(pillarCurve, 44, 0.036, 10, false);
    const pillarMesh = new THREE.Mesh(pillarGeo, paintMaterial);
    pillarMesh.castShadow = true;
    pillarMesh.receiveShadow = true;
    group.add(pillarMesh);

    const innerPoints = pillarPoints.map(
      (p) => new THREE.Vector3(p.x, p.y - 0.015, p.z - side * 0.012)
    );
    const innerCurve = new THREE.CatmullRomCurve3(innerPoints);
    const innerGeo = new THREE.TubeGeometry(innerCurve, 36, 0.022, 8, false);
    group.add(new THREE.Mesh(innerGeo, trimMaterial));
  }

  // 3. Para-brisa frontal curvo
  const windshieldGeo = buildSymmetricLoftGeometry(16, 12, (ix, is) => {
    const x = 0.25 + (ix / 15) * (0.94 - 0.25);
    const v = is / 11;
    const z = (roofHalfWidth(x) + 0.01) * v;
    const curveDrop = v * v * 0.048;
    const y = roofCenterY(x) - 0.008 - curveDrop;
    return [x, y, z];
  });
  group.add(new THREE.Mesh(windshieldGeo, glassMaterial));

  // 4. Vidro traseiro fastback limpo (sem louvers saindo do teto!)
  const rearGlassGeo = buildSymmetricLoftGeometry(16, 12, (ix, is) => {
    const x = -1.74 + (ix / 15) * (-0.88 - -1.74);
    const v = is / 11;
    const z = (roofHalfWidth(x) - 0.01) * v;
    const curveDrop = v * v * 0.04;
    const y = roofCenterY(x) - 0.012 - curveDrop;
    return [x, y, z];
  });
  group.add(new THREE.Mesh(rearGlassGeo, glassMaterial));

  // Tampa interna do motor (abaixo do vidro traseiro, perfeitamente contida)
  for (let i = 0; i < 3; i++) {
    const lx = -1.16 - i * 0.16;
    const ly = roofCenterY(lx) - 0.075;
    const lw = (roofHalfWidth(lx) - 0.16) * 2;
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.01, lw), trimMaterial);
    slat.position.set(lx, ly, 0);
    slat.rotation.z = 0.22;
    group.add(slat);
  }

  // 5. Vidros laterais em formato de gota esportiva + Moldura Gloss Black + Pilar B
  const glossWindowTrimMat = new THREE.MeshPhysicalMaterial({
    color: 0x06070a,
    metalness: 0.2,
    roughness: 0.10,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
  });

  for (const side of [1, -1]) {
    const sampleSideWin = (u: number, v: number): THREE.Vector3 => {
      const x = -0.96 + u * (0.76 - -0.96);
      const topY = roofCenterY(x) - 0.048;
      const botY = beltY(x) + 0.005;
      const topZ = (roofHalfWidth(x) - 0.008) * side;
      const botZ = (beltWidth(x) - 0.01) * side;

      const y = topY + (botY - topY) * v;
      const bulge = Math.sin(v * Math.PI) * 0.025 * side;
      const z = topZ + (botZ - topZ) * v + bulge;
      return new THREE.Vector3(x, y, z);
    };

    const sideWinGeo = buildSingleSideLoftGeometry(
      20,
      10,
      (ix, is) => {
        const p = sampleSideWin(ix / 19, is / 9);
        return [p.x, p.y, p.z];
      },
      side < 0
    );
    group.add(new THREE.Mesh(sideWinGeo, glassMaterial));

    // Moldura preto brilhante (gloss black window trim) no contorno superior e inferior da janela em gota
    const topTrimPts: THREE.Vector3[] = [];
    const botTrimPts: THREE.Vector3[] = [];
    for (let i = 0; i <= 18; i++) {
      const u = i / 18;
      topTrimPts.push(sampleSideWin(u, 0.02).add(new THREE.Vector3(0, 0, side * 0.005)));
      botTrimPts.push(sampleSideWin(u, 0.98).add(new THREE.Vector3(0, 0, side * 0.006)));
    }
    group.add(
      new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(topTrimPts), 28, 0.012, 8, false),
        glossWindowTrimMat
      )
    );
    group.add(
      new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(botTrimPts), 28, 0.012, 8, false),
        glossWindowTrimMat
      )
    );

    // Pilar B vertical escuro dividindo o vidro da porta da pequena janela traseira (como na foto!)
    const bPillarPts: THREE.Vector3[] = [];
    for (let j = 0; j <= 8; j++) {
      const v = j / 8;
      const u = 0.30 + v * 0.04; // levemente inclinado para frente na base
      bPillarPts.push(sampleSideWin(u, v).add(new THREE.Vector3(0, 0, side * 0.004)));
    }
    group.add(
      new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(bPillarPts), 12, 0.014, 8, false),
        glossWindowTrimMat
      )
    );
  }

  return group;
}

// ============================================================================
// INTERIOR ESPORTIVO (VISÍVEL SOB O VIDRO FUMÊ)
// ============================================================================

function createInterior(
  interiorMaterial: THREE.MeshStandardMaterial,
  paintMaterial: THREE.MeshPhysicalMaterial,
  chromeMaterial: THREE.MeshStandardMaterial
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'Interior';

  const tub = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.36, 1.32), interiorMaterial);
  tub.position.set(-0.08, 0.36, 0);
  group.add(tub);

  const dash = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.24, 1.34), interiorMaterial);
  dash.position.set(0.55, 0.68, 0);
  group.add(dash);

  const consoleBox = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.26, 0.22), interiorMaterial);
  consoleBox.position.set(-0.02, 0.56, 0);
  group.add(consoleBox);

  // Antepara traseira preta fosca 100% contida dentro da cabine (y <= 0.90, |z| <= 0.48 -> zero contato com o vidro!)
  const darkBulkheadMat = new THREE.MeshStandardMaterial({
    color: 0x07080a,
    metalness: 0.05,
    roughness: 0.95,
  });
  const rearBulkhead = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.44, 0.96), darkBulkheadMat);
  rearBulkhead.position.set(-0.66, 0.68, 0);
  group.add(rearBulkhead);

  const rearShelf = new THREE.Mesh(new THREE.BoxGeometry(0.60, 0.26, 0.92), darkBulkheadMat);
  rearShelf.position.set(-1.02, 0.68, 0);
  group.add(rearShelf);

  for (const side of [1, -1]) {
    const seatGroup = new THREE.Group();
    // Posição baixa esportiva (garante folga ampla abaixo do teto de y=1.16 — zero clipping no teto!)
    seatGroup.position.set(-0.20, 0.31, side * 0.34);

    const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.10, 0.40), interiorMaterial);
    cushion.position.set(0.12, 0.04, 0);
    seatGroup.add(cushion);

    const backrest = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.48, 0.38), interiorMaterial);
    backrest.position.set(-0.12, 0.28, 0);
    backrest.rotation.z = 0.30;
    seatGroup.add(backrest);

    const headrest = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, 0.21), interiorMaterial);
    headrest.position.set(-0.21, 0.54, 0);
    headrest.rotation.z = 0.24;
    seatGroup.add(headrest);

    const accent = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.34, 0.07), paintMaterial);
    accent.position.set(-0.07, 0.30, 0);
    accent.rotation.z = 0.30;
    seatGroup.add(accent);

    group.add(seatGroup);
  }

  const steeringGroup = new THREE.Group();
  steeringGroup.position.set(0.32, 0.76, -0.35);
  steeringGroup.rotation.z = -0.32;
  steeringGroup.rotation.y = Math.PI / 2;

  steeringGroup.add(
    new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.018, 10, 28), interiorMaterial)
  );
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.03, 16), chromeMaterial);
  hub.rotation.x = Math.PI / 2;
  steeringGroup.add(hub);
  group.add(steeringGroup);

  return group;
}

// ============================================================================
// FRENTE FIEL À REFERÊNCIA (GRADE SIMÉTRICA SEM CLIPPING, FARÓIS EMBUTIDOS, SPLITTER)
// ============================================================================

function createFrontFascia(
  paintMaterial: THREE.MeshPhysicalMaterial,
  carbonMaterial: THREE.MeshStandardMaterial,
  chromeMaterial: THREE.MeshStandardMaterial,
  trimMaterial: THREE.MeshStandardMaterial,
  headlightMaterial: THREE.MeshStandardMaterial
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'FrontFascia';

  // --------------------------------------------------------------------------
  // 1. GRADE FRONTAL HEXAGONAL LARGA — PERFEITAMENTE SIMÉTRICA E SEM CLIPPING
  // --------------------------------------------------------------------------
  const grilleGroup = new THREE.Group();
  grilleGroup.position.set(2.19, 0.285, 0);
  // Ordem YXZ garante que rotation.x incline apenas para frente/trás (simetria perfeita em Z!)
  grilleGroup.rotation.order = 'YXZ';
  grilleGroup.rotation.y = Math.PI / 2;
  grilleGroup.rotation.x = -0.14;

  // Dimensões ~45% da largura frontal (~0.88 largura x 0.20 altura) com aro cromado mais fino e elegante
  const hexOuter = new THREE.Shape();
  hexOuter.moveTo(-0.35, 0.098);
  hexOuter.lineTo(0.35, 0.098);
  hexOuter.lineTo(0.45, 0.0);
  hexOuter.lineTo(0.32, -0.098);
  hexOuter.lineTo(-0.32, -0.098);
  hexOuter.lineTo(-0.45, 0.0);
  hexOuter.closePath();

  const hexHole = new THREE.Path();
  hexHole.moveTo(-0.33, 0.082);
  hexHole.lineTo(0.33, 0.082);
  hexHole.lineTo(0.426, 0.0);
  hexHole.lineTo(0.30, -0.082);
  hexHole.lineTo(-0.30, -0.082);
  hexHole.lineTo(-0.426, 0.0);
  hexHole.closePath();
  hexOuter.holes.push(hexHole);

  const chromeFrameGeo = new THREE.ExtrudeGeometry(hexOuter, {
    depth: 0.036,
    bevelEnabled: true,
    bevelThickness: 0.006,
    bevelSize: 0.005,
    bevelSegments: 3,
  });
  chromeFrameGeo.center();
  const chromeFrame = new THREE.Mesh(chromeFrameGeo, chromeMaterial);
  grilleGroup.add(chromeFrame);

  // Fundo escuro profundo da grade (atrás do aro cromado)
  const hexBackShape = new THREE.Shape();
  hexBackShape.moveTo(-0.33, 0.084);
  hexBackShape.lineTo(0.33, 0.084);
  hexBackShape.lineTo(0.425, 0.0);
  hexBackShape.lineTo(0.30, -0.084);
  hexBackShape.lineTo(-0.30, -0.084);
  hexBackShape.lineTo(-0.425, 0.0);
  hexBackShape.closePath();

  const backMesh = new THREE.Mesh(
    new THREE.ExtrudeGeometry(hexBackShape, { depth: 0.08, bevelEnabled: false }),
    trimMaterial
  );
  backMesh.position.z = -0.085;
  grilleGroup.add(backMesh);

  // 3 barras horizontais finas escuras + filete cromado central
  for (const yOff of [-0.04, 0.0, 0.04]) {
    const slatW = yOff === 0 ? 0.82 : 0.70;
    const slat = new THREE.Mesh(new THREE.BoxGeometry(slatW, 0.011, 0.028), trimMaterial);
    slat.position.set(0, yOff, 0.004);
    grilleGroup.add(slat);
  }
  const chromeBar = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.008, 0.018), chromeMaterial);
  chromeBar.position.set(0, 0.0, 0.02);
  grilleGroup.add(chromeBar);

  // Emblema "V" cromado nítido no centro da grade (com base escura para contraste)
  const badgeBack = new THREE.Mesh(new THREE.CircleGeometry(0.056, 20), trimMaterial);
  badgeBack.position.set(0, 0, 0.021);
  grilleGroup.add(badgeBack);

  const vShape = new THREE.Shape();
  vShape.moveTo(0, -0.052);
  vShape.lineTo(0.050, 0.046);
  vShape.lineTo(0.028, 0.054);
  vShape.lineTo(0, -0.016);
  vShape.lineTo(-0.028, 0.054);
  vShape.lineTo(-0.050, 0.046);
  vShape.closePath();

  const emblemGeo = new THREE.ExtrudeGeometry(vShape, {
    depth: 0.014,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.003,
    bevelSegments: 2,
  });
  emblemGeo.center();
  const emblem = new THREE.Mesh(emblemGeo, chromeMaterial);
  emblem.position.set(0, 0.002, 0.032);
  grilleGroup.add(emblem);

  group.add(grilleGroup);

  // --------------------------------------------------------------------------
  // 2. ENTRADAS DE AR FRONTAIS LATERAIS TRAPEZOIDAIS (SEM CLIPPING) + CANARDS
  // --------------------------------------------------------------------------
  for (const side of [1, -1]) {
    const intakeGroup = new THREE.Group();
    intakeGroup.position.set(2.07, 0.27, side * 0.65);
    intakeGroup.rotation.order = 'YXZ';
    intakeGroup.rotation.y = Math.PI / 2 - side * 0.42;
    intakeGroup.rotation.x = -0.10;

    // Forma trapezoidal/triangular agressiva espelhada perfeitamente entre lado esquerdo e direito
    const trapInner = new THREE.Shape();
    trapInner.moveTo(-0.22 * side, 0.098);
    trapInner.lineTo(0.20 * side, 0.025);
    trapInner.lineTo(0.22 * side, -0.082);
    trapInner.lineTo(-0.23 * side, -0.094);
    trapInner.closePath();

    // Fundo escuro profundo (tela interna)
    const intakeBack = new THREE.Mesh(
      new THREE.ExtrudeGeometry(trapInner, { depth: 0.07, bevelEnabled: false }),
      trimMaterial
    );
    intakeBack.position.z = -0.068;
    intakeGroup.add(intakeBack);

    // Moldura em fibra de carbono
    const trapOuter = new THREE.Shape();
    trapOuter.moveTo(-0.24 * side, 0.114);
    trapOuter.lineTo(0.22 * side, 0.042);
    trapOuter.lineTo(0.24 * side, -0.098);
    trapOuter.lineTo(-0.25 * side, -0.110);
    trapOuter.closePath();
    trapOuter.holes.push(trapInner);

    const intakeFrame = new THREE.Mesh(
      new THREE.ExtrudeGeometry(trapOuter, {
        depth: 0.036,
        bevelEnabled: true,
        bevelThickness: 0.007,
        bevelSize: 0.006,
        bevelSegments: 2,
      }),
      carbonMaterial
    );
    intakeFrame.position.z = -0.01;
    intakeGroup.add(intakeFrame);

    // Lábio inferior pintado na cor do carro (como na reference.png!)
    const lowerLip = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.032, 0.045), paintMaterial);
    lowerLip.position.set(0, -0.106, 0.01);
    intakeGroup.add(lowerLip);

    // Aleta divisória horizontal em carbono
    const divBar = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.014, 0.032), carbonMaterial);
    divBar.position.set(0, -0.015, 0.012);
    intakeGroup.add(divBar);

    group.add(intakeGroup);

    // Canard diagonal fino e elegante mais acima na lateral pintada do para-choque dianteiro
    const canardGeo = buildSingleSideLoftGeometry(
      12,
      4,
      (ix, is) => {
        const u = ix / 11; // 0 = trás (x=1.80) -> 1 = frente (x=2.04)
        const v = is / 3; // 0 = raiz colada na lataria -> 1 = ponta externa (+3.6cm)
        const cx = 1.80 + u * 0.24;
        const ct = 0.56 + u * 0.12;
        const { point, normal } = sampleMainBodyPointAndNormal(cx, ct, side);
        const reach = Math.pow(Math.sin(u * Math.PI), 0.75) * 0.036 * v;
        const lift = v * 0.010;
        return [
          point.x + normal.x * (reach - 0.004),
          point.y + lift,
          point.z + normal.z * (reach - 0.004),
        ];
      },
      side < 0
    );
    const canardMat = carbonMaterial.clone();
    canardMat.side = THREE.DoubleSide;
    group.add(new THREE.Mesh(canardGeo, canardMat));
  }

  // --------------------------------------------------------------------------
  // 3. FARÓIS LED EM FENDA BAIXA, HORIZONTAL E AFIADA (4 CUBOS LED + DRL)
  // --------------------------------------------------------------------------
  const glossBlackHousingMat = new THREE.MeshPhysicalMaterial({
    color: 0x07080b,
    metalness: 0.2,
    roughness: 0.12,
    clearcoat: 1.0,
    side: THREE.DoubleSide,
  });

  const clearLensMaterial = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    metalness: 0.05,
    roughness: 0.04,
    transparent: true,
    opacity: 0.15,
    clearcoat: 1.0,
    reflectivity: 1.0,
  });

  // Fenda alargada horizontalmente e baixa apontando para a quina superior da grade
  const sampleHeadlight = (
    u: number, // 0 = ponta externa no paralama (x=1.66) -> 1 = ponta interna apontando para a grade (x=2.15)
    v: number, // 0 = borda superior -> 1 = borda inferior (linha DRL)
    side: number,
    normalOffset: number
  ): THREE.Vector3 => {
    const x = 1.66 + u * 0.49;
    const wedge = Math.sin(u * Math.PI);
    // Ponta externa mais baixa (t=0.575) -> ângulo horizontal agressivo na vista frontal!
    const tCenter = 0.575 - u * 0.165;
    const halfSpan = 0.008 + wedge * 0.032;
    const t = tCenter - halfSpan + v * (halfSpan * 2);

    const { point, normal } = sampleMainBodyPointAndNormal(x, t, side);
    return point.addScaledVector(normal, normalOffset);
  };

  for (const side of [1, -1]) {
    const housingGeo = buildSingleSideLoftGeometry(
      18,
      7,
      (ix, is) => {
        const u = ix / 17;
        const v = is / 6;
        const p = sampleHeadlight(u, v, side, 0.008);
        return [p.x, p.y, p.z];
      },
      side < 0
    );
    group.add(new THREE.Mesh(housingGeo, glossBlackHousingMat));

    // Faixa DRL branca emissiva contínua bem definida na borda inferior
    const drlPts: THREE.Vector3[] = [];
    for (let i = 0; i <= 16; i++) {
      const u = 0.02 + (i / 16) * 0.96;
      drlPts.push(sampleHeadlight(u, 0.87, side, 0.0115));
    }
    const drlCurve = new THREE.CatmullRomCurve3(drlPts);
    group.add(
      new THREE.Mesh(new THREE.TubeGeometry(drlCurve, 28, 0.0075, 8, false), headlightMaterial)
    );

    // 4 cubos/módulos LED bem definidos conformados rentes à curva
    for (let k = 0; k < 4; k++) {
      const u0 = 0.13 + k * 0.18;
      const u1 = u0 + 0.13;
      const projGeo = buildSingleSideLoftGeometry(
        5,
        4,
        (ix, is) => {
          const uu = u0 + (ix / 4) * (u1 - u0);
          const vv = 0.22 + (is / 3) * 0.46;
          const p = sampleHeadlight(uu, vv, side, 0.011);
          return [p.x, p.y, p.z];
        },
        side < 0
      );
      group.add(new THREE.Mesh(projGeo, headlightMaterial));
    }

    const lensGeo = buildSingleSideLoftGeometry(
      18,
      7,
      (ix, is) => {
        const u = ix / 17;
        const v = is / 6;
        const p = sampleHeadlight(u, v, side, 0.0135);
        return [p.x, p.y, p.z];
      },
      side < 0
    );
    group.add(new THREE.Mesh(lensGeo, clearLensMaterial));
  }

  // --------------------------------------------------------------------------
  // 4. DUAS FENDAS LONGITUDINAIS ESTREITAS E INTEGRADAS NO CAPÔ (HOOD VENTS)
  // --------------------------------------------------------------------------
  for (const side of [1, -1]) {
    const ventGeo = buildSingleSideLoftGeometry(
      14,
      6,
      (ix, is) => {
        const u = ix / 13;
        const v = is / 5;
        const x = 1.12 + u * 0.52;
        const taper = Math.sin(u * Math.PI);
        const tCenter = 0.285 - u * 0.015;
        const halfW = 0.006 + taper * 0.020; // fenda estreita e elegante!
        const t = tCenter - halfW + v * (halfW * 2);
        const { point, normal } = sampleMainBodyPointAndNormal(x, t, side);
        point.addScaledVector(normal, 0.004);
        return [point.x, point.y, point.z];
      },
      side < 0
    );
    group.add(new THREE.Mesh(ventGeo, trimMaterial));
  }

  // --------------------------------------------------------------------------
  // 5. SPLITTER FRONTAL JUSTO AO PARA-CHOQUE + WINGLETS COMPACTOS + FECHAMENTO
  // --------------------------------------------------------------------------
  // Painel de fechamento escuro entre a grade central e o splitter (elimina vão vazio frontal!)
  const chinBack = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.11, 1.38), trimMaterial);
  chinBack.position.set(2.08, 0.18, 0);
  group.add(chinBack);

  const splitterShape = new THREE.Shape();
  splitterShape.moveTo(1.74, -0.905);
  splitterShape.lineTo(2.00, -0.84);
  splitterShape.quadraticCurveTo(2.21, -0.62, 2.24, 0);
  splitterShape.quadraticCurveTo(2.21, 0.62, 2.00, 0.84);
  splitterShape.lineTo(1.74, 0.905);
  splitterShape.lineTo(1.62, 0.84);
  splitterShape.lineTo(1.62, -0.84);
  splitterShape.closePath();

  const splitterGeo = new THREE.ExtrudeGeometry(splitterShape, {
    depth: 0.020,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.004,
    bevelSegments: 2,
  });
  splitterGeo.rotateX(Math.PI / 2);
  const splitter = new THREE.Mesh(splitterGeo, carbonMaterial);
  splitter.position.set(0, 0.125, 0);
  splitter.castShadow = true;
  splitter.receiveShadow = true;
  group.add(splitter);

  for (const side of [1, -1]) {
    // Duas hastes verticais (struts) discretas sob a grade central (sem abinhas cinzas nas pontas!)
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.068, 0.014), carbonMaterial);
    strut.position.set(2.14, 0.155, side * 0.24);
    strut.rotation.z = -0.28;
    group.add(strut);
  }

  return group;
}

// ============================================================================
// LATERAIS, ENTRADA DE AR EM "C"/BUMERANGUE, SAIAS E PORTAS INTEGRADAS
// ============================================================================

function createSideAeroAndIntakes(
  carbonMaterial: THREE.MeshStandardMaterial,
  trimMaterial: THREE.MeshStandardMaterial
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'SideAero';

  for (const side of [1, -1]) {
    // Saia lateral fina e baixa em fibra de carbono
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.024, 0.14), carbonMaterial);
    skirt.position.set(0.01, 0.128, side * 0.90);
    skirt.castShadow = true;
    skirt.receiveShadow = true;
    group.add(skirt);

    // Fin traseira pequena e afiada antes da roda traseira (como na referência!)
    const rearFinShape = new THREE.Shape();
    rearFinShape.moveTo(0, 0);
    rearFinShape.lineTo(0.22, 0);
    rearFinShape.lineTo(0.06, 0.088);
    rearFinShape.lineTo(0, 0.082);
    rearFinShape.closePath();

    const rearFin = new THREE.Mesh(
      new THREE.ExtrudeGeometry(rearFinShape, {
        depth: 0.012,
        bevelEnabled: true,
        bevelThickness: 0.003,
        bevelSize: 0.003,
        bevelSegments: 2,
      }),
      carbonMaterial
    );
    rearFin.position.set(-0.88, 0.118, side * 0.945 - (side < 0 ? 0.012 : 0));
    group.add(rearFin);

    // Fin dianteira compacta atrás da roda dianteira
    const frontFinShape = new THREE.Shape();
    frontFinShape.moveTo(0, 0);
    frontFinShape.lineTo(0.15, 0);
    frontFinShape.lineTo(0.15, 0.062);
    frontFinShape.lineTo(0.02, 0.032);
    frontFinShape.closePath();

    const frontFin = new THREE.Mesh(
      new THREE.ExtrudeGeometry(frontFinShape, {
        depth: 0.012,
        bevelEnabled: true,
        bevelThickness: 0.0025,
        bevelSize: 0.0025,
        bevelSegments: 2,
      }),
      carbonMaterial
    );
    frontFin.position.set(0.74, 0.118, side * 0.935 - (side < 0 ? 0.012 : 0));
    group.add(frontFin);

    // Entrada de ar lateral em "C"/bumerangue esguia conformada à superfície até logo abaixo da cintura (y ~ 0.77)
    const scoopGeo = buildSingleSideLoftGeometry(
      18,
      6,
      (ix, is) => {
        const u = ix / 17; // 0 = base (y~0.20) -> 1 = topo esguio logo abaixo da cintura (y~0.77)
        const v = is / 5; // 0 = borda dianteira -> 1 = borda traseira
        // Curva em "C" acompanhando a transição porta -> para-lama traseiro
        const xCenter = -0.45 - Math.pow(u, 0.92) * 0.22 - Math.sin(u * Math.PI) * 0.03;
        // Largura afina suavemente nas pontas (especialmente em ponta esguia no topo!)
        const halfW = 0.018 + Math.sin(u * Math.PI) * 0.078 * (1 - u * 0.38);
        const x = xCenter - halfW + v * (halfW * 2);
        // t vai da parte inferior (0.94) até logo abaixo do ombro/cintura (0.48)
        const t = 0.94 - u * 0.46;
        const { point, normal } = sampleMainBodyPointAndNormal(x, t, side);
        point.addScaledVector(normal, 0.005);
        return [point.x, point.y, point.z];
      },
      side < 0
    );
    const scoopMat = trimMaterial.clone();
    scoopMat.side = THREE.DoubleSide;
    group.add(new THREE.Mesh(scoopGeo, scoopMat));

    // Lábio fino em fibra de carbono rente à borda traseira da entrada em "C" (sem saltar acima do ombro!)
    const scoopLipPts: THREE.Vector3[] = [];
    for (let i = 0; i <= 16; i++) {
      const u = i / 16;
      const xCenter = -0.45 - Math.pow(u, 0.92) * 0.22 - Math.sin(u * Math.PI) * 0.03;
      const halfW = 0.018 + Math.sin(u * Math.PI) * 0.078 * (1 - u * 0.38);
      const x = xCenter - halfW;
      const t = 0.94 - u * 0.46;
      const { point, normal } = sampleMainBodyPointAndNormal(x, t, side);
      scoopLipPts.push(point.addScaledVector(normal, 0.009));
    }
    group.add(
      new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(scoopLipPts), 24, 0.010, 8, false),
        carbonMaterial
      )
    );

    // Detalhe discreto atrás da roda dianteira
    const fenderVent = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.018, 0.014), trimMaterial);
    fenderVent.position.set(0.77, 0.56, side * 0.95);
    group.add(fenderVent);
  }

  return group;
}

/**
 * Portas funcionais perfeitamente integradas à curvatura exata da carroceria
 * (sem degrau chapado ou corte reto) + retrovisores aerodinâmicos em gota em carbono.
 */
function createFunctionalDoors(
  paintMaterial: THREE.MeshPhysicalMaterial,
  carbonMaterial: THREE.MeshStandardMaterial,
  trimMaterial: THREE.MeshStandardMaterial
): { left: THREE.Group; right: THREE.Group } {
  const buildDoor = (side: 1 | -1): THREE.Group => {
    const pivotX = 0.68;
    const pivotY = 0.55;
    const pivotZ = side * 0.91;

    const doorPivot = new THREE.Group();
    doorPivot.name = side > 0 ? 'DoorRight' : 'DoorLeft';
    doorPivot.position.set(pivotX, pivotY, pivotZ);

    // Painel esculpido conformado exatamente à superfície sampleMainBodyPoint (sem degrau!)
    const doorGeo = buildSingleSideLoftGeometry(
      16,
      12,
      (ix, is) => {
        const u = ix / 15;
        const v = is / 11;

        const rearX = -0.44 + (1 - v) * -0.10;
        const frontX = 0.66;
        const wx = rearX + u * (frontX - rearX);
        const t = 0.45 + v * 0.46;

        const [bx, by, bz] = sampleMainBodyPoint(wx, t);
        const offset = 0.0025;

        return [bx - pivotX, by - pivotY, (bz + offset) * side - pivotZ];
      },
      side < 0
    );

    const doorPanel = new THREE.Mesh(doorGeo, paintMaterial);
    doorPanel.castShadow = true;
    doorPanel.receiveShadow = true;
    doorPivot.add(doorPanel);

    // Maçaneta embutida fina
    const [hx, hy, hz] = sampleMainBodyPoint(-0.18, 0.50);
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.014, 0.010), trimMaterial);
    handle.position.set(hx - pivotX, hy - pivotY, (hz + 0.007) * side - pivotZ);
    doorPivot.add(handle);

    // Retrovisor aerodinâmico em gota esculpida em fibra de carbono com haste dupla elegante
    const mirrorGroup = new THREE.Group();
    const [mx, my, mz] = sampleMainBodyPoint(0.46, 0.45);
    mirrorGroup.position.set(mx - pivotX, my - pivotY + 0.012, mz * side - pivotZ);

    // Haste dupla aerodinâmica saindo da porta
    const stalkUpper = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.035, 0.005, 0),
      new THREE.Vector3(0.005, 0.032, side * 0.06),
      new THREE.Vector3(-0.02, 0.048, side * 0.12),
    ]);
    const stalkLower = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.01, -0.005, 0),
      new THREE.Vector3(-0.02, 0.018, side * 0.06),
      new THREE.Vector3(-0.03, 0.038, side * 0.12),
    ]);
    mirrorGroup.add(
      new THREE.Mesh(new THREE.TubeGeometry(stalkUpper, 10, 0.007, 8, false), carbonMaterial),
      new THREE.Mesh(new THREE.TubeGeometry(stalkLower, 10, 0.006, 8, false), carbonMaterial)
    );

    // Carcaça em gota aerodinâmica arredondada (sem parecer retângulo na vista frontal!)
    const dropGeo = new THREE.SphereGeometry(0.068, 20, 14);
    const dPos = dropGeo.attributes.position;
    for (let i = 0; i < dPos.count; i++) {
      let vx = dPos.getX(i);
      let vy = dPos.getY(i);
      let vz = dPos.getZ(i);
      // Estica em gota pontuda para frente (+X) e achatada em altura (Y)
      const taper = vx > 0 ? 1 - (vx / 0.068) * 0.45 : 1.0;
      vx *= 1.65;
      vy *= 0.48 * taper;
      vz *= 1.15 * taper;
      dPos.setXYZ(i, vx, vy, vz);
    }
    dropGeo.computeVertexNormals();
    const cap = new THREE.Mesh(dropGeo, carbonMaterial);
    cap.position.set(-0.025, 0.046, side * 0.145);
    cap.rotation.y = side * 0.18;
    cap.castShadow = true;
    mirrorGroup.add(cap);

    doorPivot.add(mirrorGroup);

    return doorPivot;
  };

  return {
    left: buildDoor(1),
    right: buildDoor(-1),
  };
}

// ============================================================================
// TRASEIRA INTEGRADA, LANTERNAS VERMELHO LED PURO E AEROFÓLIO GT REFINADO
// ============================================================================

function createRearFasciaAndSpoiler(
  carbonMaterial: THREE.MeshStandardMaterial,
  chromeMaterial: THREE.MeshStandardMaterial,
  trimMaterial: THREE.MeshStandardMaterial,
  taillightMaterial: THREE.MeshStandardMaterial
): { rearGroup: THREE.Group; spoilerGroup: THREE.Group } {
  const rearGroup = new THREE.Group();
  rearGroup.name = 'RearFascia';

  // 1. Painel traseiro horizontal afinado + Parede sólida escura fechando 100% do difusor ao painel (ZERO buraco!)
  const rearFasciaGeo = buildSymmetricLoftGeometry(8, 10, (ix, is) => {
    const u = ix / 7; // altura y: 0.46 -> 0.72
    const v = is / 9; // largura z: 0 -> 0.76
    const y = 0.46 + u * 0.26;
    const z = v * (0.76 - u * 0.04);
    const x = -2.185 + v * v * 0.10;
    return [x, y, z];
  });
  rearGroup.add(new THREE.Mesh(rearFasciaGeo, trimMaterial));

  // Fechamento traseiro curvo cobrindo y = 0.14..0.66 e z = -0.84..+0.84, recuado por dentro da casca vermelha
  const rearLowerCurveGeo = buildSymmetricLoftGeometry(8, 12, (ix, is) => {
    const u = ix / 7; // altura y: 0.14 -> 0.66
    const v = is / 11; // largura z: 0 -> 0.84
    const y = 0.14 + u * 0.52;
    const z = v * 0.84;
    const x = -2.07 + v * v * 0.16;
    return [x, y, z];
  });
  const rearCloseMat = trimMaterial.clone();
  rearCloseMat.side = THREE.DoubleSide;
  rearGroup.add(new THREE.Mesh(rearLowerCurveGeo, rearCloseMat));

  // Antepara interna traseira (x = -2.00..-1.72, y = 0.16..0.66, z = -0.81..+0.81 -> 100% livre das rodas e interna)
  const rearUnderClose = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.50, 1.62), trimMaterial);
  rearUnderClose.position.set(-1.86, 0.41, 0);
  rearGroup.add(rearUnderClose);

  // 2. Lanternas traseiras LED horizontais finas em VERMELHO INTENSO PURO
  for (const side of [1, -1]) {
    const tlCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-2.195, 0.68, side * 0.24),
      new THREE.Vector3(-2.175, 0.685, side * 0.54),
      new THREE.Vector3(-2.125, 0.675, side * 0.76),
    ]);
    const tlMain = new THREE.Mesh(
      new THREE.TubeGeometry(tlCurve, 18, 0.015, 8, false),
      taillightMaterial
    );
    rearGroup.add(tlMain);

    const tlLowerCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-2.19, 0.645, side * 0.34),
      new THREE.Vector3(-2.168, 0.648, side * 0.58),
      new THREE.Vector3(-2.13, 0.64, side * 0.74),
    ]);
    const tlLower = new THREE.Mesh(
      new THREE.TubeGeometry(tlLowerCurve, 14, 0.008, 6, false),
      taillightMaterial
    );
    rearGroup.add(tlLower);
  }

  // Filete central LED vermelho ligando as lanternas
  const centerBar = new THREE.Mesh(
    new THREE.BoxGeometry(0.018, 0.012, 0.48),
    taillightMaterial
  );
  centerBar.position.set(-2.196, 0.68, 0);
  rearGroup.add(centerBar);

  // 3. Difusor traseiro em fibra de carbono com 6 aletas verticais
  const diffuserBase = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.036, 1.50), carbonMaterial);
  diffuserBase.position.set(-2.01, 0.20, 0);
  diffuserBase.rotation.z = 0.26;
  diffuserBase.castShadow = true;
  rearGroup.add(diffuserBase);

  const finZPositions = [-0.58, -0.35, -0.13, 0.13, 0.35, 0.58];
  for (const fz of finZPositions) {
    const finShape = new THREE.Shape();
    finShape.moveTo(0, 0);
    finShape.lineTo(0.35, 0.085);
    finShape.lineTo(0.35, 0.155);
    finShape.lineTo(-0.02, 0.135);
    finShape.closePath();

    const fin = new THREE.Mesh(
      new THREE.ExtrudeGeometry(finShape, {
        depth: 0.015,
        bevelEnabled: true,
        bevelThickness: 0.003,
        bevelSize: 0.003,
        bevelSegments: 2,
      }),
      carbonMaterial
    );
    fin.position.set(-2.20, 0.125, fz - 0.0075);
    rearGroup.add(fin);
  }

  // 4. Ponteiras de escape duplas cromadas (4 ponteiras)
  for (const side of [1, -1]) {
    for (const offset of [0.22, 0.34]) {
      const tipOuter = new THREE.Mesh(
        new THREE.CylinderGeometry(0.042, 0.044, 0.15, 20),
        chromeMaterial
      );
      tipOuter.rotation.z = Math.PI / 2;
      tipOuter.position.set(-2.17, 0.285, side * offset);
      rearGroup.add(tipOuter);

      const tipInner = new THREE.Mesh(
        new THREE.CylinderGeometry(0.032, 0.032, 0.155, 16),
        trimMaterial
      );
      tipInner.rotation.z = Math.PI / 2;
      tipInner.position.set(-2.175, 0.285, side * offset);
      rearGroup.add(tipInner);
    }
  }

  // 5. Aerofólio GT em Fibra de Carbono com endplates afilados e inclinados
  const spoilerGroup = new THREE.Group();
  spoilerGroup.name = 'GTSpoiler';

  const airfoil = new THREE.Shape();
  airfoil.moveTo(0.14, 0.012);
  airfoil.quadraticCurveTo(0.02, 0.035, -0.15, 0.016);
  airfoil.lineTo(-0.16, 0.004);
  airfoil.quadraticCurveTo(0.0, 0.002, 0.14, -0.008);
  airfoil.closePath();

  const wingSpan = 1.68;
  const wingGeo = new THREE.ExtrudeGeometry(airfoil, {
    depth: wingSpan,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.005,
    bevelSegments: 2,
  });
  wingGeo.translate(0, 0, -wingSpan / 2);

  const wPos = wingGeo.attributes.position;
  for (let i = 0; i < wPos.count; i++) {
    const pz = wPos.getZ(i);
    const normZ = pz / (wingSpan / 2);
    wPos.setY(i, wPos.getY(i) - normZ * normZ * 0.026);
    wPos.setX(i, wPos.getX(i) - normZ * normZ * 0.048);
  }
  wingGeo.computeVertexNormals();

  const wingMesh = new THREE.Mesh(wingGeo, carbonMaterial);
  wingMesh.position.set(-2.05, 1.075, 0);
  wingMesh.rotation.z = -0.09;
  wingMesh.castShadow = true;
  spoilerGroup.add(wingMesh);

  for (const side of [1, -1]) {
    // Hastes swan-neck
    const strutShape = new THREE.Shape();
    strutShape.moveTo(0.28, 0.0);
    strutShape.lineTo(0.35, 0.0);
    strutShape.quadraticCurveTo(0.15, 0.18, 0.02, 0.275);
    strutShape.lineTo(-0.08, 0.245);
    strutShape.lineTo(-0.06, 0.21);
    strutShape.quadraticCurveTo(0.08, 0.19, 0.28, 0.0);
    strutShape.closePath();

    const strut = new THREE.Mesh(
      new THREE.ExtrudeGeometry(strutShape, {
        depth: 0.022,
        bevelEnabled: true,
        bevelThickness: 0.004,
        bevelSize: 0.004,
        bevelSegments: 2,
      }),
      carbonMaterial
    );
    strut.position.set(-2.06, 0.82, side * 0.34 - 0.011);
    strut.castShadow = true;
    spoilerGroup.add(strut);

    // Endplates estilizados, mais baixos e estreitos (lâmina aero inclinada como na foto!)
    const endplateShape = new THREE.Shape();
    endplateShape.moveTo(-0.18, -0.022);
    endplateShape.lineTo(0.14, -0.028);
    endplateShape.lineTo(0.155, 0.012);
    endplateShape.lineTo(-0.155, 0.072);
    endplateShape.closePath();

    const endplate = new THREE.Mesh(
      new THREE.ExtrudeGeometry(endplateShape, {
        depth: 0.010,
        bevelEnabled: true,
        bevelThickness: 0.003,
        bevelSize: 0.003,
        bevelSegments: 3,
      }),
      carbonMaterial
    );
    endplate.position.set(-2.08, 1.052, side * (wingSpan / 2) - (side < 0 ? 0.010 : 0));
    endplate.castShadow = true;
    spoilerGroup.add(endplate);
  }

  return { rearGroup, spoilerGroup };
}

// ============================================================================
// CHASSI INFERIOR & CAIXAS DE RODA INTERNAS (SEM PEÇAS ABAIXO DE Y = 0.14!)
// ============================================================================

function createUnderbodyAndWheelWells(trimMaterial: THREE.MeshStandardMaterial): THREE.Group {
  const group = new THREE.Group();
  group.name = 'Underbody';

  // Assoalho fechado bem acima do chão (y = 0.145)
  const floor = new THREE.Mesh(new THREE.BoxGeometry(3.80, 0.05, 1.54), trimMaterial);
  floor.position.set(0.02, 0.155, 0);
  group.add(floor);

  const wellMat = trimMaterial.clone();
  wellMat.side = THREE.DoubleSide;

  const wells = [
    { x: FRONT_WHEEL_X, y: FRONT_WHEEL_Y, r: FRONT_ARCH_R - 0.004, w: 0.34 },
    { x: REAR_WHEEL_X, y: REAR_WHEEL_Y, r: REAR_ARCH_R - 0.004, w: 0.38 },
  ];

  for (const w of wells) {
    for (const side of [1, -1]) {
      // Arco superior interno da caixa de roda (somente metade superior: nunca toca o chão!)
      const linerGeo = new THREE.CylinderGeometry(
        w.r,
        w.r,
        w.w,
        24,
        1,
        true,
        0,
        Math.PI
      );
      linerGeo.rotateX(Math.PI / 2);
      linerGeo.rotateZ(Math.PI / 2);
      const liner = new THREE.Mesh(linerGeo, wellMat);
      liner.position.set(w.x, w.y, side * 0.77);
      group.add(liner);

      // Parede interna da caixa de roda: apenas SEMICÍRCULO SUPERIOR (thetaLength = PI)
      // para nunca ultrapassar o assoalho ou projetar sombra circular no chão!
      const backWall = new THREE.Mesh(
        new THREE.CircleGeometry(w.r, 24, 0, Math.PI),
        wellMat
      );
      backWall.position.set(w.x, w.y, side * 0.62);
      group.add(backWall);
    }
  }

  return group;
}

// ============================================================================
// RODAS FORJADAS 5 RAIOS DUPLOS EM Y (ARO 77% + PNEU PERFIL ULTRA-BAIXO)
// ============================================================================

function createWheelUnit(
  isFront: boolean,
  side: 1 | -1,
  tireMaterial: THREE.MeshStandardMaterial,
  wheelMaterial: THREE.MeshStandardMaterial,
  brakeDiscMaterial: THREE.MeshStandardMaterial,
  brakeCaliperMaterial: THREE.MeshStandardMaterial
): { assembly: THREE.Group; spinGroup: THREE.Group } {
  const assembly = new THREE.Group();
  assembly.name = `WheelAssembly_${isFront ? 'F' : 'R'}_${side > 0 ? 'R' : 'L'}`;

  const spinGroup = new THREE.Group();
  spinGroup.name = 'WheelSpinGroup';
  assembly.add(spinGroup);

  const outerR = isFront ? FRONT_WHEEL_R : REAR_WHEEL_R;
  const rimR = outerR * 0.775; // aro grande esportivo (77.5%), flanco ultra-baixo!
  const width = isFront ? 0.275 : 0.325;
  const hw = width / 2;

  // 1. Pneu perfil ultra-baixo via LatheGeometry (tocando exatamente y = 0)
  const tirePts: THREE.Vector2[] = [
    new THREE.Vector2(rimR - 0.004, -hw + 0.012),
    new THREE.Vector2(rimR + 0.02, -hw),
    new THREE.Vector2(outerR - 0.018, -hw + 0.004),
    new THREE.Vector2(outerR, -hw + 0.026),
    new THREE.Vector2(outerR + 0.002, 0),
    new THREE.Vector2(outerR, hw - 0.026),
    new THREE.Vector2(outerR - 0.018, hw - 0.004),
    new THREE.Vector2(rimR + 0.02, hw),
    new THREE.Vector2(rimR - 0.004, hw - 0.012),
  ];
  const tireGeo = new THREE.LatheGeometry(tirePts, 44);
  tireGeo.rotateX(Math.PI / 2);
  const tireMesh = new THREE.Mesh(tireGeo, tireMaterial);
  tireMesh.castShadow = true;
  tireMesh.receiveShadow = true;
  spinGroup.add(tireMesh);

  // 2. Aro externo forjado (barrel + lip fino e preciso + borda externa polida)
  const rimPts: THREE.Vector2[] = [
    new THREE.Vector2(rimR - 0.02, -hw + 0.018),
    new THREE.Vector2(rimR + 0.002, -hw + 0.012),
    new THREE.Vector2(rimR + 0.002, hw - 0.012),
    new THREE.Vector2(rimR - 0.012, hw - 0.008),
    new THREE.Vector2(rimR - 0.022, hw - 0.042),
    new THREE.Vector2(rimR - 0.022, -hw + 0.025),
  ];
  const rimGeo = new THREE.LatheGeometry(rimPts, 44);
  rimGeo.rotateX(Math.PI / 2);
  spinGroup.add(new THREE.Mesh(rimGeo, wheelMaterial));

  // Borda externa polida (machined lip) para destacar o contorno do aro contra o pneu
  const lipMat = new THREE.MeshStandardMaterial({
    color: 0x8e96a2,
    metalness: 0.75,
    roughness: 0.22,
  });
  const lipRing = new THREE.Mesh(new THREE.TorusGeometry(rimR - 0.004, 0.0055, 10, 48), lipMat);
  lipRing.position.z = side * (hw - 0.011);
  spinGroup.add(lipRing);

  // 3. 5 Raios Duplos em Y RADIAIS EM 360° (tronco até 39% do raio + 5 pares estreitos em Y!)
  const faceZ = side * (hw - 0.014);
  const hubZ = side * (hw - 0.092);
  const outAxis = new THREE.Vector3(0, 0, side);

  const orientSpokeBar = (
    mesh: THREE.Mesh,
    pStart: THREE.Vector3,
    pEnd: THREE.Vector3
  ) => {
    const dir = new THREE.Vector3().subVectors(pEnd, pStart).normalize();
    const orthoOut = outAxis
      .clone()
      .addScaledVector(dir, -outAxis.dot(dir))
      .normalize();
    const tangent = new THREE.Vector3().crossVectors(dir, orthoOut).normalize();
    const basis = new THREE.Matrix4().makeBasis(tangent, dir, orthoOut);
    if (basis.determinant() < 0) {
      tangent.negate();
      basis.makeBasis(tangent, dir, orthoOut);
    }
    mesh.position.copy(pStart).add(pEnd).multiplyScalar(0.5);
    mesh.quaternion.setFromRotationMatrix(basis);
  };

  for (let i = 0; i < 5; i++) {
    const baseAngle = (i / 5) * Math.PI * 2;
    const splitR = rimR * 0.39; // tronco único elegante até ~39% do raio (como na foto!)
    const tipSpread = 0.205; // Y mais fechado formando 5 pares estreitos bem definidos!

    const pHub = new THREE.Vector3(
      Math.cos(baseAngle) * 0.044,
      Math.sin(baseAngle) * 0.044,
      hubZ
    );
    const pSplit = new THREE.Vector3(
      Math.cos(baseAngle) * splitR,
      Math.sin(baseAngle) * splitR,
      hubZ + side * 0.028
    );
    const stemLen = pHub.distanceTo(pSplit);
    const stemMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.025, stemLen, 0.026),
      wheelMaterial
    );
    orientSpokeBar(stemMesh, pHub, pSplit);
    spinGroup.add(stemMesh);

    for (const branch of [-1, 1]) {
      const tipAngle = baseAngle + branch * tipSpread;
      const pTip = new THREE.Vector3(
        Math.cos(tipAngle) * (rimR - 0.008),
        Math.sin(tipAngle) * (rimR - 0.008),
        faceZ
      );

      const len = pSplit.distanceTo(pTip);
      const spoke = new THREE.Mesh(
        new THREE.BoxGeometry(0.0185, len, 0.024),
        wheelMaterial
      );
      orientSpokeBar(spoke, pSplit, pTip);
      spoke.castShadow = true;
      spinGroup.add(spoke);
    }
  }

  // Cubo central + calota grafite discreta (sem anel branco chamativo) + 5 parafusos
  const hubCyl = new THREE.Mesh(
    new THREE.CylinderGeometry(0.058, 0.064, 0.042, 20),
    wheelMaterial
  );
  hubCyl.rotation.x = Math.PI / 2;
  hubCyl.position.z = hubZ;
  spinGroup.add(hubCyl);

  const centerCapMat = new THREE.MeshStandardMaterial({
    color: 0x353942,
    metalness: 0.75,
    roughness: 0.32,
  });
  const centerCap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.032, 0.032, 0.012, 20),
    centerCapMat
  );
  centerCap.rotation.x = Math.PI / 2;
  centerCap.position.z = hubZ + side * 0.018;
  spinGroup.add(centerCap);

  for (let b = 0; b < 5; b++) {
    const ba = (b / 5) * Math.PI * 2 + Math.PI / 5;
    const lug = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.016, 8), wheelMaterial);
    lug.rotation.x = Math.PI / 2;
    lug.position.set(Math.cos(ba) * 0.043, Math.sin(ba) * 0.043, hubZ + side * 0.016);
    spinGroup.add(lug);
  }

  // 4. Disco de Freio Perfurado Grande e Claro (gira com a roda)
  const discR = rimR * 0.84;
  const discGeo = new THREE.CylinderGeometry(discR, discR, 0.022, 36);
  discGeo.rotateX(Math.PI / 2);
  const discMesh = new THREE.Mesh(discGeo, brakeDiscMaterial);
  discMesh.position.z = side * (hw - 0.112);
  spinGroup.add(discMesh);

  // 5. Pinça de Freio Vermelha Estilo Brembo (FIXA — NÃO gira com a roda!)
  const caliperGroup = new THREE.Group();
  const caliperAngle = isFront ? Math.PI : 0;
  const calR = discR * 0.80;

  const caliperShape = new THREE.Shape();
  caliperShape.absarc(0, 0, calR + 0.044, -0.54, 0.54, false);
  caliperShape.absarc(0, 0, calR - 0.036, 0.54, -0.54, true);
  caliperShape.closePath();

  const caliperGeo = new THREE.ExtrudeGeometry(caliperShape, {
    depth: 0.056,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.006,
    bevelSegments: 2,
  });
  caliperGeo.translate(0, 0, -0.028);

  const caliperMesh = new THREE.Mesh(caliperGeo, brakeCaliperMaterial);
  caliperMesh.rotation.z = caliperAngle;
  caliperMesh.position.z = side * (hw - 0.102);
  caliperGroup.add(caliperMesh);

  assembly.add(caliperGroup);

  return { assembly, spinGroup };
}

// ============================================================================
// FUNÇÃO PRINCIPAL EXPORTADA: createSupercarModelV2
// ============================================================================

export function createSupercarModelV2(): CarModel {
  const carGroup = new THREE.Group();
  carGroup.name = 'SupercarV2Root';

  const carbonTex = createCarbonFiberTextures();
  const brakeDiscTex = createBrakeDiscTexture();

  // --- MATERIAIS PBR FIÉIS À REFERÊNCIA ---
  const paintMaterial = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(0xc40822),
    metalness: 0.84,
    roughness: 0.17,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    reflectivity: 1.0,
    name: 'CarPaintV2',
  });

  // Carbono acetinado com clearcoat (capta reflexo do softbox no aerofólio GT, splitter e retrovisores!)
  const carbonMaterial = new THREE.MeshPhysicalMaterial({
    color: 0x262a33,
    map: carbonTex.map,
    bumpMap: carbonTex.bumpMap,
    bumpScale: 0.008,
    metalness: 0.42,
    roughness: 0.28,
    clearcoat: 0.65,
    clearcoatRoughness: 0.18,
    envMapIntensity: 1.5,
    name: 'CarbonFiberV2',
  });

  const trimMaterial = new THREE.MeshStandardMaterial({
    color: 0x101115,
    metalness: 0.25,
    roughness: 0.65,
    name: 'DarkTrimV2',
  });

  // Vidro fumê automotivo profundo, escuro e nítido (zero mancha cinza atrás do pilar B!)
  const glassMaterial = new THREE.MeshPhysicalMaterial({
    color: 0x030508,
    metalness: 0.10,
    roughness: 0.03,
    transparent: true,
    opacity: 0.86,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    reflectivity: 1.0,
    envMapIntensity: 0.55,
    name: 'CarGlassV2',
  });

  const chromeMaterial = new THREE.MeshStandardMaterial({
    color: 0xf4f7fb,
    emissive: 0x242a34,
    emissiveIntensity: 0.45,
    metalness: 0.85,
    roughness: 0.14,
    envMapIntensity: 2.0,
    name: 'ChromeV2',
  });

  const wheelMaterial = new THREE.MeshStandardMaterial({
    color: 0x4c525c, // Cinza grafite médio-escuro forjado igual à referência
    metalness: 0.84,
    roughness: 0.24,
    name: 'AlloyWheelV2',
  });

  const tireMaterial = new THREE.MeshStandardMaterial({
    color: 0x141518,
    metalness: 0.08,
    roughness: 0.86,
    name: 'RubberTireV2',
  });

  const brakeCaliperMaterial = new THREE.MeshStandardMaterial({
    color: 0xe61018,
    metalness: 0.62,
    roughness: 0.25,
    name: 'BrakeCaliperV2',
  });

  // Aço escovado claro (menos metalness para não refletir preto absoluto no estúdio escuro!)
  const brakeDiscMaterial = new THREE.MeshStandardMaterial({
    color: 0xc8cfd8,
    map: brakeDiscTex,
    metalness: 0.65,
    roughness: 0.35,
    envMapIntensity: 1.4,
    name: 'BrakeDiscV2',
  });

  // Faróis LED brancos brilhantes (toneMapped: false garante branco/ciano vivo!)
  const headlightMaterial = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xd8f4ff,
    emissiveIntensity: 3.0,
    roughness: 0.05,
    toneMapped: false,
    name: 'LEDHeadlightV2',
  });

  // Lanternas traseiras VERMELHO LED PURO (sem deslocar para laranja/âmbar!)
  const taillightMaterial = new THREE.MeshStandardMaterial({
    color: 0xff0012,
    emissive: 0xff000a,
    emissiveIntensity: 2.2,
    roughness: 0.1,
    toneMapped: false,
    name: 'LEDTaillightV2',
  });

  const underglowMaterial = new THREE.MeshBasicMaterial({
    color: 0x00f0ff,
    transparent: true,
    opacity: 0.65,
    side: THREE.DoubleSide,
    name: 'UnderglowV2',
  });

  const interiorMaterial = new THREE.MeshStandardMaterial({
    color: 0x16171c,
    metalness: 0.12,
    roughness: 0.82,
    name: 'InteriorV2',
  });

  // --- MONTAGEM DAS PARTES ESCULPIDAS ---
  carGroup.add(createSculptedMainBody(paintMaterial));
  carGroup.add(createGreenhouse(paintMaterial, glassMaterial, trimMaterial));
  carGroup.add(createInterior(interiorMaterial, paintMaterial, chromeMaterial));
  carGroup.add(
    createFrontFascia(
      paintMaterial,
      carbonMaterial,
      chromeMaterial,
      trimMaterial,
      headlightMaterial
    )
  );
  carGroup.add(createSideAeroAndIntakes(carbonMaterial, trimMaterial));
  carGroup.add(createUnderbodyAndWheelWells(trimMaterial));

  const doors = createFunctionalDoors(paintMaterial, carbonMaterial, trimMaterial);
  carGroup.add(doors.left);
  carGroup.add(doors.right);

  const { rearGroup, spoilerGroup } = createRearFasciaAndSpoiler(
    carbonMaterial,
    chromeMaterial,
    trimMaterial,
    taillightMaterial
  );
  carGroup.add(rearGroup);
  carGroup.add(spoilerGroup);

  // --- RODAS, PNEUS E FREIOS ---
  const wheels: THREE.Group[] = [];
  const wheelConfigs: { x: number; y: number; z: number; isFront: boolean; side: 1 | -1 }[] = [
    { x: FRONT_WHEEL_X, y: FRONT_WHEEL_Y, z: TRACK_FRONT_Z, isFront: true, side: 1 },
    { x: FRONT_WHEEL_X, y: FRONT_WHEEL_Y, z: -TRACK_FRONT_Z, isFront: true, side: -1 },
    { x: REAR_WHEEL_X, y: REAR_WHEEL_Y, z: TRACK_REAR_Z, isFront: false, side: 1 },
    { x: REAR_WHEEL_X, y: REAR_WHEEL_Y, z: -TRACK_REAR_Z, isFront: false, side: -1 },
  ];

  for (const cfg of wheelConfigs) {
    const { assembly, spinGroup } = createWheelUnit(
      cfg.isFront,
      cfg.side,
      tireMaterial,
      wheelMaterial,
      brakeDiscMaterial,
      brakeCaliperMaterial
    );
    assembly.position.set(cfg.x, cfg.y, cfg.z);
    carGroup.add(assembly);
    wheels.push(spinGroup);
  }

  // --- ILUMINAÇÃO (FARÓIS SPOTLIGHT & UNDERGLOW NEON) ---
  const headlightLeft = new THREE.SpotLight(0xdcf4ff, 6.0, 18, Math.PI / 4, 0.55, 1.4);
  headlightLeft.position.set(2.08, 0.52, 0.65);
  const hlLeftTarget = new THREE.Object3D();
  hlLeftTarget.position.set(7.5, 0.05, 0.85);
  carGroup.add(hlLeftTarget);
  headlightLeft.target = hlLeftTarget;
  carGroup.add(headlightLeft);

  const headlightRight = new THREE.SpotLight(0xdcf4ff, 6.0, 18, Math.PI / 4, 0.55, 1.4);
  headlightRight.position.set(2.08, 0.52, -0.65);
  const hlRightTarget = new THREE.Object3D();
  hlRightTarget.position.set(7.5, 0.05, -0.85);
  carGroup.add(hlRightTarget);
  headlightRight.target = hlRightTarget;
  carGroup.add(headlightRight);

  const underglowLeft = new THREE.PointLight(0x00f0ff, 0, 4.5);
  underglowLeft.position.set(0, 0.1, 0.85);
  carGroup.add(underglowLeft);

  const underglowRight = new THREE.PointLight(0x00f0ff, 0, 4.5);
  underglowRight.position.set(0, 0.1, -0.85);
  carGroup.add(underglowRight);

  const underglowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(3.7, 1.65),
    underglowMaterial
  );
  underglowPlane.rotation.x = -Math.PI / 2;
  underglowPlane.position.set(0.02, 0.015, 0);
  underglowPlane.visible = false;
  carGroup.add(underglowPlane);

  // --- CONTROLES E ANIMAÇÃO ---
  let isDoorsOpen = false;
  let doorProgress = 0;

  const setPaintColor = (colorHex: number | string) => {
    paintMaterial.color.set(colorHex);
  };

  const setDoorsOpen = (open: boolean) => {
    isDoorsOpen = open;
  };

  const setHeadlights = (on: boolean) => {
    headlightMaterial.emissiveIntensity = on ? 3.5 : 0.25;
    headlightLeft.intensity = on ? 6.0 : 0;
    headlightRight.intensity = on ? 6.0 : 0;
  };

  const setUnderglow = (on: boolean, colorHex = 0x00f0ff) => {
    underglowLeft.color.set(colorHex);
    underglowRight.color.set(colorHex);
    underglowMaterial.color.set(colorHex);
    underglowLeft.intensity = on ? 5.0 : 0;
    underglowRight.intensity = on ? 5.0 : 0;
    underglowPlane.visible = on;
  };

  const updateAnimation = (delta: number, isDriving: boolean) => {
    if (isDriving) {
      wheels.forEach((w) => {
        w.rotation.z -= delta * 12;
      });
    }

    const target = isDoorsOpen ? 1 : 0;
    doorProgress += (target - doorProgress) * Math.min(1, delta * 6.5);

    doors.left.rotation.y = -0.82 * doorProgress;
    doors.left.rotation.x = -0.32 * doorProgress;
    doors.left.position.y = 0.55 + 0.26 * doorProgress;

    doors.right.rotation.y = 0.82 * doorProgress;
    doors.right.rotation.x = 0.32 * doorProgress;
    doors.right.position.y = 0.55 + 0.26 * doorProgress;
  };

  return {
    carGroup,
    materials: {
      paint: paintMaterial,
      carbon: carbonMaterial,
      chrome: chromeMaterial,
      glass: glassMaterial,
      wheel: wheelMaterial,
      tire: tireMaterial,
      brakeCaliper: brakeCaliperMaterial,
      brakeDisc: brakeDiscMaterial,
      headlight: headlightMaterial,
      taillight: taillightMaterial,
      underglow: underglowMaterial,
      interior: interiorMaterial,
    },
    lights: {
      headlightLeft,
      headlightRight,
      underglowLeft,
      underglowRight,
    },
    doors,
    wheels,
    spoiler: spoilerGroup,
    setPaintColor,
    setDoorsOpen,
    setHeadlights,
    setUnderglow,
    updateAnimation,
  };
}
