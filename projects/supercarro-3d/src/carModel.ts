import * as THREE from 'three';

export interface CarModel {
  carGroup: THREE.Group;
  materials: {
    paint: THREE.MeshPhysicalMaterial;
    carbon: THREE.MeshStandardMaterial;
    chrome: THREE.MeshStandardMaterial;
    glass: THREE.MeshPhysicalMaterial;
    wheel: THREE.MeshStandardMaterial;
    tire: THREE.MeshStandardMaterial;
    brakeCaliper: THREE.MeshStandardMaterial;
    brakeDisc: THREE.MeshStandardMaterial;
    headlight: THREE.MeshStandardMaterial;
    taillight: THREE.MeshStandardMaterial;
    underglow: THREE.MeshBasicMaterial;
    interior: THREE.MeshStandardMaterial;
  };
  lights: {
    headlightLeft: THREE.SpotLight;
    headlightRight: THREE.SpotLight;
    underglowLeft: THREE.PointLight;
    underglowRight: THREE.PointLight;
  };
  doors: {
    left: THREE.Group;
    right: THREE.Group;
  };
  wheels: THREE.Group[];
  spoiler: THREE.Group;
  setPaintColor: (colorHex: number | string) => void;
  setDoorsOpen: (open: boolean) => void;
  setHeadlights: (on: boolean) => void;
  setUnderglow: (on: boolean, colorHex?: number) => void;
  updateAnimation: (delta: number, isDriving: boolean) => void;
}

