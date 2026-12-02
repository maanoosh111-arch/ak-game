import * as THREE from 'three';

export interface AKMaterialSet {
  wood: THREE.MeshStandardMaterial;
  woodGrip: THREE.MeshStandardMaterial;
  receiverSteel: THREE.MeshStandardMaterial;
  dustCoverSteel: THREE.MeshStandardMaterial;
  barrelSteel: THREE.MeshStandardMaterial;
  boltCarrierSteel: THREE.MeshStandardMaterial;
  selectorSteel: THREE.MeshStandardMaterial;
  magazineSteel: THREE.MeshStandardMaterial;
  triggerSteel: THREE.MeshStandardMaterial;
  magCatchSteel: THREE.MeshStandardMaterial;
  internalSpringSteel: THREE.MeshStandardMaterial;
  internalHammerSteel: THREE.MeshStandardMaterial;
  brassCase: THREE.MeshStandardMaterial;
  copperJacket: THREE.MeshStandardMaterial;
  buttplateSteel: THREE.MeshStandardMaterial;
}

// Generate rich oiled walnut wood grain texture + bump map
function createWoodTextures(): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Base warm Russian walnut / shellac tone matching the reference photo
  const grad = ctx.createLinearGradient(0, 0, 512, 512);
  grad.addColorStop(0, '#5c311b');
  grad.addColorStop(0.35, '#6e3b20');
  grad.addColorStop(0.7, '#4f2814');
  grad.addColorStop(1, '#5e321a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Organic wood grain rings & longitudinal fibers
  for (let i = 0; i < 420; i++) {
    const y = (i / 420) * 512;
    const alpha = 0.04 + Math.random() * 0.12;
    const isDark = Math.random() > 0.35;
    ctx.strokeStyle = isDark ? `rgba(26, 11, 4, ${alpha})` : `rgba(145, 82, 42, ${alpha * 0.7})`;
    ctx.lineWidth = 0.8 + Math.random() * 2.4;
    ctx.beginPath();
    ctx.moveTo(0, y);
    const waveFreq = 0.008 + Math.random() * 0.006;
    const waveAmp = 4 + Math.random() * 10;
    const phase = Math.random() * Math.PI * 2;
    for (let x = 0; x <= 512; x += 16) {
      const dy = Math.sin(x * waveFreq + phase) * waveAmp;
      ctx.lineTo(x, y + dy);
    }
    ctx.stroke();
  }

  // Subtle dark handling patina / oil blotches
  for (let i = 0; i < 24; i++) {
    const rx = Math.random() * 512;
    const ry = Math.random() * 512;
    const rad = 25 + Math.random() * 70;
    const rGrad = ctx.createRadialGradient(rx, ry, 2, rx, ry, rad);
    rGrad.addColorStop(0, 'rgba(18, 8, 3, 0.14)');
    rGrad.addColorStop(1, 'rgba(18, 8, 3, 0)');
    ctx.fillStyle = rGrad;
    ctx.fillRect(0, 0, 512, 512);
  }

  // Bump canvas
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = 512;
  bumpCanvas.height = 512;
  const bCtx = bumpCanvas.getContext('2d')!;
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 600; i++) {
    const y = Math.random() * 512;
    bCtx.strokeStyle = Math.random() > 0.5 ? 'rgba(210,210,210,0.18)' : 'rgba(40,40,40,0.22)';
    bCtx.lineWidth = 1 + Math.random() * 1.5;
    bCtx.beginPath();
    bCtx.moveTo(0, y);
    bCtx.lineTo(512, y + (Math.random() - 0.5) * 8);
    bCtx.stroke();
  }

  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;

  return { map, bumpMap };
}

