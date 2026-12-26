import * as THREE from 'three';

export interface TireModelController {
  group: THREE.Group;
  materials: {
    tire: THREE.MeshPhysicalMaterial;
    rim: THREE.MeshStandardMaterial;
    brakeDisc: THREE.MeshStandardMaterial;
    brakeCaliper: THREE.MeshStandardMaterial;
  };
  setRimColor: (colorHex: number | string) => void;
  updateRotation: (delta: number, spinning: boolean) => void;
}

export function createTireModel(): TireModelController {
  const group = new THREE.Group();
  group.name = 'TireModelRoot';

  // --- 1. GERAR TEXTURAS PROCEDURAIS HD (SIDEWALL & CENTER CAP) ---
  const sidewallMaps = createSidewallTextures();
  const centerCapTexture = createCenterCapTexture();
  const treadNormalMap = createAggressiveTreadNormalMap();

  // --- MATERIAIS ---
  // Borracha Off-Road com relevo e marcações nas laterais
  const tireMaterial = new THREE.MeshPhysicalMaterial({
    color: 0x1c1e22,
    roughness: 0.65,
    metalness: 0.05,
    clearcoat: 0.2,
    clearcoatRoughness: 0.4,
    bumpMap: sidewallMaps.bumpMap,
    bumpScale: 0.05,
    normalMap: treadNormalMap,
    normalScale: new THREE.Vector2(1.2, 1.2),
    name: 'RoadWarriorRubber'
  });

  // Roda Forjada Preto Acetinado (Warrior Forged Satin Black)
  const rimMaterial = new THREE.MeshStandardMaterial({
    color: 0x18191c,
    metalness: 0.85,
    roughness: 0.35,
    name: 'WarriorForgedRim'
  });

  // Material do Tampa Central
  const centerCapMaterial = new THREE.MeshStandardMaterial({
    color: 0x18191c,
    map: centerCapTexture,
    metalness: 0.8,
    roughness: 0.3
  });

  // Disco de Freio de Aço Escovado
  const brakeDiscMaterial = new THREE.MeshStandardMaterial({
    color: 0x8a9098,
    metalness: 0.95,
    roughness: 0.3,
    name: 'BrakeDisc'
  });

  // Pinça de Freio Esportiva
  const brakeCaliperMaterial = new THREE.MeshStandardMaterial({
    color: 0xcc0920,
    metalness: 0.8,
    roughness: 0.25,
    name: 'BrakeCaliper'
  });

  // --- 2. PNEU OFF-ROAD "ROAD WARRIOR A/T" ---
  const tireOuterRadius = 1.45;
  const tireInnerRadius = 0.9;
  const tireWidth = 0.85;

  const tireGroup = new THREE.Group();

  // Cilindro central da banda de rodagem
  const tireGeo = new THREE.CylinderGeometry(tireOuterRadius, tireOuterRadius, tireWidth, 64, 1, true);
  const tireMesh = new THREE.Mesh(tireGeo, tireMaterial);
  tireMesh.rotation.x = Math.PI / 2;
  tireMesh.castShadow = true;
  tireMesh.receiveShadow = true;
  tireGroup.add(tireMesh);

  // Laterais com Marcação Relevada "ROAD WARRIOR A/T"
  const sidewallShape = new THREE.Shape();
  sidewallShape.absarc(0, 0, tireOuterRadius, 0, Math.PI * 2, false);
  const holePath = new THREE.Path();
  holePath.absarc(0, 0, tireInnerRadius, 0, Math.PI * 2, true);
  sidewallShape.holes.push(holePath);

  const extrudeSidewallSettings = {
    steps: 1,
    depth: 0.06,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.06,
    bevelSegments: 4
  };

  const sidewallGeo = new THREE.ExtrudeGeometry(sidewallShape, extrudeSidewallSettings);
  sidewallGeo.center();

  // Mapear UV para a textura circular de sidewall
  assignCircularUVs(sidewallGeo, tireInnerRadius, tireOuterRadius);

  const sidewallFront = new THREE.Mesh(sidewallGeo, tireMaterial);
  sidewallFront.position.z = tireWidth / 2;
  sidewallFront.castShadow = true;

  const sidewallBack = new THREE.Mesh(sidewallGeo, tireMaterial);
  sidewallBack.position.z = -tireWidth / 2;
  sidewallBack.rotation.y = Math.PI;
  sidewallBack.castShadow = true;

  tireGroup.add(sidewallFront, sidewallBack);

  // --- 3. BLOCOS DE GARRA A/T EM RELEVO 3D (SHOULDER LUGS) ---
  const lugCount = 36;
  const lugGeo = new THREE.BoxGeometry(0.12, 0.16, 0.18);
  for (let i = 0; i < lugCount; i++) {
    const angle = (i / lugCount) * Math.PI * 2;
    const r = tireOuterRadius - 0.02;

    // Garra Frente
    const lugFront = new THREE.Mesh(lugGeo, tireMaterial);
    lugFront.position.x = Math.cos(angle) * r;
    lugFront.position.y = Math.sin(angle) * r;
    lugFront.position.z = tireWidth / 2 - 0.04;
    lugFront.rotation.z = angle + Math.PI / 2;
    lugFront.rotation.y = 0.15 * (i % 2 === 0 ? 1 : -1);
    lugFront.castShadow = true;
    tireGroup.add(lugFront);

    // Garra Trás
    const lugBack = new THREE.Mesh(lugGeo, tireMaterial);
    lugBack.position.x = Math.cos(angle) * r;
    lugBack.position.y = Math.sin(angle) * r;
    lugBack.position.z = -tireWidth / 2 + 0.04;
    lugBack.rotation.z = angle + Math.PI / 2;
    lugBack.rotation.y = 0.15 * (i % 2 === 0 ? -1 : 1);
    lugBack.castShadow = true;
    tireGroup.add(lugBack);
  }

  group.add(tireGroup);

  // --- 4. RODA FORJADA CONCAVA "WARRIOR FORGED" ---
  const rimGroup = new THREE.Group();

  // Anel externo da roda com borda profunda (Deep Dish Lip)
  const rimLipGeo = new THREE.CylinderGeometry(tireInnerRadius + 0.02, tireInnerRadius - 0.05, 0.18, 64, 1, true);
  const rimLipFront = new THREE.Mesh(rimLipGeo, rimMaterial);
  rimLipFront.rotation.x = Math.PI / 2;
  rimLipFront.position.z = tireWidth / 2 - 0.08;
  rimGroup.add(rimLipFront);

  // Cubo central rebaixado (Concave Center Hub)
  const hubRadius = 0.32;
  const centerHubGeo = new THREE.CylinderGeometry(hubRadius, hubRadius, 0.2, 32);
  const centerHub = new THREE.Mesh(centerHubGeo, rimMaterial);
  centerHub.rotation.x = Math.PI / 2;
  centerHub.position.z = 0.05; // Rebaixado para concavidade
  rimGroup.add(centerHub);

  // Tampa Central com Logo "WARRIOR FORGED"
  const capGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.04, 32);
  const capMesh = new THREE.Mesh(capGeo, centerCapMaterial);
  capMesh.rotation.x = Math.PI / 2;
  capMesh.position.z = tireWidth / 2 - 0.06;
  rimGroup.add(capMesh);

  // Porcas sextavadas da roda (5 Lug Nuts)
  const nutCount = 5;
  for (let i = 0; i < nutCount; i++) {
    const angle = (i / nutCount) * Math.PI * 2;
    const nutGeo = new THREE.CylinderGeometry(0.035, 0.035, 0.06, 6);
    const nut = new THREE.Mesh(nutGeo, rimMaterial);
    nut.rotation.x = Math.PI / 2;
    nut.position.x = Math.cos(angle) * 0.22;
    nut.position.y = Math.sin(angle) * 0.22;
    nut.position.z = tireWidth / 2 - 0.1;
    rimGroup.add(nut);
  }

  // 10 Raios Esportivos Curvados Concavos (10 Curved Double Spokes)
  const spokeCount = 10;
  for (let i = 0; i < spokeCount; i++) {
    const angle = (i / spokeCount) * Math.PI * 2;

    // Criar raio inclinado em direção ao centro para dar o efeito Concave Forged
    const spokeShape = new THREE.Shape();
    spokeShape.moveTo(-0.04, 0);
    spokeShape.lineTo(0.04, 0);
    spokeShape.lineTo(0.025, 0.55);
    spokeShape.lineTo(-0.025, 0.55);

    const extrudeSpokeSettings = {
      steps: 1,
      depth: 0.06,
      bevelEnabled: true,
      bevelThickness: 0.02,
      bevelSize: 0.02,
      bevelSegments: 3
    };

    const spokeGeo = new THREE.ExtrudeGeometry(spokeShape, extrudeSpokeSettings);
    spokeGeo.center();

    const spoke = new THREE.Mesh(spokeGeo, rimMaterial);
    spoke.position.x = Math.cos(angle) * 0.52;
    spoke.position.y = Math.sin(angle) * 0.52;
    spoke.position.z = 0.12; // Curvado para dentro

    spoke.rotation.z = angle - Math.PI / 2;
    spoke.rotation.x = 0.2; // Inclinação côncava
    spoke.castShadow = true;

    rimGroup.add(spoke);
  }

  group.add(rimGroup);

  // --- 5. DISCO E PINÇA DE FREIO ---
  const brakeGroup = new THREE.Group();

  // Disco Perfurado
  const discRadius = 0.74;
  const discGeo = new THREE.CylinderGeometry(discRadius, discRadius, 0.05, 48);
  const discMesh = new THREE.Mesh(discGeo, brakeDiscMaterial);
  discMesh.rotation.x = Math.PI / 2;
  discMesh.position.z = -0.12;
  brakeGroup.add(discMesh);

  // Pinça de Freio
  const caliperGeo = new THREE.BoxGeometry(0.32, 0.45, 0.2);
  const caliperMesh = new THREE.Mesh(caliperGeo, brakeCaliperMaterial);
  caliperMesh.position.set(0, discRadius - 0.15, -0.1);
  caliperMesh.castShadow = true;
  brakeGroup.add(caliperMesh);

  group.add(brakeGroup);

  // --- CONTROLES ---
  const setRimColor = (colorHex: number | string) => {
    rimMaterial.color.set(colorHex);
  };

  const updateRotation = (delta: number, spinning: boolean) => {
    if (spinning) {
      tireGroup.rotation.z -= delta * 5;
      rimGroup.rotation.z -= delta * 5;
    }
  };

  return {
    group,
    materials: {
      tire: tireMaterial,
      rim: rimMaterial,
      brakeDisc: brakeDiscMaterial,
      brakeCaliper: brakeCaliperMaterial
    },
    setRimColor,
    updateRotation
  };
}

