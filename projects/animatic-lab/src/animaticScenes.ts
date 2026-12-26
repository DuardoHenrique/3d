import * as THREE from 'three';

export type AnimaticSceneId = 'mamute' | 'containment' | 'jaws' | 'corridor';

export interface SceneCameraFrame {
  position: THREE.Vector3;
  lookAt: THREE.Vector3;
  fov: number;
}

export interface SceneUpdateParams {
  time: number;      // 0..10s
  duration: number;  // 10s
  scaleBoost: number; // 0.7..1.5 (1.3 = +30% calibragem estilo.md)
  estiloLighting: boolean;
}

export interface AnimaticSceneHandle {
  id: AnimaticSceneId;
  title: string;
  subtitle: string;
  duration: number;
  backgroundColor: number;
  fog: THREE.Fog | THREE.FogExp2 | null;
  group: THREE.Group;
  update: (params: SceneUpdateParams) => SceneCameraFrame;
  dispose: () => void;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function lerpVec3(a: THREE.Vector3, b: THREE.Vector3, t: number): THREE.Vector3 {
  return new THREE.Vector3().lerpVectors(a, b, t);
}

/**
 * Helper determinístico para pseudo-aleatoriedade reproduzível entre frames.
 */
function seededRandom(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/**
 * CENA 1: Mamute Laranja, Humano Azul e Inseto Ciano (2:08 - 2:22 do vídeo)
 * Reproduz o teste `mamute.js` -> `primeiro-teste.mp4` (10s).
 */
function createMamuteScene(): AnimaticSceneHandle {
  const group = new THREE.Group();
  const rand = seededRandom(42);

  // Iluminação suave estilo rascunho de estúdio/céu nublado
  const hemi = new THREE.HemisphereLight(0xd8dde6, 0x4b5058, 1.35);
  group.add(hemi);

  const keyLight = new THREE.DirectionalLight(0xffffff, 1.9);
  keyLight.position.set(12, 18, 14);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.near = 1;
  keyLight.shadow.camera.far = 65;
  const d = 18;
  keyLight.shadow.camera.left = -d;
  keyLight.shadow.camera.right = d;
  keyLight.shadow.camera.top = d;
  keyLight.shadow.camera.bottom = -d;
  keyLight.shadow.bias = -0.0005;
  group.add(keyLight);

  const fillLight = new THREE.DirectionalLight(0xc2d0e6, 0.7);
  fillLight.position.set(-10, 8, -10);
  group.add(fillLight);

  // Terreno monocromático em vale com montanhas ao fundo
  const terrainHeight = (x: number, z: number): number => {
    const valley = Math.pow(Math.abs(x) / 28, 1.8) * 5.2;
    const ridge = z < -14 ? Math.pow((-14 - z) / 24, 1.5) * 9.5 : 0;
    const hills =
      Math.sin(x * 0.14) * Math.cos(z * 0.12) * 0.9 +
      Math.sin(x * 0.31 + 1.2) * Math.sin(z * 0.27) * 0.35;
    // Mantém área central relativamente plana para caminhada
    const centerFlat = smoothstep(3.5, 11.0, Math.hypot(x, z));
    return (valley + ridge) * 0.85 + hills * centerFlat;
  };

  const terrainGeo = new THREE.PlaneGeometry(90, 90, 72, 72);
  terrainGeo.rotateX(-Math.PI / 2);
  const posAttr = terrainGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    posAttr.setY(i, terrainHeight(x, z));
  }
  terrainGeo.computeVertexNormals();

  const terrainMat = new THREE.MeshStandardMaterial({
    color: 0x7b8088,
    roughness: 0.95,
    metalness: 0.0,
    flatShading: true
  });
  const terrain = new THREE.Mesh(terrainGeo, terrainMat);
  terrain.receiveShadow = true;
  group.add(terrain);

  // Tufos de grama/arbustos cinza-escuros espalhados (InstancedMesh)
  const tuftGeo = new THREE.ConeGeometry(0.16, 0.55, 5);
  tuftGeo.translate(0, 0.275, 0);
  const tuftMat = new THREE.MeshStandardMaterial({
    color: 0x4b4f56,
    roughness: 0.9,
    flatShading: true
  });
  const tuftCount = 340;
  const tufts = new THREE.InstancedMesh(tuftGeo, tuftMat, tuftCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < tuftCount; i++) {
    const x = (rand() - 0.5) * 44;
    const z = (rand() - 0.5) * 42 - 4;
    const y = terrainHeight(x, z);
    const s = 0.65 + rand() * 1.15;
    dummy.position.set(x, y - 0.03, z);
    dummy.rotation.set((rand() - 0.5) * 0.3, rand() * Math.PI * 2, (rand() - 0.5) * 0.3);
    dummy.scale.set(s, s * (0.8 + rand() * 0.7), s);
    dummy.updateMatrix();
    tufts.setMatrixAt(i, dummy.matrix);
  }
  tufts.castShadow = true;
  tufts.receiveShadow = true;
  group.add(tufts);

  // --- MAMUTE LANOSO LARANJA ---
  const mammothGroup = new THREE.Group();
  const mammothMat = new THREE.MeshStandardMaterial({
    color: 0xff5a00,
    roughness: 0.78,
    metalness: 0.02,
    flatShading: true
  });
  const mammothFurMat = new THREE.MeshStandardMaterial({
    color: 0xe64800,
    roughness: 0.85,
    flatShading: true
  });
  const tuskMat = new THREE.MeshStandardMaterial({
    color: 0xff9f59,
    roughness: 0.55,
    flatShading: true
  });

  // Corpo principal + corcova dorsal
  const body = new THREE.Mesh(new THREE.DodecahedronGeometry(1.85, 1), mammothMat);
  body.scale.set(1.05, 1.0, 1.35);
  body.position.set(0, 2.35, 0);
  body.castShadow = true;
  body.receiveShadow = true;
  mammothGroup.add(body);

  const hump = new THREE.Mesh(new THREE.DodecahedronGeometry(1.35, 1), mammothFurMat);
  hump.scale.set(0.95, 1.1, 1.0);
  hump.position.set(0, 3.25, 0.75);
  hump.castShadow = true;
  mammothGroup.add(hump);

  // Tufos espigados de pelagem sobre o dorso (silhueta peluda do vídeo)
  for (let i = 0; i < 24; i++) {
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.85, 5), mammothFurMat);
    const angle = rand() * Math.PI * 2;
    const rad = 0.8 + rand() * 0.9;
    spike.position.set(
      Math.cos(angle) * rad * 0.85,
      2.6 + rand() * 1.4,
      (rand() - 0.45) * 2.4
    );
    spike.rotation.set((rand() - 0.5) * 1.1, rand() * Math.PI, (rand() - 0.5) * 1.1);
    spike.castShadow = true;
    mammothGroup.add(spike);
  }

  // Cabeça
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 3.15, 2.05);
  mammothGroup.add(headPivot);

  const head = new THREE.Mesh(new THREE.DodecahedronGeometry(1.12, 1), mammothMat);
  head.scale.set(0.92, 1.12, 1.0);
  head.castShadow = true;
  headPivot.add(head);

  const dome = new THREE.Mesh(new THREE.DodecahedronGeometry(0.75, 1), mammothFurMat);
  dome.position.set(0, 0.78, -0.05);
  dome.castShadow = true;
  headPivot.add(dome);

  // Orelhas
  [-1, 1].forEach((side) => {
    const ear = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.85, 0.65), mammothFurMat);
    ear.position.set(side * 1.0, 0.15, -0.3);
    ear.rotation.y = side * 0.35;
    headPivot.add(ear);
  });

  // Tromba articulada em segmentos
  const trunkSegments: THREE.Group[] = [];
  let parentTrunk: THREE.Object3D = headPivot;
  for (let i = 0; i < 6; i++) {
    const segPivot = new THREE.Group();
    if (i === 0) {
      segPivot.position.set(0, -0.2, 0.95);
    } else {
      segPivot.position.set(0, -0.46, 0.06);
    }
    const radiusTop = 0.34 - i * 0.04;
    const radiusBot = 0.30 - i * 0.04;
    const segMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(radiusTop, radiusBot, 0.52, 7),
      mammothMat
    );
    segMesh.position.y = -0.24;
    segMesh.castShadow = true;
    segPivot.add(segMesh);
    parentTrunk.add(segPivot);
    trunkSegments.push(segPivot);
    parentTrunk = segPivot;
  }

  // Presas curvas voltadas para cima
  [-1, 1].forEach((side) => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.55, -0.35, 0.75),
      new THREE.Vector3(side * 0.95, -0.55, 1.85),
      new THREE.Vector3(side * 0.88, 0.15, 2.75),
      new THREE.Vector3(side * 0.52, 1.15, 2.95)
    ]);
    const tuskGeo = new THREE.TubeGeometry(curve, 14, 0.14, 7, false);
    const tusk = new THREE.Mesh(tuskGeo, tuskMat);
    tusk.castShadow = true;
    headPivot.add(tusk);
  });

  // Pernas do mamute
  const mammothLegs: THREE.Group[] = [];
  const legPositions: [number, number][] = [
    [-0.95, 1.25],
    [0.95, 1.25],
    [-0.95, -1.25],
    [0.95, -1.25]
  ];
  legPositions.forEach(([lx, lz]) => {
    const legPivot = new THREE.Group();
    legPivot.position.set(lx, 1.65, lz);
    const legMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.42, 1.75, 7), mammothFurMat);
    legMesh.position.y = -0.82;
    legMesh.castShadow = true;
    legPivot.add(legMesh);
    mammothGroup.add(legPivot);
    mammothLegs.push(legPivot);
  });

  mammothGroup.position.set(-1.3, terrainHeight(-1.3, -2.5), -2.5);
  mammothGroup.rotation.y = 0.28;
  group.add(mammothGroup);

  // --- HUMANOIDE AZUL ---
  const humanGroup = new THREE.Group();
  const humanMat = new THREE.MeshStandardMaterial({
    color: 0x0b57ff,
    roughness: 0.65,
    flatShading: true
  });

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.78, 0.32), humanMat);
  torso.position.y = 1.25;
  torso.castShadow = true;
  humanGroup.add(torso);

  const humanHead = new THREE.Mesh(new THREE.IcosahedronGeometry(0.22, 1), humanMat);
  humanHead.position.y = 1.84;
  humanHead.castShadow = true;
  humanGroup.add(humanHead);

  const leftArm = new THREE.Group();
  leftArm.position.set(-0.38, 1.56, 0);
  const leftArmMesh = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.68, 0.18), humanMat);
  leftArmMesh.position.y = -0.3;
  leftArmMesh.castShadow = true;
  leftArm.add(leftArmMesh);
  humanGroup.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.38, 1.56, 0);
  const rightArmMesh = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.68, 0.18), humanMat);
  rightArmMesh.position.y = -0.3;
  rightArmMesh.castShadow = true;
  rightArm.add(rightArmMesh);
  humanGroup.add(rightArm);

  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.15, 0.86, 0);
  const leftLegMesh = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.84, 0.22), humanMat);
  leftLegMesh.position.y = -0.42;
  leftLegMesh.castShadow = true;
  leftLeg.add(leftLegMesh);
  humanGroup.add(leftLeg);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.15, 0.86, 0);
  const rightLegMesh = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.84, 0.22), humanMat);
  rightLegMesh.position.y = -0.42;
  rightLegMesh.castShadow = true;
  rightLeg.add(rightLegMesh);
  humanGroup.add(rightLeg);

  group.add(humanGroup);

  // --- INSETO VOADOR CIANO ---
  const bugGroup = new THREE.Group();
  const bugMat = new THREE.MeshStandardMaterial({
    color: 0x00ecff,
    emissive: 0x0099bb,
    emissiveIntensity: 0.45,
    roughness: 0.35,
    flatShading: true
  });
  const wingMat = new THREE.MeshStandardMaterial({
    color: 0x80f7ff,
    emissive: 0x00d9ff,
    emissiveIntensity: 0.35,
    transparent: true,
    opacity: 0.78,
    side: THREE.DoubleSide
  });

  const bugBody = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.16, 4, 6), bugMat);
  bugBody.rotation.x = Math.PI / 2;
  bugGroup.add(bugBody);

  const bugHead = new THREE.Mesh(new THREE.IcosahedronGeometry(0.06, 0), bugMat);
  bugHead.position.set(0, 0.02, 0.13);
  bugGroup.add(bugHead);

  // Antenas
  [-1, 1].forEach((side) => {
    const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.005, 0.14, 4), bugMat);
    ant.position.set(side * 0.03, 0.08, 0.18);
    ant.rotation.x = 0.6;
    ant.rotation.z = -side * 0.35;
    bugGroup.add(ant);
  });

  // Asas batendo rápido
  const leftWing = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.1), wingMat);
  leftWing.position.set(-0.12, 0.06, 0);
  bugGroup.add(leftWing);

  const rightWing = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.1), wingMat);
  rightWing.position.set(0.12, 0.06, 0);
  bugGroup.add(rightWing);

  group.add(bugGroup);

  return {
    id: 'mamute',
    title: 'Teste 01 — Mamute & Inseto (mamute.js)',
    subtitle: '2:08–2:22 · Rascunho 3D em vale monocromático com atores color-coded e zoom macro no inseto',
    duration: 10,
    backgroundColor: 0xa2a7af,
    fog: new THREE.FogExp2(0xa2a7af, 0.022),
    group,
    update: ({ time, scaleBoost, estiloLighting }) => {
      const t = time % 10;
      keyLight.intensity = estiloLighting ? 2.4 : 1.9;
      fillLight.intensity = estiloLighting ? 0.52 : 0.7;

      // Mamute respira, balança tromba e dá passos lentos
      const walkPhase = t * 1.8;
      mammothGroup.scale.setScalar(scaleBoost);
      mammothGroup.position.set(-1.3, terrainHeight(-1.3, -2.5), -2.5 + Math.sin(t * 0.3) * 0.35);
      headPivot.rotation.y = Math.sin(t * 0.7) * 0.12;
      headPivot.rotation.x = Math.sin(t * 1.1) * 0.06;

      mammothLegs.forEach((leg, idx) => {
        const dir = idx % 2 === 0 ? 1 : -1;
        leg.rotation.x = Math.sin(walkPhase) * 0.14 * dir;
      });

      trunkSegments.forEach((seg, idx) => {
        seg.rotation.x = 0.22 + Math.sin(t * 2.2 - idx * 0.45) * 0.16;
        seg.rotation.z = Math.cos(t * 1.6 - idx * 0.35) * 0.09;
      });

      // Humano azul caminha em direção ao mamute (de z=5.5 até z=1.6)
      const humanWalkProgress = smoothstep(0, 7.5, t);
      const hx = 1.95 - humanWalkProgress * 0.75;
      const hz = 5.6 - humanWalkProgress * 3.8;
      humanGroup.position.set(hx, terrainHeight(hx, hz), hz);
      humanGroup.rotation.y = Math.atan2(-1.3 - hx, -2.5 - hz);
      const stride = Math.sin(t * 6.0) * 0.55;
      leftLeg.rotation.x = stride;
      rightLeg.rotation.x = -stride;
      leftArm.rotation.x = -stride * 0.7;
      rightArm.rotation.x = stride * 0.7;

      // Inseto ciano voando próximo ao rosto/tromba do mamute
      const bugAnchor = new THREE.Vector3(
        0.55 + Math.sin(t * 2.5) * 0.28,
        3.25 * scaleBoost + Math.cos(t * 3.7) * 0.18,
        0.85 + Math.sin(t * 1.9) * 0.22
      );
      bugGroup.position.copy(bugAnchor);
      bugGroup.rotation.y = Math.sin(t * 2.5) * 0.5 + 0.6;
      const wingFlap = Math.sin(t * 58) * 0.75;
      leftWing.rotation.z = wingFlap;
      rightWing.rotation.z = -wingFlap;

      // Coreografia de câmera igual ao vídeo (2:16 plano médio -> 2:20-2:22 zoom no inseto)
      const camStartPos = new THREE.Vector3(3.4, 2.2, 9.6);
      const camStartLook = new THREE.Vector3(0.3, 2.1, -0.4);

      const camMidPos = new THREE.Vector3(2.1, 3.0, 4.2);
      const camMidLook = new THREE.Vector3(-0.2, 2.9 * scaleBoost, 0.3);

      const camEndPos = new THREE.Vector3(
        bugAnchor.x + 0.72,
        bugAnchor.y + 0.14,
        bugAnchor.z + 1.05
      );
      const camEndLook = new THREE.Vector3(
        bugAnchor.x - 0.15,
        bugAnchor.y,
        bugAnchor.z - 0.1
      );

      if (t < 4.2) {
        const p = smoothstep(0, 4.2, t);
        return {
          position: lerpVec3(camStartPos, camMidPos, p),
          lookAt: lerpVec3(camStartLook, camMidLook, p),
          fov: 46 - p * 4
        };
      }
      const p2 = smoothstep(4.2, 8.6, t);
      return {
        position: lerpVec3(camMidPos, camEndPos, p2),
        lookAt: lerpVec3(camMidLook, camEndLook, p2),
        fov: 42 - p2 * 8
      };
    },
    dispose: () => {
      terrainGeo.dispose();
      terrainMat.dispose();
      tuftGeo.dispose();
      tuftMat.dispose();
      mammothMat.dispose();
      mammothFurMat.dispose();
      tuskMat.dispose();
      humanMat.dispose();
      bugMat.dispose();
      wingMat.dispose();
    }
  };
}

