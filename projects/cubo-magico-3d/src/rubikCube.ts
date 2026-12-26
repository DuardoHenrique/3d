import * as THREE from 'three';

export type Axis = 'x' | 'y' | 'z';

export interface Move {
  axis: Axis;
  slice: number; // -1, 0, ou 1
  dir: number;   // 1 (horário) ou -1 (anti-horário)
  label?: string;
  onComplete?: () => void;
}

export interface RubikCubeController {
  group: THREE.Group;
  rotateFace: (axis: Axis, slice: number, dir: number, onComplete?: () => void) => boolean;
  scramble: (numMoves?: number, onFinish?: () => void) => void;
  reset: () => void;
  isAnimating: () => boolean;
  getMoveCount: () => number;
}

export function createRubikCube(scene: THREE.Scene): RubikCubeController {
  const group = new THREE.Group();
  group.name = 'RubikCubeRoot';
  scene.add(group);

  // --- MATERIAIS ---
  // 1. Plástico Preto Brilhante com Reflexos (Clearcoat)
  const blackPlasticMat = new THREE.MeshPhysicalMaterial({
    color: 0x121418,
    roughness: 0.2,
    metalness: 0.3,
    clearcoat: 0.7,
    clearcoatRoughness: 0.15,
    reflectivity: 0.9,
    name: 'BlackPlasticGloss'
  });

  // Cores oficiais dos adesivos
  const colors = {
    right: 0xd91424,  // +X: Vermelho
    left: 0xff5500,   // -X: Laranja
    top: 0xffffff,    // +Y: Branco
    bottom: 0xffd700, // -Y: Amarelo
    front: 0x0055ff,  // +Z: Azul
    back: 0x00aa44    // -Z: Verde
  };

  const createStickerMaterial = (colorHex: number) => {
    return new THREE.MeshPhysicalMaterial({
      color: colorHex,
      roughness: 0.18,
      metalness: 0.1,
      clearcoat: 0.8,
      clearcoatRoughness: 0.1,
      side: THREE.DoubleSide
    });
  };

  const stickerMats = {
    right: createStickerMaterial(colors.right),
    left: createStickerMaterial(colors.left),
    top: createStickerMaterial(colors.top),
    bottom: createStickerMaterial(colors.bottom),
    front: createStickerMaterial(colors.front),
    back: createStickerMaterial(colors.back)
  };

  // --- GEOMETRIAS ---
  const cubieSize = 0.92; // Tamanho do cubo preto
  const spacing = 1.02;   // Espaçamento entre peças (cria o sulco preto espesso)
  const offset = cubieSize / 2 + 0.003; // Deslocamento exato na superfície externa

  // Corpo do cubo preto com cantos suavizados
  const cubieGeo = new THREE.BoxGeometry(cubieSize, cubieSize, cubieSize);

  // Forma 2D quadrada com cantos arredondados (Border Radius) para os adesivos
  function createRoundedSquareShape(size: number, radius: number): THREE.Shape {
    const shape = new THREE.Shape();
    const half = size / 2;
    const r = radius;

    shape.moveTo(-half + r, -half);
    shape.lineTo(half - r, -half);
    shape.quadraticCurveTo(half, -half, half, -half + r);
    shape.lineTo(half, half - r);
    shape.quadraticCurveTo(half, half, half - r, half);
    shape.lineTo(-half + r, half);
    shape.quadraticCurveTo(-half, half, -half, half - r);
    shape.lineTo(-half, -half + r);
    shape.quadraticCurveTo(-half, -half, -half + r, -half);

    return shape;
  }

  const stickerSize = 0.78;
  const stickerRadius = 0.12;
  const stickerShape = createRoundedSquareShape(stickerSize, stickerRadius);
  const stickerGeo = new THREE.ShapeGeometry(stickerShape);

  // --- MONTAGEM DOS 27 CUBOS ---
  const cubies: THREE.Group[] = [];
  const initialPositions: { group: THREE.Group; pos: THREE.Vector3 }[] = [];

  for (let x = -1; x <= 1; x++) {
    for (let y = -1; y <= 1; y++) {
      for (let z = -1; z <= 1; z++) {
        const cubieGroup = new THREE.Group();
        cubieGroup.position.set(x * spacing, y * spacing, z * spacing);

        // 1. Corpo de plástico preto
        const bodyMesh = new THREE.Mesh(cubieGeo, blackPlasticMat);
        bodyMesh.castShadow = true;
        bodyMesh.receiveShadow = true;
        cubieGroup.add(bodyMesh);

        // 2. Adesivos coloridos com cantos arredondados nas 6 faces externas
        // +X (Right - Vermelho)
        if (x === 1) {
          const sticker = new THREE.Mesh(stickerGeo, stickerMats.right);
          sticker.position.set(offset, 0, 0);
          sticker.rotation.y = Math.PI / 2;
          cubieGroup.add(sticker);
        }
        // -X (Left - Laranja)
        if (x === -1) {
          const sticker = new THREE.Mesh(stickerGeo, stickerMats.left);
          sticker.position.set(-offset, 0, 0);
          sticker.rotation.y = -Math.PI / 2;
          cubieGroup.add(sticker);
        }
        // +Y (Top - Branco)
        if (y === 1) {
          const sticker = new THREE.Mesh(stickerGeo, stickerMats.top);
          sticker.position.set(0, offset, 0);
          sticker.rotation.x = -Math.PI / 2;
          cubieGroup.add(sticker);
        }
        // -Y (Bottom - Amarelo)
        if (y === -1) {
          const sticker = new THREE.Mesh(stickerGeo, stickerMats.bottom);
          sticker.position.set(0, -offset, 0);
          sticker.rotation.x = Math.PI / 2;
          cubieGroup.add(sticker);
        }
        // +Z (Front - Azul)
        if (z === 1) {
          const sticker = new THREE.Mesh(stickerGeo, stickerMats.front);
          sticker.position.set(0, 0, offset);
          cubieGroup.add(sticker);
        }
        // -Z (Back - Verde)
        if (z === -1) {
          const sticker = new THREE.Mesh(stickerGeo, stickerMats.back);
          sticker.position.set(0, 0, -offset);
          sticker.rotation.y = Math.PI;
          cubieGroup.add(sticker);
        }

        group.add(cubieGroup);
        cubies.push(cubieGroup);

        initialPositions.push({
          group: cubieGroup,
          pos: new THREE.Vector3(x * spacing, y * spacing, z * spacing)
        });
      }
    }
  }

  // --- SISTEMA DE ROTAÇÃO DAS FACES ---
  let animating = false;
  let moveQueue: Move[] = [];
  let moveCount = 0;
  const pivot = new THREE.Group();
  scene.add(pivot);

  const rotateFace = (
    axis: Axis,
    slice: number,
    dir: number,
    onComplete?: () => void
  ): boolean => {
    if (animating) return false;

    animating = true;
    moveCount++;

    // 1. Encontrar todos os cubos pertencentes a esta fatia
    const sliceCubies = cubies.filter((c) => {
      const worldPos = new THREE.Vector3();
      c.getWorldPosition(worldPos);
      return Math.abs(worldPos[axis] - slice * spacing) < 0.2;
    });

    // 2. Anexar os cubos ao pivô de rotação
    pivot.position.set(0, 0, 0);
    pivot.rotation.set(0, 0, 0);
    pivot.scale.set(1, 1, 1);
    pivot.updateMatrixWorld();

    sliceCubies.forEach((c) => {
      pivot.attach(c);
    });

    // 3. Animação de rotação suave de 90 graus
    const targetAngle = dir * (Math.PI / 2);
    const duration = 250; // ms
    const startTime = performance.now();

    const animateRotation = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1.0);
      const easeProgress = 1 - Math.pow(1 - progress, 3); // Cubic ease-out

      pivot.rotation[axis] = targetAngle * easeProgress;

      if (progress < 1.0) {
        requestAnimationFrame(animateRotation);
      } else {
        // Finalizar rotação
        pivot.rotation[axis] = targetAngle;
        pivot.updateMatrixWorld();

        // Re-anexar cubos de volta ao grupo principal
        sliceCubies.forEach((c) => {
          group.attach(c);

          // Arredondar posições para manter o alinhamento
          c.position.x = Math.round(c.position.x / spacing) * spacing;
          c.position.y = Math.round(c.position.y / spacing) * spacing;
          c.position.z = Math.round(c.position.z / spacing) * spacing;

          c.rotation.x = Math.round(c.rotation.x / (Math.PI / 2)) * (Math.PI / 2);
          c.rotation.y = Math.round(c.rotation.y / (Math.PI / 2)) * (Math.PI / 2);
          c.rotation.z = Math.round(c.rotation.z / (Math.PI / 2)) * (Math.PI / 2);
          c.updateMatrix();
        });

        pivot.rotation.set(0, 0, 0);
        animating = false;

        if (onComplete) onComplete();

        // Processar próximo movimento da fila de embaralhar
        if (moveQueue.length > 0) {
          const nextMove = moveQueue.shift();
          if (nextMove) {
            rotateFace(nextMove.axis, nextMove.slice, nextMove.dir, nextMove.onComplete);
          }
        }
      }
    };

    requestAnimationFrame(animateRotation);
    return true;
  };

  // --- EMBARALHAR (SCRAMBLE) ---
  const scramble = (numMoves = 20, onFinish?: () => void) => {
    if (animating) return;

    const axes: Axis[] = ['x', 'y', 'z'];
    const slices = [-1, 1];
    const dirs = [1, -1];

    moveQueue = [];
    for (let i = 0; i < numMoves; i++) {
      const axis = axes[Math.floor(Math.random() * axes.length)];
      const slice = slices[Math.floor(Math.random() * slices.length)];
      const dir = dirs[Math.floor(Math.random() * dirs.length)];

      const isLast = i === numMoves - 1;
      moveQueue.push({
        axis,
        slice,
        dir,
        onComplete: isLast ? onFinish : undefined
      });
    }

    if (moveQueue.length > 0) {
      const firstMove = moveQueue.shift()!;
      rotateFace(firstMove.axis, firstMove.slice, firstMove.dir, firstMove.onComplete);
    }
  };

  // --- RESETAR / RESOLVER ---
  const reset = () => {
    if (animating) return;
    moveCount = 0;
    initialPositions.forEach(({ group: g, pos }) => {
      g.position.copy(pos);
      g.rotation.set(0, 0, 0);
      g.scale.set(1, 1, 1);
    });
  };

  return {
    group,
    rotateFace,
    scramble,
    reset,
    isAnimating: () => animating,
    getMoveCount: () => moveCount
  };
}