// Map de UV Circular para mapear o texto da lateral
function assignCircularUVs(geometry: THREE.BufferGeometry, rInner: number, rOuter: number) {
  const posAttr = geometry.attributes.position;
  const uvAttr = geometry.attributes.uv;

  if (!posAttr || !uvAttr) return;

  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const y = posAttr.getY(i);

    const u = (x / (rOuter * 2)) + 0.5;
    const v = (y / (rOuter * 2)) + 0.5;

    uvAttr.setXY(i, u, v);
  }
  uvAttr.needsUpdate = true;
}

// Gera Textura Procedural para a Lateral "ROAD WARRIOR A/T"
function createSidewallTextures(): { bumpMap: THREE.CanvasTexture } {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    // Fundo neutro do bump map
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, 1024, 1024);

    // Texto Arqueado Superior "ROAD WARRIOR A/T"
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 54px "Outfit", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    drawCurvedText(ctx, 'ROAD WARRIOR A/T', 512, 512, 380, -Math.PI / 2, false);

    // Texto Arqueado Inferior "285/70R17 121/118S • RADIAL ROAD WARRIOR A/T"
    ctx.font = 'bold 36px "Inter", sans-serif';
    drawCurvedText(ctx, '285/70R17 121/118S  •  RADIAL ROAD WARRIOR A/T', 512, 512, 380, Math.PI / 2, true);

    // Anéis de relevo na borracha
    ctx.strokeStyle = '#cccccc';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(512, 512, 440, 0, Math.PI * 2);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(512, 512, 310, 0, Math.PI * 2);
    ctx.stroke();
  }

  const bumpMap = new THREE.CanvasTexture(canvas);
  return { bumpMap };
}