/**
 * CENA 2: Sala de Contenção + Régua de Calibragem Numérica (3:12 - 3:21)
 */
function createContainmentScene(): AnimaticSceneHandle {
  const group = new THREE.Group();

  const ambient = new THREE.AmbientLight(0xdbe4f0, 0.65);
  group.add(ambient);

  const overheadGlow = new THREE.PointLight(0xffcf56, 8.5, 22, 1.4);
  overheadGlow.position.set(0, 4.5, -2.5);
  overheadGlow.castShadow = true;
  group.add(overheadGlow);

  const frontKey = new THREE.DirectionalLight(0xeef4ff, 1.45);
  frontKey.position.set(5, 6, 7);
  frontKey.castShadow = true;
  group.add(frontKey);

  const fillRim = new THREE.DirectionalLight(0x3a9bdc, 0.7);
  fillRim.position.set(-6, 3, 5);
  group.add(fillRim);

  // Grid de piso externo azul (visto em 3:12)
  const grid = new THREE.GridHelper(32, 32, 0x2684ff, 0x183c6e);
  grid.position.y = 0;
  group.add(grid);

  const floorMat = new THREE.MeshStandardMaterial({
    color: 0x3a404a,
    roughness: 0.8,
    metalness: 0.15
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(18, 18), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.01;
  floor.receiveShadow = true;
  group.add(floor);

  const wallMat = new THREE.MeshStandardMaterial({
    color: 0x626975,
    roughness: 0.75,
    metalness: 0.25,
    flatShading: true
  });
  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x2f343d,
    roughness: 0.6,
    metalness: 0.45
  });

  // Câmara traseira de contenção
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(10, 5.5, 0.4), wallMat);
  backWall.position.set(0, 2.75, -5.5);
  backWall.receiveShadow = true;
  group.add(backWall);

  [-4.8, 4.8].forEach((wx) => {
    const sideWall = new THREE.Mesh(new THREE.BoxGeometry(0.4, 5.5, 6), wallMat);
    sideWall.position.set(wx, 2.75, -2.5);
    group.add(sideWall);
  });

  // Painel luminoso amarelo no teto da câmara
  const lightPanelMat = new THREE.MeshStandardMaterial({
    color: 0xffe07d,
    emissive: 0xffc436,
    emissiveIntensity: 1.6
  });
  const lightPanel = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.16, 2.2), lightPanelMat);
  lightPanel.position.set(0, 5.2, -2.8);
  group.add(lightPanel);

  // Moldura com parafusos + Vidro de observação
  const lowerWall = new THREE.Mesh(new THREE.BoxGeometry(9.6, 1.35, 0.35), wallMat);
  lowerWall.position.set(0, 0.675, 0.2);
  group.add(lowerWall);

  const upperBeam = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.9, 0.35), wallMat);
  upperBeam.position.set(0, 4.95, 0.2);
  group.add(upperBeam);

  [-4.2, 4.2].forEach((px) => {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(1.1, 5.4, 0.42), frameMat);
    pillar.position.set(px, 2.7, 0.2);
    group.add(pillar);
  });

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xaad8ff,
    transparent: true,
    opacity: 0.22,
    roughness: 0.12,
    metalness: 0.1
  });
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(7.3, 3.15), glassMat);
  glass.position.set(0, 2.92, 0.2);
  group.add(glass);

  // Monstro/Gorila Laranja dentro da câmara
  const monsterGroup = new THREE.Group();
  const monsterMat = new THREE.MeshStandardMaterial({
    color: 0xff6b1a,
    roughness: 0.72,
    flatShading: true
  });
  const monsterDarkMat = new THREE.MeshStandardMaterial({
    color: 0x3b2316,
    roughness: 0.85,
    flatShading: true
  });

  const monsterChest = new THREE.Mesh(new THREE.DodecahedronGeometry(1.35, 1), monsterMat);
  monsterChest.scale.set(1.22, 1.15, 0.95);
  monsterChest.position.set(0, 2.15, 0);
  monsterChest.castShadow = true;
  monsterGroup.add(monsterChest);

  const monsterHead = new THREE.Mesh(new THREE.DodecahedronGeometry(0.74, 1), monsterMat);
  monsterHead.position.set(0, 3.45, 0.25);
  monsterHead.castShadow = true;
  monsterGroup.add(monsterHead);

  // Espinhos escuros na cabeça
  for (let i = -2; i <= 2; i++) {
    const crest = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.48, 5), monsterDarkMat);
    crest.position.set(i * 0.2, 4.18 - Math.abs(i) * 0.08, 0.1);
    crest.rotation.z = -i * 0.18;
    monsterGroup.add(crest);
  }

  // Olhos brilhantes
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  [-0.24, 0.24].forEach((ex) => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 8), eyeMat);
    eye.position.set(ex, 3.52, 0.86);
    monsterGroup.add(eye);
  });

  [-1, 1].forEach((side) => {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.85, 0.55), monsterMat);
    arm.position.set(side * 1.48, 1.75, 0.25);
    arm.rotation.z = side * 0.12;
    monsterGroup.add(arm);
  });

  monsterGroup.position.set(0, 0, -2.6);
  group.add(monsterGroup);

  // Guarda/Cientista Azul de costas observando a janela
  const guardGroup = new THREE.Group();
  const guardMat = new THREE.MeshStandardMaterial({
    color: 0x1e60ff,
    roughness: 0.68,
    flatShading: true
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xd9c2b0,
    roughness: 0.75,
    flatShading: true
  });

  const guardTorso = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.76, 0.3), guardMat);
  guardTorso.position.y = 1.25;
  guardTorso.castShadow = true;
  guardGroup.add(guardTorso);

  const guardHead = new THREE.Mesh(new THREE.IcosahedronGeometry(0.2, 1), skinMat);
  guardHead.position.y = 1.82;
  guardGroup.add(guardHead);

  [-0.14, 0.14].forEach((lx) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.86, 0.22), guardMat);
    leg.position.set(lx, 0.43, 0);
    guardGroup.add(leg);
  });
  [-0.36, 0.36].forEach((ax) => {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.66, 0.18), guardMat);
    arm.position.set(ax, 1.24, 0);
    guardGroup.add(arm);
  });

  guardGroup.position.set(1.2, 0, 2.35);
  guardGroup.rotation.y = 0.22;
  group.add(guardGroup);

  return {
    id: 'containment',
    title: 'Teste 02 — Câmara de Contenção (Calibragem 130%)',
    subtitle: '3:12–3:21 · Comparativo de escala numérica (+30%) e ritmo lento de 5% da tela/seg',
    duration: 10,
    backgroundColor: 0x141b29,
    fog: new THREE.FogExp2(0x141b29, 0.025),
    group,
    update: ({ time, scaleBoost, estiloLighting }) => {
      const t = time % 10;

      // Contraste direcional inspirado em estilo.md (24% mais clara de um lado)
      frontKey.intensity = estiloLighting ? 1.85 : 1.35;
      fillRim.intensity = estiloLighting ? 0.48 : 0.75;
      overheadGlow.intensity = 8.0 + Math.sin(t * 4.5) * 0.6;

      // Aplica o ajuste de escala do personagem (ex: 1.3 = 130% visto na régua)
      monsterGroup.scale.setScalar(scaleBoost);
      monsterGroup.position.y = Math.sin(t * 1.4) * 0.04;
      monsterHead.rotation.y = Math.sin(t * 0.8) * 0.18;

      guardGroup.rotation.y = 0.22 + Math.sin(t * 0.6) * 0.06;

      // Movimento de câmera constante de ~5% por segundo (push-in suave)
      const p = t / 10;
      return {
        position: lerpVec3(new THREE.Vector3(1.8, 2.15, 5.9), new THREE.Vector3(1.3, 2.25, 4.15), p),
        lookAt: lerpVec3(new THREE.Vector3(0.15, 2.45, -1.6), new THREE.Vector3(0.0, 2.65, -2.4), p),
        fov: 42
      };
    },
    dispose: () => {
      floorMat.dispose();
      wallMat.dispose();
      frameMat.dispose();
      lightPanelMat.dispose();
      glassMat.dispose();
      monsterMat.dispose();
      monsterDarkMat.dispose();
      eyeMat.dispose();
      guardMat.dispose();
      skinMat.dispose();
    }
  };
}