export function createSupercarModel(): CarModel {
  const carGroup = new THREE.Group();
  carGroup.name = 'SupercarRoot';

  // --- MATERIAIS ---
  // 1. Pintura principal do carro (Vermelho Cereja Metálico estilo a foto)
  const paintMaterial = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(0xd90928),
    metalness: 0.82,
    roughness: 0.18,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    reflectivity: 1.0,
    name: 'CarPaint'
  });

  // 2. Fibra de carbono (aerofólio, saias, splitters, retrovisores)
  const carbonMaterial = new THREE.MeshStandardMaterial({
    color: 0x1a1a1e,
    metalness: 0.4,
    roughness: 0.5,
    name: 'CarbonFiber'
  });

  // 3. Vidros fumê escuro
  const glassMaterial = new THREE.MeshPhysicalMaterial({
    color: 0x0a0c10,
    metalness: 0.9,
    roughness: 0.05,
    transmission: 0.3,
    transparent: true,
    opacity: 0.85,
    reflectivity: 1.0,
    name: 'CarGlass'
  });

  // 4. Cromado / Alumínio polido
  const chromeMaterial = new THREE.MeshStandardMaterial({
    color: 0xe0e0e0,
    metalness: 0.95,
    roughness: 0.1,
    name: 'Chrome'
  });

  // 5. Rodas de liga leve (Cinza Grafite)
  const wheelMaterial = new THREE.MeshStandardMaterial({
    color: 0x383b42,
    metalness: 0.85,
    roughness: 0.35,
    name: 'AlloyWheel'
  });

  // 6. Pneus de borracha fosca
  const tireMaterial = new THREE.MeshStandardMaterial({
    color: 0x121214,
    metalness: 0.1,
    roughness: 0.85,
    name: 'RubberTire'
  });

  // 7. Pinças de freio (Vermelho Esportivo)
  const brakeCaliperMaterial = new THREE.MeshStandardMaterial({
    color: 0xee1111,
    metalness: 0.7,
    roughness: 0.3,
    name: 'BrakeCaliper'
  });

  // 8. Discos de freio (Aço Perfurado)
  const brakeDiscMaterial = new THREE.MeshStandardMaterial({
    color: 0x8c929a,
    metalness: 0.9,
    roughness: 0.3,
    name: 'BrakeDisc'
  });

  // 9. Faróis LED (Branco/Ciano Brilhante)
  const headlightMaterial = new THREE.MeshStandardMaterial({
    color: 0xdcf4ff,
    emissive: 0x9be0ff,
    emissiveIntensity: 3.5,
    roughness: 0.1,
    name: 'LEDHeadlight'
  });

  // 10. Lanternas Traseiras (Vermelho LED)
  const taillightMaterial = new THREE.MeshStandardMaterial({
    color: 0xff002b,
    emissive: 0xff002b,
    emissiveIntensity: 2.5,
    roughness: 0.2,
    name: 'LEDTaillight'
  });

  // 11. Underglow Neon (Azul Ciano ou Vermelho)
  const underglowMaterial = new THREE.MeshBasicMaterial({
    color: 0x00f0ff,
    transparent: true,
    opacity: 0.8
  });

  // 12. Interior Escuro
  const interiorMaterial = new THREE.MeshStandardMaterial({
    color: 0x151518,
    metalness: 0.2,
    roughness: 0.8
  });

  const materials = {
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
    interior: interiorMaterial
  };

  // --- CORPO DO VEÍCULO (CARROCERIA) ---
  const bodyGroup = new THREE.Group();
  bodyGroup.name = 'BodyGroup';
  carGroup.add(bodyGroup);

  // 1. Chassis principal inferior (base)
  const baseChassisGeo = new THREE.BoxGeometry(4.4, 0.4, 1.9);
  const baseChassis = new THREE.Mesh(baseChassisGeo, carbonMaterial);
  baseChassis.position.set(0, 0.35, 0);
  baseChassis.castShadow = true;
  baseChassis.receiveShadow = true;
  bodyGroup.add(baseChassis);

  // 2. Capô e frente aerodinâmica
  const hoodShape = new THREE.Shape();
  hoodShape.moveTo(0.8, 0.45);
  hoodShape.lineTo(2.2, 0.42); // Ponta do nariz
  hoodShape.lineTo(2.2, 0.65);
  hoodShape.lineTo(1.8, 0.75);
  hoodShape.lineTo(0.8, 0.85); // Ponto perto do para-brisa
  hoodShape.lineTo(0.8, 0.45);

  const extrudeSettingsHood = {
    steps: 1,
    depth: 1.82,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.05,
    bevelSegments: 3
  };

  const hoodGeo = new THREE.ExtrudeGeometry(hoodShape, extrudeSettingsHood);
  hoodGeo.center();
  const hoodMesh = new THREE.Mesh(hoodGeo, paintMaterial);
  hoodMesh.position.set(1.1, 0.62, 0);
  hoodMesh.castShadow = true;
  hoodMesh.receiveShadow = true;
  bodyGroup.add(hoodMesh);

  // 3. Entradas de ar do capô (Hood vents)
  const ventGeo = new THREE.BoxGeometry(0.5, 0.04, 0.4);
  const vent1 = new THREE.Mesh(ventGeo, carbonMaterial);
  vent1.position.set(1.2, 0.81, 0.45);
  vent1.rotation.z = -0.1;
  const vent2 = vent1.clone();
  vent2.position.z = -0.45;
  bodyGroup.add(vent1, vent2);

  // 4. Cabine (Teto curvo / Coockpit)
  const cabinShape = new THREE.Shape();
  cabinShape.moveTo(-1.2, 0.75); // Traseira
  cabinShape.lineTo(-0.8, 1.28); // Teto traseiro
  cabinShape.lineTo(0.2, 1.26);  // Teto dianteiro
  cabinShape.lineTo(0.9, 0.80);  // Para-brisa
  cabinShape.lineTo(-1.2, 0.75);

  const extrudeCabin = {
    steps: 1,
    depth: 1.5,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.06,
    bevelSegments: 4
  };

  const cabinGeo = new THREE.ExtrudeGeometry(cabinShape, extrudeCabin);
  cabinGeo.center();
  const cabinMesh = new THREE.Mesh(cabinGeo, paintMaterial);
  cabinMesh.position.set(-0.15, 0.98, 0);
  cabinMesh.castShadow = true;
  cabinMesh.receiveShadow = true;
  bodyGroup.add(cabinMesh);

  // 5. Vidros (Para-brisa dianteiro, vidro traseiro e janelas)
  const windshieldGeo = new THREE.BoxGeometry(0.8, 0.05, 1.42);
  const windshield = new THREE.Mesh(windshieldGeo, glassMaterial);
  windshield.position.set(0.5, 1.05, 0);
  windshield.rotation.z = -0.6;
  windshield.castShadow = true;
  bodyGroup.add(windshield);

  const rearGlassGeo = new THREE.BoxGeometry(0.7, 0.05, 1.35);
  const rearGlass = new THREE.Mesh(rearGlassGeo, glassMaterial);
  rearGlass.position.set(-0.8, 1.06, 0);
  rearGlass.rotation.z = 0.55;
  bodyGroup.add(rearGlass);

  // 6. Para-lamas Dianteiros e Traseiros com caimento arredondado (Fenders)
  const frontFenderGeo = new THREE.CylinderGeometry(0.58, 0.62, 0.45, 16, 1, false, 0, Math.PI);
  
  // Para-lama Dianteiro Esquerdo
  const frontFenderL = new THREE.Mesh(frontFenderGeo, paintMaterial);
  frontFenderL.rotation.x = Math.PI / 2;
  frontFenderL.rotation.z = Math.PI / 2;
  frontFenderL.position.set(1.35, 0.62, 0.92);
  frontFenderL.castShadow = true;
  bodyGroup.add(frontFenderL);

  // Para-lama Dianteiro Direito
  const frontFenderR = frontFenderL.clone();
  frontFenderR.position.z = -0.92;
  frontFenderR.rotation.x = -Math.PI / 2;
  bodyGroup.add(frontFenderR);

  // Para-lama Traseiro Esquerdo
  const rearFenderL = new THREE.Mesh(frontFenderGeo, paintMaterial);
  rearFenderL.rotation.x = Math.PI / 2;
  rearFenderL.rotation.z = Math.PI / 2;
  rearFenderL.scale.set(1.1, 1.1, 1.1);
  rearFenderL.position.set(-1.25, 0.66, 0.94);
  rearFenderL.castShadow = true;
  bodyGroup.add(rearFenderL);

  // Para-lama Traseiro Direito
  const rearFenderR = rearFenderL.clone();
  rearFenderR.position.z = -0.94;
  rearFenderR.rotation.x = -Math.PI / 2;
  bodyGroup.add(rearFenderR);

  // 7. Saia Lateral e Splitter Dianteiro em Fibra de Carbono (Side Skirts & Front Splitter)
  const splitterGeo = new THREE.BoxGeometry(0.6, 0.05, 2.05);
  const frontSplitter = new THREE.Mesh(splitterGeo, carbonMaterial);
  frontSplitter.position.set(2.25, 0.22, 0);
  frontSplitter.castShadow = true;
  bodyGroup.add(frontSplitter);

  // Canards / Winglets dianteiros (pequenas asas de carbono no para-choque)
  const canardGeo = new THREE.BoxGeometry(0.25, 0.03, 0.4);
  const canardL = new THREE.Mesh(canardGeo, carbonMaterial);
  canardL.position.set(2.1, 0.45, 0.95);
  canardL.rotation.y = 0.25;
  canardL.rotation.z = -0.15;
  const canardR = canardL.clone();
  canardR.position.z = -0.95;
  canardR.rotation.y = -0.25;
  bodyGroup.add(canardL, canardR);

  const sideSkirtGeo = new THREE.BoxGeometry(2.3, 0.08, 0.15);
  const sideSkirtL = new THREE.Mesh(sideSkirtGeo, carbonMaterial);
  sideSkirtL.position.set(0.0, 0.22, 0.98);
  sideSkirtL.castShadow = true;
  const sideSkirtR = sideSkirtL.clone();
  sideSkirtR.position.z = -0.98;
  bodyGroup.add(sideSkirtL, sideSkirtR);

  // 8. Entrada de Ar Lateral (Side Scoops atrás das portas)
  const scoopGeo = new THREE.BoxGeometry(0.6, 0.4, 0.18);
  const scoopL = new THREE.Mesh(scoopGeo, carbonMaterial);
  scoopL.position.set(-0.4, 0.6, 0.92);
  scoopL.rotation.y = -0.2;
  const scoopR = scoopL.clone();
  scoopR.position.z = -0.92;
  scoopR.rotation.y = 0.2;
  bodyGroup.add(scoopL, scoopR);

  // 9. Grade Frontal e Emblema
  const grilleGeo = new THREE.BoxGeometry(0.1, 0.3, 1.1);
  const grille = new THREE.Mesh(grilleGeo, carbonMaterial);
  grille.position.set(2.22, 0.52, 0);
  bodyGroup.add(grille);

  const emblemGeo = new THREE.CylinderGeometry(0.08, 0.08, 0.02, 16);
  const emblem = new THREE.Mesh(emblemGeo, chromeMaterial);
  emblem.rotation.z = Math.PI / 2;
  emblem.position.set(2.25, 0.55, 0);
  bodyGroup.add(emblem);

  // 10. Faróis Dianteiros com LED Agressivo
  const headlightGroupL = new THREE.Group();
  headlightGroupL.position.set(2.05, 0.58, 0.72);

  const headlightHousingGeo = new THREE.BoxGeometry(0.4, 0.12, 0.35);
  const headlightHousingL = new THREE.Mesh(headlightHousingGeo, carbonMaterial);
  headlightGroupL.add(headlightHousingL);

  const ledStripGeo = new THREE.BoxGeometry(0.38, 0.04, 0.3);
  const ledStripL = new THREE.Mesh(ledStripGeo, headlightMaterial);
  ledStripL.position.set(0.02, 0.02, 0);
  headlightGroupL.add(ledStripL);

  const headlightGroupR = headlightGroupL.clone();
  headlightGroupR.position.z = -0.72;
  bodyGroup.add(headlightGroupL, headlightGroupR);

  // Spotlights reais dos faróis dianteiros
  const headlightLeftLight = new THREE.SpotLight(0xffffff, 5.0, 15, Math.PI / 6, 0.5);
  headlightLeftLight.position.set(2.2, 0.58, 0.72);
  headlightLeftLight.target.position.set(10, 0, 0.72);
  carGroup.add(headlightLeftLight);
  carGroup.add(headlightLeftLight.target);

  const headlightRightLight = new THREE.SpotLight(0xffffff, 5.0, 15, Math.PI / 6, 0.5);
  headlightRightLight.position.set(2.2, 0.58, -0.72);
  headlightRightLight.target.position.set(10, 0, -0.72);
  carGroup.add(headlightRightLight);
  carGroup.add(headlightRightLight.target);

  // 11. Lanterna Traseira (Barra de LED Vermelho)
  const taillightBarGeo = new THREE.BoxGeometry(0.1, 0.1, 1.7);
  const taillightBar = new THREE.Mesh(taillightBarGeo, taillightMaterial);
  taillightBar.position.set(-2.2, 0.72, 0);
  bodyGroup.add(taillightBar);

  // Diffuser traseiro com escapamento duplo
  const diffuserGeo = new THREE.BoxGeometry(0.3, 0.25, 1.6);
  const diffuser = new THREE.Mesh(diffuserGeo, carbonMaterial);
  diffuser.position.set(-2.1, 0.3, 0);
  bodyGroup.add(diffuser);

  const exhaustGeo = new THREE.CylinderGeometry(0.06, 0.06, 0.2, 16);
  const exhaustL = new THREE.Mesh(exhaustGeo, chromeMaterial);
  exhaustL.rotation.z = Math.PI / 2;
  exhaustL.position.set(-2.22, 0.32, 0.35);
  const exhaustR = exhaustL.clone();
  exhaustR.position.z = -0.35;
  bodyGroup.add(exhaustL, exhaustR);

  // 12. AEROFÓLIO / ASA TRASEIRA (GT-Style Wing com hastes de suporte metálicas)
  const spoilerGroup = new THREE.Group();
  spoilerGroup.name = 'SpoilerGT';
  spoilerGroup.position.set(-1.85, 1.15, 0);

  // Lâmina principal da asa
  const wingShape = new THREE.Shape();
  wingShape.moveTo(-0.25, 0);
  wingShape.lineTo(0.2, 0.05);
  wingShape.lineTo(0.22, 0.08);
  wingShape.lineTo(-0.25, 0.04);
  wingShape.lineTo(-0.25, 0);

  const wingExtrude = { steps: 1, depth: 1.9, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02 };
  const wingGeo = new THREE.ExtrudeGeometry(wingShape, wingExtrude);
  wingGeo.center();
  const wingBlade = new THREE.Mesh(wingGeo, carbonMaterial);
  wingBlade.castShadow = true;
  spoilerGroup.add(wingBlade);

  // Endplates laterais da asa
  const endplateGeo = new THREE.BoxGeometry(0.45, 0.3, 0.03);
  const endplateL = new THREE.Mesh(endplateGeo, carbonMaterial);
  endplateL.position.set(0, 0, 0.96);
  const endplateR = endplateL.clone();
  endplateR.position.z = -0.96;
  spoilerGroup.add(endplateL, endplateR);

  // Hastes metálicas verticais fixadas ao chassis traseiro
  const strutGeo = new THREE.BoxGeometry(0.12, 0.45, 0.05);
  const strutL = new THREE.Mesh(strutGeo, carbonMaterial);
  strutL.position.set(-0.05, -0.22, 0.45);
  strutL.rotation.z = -0.2;
  const strutR = strutL.clone();
  strutR.position.z = -0.45;
  spoilerGroup.add(strutL, strutR);

  bodyGroup.add(spoilerGroup);

  // 13. Retrovisores em Fibra de Carbono
  const mirrorGeo = new THREE.BoxGeometry(0.2, 0.1, 0.25);
  const mirrorL = new THREE.Mesh(mirrorGeo, carbonMaterial);
  mirrorL.position.set(0.65, 0.88, 0.95);
  mirrorL.rotation.y = -0.2;
  mirrorL.castShadow = true;
  const mirrorR = mirrorL.clone();
  mirrorR.position.z = -0.95;
  mirrorR.rotation.y = 0.2;
  bodyGroup.add(mirrorL, mirrorR);

  // --- PORTAS COM ANIMAÇÃO ---
  const doorLeftGroup = new THREE.Group();
  doorLeftGroup.position.set(0.4, 0.55, 0.9);
  const doorRightGroup = new THREE.Group();
  doorRightGroup.position.set(0.4, 0.55, -0.9);

  const doorPanelGeo = new THREE.BoxGeometry(1.2, 0.55, 0.08);
  const doorPanelL = new THREE.Mesh(doorPanelGeo, paintMaterial);
  doorPanelL.position.set(-0.6, 0, 0);
  doorPanelL.castShadow = true;
  doorLeftGroup.add(doorPanelL);

  const doorPanelR = new THREE.Mesh(doorPanelGeo, paintMaterial);
  doorPanelR.position.set(-0.6, 0, 0);
  doorPanelR.castShadow = true;
  doorRightGroup.add(doorPanelR);

  bodyGroup.add(doorLeftGroup, doorRightGroup);

  const doors = {
    left: doorLeftGroup,
    right: doorRightGroup
  };

  // --- CONSTRUÇÃO DAS RODAS E FREIOS ---
  const wheels: THREE.Group[] = [];

  function createWheelAssembly(isFront: boolean): THREE.Group {
    const assembly = new THREE.Group();

    // 1. Pneu de Borracha
    const tireRadius = isFront ? 0.44 : 0.46;
    const tireWidth = isFront ? 0.32 : 0.36;
    const tireGeo = new THREE.CylinderGeometry(tireRadius, tireRadius, tireWidth, 32);
    const tireMesh = new THREE.Mesh(tireGeo, tireMaterial);
    tireMesh.rotation.x = Math.PI / 2;
    tireMesh.castShadow = true;
    assembly.add(tireMesh);

    // 2. Roda de Liga Leve (Rodas multi-raio em cinza grafite)
    const rimGroup = new THREE.Group();

    const rimCenterGeo = new THREE.CylinderGeometry(0.12, 0.12, tireWidth + 0.02, 16);
    const rimCenter = new THREE.Mesh(rimCenterGeo, wheelMaterial);
    rimCenter.rotation.x = Math.PI / 2;
    rimGroup.add(rimCenter);

    const rimOuterGeo = new THREE.TorusGeometry(tireRadius - 0.08, 0.04, 16, 32);
    const rimOuter = new THREE.Mesh(rimOuterGeo, wheelMaterial);
    rimGroup.add(rimOuter);

    // 10 Raios da Roda
    const spokeCount = 10;
    for (let i = 0; i < spokeCount; i++) {
      const angle = (i / spokeCount) * Math.PI * 2;
      const spokeGeo = new THREE.BoxGeometry(0.04, tireRadius - 0.12, 0.04);
      const spoke = new THREE.Mesh(spokeGeo, wheelMaterial);
      spoke.position.x = Math.cos(angle) * (tireRadius / 2);
      spoke.position.y = Math.sin(angle) * (tireRadius / 2);
      spoke.rotation.z = angle + Math.PI / 2;
      rimGroup.add(spoke);
    }

    assembly.add(rimGroup);

    // 3. Disco de Freio Perfurado (Fixo dentro da roda)
    const discGeo = new THREE.CylinderGeometry(tireRadius - 0.12, tireRadius - 0.12, 0.03, 32);
    const discMesh = new THREE.Mesh(discGeo, brakeDiscMaterial);
    discMesh.rotation.x = Math.PI / 2;
    discMesh.position.z = -0.02;
    assembly.add(discMesh);

    // 4. Pinça de Freio Vermelha
    const caliperGeo = new THREE.BoxGeometry(0.14, 0.22, 0.08);
    const caliperMesh = new THREE.Mesh(caliperGeo, brakeCaliperMaterial);
    caliperMesh.position.set(0, tireRadius - 0.18, 0);
    assembly.add(caliperMesh);

    return assembly;
  }

  // Posições das 4 rodas
  const wheelPositions = [
    { x: 1.35, y: 0.44, z: 0.95, isFront: true },   // Frente Esquerda
    { x: 1.35, y: 0.44, z: -0.95, isFront: true },  // Frente Direita
    { x: -1.25, y: 0.46, z: 0.97, isFront: false },  // Trás Esquerda
    { x: -1.25, y: 0.46, z: -0.97, isFront: false }  // Trás Direita
  ];

  wheelPositions.forEach((pos) => {
    const wheelAssembly = createWheelAssembly(pos.isFront);
    wheelAssembly.position.set(pos.x, pos.y, pos.z);
    carGroup.add(wheelAssembly);
    wheels.push(wheelAssembly);
  });

  // --- LUZ NEON UNDERGLOW ---
  const underglowLeft = new THREE.PointLight(0x00f0ff, 0, 4);
  underglowLeft.position.set(0, 0.1, 0.8);
  carGroup.add(underglowLeft);

  const underglowRight = new THREE.PointLight(0x00f0ff, 0, 4);
  underglowRight.position.set(0, 0.1, -0.8);
  carGroup.add(underglowRight);

  // Plano visível de neon abaixo do chassi
  const underglowPlaneGeo = new THREE.PlaneGeometry(3.6, 1.6);
  const underglowPlane = new THREE.Mesh(underglowPlaneGeo, underglowMaterial);
  underglowPlane.rotation.x = -Math.PI / 2;
  underglowPlane.position.set(0, 0.02, 0);
  underglowPlane.visible = false;
  carGroup.add(underglowPlane);

  // --- MÉTODOS DE CONTROLE DA ANIMAÇÃO E INTERFACE ---
  let isDoorsOpen = false;

  const setPaintColor = (colorHex: number | string) => {
    paintMaterial.color.set(colorHex);
  };

  const setDoorsOpen = (open: boolean) => {
    isDoorsOpen = open;
  };

  const setHeadlights = (on: boolean) => {
    headlightMaterial.emissiveIntensity = on ? 4.0 : 0.2;
    headlightLeftLight.intensity = on ? 6.0 : 0;
    headlightRightLight.intensity = on ? 6.0 : 0;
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
    // 1. Rotação das rodas ao dirigir
    if (isDriving) {
      wheels.forEach((w) => {
        w.rotation.z -= delta * 12;
      });
    }

    // 2. Animação suave das portas estilo tesoura/asa de gaivota
    const targetDoorRotL = isDoorsOpen ? -0.85 : 0;
    const targetDoorRotR = isDoorsOpen ? 0.85 : 0;
    const targetDoorY = isDoorsOpen ? 0.4 : 0;

    doorLeftGroup.rotation.y += (targetDoorRotL - doorLeftGroup.rotation.y) * 0.1;
    doorLeftGroup.position.y += (0.55 + targetDoorY - doorLeftGroup.position.y) * 0.1;

    doorRightGroup.rotation.y += (targetDoorRotR - doorRightGroup.rotation.y) * 0.1;
    doorRightGroup.position.y += (0.55 + targetDoorY - doorRightGroup.position.y) * 0.1;
  };

  return {
    carGroup,
    materials,
    lights: {
      headlightLeft: headlightLeftLight,
      headlightRight: headlightRightLight,
      underglowLeft,
      underglowRight
    },
    doors,
    wheels,
    spoiler: spoilerGroup,
    setPaintColor,
    setDoorsOpen,
    setHeadlights,
    setUnderglow,
    updateAnimation
  };
}