// Desenha texto curvado em um arco de círculo
function drawCurvedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  cy: number,
  radius: number,
  angle: number,
  reversed: boolean
) {
  const numChars = text.length;
  const step = (Math.PI * 0.75) / numChars;

  ctx.save();
  ctx.translate(cx, cy);

  let startAngle = angle - (step * numChars) / 2;

  for (let i = 0; i < numChars; i++) {
    const char = text[i];
    const charAngle = startAngle + i * step;

    ctx.save();
    ctx.rotate(charAngle + (reversed ? Math.PI : 0));
    ctx.translate(0, reversed ? radius : -radius);
    ctx.fillText(char, 0, 0);
    ctx.restore();
  }

  ctx.restore();
}

// Gera Textura Procedural para a Tampa Central "WARRIOR FORGED"
function createCenterCapTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = '#18191c';
    ctx.fillRect(0, 0, 512, 512);

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(256, 256, 230, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 38px "Outfit", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('WARRIOR', 256, 220);

    ctx.font = '600 24px "Inter", sans-serif';
    ctx.fillStyle = '#aaaaaa';
    ctx.fillText('FORGED', 256, 275);
  }

  return new THREE.CanvasTexture(canvas);
}

// Gera NormalMap para a Banda de Rodagem A/T
function createAggressiveTreadNormalMap(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = '#8080ff';
    ctx.fillRect(0, 0, 1024, 1024);

    ctx.fillStyle = '#4040ff';
    const numRows = 24;
    const rowHeight = 1024 / numRows;

    for (let i = 0; i < numRows; i++) {
      const y = i * rowHeight;
      // Garra central ziguezague A/T
      ctx.beginPath();
      ctx.moveTo(100, y + 10);
      ctx.lineTo(400, y + rowHeight * 0.5);
      ctx.lineTo(100, y + rowHeight - 10);
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(924, y + 10);
      ctx.lineTo(624, y + rowHeight * 0.5);
      ctx.lineTo(924, y + rowHeight - 10);
      ctx.fill();
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(4, 16);
  return texture;
}