/**
 * CENA 3: Mandíbulas do Monstro & Destroços na Água (2:25 do vídeo)
 */
function createJawsScene(): AnimaticSceneHandle {
  const group = new THREE.Group();

  const hemi = new THREE.HemisphereLight(0xdce6f2, 0x45586b, 1.3);
  group.add(hemi);

  const sun = new THREE.DirectionalLight(0xffffff, 2.0);
  sun.position.set(6, 12, 8);
  sun.castShadow = true;
  group.add(sun);

  // Plano de água cinza-azulado
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x7e93a8,
    roughness: 0.35,
    metalness: 0.2
  });
  const water = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), waterMat);
  water.rotation.x = -Math.PI / 2;
  water.receiveShadow = true;
  group.add(water);

  // Destroços metálicos cilíndricos e vigas sobre a água
  const debrisMat = new THREE.MeshStandardMaterial({
    color: 0x676f78,
    roughness: 0.78,
    flatShading: true
  });
  const beamConfigs: Array<{ pos: [number, number, number]; rot: [number, number, number]; len: number; r: number }> = [
    { pos: [-1.4, 0.25, -1.2], rot: [0.1, 0.5, 1.48], len: 4.5, r: 0.28 },
    { pos: [1.6, 0.2, -1.8], rot: [-0.15, -0.4, 1.52], len: 3.8, r: 0.22 },
    { pos: [0.0, 0.12, 0.2], rot: [0, 0.2, Math.PI / 2], len: 3.6, r: 0.24 },
    { pos: [-2.4, 0.3, -3.5], rot: [0.25, 0.9, 1.35], len: 5.0, r: 0.32 }
  ];
  beamConfigs.forEach((b) => {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(b.r, b.r * 0.9, b.len, 7), debrisMat);
    mesh.position.set(...b.pos);
    mesh.rotation.set(...b.rot);
    mesh.castShadow = true;
    group.add(mesh);
  });

  // Personagem azul com máscara clara e arma vermelha (idêntico ao card direito de 2:25)
  const heroGroup = new THREE.Group();
  const blueSuitMat = new THREE.MeshStandardMaterial({ color: 0x145eff, roughness: 0.6, flatShading: true });
  const maskMat = new THREE.MeshStandardMaterial({ color: 0xeaeef5, roughness: 0.5, flatShading: true });
  const redWeaponMat = new THREE.MeshStandardMaterial({ color: 0xe81e32, roughness: 0.45, flatShading: true });

  const hTorso = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.85, 0.34), blueSuitMat);
  hTorso.position.y = 1.25;
  hTorso.castShadow = true;
  heroGroup.add(hTorso);

  const hHead = new THREE.Mesh(new THREE.IcosahedronGeometry(0.24, 1), maskMat);
  hHead.position.y = 1.88;
  heroGroup.add(hHead);

  [-0.16, 0.16].forEach((lx) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.85, 0.24), blueSuitMat);
    leg.position.set(lx, 0.42, 0);
    heroGroup.add(leg);
  });

  const weapon = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, 0.95), redWeaponMat);
  weapon.position.set(0.32, 1.32, 0.45);
  weapon.rotation.y = -0.15;
  heroGroup.add(weapon);

  heroGroup.position.set(0.1, 0.22, 0.1);
  heroGroup.rotation.y = 0.25;
  group.add(heroGroup);

  // Dentes / Mandíbulas facetadas pálidas emoldurando a cena
  const toothMat = new THREE.MeshStandardMaterial({
    color: 0xd8dce3,
    roughness: 0.72,
    flatShading: true
  });
  const jawsGroup = new THREE.Group();
  for (let i = -4; i <= 4; i++) {
    const topTooth = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.45, 5), toothMat);
    topTooth.position.set(i * 0.95, 3.35 - Math.abs(i) * 0.1, -3.2 + Math.abs(i) * 0.25);
    topTooth.rotation.x = Math.PI + 0.15;
    jawsGroup.add(topTooth);

    const botTooth = new THREE.Mesh(new THREE.ConeGeometry(0.4, 1.25, 5), toothMat);
    botTooth.position.set(i * 0.95 + 0.25, 0.45 + Math.abs(i) * 0.06, -3.2 + Math.abs(i) * 0.25);
    botTooth.rotation.x = -0.15;
    jawsGroup.add(botTooth);
  }
  group.add(jawsGroup);

  return {
    id: 'jaws',
    title: 'Teste 03 — Mandíbulas & Destroços (2:25)',
    subtitle: '2:25 · Enquadramento pré-vis com dentes facetados, personagem azul e arma vermelha',
    duration: 10,
    backgroundColor: 0x9aaec2,
    fog: new THREE.FogExp2(0x9aaec2, 0.032),
    group,
    update: ({ time, scaleBoost }) => {
      const t = time % 10;
      heroGroup.scale.setScalar(scaleBoost);
      heroGroup.position.y = 0.22 + Math.sin(t * 2.1) * 0.04;
      jawsGroup.position.y = Math.sin(t * 1.1) * 0.08;

      const p = Math.sin((t / 10) * Math.PI);
      return {
        position: new THREE.Vector3(0.45 - p * 0.65, 1.75 + p * 0.25, 4.4 - p * 1.3),
        lookAt: new THREE.Vector3(0.05, 1.45, -1.2),
        fov: 48
      };
    },
    dispose: () => {
      waterMat.dispose();
      debrisMat.dispose();
      blueSuitMat.dispose();
      maskMat.dispose();
      redWeaponMat.dispose();
      toothMat.dispose();
    }
  };
}