// Generate weathered parkerized blued steel texture + roughness/bump map
function createSteelTextures(baseHex: string = '#2a2e34', wearIntensity: number = 1.0): {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 512, 512);

  // Fine brushed machining grain and parkerized stipple
  for (let i = 0; i < 1800; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const len = 8 + Math.random() * 48;
    const bright = Math.random() > 0.45;
    const alpha = (0.02 + Math.random() * 0.06) * wearIntensity;
    ctx.strokeStyle = bright ? `rgba(185, 198, 212, ${alpha})` : `rgba(10, 12, 15, ${alpha * 1.3})`;
    ctx.lineWidth = 0.6 + Math.random() * 1.2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + len, y + (Math.random() - 0.5) * 3);
    ctx.stroke();
  }

  // Micro metallic scratches
  for (let i = 0; i < 95; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const angle = (Math.random() - 0.5) * 0.5;
    const len = 10 + Math.random() * 32;
    ctx.strokeStyle = `rgba(195, 205, 220, ${0.07 * wearIntensity})`;
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(angle) * len, y + Math.sin(angle) * len);
    ctx.stroke();
  }

  // Roughness variation map (gun oil patches vs matte parkerizing)
  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = 512;
  roughCanvas.height = 512;
  const rCtx = roughCanvas.getContext('2d')!;
  rCtx.fillStyle = '#787878';
  rCtx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 60; i++) {
    const rx = Math.random() * 512;
    const ry = Math.random() * 512;
    const rad = 20 + Math.random() * 80;
    const g = rCtx.createRadialGradient(rx, ry, 2, rx, ry, rad);
    const val = Math.random() > 0.5 ? 50 : 125;
    g.addColorStop(0, `rgba(${val}, ${val}, ${val}, 0.25)`);
    g.addColorStop(1, `rgba(${val}, ${val}, ${val}, 0)`);
    rCtx.fillStyle = g;
    rCtx.fillRect(0, 0, 512, 512);
  }

  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;

  return { map, roughnessMap };
}

export function createAKMaterials(): AKMaterialSet {
  const woodTex = createWoodTextures();
  const receiverTex = createSteelTextures('#2d3138', 1.15);
  const darkSteelTex = createSteelTextures('#202328', 0.9);
  const brightCarrierTex = createSteelTextures('#596069', 1.25);

  const wood = new THREE.MeshStandardMaterial({
    map: woodTex.map,
    bumpMap: woodTex.bumpMap,
    bumpScale: 0.006,
    roughness: 0.44,
    metalness: 0.06,
  });

  const woodGrip = wood.clone();
  woodGrip.roughness = 0.48;

  const receiverSteel = new THREE.MeshStandardMaterial({
    map: receiverTex.map,
    roughnessMap: receiverTex.roughnessMap,
    bumpMap: receiverTex.roughnessMap,
    bumpScale: 0.003,
    roughness: 0.36,
    metalness: 0.86,
  });

  const dustCoverSteel = new THREE.MeshStandardMaterial({
    map: receiverTex.map,
    roughnessMap: receiverTex.roughnessMap,
    roughness: 0.34,
    metalness: 0.88,
  });

  const barrelSteel = new THREE.MeshStandardMaterial({
    map: darkSteelTex.map,
    roughnessMap: darkSteelTex.roughnessMap,
    roughness: 0.38,
    metalness: 0.88,
  });

  const boltCarrierSteel = new THREE.MeshStandardMaterial({
    map: brightCarrierTex.map,
    roughnessMap: brightCarrierTex.roughnessMap,
    roughness: 0.26,
    metalness: 0.92,
  });

  const selectorSteel = new THREE.MeshStandardMaterial({
    map: receiverTex.map,
    roughnessMap: receiverTex.roughnessMap,
    roughness: 0.32,
    metalness: 0.89,
  });

  const magazineSteel = new THREE.MeshStandardMaterial({
    map: darkSteelTex.map,
    roughnessMap: darkSteelTex.roughnessMap,
    bumpMap: darkSteelTex.roughnessMap,
    bumpScale: 0.004,
    roughness: 0.35,
    metalness: 0.87,
  });

  const triggerSteel = new THREE.MeshStandardMaterial({
    map: darkSteelTex.map,
    roughness: 0.3,
    metalness: 0.9,
  });

  const magCatchSteel = new THREE.MeshStandardMaterial({
    map: darkSteelTex.map,
    roughness: 0.32,
    metalness: 0.9,
  });

  const internalSpringSteel = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#7a828c'),
    roughness: 0.32,
    metalness: 0.9,
  });

  const internalHammerSteel = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#4a5058'),
    roughness: 0.35,
    metalness: 0.88,
  });

  const brassCase = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#c89d42'),
    roughness: 0.24,
    metalness: 0.92,
  });

  const copperJacket = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#b85d38'),
    roughness: 0.22,
    metalness: 0.94,
  });

  const buttplateSteel = new THREE.MeshStandardMaterial({
    map: darkSteelTex.map,
    roughness: 0.45,
    metalness: 0.85,
  });

  return {
    wood,
    woodGrip,
    receiverSteel,
    dustCoverSteel,
    barrelSteel,
    boltCarrierSteel,
    selectorSteel,
    magazineSteel,
    triggerSteel,
    magCatchSteel,
    internalSpringSteel,
    internalHammerSteel,
    brassCase,
    copperJacket,
    buttplateSteel,
  };
}
