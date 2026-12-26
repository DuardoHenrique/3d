import * as THREE from 'three';

interface DrawTri {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  depth: number;
  color: string;
  alpha: number;
}

interface DrawLine {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  depth: number;
  color: string;
}

/**
 * Renderizador 3D por software via Canvas 2D (Painter's Algorithm + Flat Shading)
 * para garantir que as cenas Three.js funcionem mesmo quando o navegador/webview
 * não possui suporte WebGL habilitado.
 */
export class Software3DRenderer {
  public readonly domElement: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private width = 1280;
  private height = 720;
  private pixelRatio = 1;

  private readonly viewProj = new THREE.Matrix4();
  private readonly mvp = new THREE.Matrix4();
  private readonly normalMat = new THREE.Matrix3();
  private readonly instWorld = new THREE.Matrix4();
  private readonly lightDir = new THREE.Vector3(0.48, 0.82, 0.56).normalize();

  private readonly v0 = new THREE.Vector3();
  private readonly v1 = new THREE.Vector3();
  private readonly v2 = new THREE.Vector3();
  private readonly e1 = new THREE.Vector3();
  private readonly e2 = new THREE.Vector3();
  private readonly n = new THREE.Vector3();

  private readonly c0 = new THREE.Vector4();
  private readonly c1 = new THREE.Vector4();
  private readonly c2 = new THREE.Vector4();

  private readonly baseColor = new THREE.Color();
  private readonly fogColor = new THREE.Color();