/**
 * CENA 4: Rascunho Monocromático Clay — Corredor Abobadado (3:31 do vídeo)
 */
function createCorridorScene(): AnimaticSceneHandle {
  const group = new THREE.Group();

  const ambient = new THREE.AmbientLight(0xd2d6dc, 0.7);
  group.add(ambient);

  const portalGlow = new THREE.PointLight(0xffffff, 9.0, 28, 1.3);
  portalGlow.position.set(0, 2.5, -13);
  group.add(portalGlow);

  const clayMat = new THREE.MeshStandardMaterial({
    color: 0xa2a7b0,
    roughness: 0.88,
    metalness: 0.05,
    flatShading: true
  });
  const sconceMat = new THREE.MeshStandardMaterial({
    color: 0xf4f7fb,
    emissive: 0xdce6f5,
    emissiveIntensity: 0.9
  });

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(10, 34), clayMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.z = -5;
  floor.receiveShadow = true;
  group.add(floor);

  // Arcos abobadados e luminárias esféricas laterais
  for (let i = 0; i < 8; i++) {
    const z = 4 - i * 2.6;
    const arch = new THREE.Mesh(new THREE.TorusGeometry(3.2, 0.34, 6, 12, Math.PI), clayMat);
    arch.position.set(0, 1.8, z);
    group.add(arch);

    [-3.2, 3.2].forEach((wx) => {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.65, 3.6, 0.65), clayMat);
      pillar.position.set(wx, 1.8, z);
      group.add(pillar);

      const sconce = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 8), sconceMat);
      sconce.position.set(wx * 0.86, 2.2, z);
      group.add(sconce);
    });
  }

  // Figura em sobretudo caminhando pelo corredor
  const walker = new THREE.Group();
  const coat = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.45, 7), clayMat);
  coat.position.y = 0.88;
  coat.castShadow = true;
  walker.add(coat);

  const wHead = new THREE.Mesh(new THREE.IcosahedronGeometry(0.21, 1), clayMat);
  wHead.position.y = 1.78;
  walker.add(wHead);
  group.add(walker);

  return {
    id: 'corridor',
    title: 'Teste 04 — Corredor Clay Monocromático (3:31)',
    subtitle: '3:31 · Rascunho grayscale com neblina atmosférica e arcos repetidos',
    duration: 10,
    backgroundColor: 0xbac0c8,
    fog: new THREE.FogExp2(0xbac0c8, 0.068),
    group,
    update: ({ time, scaleBoost }) => {
      const t = time % 10;
      const p = t / 10;
      walker.scale.setScalar(scaleBoost);
      walker.position.set(0, Math.abs(Math.sin(t * 4.5)) * 0.04, 1.5 - p * 8.5);

      return {
        position: new THREE.Vector3(0.2, 1.85, 5.8 - p * 5.2),
        lookAt: new THREE.Vector3(0, 1.55, -6 - p * 4),
        fov: 45
      };
    },
    dispose: () => {
      clayMat.dispose();
      sconceMat.dispose();
    }
  };
}

export function createAnimaticScene(id: AnimaticSceneId): AnimaticSceneHandle {
  switch (id) {
    case 'mamute':
      return createMamuteScene();
    case 'containment':
      return createContainmentScene();
    case 'jaws':
      return createJawsScene();
    case 'corridor':
      return createCorridorScene();
  }
}
