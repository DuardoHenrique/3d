import * as THREE from 'three';

export interface StudioEnvironment {
  scene: THREE.Scene;
  floor: THREE.Mesh;
  lights: {
    ambient: THREE.AmbientLight;
    spotlight1: THREE.SpotLight;
    spotlight2: THREE.SpotLight;
    ceilingSoftbox: THREE.DirectionalLight;
  };
  setPreset: (preset: 'darkStudio' | 'cyberpunk' | 'sunlight') => void;
}

export function setupStudioEnvironment(scene: THREE.Scene): StudioEnvironment {
  // Cor de fundo do estúdio escuro
  scene.background = new THREE.Color(0x0c0d12);
  scene.fog = new THREE.FogExp2(0x0c0d12, 0.025);

  // --- CHÃO REFLEXIVO COM GRADE ---
  const floorGeo = new THREE.PlaneGeometry(60, 60);
  const floorMat = new THREE.MeshStandardMaterial({
    color: 0x111318,
    metalness: 0.85,
    roughness: 0.25,
    roughnessMap: createFloorTexture()
  });

  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = 0;
  floor.receiveShadow = true;
  scene.add(floor);

  // Sombra de contato do chão (Shadow receiver plane)
  const shadowPlaneGeo = new THREE.PlaneGeometry(8, 8);
  const shadowPlaneMat = new THREE.ShadowMaterial({ opacity: 0.65 });
  const shadowPlane = new THREE.Mesh(shadowPlaneGeo, shadowPlaneMat);
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.01;
  shadowPlane.receiveShadow = true;
  scene.add(shadowPlane);

  // --- ILUMINAÇÃO DE ESTÚDIO ---
  // 1. Luz Ambiente
  const ambientLight = new THREE.AmbientLight(0xffffff, 0.8);
  scene.add(ambientLight);

  // 2. Softbox do Teto (Luz retangular difusa vinda de cima como na foto original!)
  const ceilingSoftbox = new THREE.DirectionalLight(0xffffff, 2.5);
  ceilingSoftbox.position.set(0, 10, 0);
  ceilingSoftbox.castShadow = true;
  ceilingSoftbox.shadow.mapSize.width = 2048;
  ceilingSoftbox.shadow.mapSize.height = 2048;
  ceilingSoftbox.shadow.bias = -0.0001;
  scene.add(ceilingSoftbox);

  // Softbox visual no teto (Painel de luz branco no teto como o estúdio da foto!)
  const softboxMeshGeo = new THREE.PlaneGeometry(12, 6);
  const softboxMeshMat = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide });
  const softboxMesh = new THREE.Mesh(softboxMeshGeo, softboxMeshMat);
  softboxMesh.rotation.x = Math.PI / 2;
  softboxMesh.position.set(0, 9.8, 0);
  scene.add(softboxMesh);

  // 3. Spotlight 1 (Farol de estúdio lateral 3/4 dianteiro)
  const spotlight1 = new THREE.SpotLight(0xffffff, 4.0);
  spotlight1.position.set(8, 6, 6);
  spotlight1.angle = Math.PI / 4;
  spotlight1.penumbra = 0.5;
  spotlight1.castShadow = true;
  scene.add(spotlight1);

  // 4. Spotlight 2 (Farol de estúdio traseiro para contorno de luz / rim light)
  const spotlight2 = new THREE.SpotLight(0x7090ff, 3.5);
  spotlight2.position.set(-8, 5, -6);
  spotlight2.angle = Math.PI / 3;
  spotlight2.penumbra = 0.8;
  scene.add(spotlight2);

  // Paredes do Estúdio ao fundo
  const backWallGeo = new THREE.PlaneGeometry(60, 20);
  const backWallMat = new THREE.MeshStandardMaterial({
    color: 0x14161d,
    roughness: 0.8,
    metalness: 0.2
  });
  const backWall = new THREE.Mesh(backWallGeo, backWallMat);
  backWall.position.set(0, 10, -15);
  scene.add(backWall);

  const setPreset = (preset: 'darkStudio' | 'cyberpunk' | 'sunlight') => {
    if (preset === 'darkStudio') {
      scene.background = new THREE.Color(0x0c0d12);
      scene.fog = new THREE.FogExp2(0x0c0d12, 0.025);
      ambientLight.color.set(0xffffff);
      ambientLight.intensity = 0.8;
      spotlight1.color.set(0xffffff);
      spotlight2.color.set(0x7090ff);
      ceilingSoftbox.intensity = 2.5;
      softboxMesh.visible = true;
    } else if (preset === 'cyberpunk') {
      scene.background = new THREE.Color(0x060212);
      scene.fog = new THREE.FogExp2(0x060212, 0.03);
      ambientLight.color.set(0xff0088);
      ambientLight.intensity = 1.2;
      spotlight1.color.set(0x00f0ff);
      spotlight2.color.set(0xff0055);
      ceilingSoftbox.intensity = 1.0;
      softboxMesh.visible = false;
    } else if (preset === 'sunlight') {
      scene.background = new THREE.Color(0x87ceeb);
      scene.fog = new THREE.FogExp2(0x87ceeb, 0.01);
      ambientLight.color.set(0xfffaed);
      ambientLight.intensity = 1.5;
      spotlight1.color.set(0xffe6a3);
      spotlight2.color.set(0xffffff);
      ceilingSoftbox.intensity = 4.0;
      softboxMesh.visible = false;
    }
  };

  return {
    scene,
    floor,
    lights: {
      ambient: ambientLight,
      spotlight1,
      spotlight2,
      ceilingSoftbox
    },
    setPreset
  };
}

// Cria uma textura procedural para o chão reflexivo do estúdio
function createFloorTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = '#222226';
    ctx.fillRect(0, 0, 512, 512);

    // Linhas de grade finas no piso de concreto/estúdio
    ctx.strokeStyle = '#44444c';
    ctx.lineWidth = 2;
    const gridStep = 64;

    for (let x = 0; x <= 512; x += gridStep) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 512);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(0, x);
      ctx.lineTo(512, x);
      ctx.stroke();
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(10, 10);
  return texture;
}