  constructor(canvas: HTMLCanvasElement) {
    this.domElement = canvas;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) {
      throw new Error('Canvas 2D context unavailable.');
    }
    this.ctx = ctx;
  }

  public setPixelRatio(ratio: number): void {
    this.pixelRatio = Math.min(Math.max(ratio, 1), 1.5);
    this.applyCanvasDimensions();
  }

  public setSize(width: number, height: number): void {
    this.width = Math.max(1, Math.floor(width));
    this.height = Math.max(1, Math.floor(height));
    this.applyCanvasDimensions();
  }

  private applyCanvasDimensions(): void {
    this.domElement.width = Math.floor(this.width * this.pixelRatio);
    this.domElement.height = Math.floor(this.height * this.pixelRatio);
    this.domElement.style.width = `${this.width}px`;
    this.domElement.style.height = `${this.height}px`;
  }

  public render(scene: THREE.Scene, camera: THREE.Camera): void {
    const ctx = this.ctx;
    const cw = this.domElement.width;
    const ch = this.domElement.height;
    const halfW = cw * 0.5;
    const halfH = ch * 0.5;

    scene.updateMatrixWorld(true);
    camera.updateMatrixWorld();
    if ('updateProjectionMatrix' in camera && typeof camera.updateProjectionMatrix === 'function') {
      camera.updateProjectionMatrix();
    }

    this.viewProj.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);

    // Fundo da cena
    if (scene.background instanceof THREE.Color) {
      this.fogColor.copy(scene.background);
      ctx.fillStyle = `#${scene.background.getHexString()}`;
    } else {
      this.fogColor.setHex(0x141820);
      ctx.fillStyle = '#141820';
    }
    ctx.fillRect(0, 0, cw, ch);

    let fogDensity = 0;
    if (scene.fog instanceof THREE.FogExp2) {
      this.fogColor.copy(scene.fog.color);
      fogDensity = scene.fog.density;
    }

    const tris: DrawTri[] = [];
    const lines: DrawLine[] = [];

    scene.traverse((obj) => {
      if (!obj.visible) return;

      if (obj instanceof THREE.LineSegments) {
        this.collectLines(obj, lines, halfW, halfH);
        return;
      }

      if (obj instanceof THREE.InstancedMesh) {
        const count = obj.count;
        for (let i = 0; i < count; i++) {
          obj.getMatrixAt(i, this.instWorld);
          this.instWorld.premultiply(obj.matrixWorld);
          this.collectMesh(obj, this.instWorld, tris, halfW, halfH, fogDensity);
        }
        return;
      }

      if (obj instanceof THREE.Mesh) {
        this.collectMesh(obj, obj.matrixWorld, tris, halfW, halfH, fogDensity);
      }
    });

    tris.sort((a, b) => b.depth - a.depth);
    lines.sort((a, b) => b.depth - a.depth);

    // Desenhar linhas de grid antes dos objetos principais
    for (let i = 0; i < lines.length; i++) {
      const l = lines[i];
      ctx.strokeStyle = l.color;
      ctx.lineWidth = Math.max(1, this.pixelRatio);
      ctx.beginPath();
      ctx.moveTo(l.x0, l.y0);
      ctx.lineTo(l.x1, l.y1);
      ctx.stroke();
    }

    for (let i = 0; i < tris.length; i++) {
      const t = tris[i];
      if (t.alpha < 0.99) {
        ctx.globalAlpha = t.alpha;
      }
      ctx.fillStyle = t.color;
      ctx.strokeStyle = t.color;
      ctx.lineWidth = 0.65;
      ctx.beginPath();
      ctx.moveTo(t.x0, t.y0);
      ctx.lineTo(t.x1, t.y1);
      ctx.lineTo(t.x2, t.y2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      if (t.alpha < 0.99) {
        ctx.globalAlpha = 1;
      }
    }
  }

  private collectLines(
    lineObj: THREE.LineSegments,
    out: DrawLine[],
    halfW: number,
    halfH: number
  ): void {
    const pos = lineObj.geometry.attributes.position;
    if (!pos) return;
    this.mvp.multiplyMatrices(this.viewProj, lineObj.matrixWorld);
    const mat = Array.isArray(lineObj.material) ? lineObj.material[0] : lineObj.material;
    const hex = mat && 'color' in mat && mat.color instanceof THREE.Color ? `#${mat.color.getHexString()}` : '#2684ff';

    for (let i = 0; i + 1 < pos.count; i += 2) {
      this.c0.set(pos.getX(i), pos.getY(i), pos.getZ(i), 1).applyMatrix4(this.mvp);
      this.c1.set(pos.getX(i + 1), pos.getY(i + 1), pos.getZ(i + 1), 1).applyMatrix4(this.mvp);
      if (this.c0.w <= 0.1 || this.c1.w <= 0.1) continue;

      const x0 = (this.c0.x / this.c0.w + 1) * halfW;
      const y0 = (1 - this.c0.y / this.c0.w) * halfH;
      const x1 = (this.c1.x / this.c1.w + 1) * halfW;
      const y1 = (1 - this.c1.y / this.c1.w) * halfH;
      out.push({ x0, y0, x1, y1, depth: (this.c0.w + this.c1.w) * 0.5, color: hex });
    }
  }

  private collectMesh(
    mesh: THREE.Mesh,
    worldMatrix: THREE.Matrix4,
    out: DrawTri[],
    halfW: number,
    halfH: number,
    fogDensity: number
  ): void {
    const geo = mesh.geometry;
    const pos = geo.attributes.position;
    if (!pos) return;

    const mat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
    if (!mat) return;

    const isBasic = mat instanceof THREE.MeshBasicMaterial;
    const isDoubleSide = mat.side === THREE.DoubleSide;
    const alpha = mat.transparent ? mat.opacity : 1;

    if ('color' in mat && mat.color instanceof THREE.Color) {
      this.baseColor.copy(mat.color);
    } else {
      this.baseColor.setHex(0xcccccc);
    }

    let emissiveBoost = 0;
    if ('emissive' in mat && mat.emissive instanceof THREE.Color && 'emissiveIntensity' in mat) {
      const ei = typeof mat.emissiveIntensity === 'number' ? mat.emissiveIntensity : 0;
      if (ei > 0) {
        this.baseColor.lerp(mat.emissive, Math.min(0.45, ei * 0.35));
        emissiveBoost = Math.min(0.45, ei * 0.25);
      }
    }

    this.mvp.multiplyMatrices(this.viewProj, worldMatrix);
    this.normalMat.getNormalMatrix(worldMatrix);

    const index = geo.index;
    const triCount = index ? Math.floor(index.count / 3) : Math.floor(pos.count / 3);
    const fogR = this.fogColor.r;
    const fogG = this.fogColor.g;
    const fogB = this.fogColor.b;
    const baseR = this.baseColor.r;
    const baseG = this.baseColor.g;
    const baseB = this.baseColor.b;

    for (let i = 0; i < triCount; i++) {
      const i0 = index ? index.getX(i * 3) : i * 3;
      const i1 = index ? index.getX(i * 3 + 1) : i * 3 + 1;
      const i2 = index ? index.getX(i * 3 + 2) : i * 3 + 2;

      this.v0.fromBufferAttribute(pos, i0);
      this.v1.fromBufferAttribute(pos, i1);
      this.v2.fromBufferAttribute(pos, i2);

      this.c0.set(this.v0.x, this.v0.y, this.v0.z, 1).applyMatrix4(this.mvp);
      this.c1.set(this.v1.x, this.v1.y, this.v1.z, 1).applyMatrix4(this.mvp);
      this.c2.set(this.v2.x, this.v2.y, this.v2.z, 1).applyMatrix4(this.mvp);

      if (this.c0.w <= 0.12 || this.c1.w <= 0.12 || this.c2.w <= 0.12) continue;

      const ndcX0 = this.c0.x / this.c0.w;
      const ndcY0 = this.c0.y / this.c0.w;
      const ndcX1 = this.c1.x / this.c1.w;
      const ndcY1 = this.c1.y / this.c1.w;
      const ndcX2 = this.c2.x / this.c2.w;
      const ndcY2 = this.c2.y / this.c2.w;

      // Frustum culling rápido
      if (
        (ndcX0 < -1.25 && ndcX1 < -1.25 && ndcX2 < -1.25) ||
        (ndcX0 > 1.25 && ndcX1 > 1.25 && ndcX2 > 1.25) ||
        (ndcY0 < -1.25 && ndcY1 < -1.25 && ndcY2 < -1.25) ||
        (ndcY0 > 1.25 && ndcY1 > 1.25 && ndcY2 > 1.25)
      ) {
        continue;
      }

      const x0 = (ndcX0 + 1) * halfW;
      const y0 = (1 - ndcY0) * halfH;
      const x1 = (ndcX1 + 1) * halfW;
      const y1 = (1 - ndcY1) * halfH;
      const x2 = (ndcX2 + 1) * halfW;
      const y2 = (1 - ndcY2) * halfH;

      // Backface culling (triângulos CCW frontais têm área negativa em coords Y-para-baixo)
      const area = (x1 - x0) * (y2 - y0) - (y1 - y0) * (x2 - x0);
      if (!isDoubleSide && area >= 0) continue;

      // Normal da face em espaço de mundo para sombreamento plano
      let shade = 1.0;
      if (!isBasic) {
        this.e1.subVectors(this.v1, this.v0);
        this.e2.subVectors(this.v2, this.v0);
        this.n.crossVectors(this.e1, this.e2).applyMatrix3(this.normalMat).normalize();
        const ndl = Math.max(0, this.n.dot(this.lightDir));
        shade = Math.min(1.18, 0.44 + ndl * 0.72 + emissiveBoost);
      }

      const depth = (this.c0.w + this.c1.w + this.c2.w) / 3;
      const fogFactor = fogDensity > 0 ? 1 - Math.exp(-Math.pow(fogDensity * depth, 2)) : 0;

      const rLit = Math.min(1, baseR * shade);
      const gLit = Math.min(1, baseG * shade);
      const bLit = Math.min(1, baseB * shade);

      const r = Math.round((rLit + (fogR - rLit) * fogFactor) * 255);
      const g = Math.round((gLit + (fogG - gLit) * fogFactor) * 255);
      const b = Math.round((bLit + (fogB - bLit) * fogFactor) * 255);

      out.push({
        x0,
        y0,
        x1,
        y1,
        x2,
        y2,
        depth,
        color: `rgb(${r},${g},${b})`,
        alpha
      });
    }
  }
}
