import * as THREE from 'three';
import { AKMaterialSet } from './akMaterials';

export type InteractivePartId =
  | 'selector'
  | 'bolt_carrier'
  | 'magazine'
  | 'mag_catch'
  | 'trigger'
  | 'dust_cover';

export interface AK47ModelHandles {
  root: THREE.Group;
  weaponBody: THREE.Group; // Recoils & tilts as one unit
  selectorGroup: THREE.Group;
  boltCarrierGroup: THREE.Group;
  magazineGroup: THREE.Group;
  magCatchGroup: THREE.Group;
  triggerGroup: THREE.Group;
  dustCoverGroup: THREE.Group;
  hammerGroup: THREE.Group;
  recoilSpringGroup: THREE.Group;
  chamberRoundGroup: THREE.Group;
  chamberBulletMesh: THREE.Mesh;
  magTopRoundGroup: THREE.Group;
  muzzleWorldAnchor: THREE.Object3D;
  ejectionWorldAnchor: THREE.Object3D;
  interactiveMeshes: THREE.Mesh[];
  partHighlightMeshes: Record<InteractivePartId, THREE.Mesh[]>;
  cutawayMeshes: THREE.Mesh[];
  materials: AKMaterialSet;
}

// Helper to create a 7.62x39mm bottleneck cartridge
export function createCartridgeMesh(
  brassMat: THREE.Material,
  copperMat: THREE.Material,
  includeBullet: boolean = true
): { group: THREE.Group; bulletMesh: THREE.Mesh } {
  const group = new THREE.Group();

  // Case rim & body (tapered 7.62x39mm case along +X)
  const caseGeo = new THREE.CylinderGeometry(0.036, 0.042, 0.32, 14);
  caseGeo.rotateZ(-Math.PI / 2);
  const caseMesh = new THREE.Mesh(caseGeo, brassMat);
  caseMesh.position.x = -0.05;
  group.add(caseMesh);

  // Extractor rim groove
  const rimGeo = new THREE.CylinderGeometry(0.043, 0.043, 0.02, 14);
  rimGeo.rotateZ(-Math.PI / 2);
  const rimMesh = new THREE.Mesh(rimGeo, brassMat);
  rimMesh.position.x = -0.21;
  group.add(rimMesh);

  // Case shoulder & neck
  const neckGeo = new THREE.CylinderGeometry(0.029, 0.036, 0.07, 14);
  neckGeo.rotateZ(-Math.PI / 2);
  const neckMesh = new THREE.Mesh(neckGeo, brassMat);
  neckMesh.position.x = 0.135;
  group.add(neckMesh);

  // Ogive copper-jacketed FMJ bullet
  const bulletGeo = new THREE.ConeGeometry(0.0285, 0.16, 14);
  bulletGeo.rotateZ(-Math.PI / 2);
  const bulletMesh = new THREE.Mesh(bulletGeo, copperMat);
  bulletMesh.position.x = 0.24;
  bulletMesh.visible = includeBullet;
  group.add(bulletMesh);

  return { group, bulletMesh };
}

function tagInteractivePart(
  mesh: THREE.Mesh,
  partId: InteractivePartId,
  interactiveMeshes: THREE.Mesh[],
  highlightMap: Record<InteractivePartId, THREE.Mesh[]>,
  isInvisibleProxy: boolean = false
) {
  mesh.userData.partId = partId;
  interactiveMeshes.push(mesh);
  if (!isInvisibleProxy) {
    highlightMap[partId].push(mesh);
  }
}

export function buildAK47Model(materials: AKMaterialSet): AK47ModelHandles {
  const root = new THREE.Group();
  const weaponBody = new THREE.Group();
  root.add(weaponBody);

  const interactiveMeshes: THREE.Mesh[] = [];
  const partHighlightMeshes: Record<InteractivePartId, THREE.Mesh[]> = {
    selector: [],
    bolt_carrier: [],
    magazine: [],
    mag_catch: [],
    trigger: [],
    dust_cover: [],
  };
  const cutawayMeshes: THREE.Mesh[] = [];

  const proxyMat = new THREE.MeshBasicMaterial({
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });

  // ============================================================================
  // 1. RECEIVER & INTERNAL MECHANISM
  // ============================================================================
  const receiverGroup = new THREE.Group();
  weaponBody.add(receiverGroup);

  // Left receiver wall (-Z)
  const leftWallGeo = new THREE.BoxGeometry(2.15, 0.44, 0.035);
  const leftWall = new THREE.Mesh(leftWallGeo, materials.receiverSteel);
  leftWall.position.set(-0.22, 0.02, -0.155);
  leftWall.castShadow = true;
  leftWall.receiveShadow = true;
  receiverGroup.add(leftWall);

  // Right receiver wall (+Z) - lower section so upper section has open ejection port!
  const rightWallLowerGeo = new THREE.BoxGeometry(2.15, 0.28, 0.035);
  const rightWallLower = new THREE.Mesh(rightWallLowerGeo, materials.receiverSteel.clone());
  rightWallLower.position.set(-0.22, -0.06, 0.155);
  rightWallLower.castShadow = true;
  rightWallLower.receiveShadow = true;
  receiverGroup.add(rightWallLower);
  cutawayMeshes.push(rightWallLower);

  // Right receiver wall rear upper bridge (behind ejection port)
  const rightWallRearUpperGeo = new THREE.BoxGeometry(0.95, 0.16, 0.035);
  const rightWallRearUpper = new THREE.Mesh(rightWallRearUpperGeo, rightWallLower.material);
  rightWallRearUpper.position.set(-0.82, 0.15, 0.155);
  receiverGroup.add(rightWallRearUpper);
  cutawayMeshes.push(rightWallRearUpper);

  // Right receiver wall front trunnion side
  const rightWallFrontUpperGeo = new THREE.BoxGeometry(0.45, 0.18, 0.04);
  const rightWallFrontUpper = new THREE.Mesh(rightWallFrontUpperGeo, materials.receiverSteel);
  rightWallFrontUpper.position.set(0.63, 0.15, 0.155);
  receiverGroup.add(rightWallFrontUpper);

  // Receiver bottom plate
  const bottomPlateGeo = new THREE.BoxGeometry(2.15, 0.04, 0.34);
  const bottomPlate = new THREE.Mesh(bottomPlateGeo, materials.receiverSteel);
  bottomPlate.position.set(-0.22, -0.19, 0);
  receiverGroup.add(bottomPlate);

  // Characteristic Type-3 / AKM Receiver Lightening Cut / Magazine Well Dimple (+Z and -Z)
  const cutRimGeo = new THREE.BoxGeometry(0.62, 0.13, 0.018);
  const cutRimRight = new THREE.Mesh(cutRimGeo, materials.barrelSteel);
  cutRimRight.position.set(0.32, -0.02, 0.168);
  receiverGroup.add(cutRimRight);
  cutawayMeshes.push(cutRimRight);

  const cutRecessGeo = new THREE.BoxGeometry(0.56, 0.09, 0.015);
  const cutRecessRight = new THREE.Mesh(cutRecessGeo, materials.buttplateSteel);
  cutRecessRight.position.set(0.32, -0.02, 0.172);
  receiverGroup.add(cutRecessRight);
  cutawayMeshes.push(cutRecessRight);

  const cutRimLeft = cutRimRight.clone();
  cutRimLeft.position.z = -0.168;
  receiverGroup.add(cutRimLeft);

  // Receiver Rivets & Axis Pins (authentic AK pin layout)
  const pinPositions = [
    [-0.78, -0.08], // Trigger pin
    [-0.42, -0.05], // Hammer axis pin
    [-1.15, -0.06], // Rear trunnion rivet 1
    [-1.15, 0.08],  // Rear trunnion rivet 2
    [0.64, 0.06],   // Front trunnion rivet 1
    [0.64, -0.09],  // Front trunnion rivet 2
  ];
  const pinGeo = new THREE.CylinderGeometry(0.024, 0.024, 0.365, 12);
  pinGeo.rotateX(Math.PI / 2);
  pinPositions.forEach(([px, py]) => {
    const pin = new THREE.Mesh(pinGeo, materials.barrelSteel);
    pin.position.set(px, py, 0);
    receiverGroup.add(pin);
  });

  // Selector Detent Notches on Right Receiver Wall (SAFE / AUTO / SEMI)
  const detentOffsets = [
    [-0.18, 0.16],  // SAFE
    [-0.16, 0.02],  // AUTO (АВ)
    [-0.19, -0.11], // SEMI (ОД)
  ];
  const detentGeo = new THREE.BoxGeometry(0.07, 0.018, 0.015);
  detentOffsets.forEach(([dx, dy]) => {
    const notch = new THREE.Mesh(detentGeo, materials.barrelSteel);
    notch.position.set(dx, dy, 0.173);
    receiverGroup.add(notch);
  });

  // Front Trunnion & Chamber Block
  const trunnionGeo = new THREE.BoxGeometry(0.46, 0.36, 0.28);
  const trunnion = new THREE.Mesh(trunnionGeo, materials.barrelSteel);
  trunnion.position.set(0.66, 0.06, 0);
  receiverGroup.add(trunnion);

  // Rear Trunnion & Recoil Spring Latch Tang
  const rearTrunnionGeo = new THREE.BoxGeometry(0.28, 0.34, 0.28);
  const rearTrunnion = new THREE.Mesh(rearTrunnionGeo, materials.receiverSteel);
  rearTrunnion.position.set(-1.22, 0.02, 0);
  receiverGroup.add(rearTrunnion);

  // ============================================================================
  // 2. INTERNAL RECOIL SPRING, ROTARY HAMMER & CHAMBERED 7.62x39mm CARTRIDGE
  // ============================================================================
  const recoilSpringGroup = new THREE.Group();
  recoilSpringGroup.position.set(-1.18, 0.22, 0);
  weaponBody.add(recoilSpringGroup);

  // Telescoping Guide Rod
  const guideRodGeo = new THREE.CylinderGeometry(0.022, 0.022, 1.35, 10);
  guideRodGeo.rotateZ(-Math.PI / 2);
  const guideRod = new THREE.Mesh(guideRodGeo, materials.internalSpringSteel);
  guideRod.position.x = 0.67;
  recoilSpringGroup.add(guideRod);

  // Coiled Recoil Spring (22 rings that compress dynamically when bolt carrier pulls back)
  const springRingsGroup = new THREE.Group();
  springRingsGroup.name = 'springRings';
  const coilGeo = new THREE.TorusGeometry(0.044, 0.009, 8, 16);
  coilGeo.rotateY(Math.PI / 2);
  for (let i = 0; i < 24; i++) {
    const coil = new THREE.Mesh(coilGeo, materials.internalSpringSteel);
    coil.position.x = (i / 24) * 1.25;
    springRingsGroup.add(coil);
  }
  recoilSpringGroup.add(springRingsGroup);

  // Internal Rotary Hammer
  const hammerGroup = new THREE.Group();
  hammerGroup.position.set(-0.42, -0.05, 0);
  weaponBody.add(hammerGroup);

  const hammerArmGeo = new THREE.BoxGeometry(0.11, 0.32, 0.12);
  const hammerArm = new THREE.Mesh(hammerArmGeo, materials.internalHammerSteel);
  hammerArm.position.set(0.02, 0.14, 0);
  hammerGroup.add(hammerArm);

  const hammerHeadGeo = new THREE.BoxGeometry(0.16, 0.09, 0.14);
  const hammerHead = new THREE.Mesh(hammerHeadGeo, materials.boltCarrierSteel);
  hammerHead.position.set(0.05, 0.28, 0);
  hammerGroup.add(hammerHead);

  // Chambered 7.62x39mm Cartridge inside breech
  const chamberRoundObj = createCartridgeMesh(materials.brassCase, materials.copperJacket, true);
  const chamberRoundGroup = chamberRoundObj.group;
  const chamberBulletMesh = chamberRoundObj.bulletMesh;
  chamberRoundGroup.position.set(0.58, 0.12, 0);
  weaponBody.add(chamberRoundGroup);

  // Ejection anchor point for spawning flying brass casings
  const ejectionWorldAnchor = new THREE.Object3D();
  ejectionWorldAnchor.position.set(0.32, 0.18, 0.18);
  weaponBody.add(ejectionWorldAnchor);

  // ============================================================================
  // 3. TOP RIBBED DUST COVER (Interactive: 'dust_cover')
  // ============================================================================
  const dustCoverGroup = new THREE.Group();
  dustCoverGroup.position.set(-0.26, 0.26, 0);
  weaponBody.add(dustCoverGroup);

  const dustCoverMat = materials.dustCoverSteel.clone();

  // Arched stamped steel top cover shell
  const coverTopGeo = new THREE.CylinderGeometry(0.168, 0.175, 1.92, 16, 1, false, 0, Math.PI);
  coverTopGeo.rotateZ(-Math.PI / 2);
  coverTopGeo.rotateX(-Math.PI / 2);
  const coverTop = new THREE.Mesh(coverTopGeo, dustCoverMat);
  coverTop.scale.set(1, 0.78, 1);
  coverTop.castShadow = true;
  dustCoverGroup.add(coverTop);
  cutawayMeshes.push(coverTop);
  tagInteractivePart(coverTop, 'dust_cover', interactiveMeshes, partHighlightMeshes);

  // Stamped reinforcement ribs along the dust cover
  const ribGeo = new THREE.BoxGeometry(0.045, 0.12, 0.345);
  [-0.65, -0.35, -0.05, 0.25].forEach((rx) => {
    const rib = new THREE.Mesh(ribGeo, dustCoverMat);
    rib.position.set(rx, 0.04, 0);
    dustCoverGroup.add(rib);
    cutawayMeshes.push(rib);
    tagInteractivePart(rib, 'dust_cover', interactiveMeshes, partHighlightMeshes);
  });

  // Rear takedown button protruding through the back of the dust cover
  const takedownBtnGeo = new THREE.BoxGeometry(0.14, 0.075, 0.09);
  const takedownBtn = new THREE.Mesh(takedownBtnGeo, materials.boltCarrierSteel);
  takedownBtn.position.set(-0.98, -0.02, 0);
  dustCoverGroup.add(takedownBtn);
  tagInteractivePart(takedownBtn, 'dust_cover', interactiveMeshes, partHighlightMeshes);

  // ============================================================================
  // 4. BOLT CARRIER GROUP, CHARGING HANDLE & GAS PISTON (Interactive: 'bolt_carrier')
  // ============================================================================
  const boltCarrierGroup = new THREE.Group();
  boltCarrierGroup.position.set(0, 0, 0);
  weaponBody.add(boltCarrierGroup);

  const carrierMat = materials.boltCarrierSteel.clone();

  // Main bolt carrier body visible in the ejection port
  const carrierBodyGeo = new THREE.BoxGeometry(0.82, 0.17, 0.24);
  const carrierBody = new THREE.Mesh(carrierBodyGeo, carrierMat);
  carrierBody.position.set(0.16, 0.16, 0.01);
  carrierBody.castShadow = true;
  boltCarrierGroup.add(carrierBody);
  tagInteractivePart(carrierBody, 'bolt_carrier', interactiveMeshes, partHighlightMeshes);

  // Rotating bolt head & locking lugs beneath carrier
  const boltHeadGeo = new THREE.CylinderGeometry(0.068, 0.068, 0.48, 14);
  boltHeadGeo.rotateZ(-Math.PI / 2);
  const boltHead = new THREE.Mesh(boltHeadGeo, carrierMat);
  boltHead.position.set(0.34, 0.11, 0.02);
  boltCarrierGroup.add(boltHead);
  tagInteractivePart(boltHead, 'bolt_carrier', interactiveMeshes, partHighlightMeshes);

  // Long-stroke chromed Gas Piston Rod extending forward into the gas tube
  const pistonRodGeo = new THREE.CylinderGeometry(0.048, 0.048, 1.38, 14);
  pistonRodGeo.rotateZ(-Math.PI / 2);
  const pistonRod = new THREE.Mesh(pistonRodGeo, carrierMat);
  pistonRod.position.set(1.22, 0.34, 0);
  boltCarrierGroup.add(pistonRod);
  tagInteractivePart(pistonRod, 'bolt_carrier', interactiveMeshes, partHighlightMeshes);

  // Gas piston head with gas sealing rings
  const pistonHeadGeo = new THREE.CylinderGeometry(0.062, 0.062, 0.22, 16);
  pistonHeadGeo.rotateZ(-Math.PI / 2);
  const pistonHead = new THREE.Mesh(pistonHeadGeo, carrierMat);
  pistonHead.position.set(1.88, 0.34, 0);
  boltCarrierGroup.add(pistonHead);

  // Iconic AK-47 Curved Charging Handle (protruding to +Z right side)
  const chargingStemGeo = new THREE.BoxGeometry(0.14, 0.075, 0.18);
  const chargingStem = new THREE.Mesh(chargingStemGeo, carrierMat);
  chargingStem.position.set(0.46, 0.16, 0.17);
  chargingStem.castShadow = true;
  boltCarrierGroup.add(chargingStem);
  tagInteractivePart(chargingStem, 'bolt_carrier', interactiveMeshes, partHighlightMeshes);

  const chargingKnobGeo = new THREE.CylinderGeometry(0.045, 0.062, 0.21, 16);
  chargingKnobGeo.rotateX(Math.PI / 2);
  const chargingKnob = new THREE.Mesh(chargingKnobGeo, carrierMat);
  chargingKnob.position.set(0.48, 0.17, 0.25);
  chargingKnob.rotation.z = -0.18;
  chargingKnob.castShadow = true;
  boltCarrierGroup.add(chargingKnob);
  tagInteractivePart(chargingKnob, 'bolt_carrier', interactiveMeshes, partHighlightMeshes);

  // Generous invisible grab collider around the charging handle & ejection port
  const chargingHitProxy = new THREE.Mesh(
    new THREE.BoxGeometry(0.55, 0.34, 0.42),
    proxyMat
  );
  chargingHitProxy.position.set(0.38, 0.17, 0.22);
  boltCarrierGroup.add(chargingHitProxy);
  tagInteractivePart(chargingHitProxy, 'bolt_carrier', interactiveMeshes, partHighlightMeshes, true);

  // ============================================================================
  // 5. SAFETY / FIRE SELECTOR LEVER (Interactive: 'selector')
  // ============================================================================
  // Pivots at rear receiver pin (-0.78, 0.04, 0.178)
  const selectorGroup = new THREE.Group();
  selectorGroup.position.set(-0.78, 0.04, 0.178);
  weaponBody.add(selectorGroup);

  const selectorMat = materials.selectorSteel.clone();

  // Rear circular pivot boss
  const pivotBossGeo = new THREE.CylinderGeometry(0.085, 0.085, 0.032, 18);
  pivotBossGeo.rotateX(Math.PI / 2);
  const pivotBoss = new THREE.Mesh(pivotBossGeo, selectorMat);
  selectorGroup.add(pivotBoss);
  tagInteractivePart(pivotBoss, 'selector', interactiveMeshes, partHighlightMeshes);

  // Center rivet button on selector pivot
  const pivotPinGeo = new THREE.CylinderGeometry(0.035, 0.035, 0.045, 14);
  pivotPinGeo.rotateX(Math.PI / 2);
  const pivotPin = new THREE.Mesh(pivotPinGeo, materials.barrelSteel);
  pivotPin.position.z = 0.006;
  selectorGroup.add(pivotPin);
  tagInteractivePart(pivotPin, 'selector', interactiveMeshes, partHighlightMeshes);

  // Stamped steel selector arm extending forward along +X
  const selectorArmGeo = new THREE.BoxGeometry(0.68, 0.11, 0.026);
  const selectorArm = new THREE.Mesh(selectorArmGeo, selectorMat);
  selectorArm.position.set(0.32, 0.02, 0.005);
  selectorArm.castShadow = true;
  selectorGroup.add(selectorArm);
  tagInteractivePart(selectorArm, 'selector', interactiveMeshes, partHighlightMeshes);

  // Raised stiffening rib inside selector arm (authentic AK stamping)
  const selectorRibGeo = new THREE.BoxGeometry(0.48, 0.042, 0.036);
  const selectorRib = new THREE.Mesh(selectorRibGeo, selectorMat);
  selectorRib.position.set(0.28, 0.02, 0.01);
  selectorGroup.add(selectorRib);
  tagInteractivePart(selectorRib, 'selector', interactiveMeshes, partHighlightMeshes);

  // Upper dust-cover slot cover lip
  const selectorUpperLipGeo = new THREE.BoxGeometry(0.32, 0.065, 0.028);
  const selectorUpperLip = new THREE.Mesh(selectorUpperLipGeo, selectorMat);
  selectorUpperLip.position.set(0.52, 0.075, 0.002);
  selectorGroup.add(selectorUpperLip);
  tagInteractivePart(selectorUpperLip, 'selector', interactiveMeshes, partHighlightMeshes);

  // Finger/Thumb Manipulation Flange at the front tip of the selector lever
  const selectorTabGeo = new THREE.BoxGeometry(0.11, 0.045, 0.075);
  const selectorTab = new THREE.Mesh(selectorTabGeo, selectorMat);
  selectorTab.position.set(0.63, -0.01, 0.032);
  selectorGroup.add(selectorTab);
  tagInteractivePart(selectorTab, 'selector', interactiveMeshes, partHighlightMeshes);

  // Generous invisible grab collider for the selector lever
  const selectorHitProxy = new THREE.Mesh(
    new THREE.BoxGeometry(0.82, 0.28, 0.18),
    proxyMat
  );
  selectorHitProxy.position.set(0.32, 0.02, 0.04);
  selectorGroup.add(selectorHitProxy);
  tagInteractivePart(selectorHitProxy, 'selector', interactiveMeshes, partHighlightMeshes, true);

  // ============================================================================
  // 6. TRIGGER & TRIGGER GUARD (Interactive: 'trigger')
  // ============================================================================
  // Trigger guard loop (static on receiver)
  const tgBottomGeo = new THREE.BoxGeometry(0.38, 0.028, 0.09);
  const tgBottom = new THREE.Mesh(tgBottomGeo, materials.barrelSteel);
  tgBottom.position.set(-0.56, -0.46, 0);
  weaponBody.add(tgBottom);

  const tgFrontGeo = new THREE.BoxGeometry(0.032, 0.26, 0.09);
  const tgFront = new THREE.Mesh(tgFrontGeo, materials.barrelSteel);
  tgFront.position.set(-0.37, -0.33, 0);
  weaponBody.add(tgFront);

  const tgRearGeo = new THREE.BoxGeometry(0.032, 0.24, 0.09);
  const tgRear = new THREE.Mesh(tgRearGeo, materials.barrelSteel);
  tgRear.position.set(-0.74, -0.32, 0);
  tgRear.rotation.z = 0.18;
  weaponBody.add(tgRear);

  // Articulated Trigger Group (pivots at -0.52, -0.18, 0)
  const triggerGroup = new THREE.Group();
  triggerGroup.position.set(-0.50, -0.18, 0);
  weaponBody.add(triggerGroup);

  const triggerMat = materials.triggerSteel.clone();
  const triggerCurvePoints = [
    new THREE.Vector3(0.02, 0, 0),
    new THREE.Vector3(0.01, -0.09, 0),
    new THREE.Vector3(-0.03, -0.18, 0),
    new THREE.Vector3(0.02, -0.24, 0),
  ];
  const triggerCurve = new THREE.CatmullRomCurve3(triggerCurvePoints);
  const triggerTubeGeo = new THREE.TubeGeometry(triggerCurve, 14, 0.032, 10, false);
  const triggerMesh = new THREE.Mesh(triggerTubeGeo, triggerMat);
  triggerMesh.scale.set(1, 1, 1.35);
  triggerMesh.castShadow = true;
  triggerGroup.add(triggerMesh);
  tagInteractivePart(triggerMesh, 'trigger', interactiveMeshes, partHighlightMeshes);

  // Trigger hit proxy so grabbing it from any angle is smooth
  const triggerHitProxy = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.34, 0.28),
    proxyMat
  );
  triggerHitProxy.position.set(-0.02, -0.14, 0);
  triggerGroup.add(triggerHitProxy);
  tagInteractivePart(triggerHitProxy, 'trigger', interactiveMeshes, partHighlightMeshes, true);

  // ============================================================================
  // 7. MAGAZINE CATCH PADDLE (Interactive: 'mag_catch')
  // ============================================================================
  // Located right between trigger guard front (-0.37) and magazine rear lug (-0.28)
  const magCatchHousingGeo = new THREE.BoxGeometry(0.11, 0.15, 0.13);
  const magCatchHousing = new THREE.Mesh(magCatchHousingGeo, materials.barrelSteel);
  magCatchHousing.position.set(-0.33, -0.25, 0);
  weaponBody.add(magCatchHousing);

  const magCatchGroup = new THREE.Group();
  magCatchGroup.position.set(-0.33, -0.23, 0);
  weaponBody.add(magCatchGroup);

  const magCatchMat = materials.magCatchSteel.clone();
  const paddleGeo = new THREE.BoxGeometry(0.035, 0.18, 0.14);
  const paddleMesh = new THREE.Mesh(paddleGeo, magCatchMat);
  paddleMesh.position.set(0.01, -0.09, 0);
  paddleMesh.rotation.z = 0.15;
  paddleMesh.castShadow = true;
  magCatchGroup.add(paddleMesh);
  tagInteractivePart(paddleMesh, 'mag_catch', interactiveMeshes, partHighlightMeshes);

  const paddleLipGeo = new THREE.BoxGeometry(0.065, 0.03, 0.16);
  const paddleLip = new THREE.Mesh(paddleLipGeo, magCatchMat);
  paddleLip.position.set(0.02, -0.18, 0);
  magCatchGroup.add(paddleLip);
  tagInteractivePart(paddleLip, 'mag_catch', interactiveMeshes, partHighlightMeshes);

  // Hit proxy for magazine release paddle
  const magCatchHitProxy = new THREE.Mesh(
    new THREE.BoxGeometry(0.22, 0.28, 0.32),
    proxyMat
  );
  magCatchHitProxy.position.set(0.0, -0.11, 0);
  magCatchGroup.add(magCatchHitProxy);
  tagInteractivePart(magCatchHitProxy, 'mag_catch', interactiveMeshes, partHighlightMeshes, true);

  // ============================================================================
  // 8. 30-ROUND CURVED STEEL "BANANA" MAGAZINE (Interactive: 'magazine')
  // ============================================================================
  // Pivot/anchor at the magazine well (0.14, -0.18, 0) so rock-and-lock rotation feels natural
  const magazineGroup = new THREE.Group();
  magazineGroup.position.set(0.14, -0.18, 0);
  weaponBody.add(magazineGroup);

  const magMat = materials.magazineSteel.clone();

  // Construct curved 30-round AK banana magazine using 10 articulated segments along an authentic arc
  const segmentCount = 10;
  for (let i = 0; i < segmentCount; i++) {
    const t = i / (segmentCount - 1);
    const angle = t * 0.56; // Iconic 7.62x39mm tapered cartridge curvature
    const radius = 2.65;

    const segGroup = new THREE.Group();
    const sx = radius * (1 - Math.cos(angle)) * 1.15 - 0.04;
    const sy = -radius * Math.sin(angle) * 0.95 - 0.06;
    segGroup.position.set(sx, sy, 0);
    segGroup.rotation.z = angle;

    // Main stamped magazine body segment
    const segGeo = new THREE.BoxGeometry(0.54, 0.21, 0.24);
    const segMesh = new THREE.Mesh(segGeo, magMat);
    segMesh.castShadow = true;
    segMesh.receiveShadow = true;
    segGroup.add(segMesh);
    tagInteractivePart(segMesh, 'magazine', interactiveMeshes, partHighlightMeshes);

    // Rear spine weld ridge
    const spineGeo = new THREE.BoxGeometry(0.06, 0.215, 0.14);
    const spineMesh = new THREE.Mesh(spineGeo, magMat);
    spineMesh.position.x = -0.28;
    segGroup.add(spineMesh);
    tagInteractivePart(spineMesh, 'magazine', interactiveMeshes, partHighlightMeshes);

    // Stamped side reinforcement ribs (matching the reference photo)
    if (i >= 1 && i <= 8) {
      const sideRibGeo = new THREE.BoxGeometry(0.042, 0.215, 0.268);
      [-0.14, 0.0, 0.14].forEach((rx) => {
        const rib = new THREE.Mesh(sideRibGeo, magMat);
        rib.position.x = rx;
        segGroup.add(rib);
        tagInteractivePart(rib, 'magazine', interactiveMeshes, partHighlightMeshes);
      });
    }

    // Bottom horizontal stamping notches near floorplate (just like the reference image!)
    if (i === segmentCount - 1) {
      const floorplateGeo = new THREE.BoxGeometry(0.60, 0.045, 0.265);
      const floorplate = new THREE.Mesh(floorplateGeo, materials.barrelSteel);
      floorplate.position.set(-0.01, -0.11, 0);
      segGroup.add(floorplate);
      tagInteractivePart(floorplate, 'magazine', interactiveMeshes, partHighlightMeshes);

      // Two bright horizontal witness ribs near bottom tip
      const bottomWitnessGeo = new THREE.BoxGeometry(0.16, 0.025, 0.275);
      const w1 = new THREE.Mesh(bottomWitnessGeo, materials.boltCarrierSteel);
      w1.position.set(0.16, -0.02, 0);
      segGroup.add(w1);
      const w2 = new THREE.Mesh(bottomWitnessGeo, materials.boltCarrierSteel);
      w2.position.set(0.16, 0.05, 0);
      segGroup.add(w2);
    }

    magazineGroup.add(segGroup);
  }

  // Front & Rear Locking Lugs on the top of the magazine
  const frontLugGeo = new THREE.BoxGeometry(0.09, 0.07, 0.21);
  const frontLug = new THREE.Mesh(frontLugGeo, materials.barrelSteel);
  frontLug.position.set(0.24, 0.02, 0);
  magazineGroup.add(frontLug);

  const rearLugGeo = new THREE.BoxGeometry(0.09, 0.06, 0.18);
  const rearLug = new THREE.Mesh(rearLugGeo, materials.barrelSteel);
  rearLug.position.set(-0.34, -0.03, 0);
  magazineGroup.add(rearLug);

  // Visible 7.62x39mm cartridges stacked in the top of the magazine feed lips!
  const magTopRoundGroup = new THREE.Group();
  magTopRoundGroup.position.set(0.0, 0.06, 0);
  magazineGroup.add(magTopRoundGroup);

  const topRound1 = createCartridgeMesh(materials.brassCase, materials.copperJacket, true).group;
  topRound1.position.set(0.02, 0.02, 0.03);
  magTopRoundGroup.add(topRound1);

  const topRound2 = createCartridgeMesh(materials.brassCase, materials.copperJacket, true).group;
  topRound2.position.set(0.01, -0.04, -0.03);
  magTopRoundGroup.add(topRound2);

  // ============================================================================
  // 9. OILED WALNUT FURNITURE (Buttstock, Pistol Grip, Upper & Lower Handguards)
  // ============================================================================
  const furnitureGroup = new THREE.Group();
  weaponBody.add(furnitureGroup);

  // --- Sculpted Wooden Buttstock ---
  const stockGroup = new THREE.Group();
  stockGroup.position.set(-1.32, 0.0, 0);
  furnitureGroup.add(stockGroup);

  // Stock wrist (connects into rear receiver tang)
  const wristGeo = new THREE.BoxGeometry(0.55, 0.31, 0.28);
  const wrist = new THREE.Mesh(wristGeo, materials.wood);
  wrist.position.set(-0.22, -0.03, 0);
  wrist.rotation.z = 0.14;
  wrist.castShadow = true;
  wrist.receiveShadow = true;
  stockGroup.add(wrist);

  // Main tapered buttstock body with authentic AK comb & downward drop
  const stockSegments = 8;
  for (let i = 0; i < stockSegments; i++) {
    const t = i / (stockSegments - 1);
    const segLen = 0.26;
    const height = THREE.MathUtils.lerp(0.32, 0.68, t);
    const thickness = THREE.MathUtils.lerp(0.28, 0.31, Math.sin(t * Math.PI));
    const segGeo = new THREE.BoxGeometry(segLen, height, thickness);
    const seg = new THREE.Mesh(segGeo, materials.wood);
    const sx = -0.42 - t * 1.48;
    const sy = -0.06 - t * 0.34;
    seg.position.set(sx, sy, 0);
    seg.rotation.z = 0.12;
    seg.castShadow = true;
    seg.receiveShadow = true;
    stockGroup.add(seg);
  }

  // Steel Buttplate with cleaning kit trapdoor (visible at left end of reference photo)
  const buttplateGeo = new THREE.BoxGeometry(0.07, 0.70, 0.315);
  const buttplate = new THREE.Mesh(buttplateGeo, materials.buttplateSteel);
  buttplate.position.set(-2.0, -0.41, 0);
  buttplate.rotation.z = 0.10;
  stockGroup.add(buttplate);

  // Trapdoor circle & screw detail on buttplate
  const trapdoorGeo = new THREE.CylinderGeometry(0.08, 0.08, 0.08, 16);
  trapdoorGeo.rotateZ(Math.PI / 2);
  const trapdoor = new THREE.Mesh(trapdoorGeo, materials.receiverSteel);
  trapdoor.position.set(-2.01, -0.35, 0);
  stockGroup.add(trapdoor);

  // --- Oiled Walnut Pistol Grip ---
  const gripGroup = new THREE.Group();
  gripGroup.position.set(-0.92, -0.22, 0);
  gripGroup.rotation.z = -0.32; // Iconic AK grip rake angle
  furnitureGroup.add(gripGroup);

  // Steel grip ferrule collar against receiver bottom
  const ferruleGeo = new THREE.BoxGeometry(0.30, 0.06, 0.24);
  const ferrule = new THREE.Mesh(ferruleGeo, materials.barrelSteel);
  ferrule.position.set(0, -0.02, 0);
  gripGroup.add(ferrule);

  const gripBodyGeo = new THREE.BoxGeometry(0.29, 0.78, 0.23);
  const gripBody = new THREE.Mesh(gripBodyGeo, materials.woodGrip);
  gripBody.position.set(0, -0.42, 0);
  gripBody.castShadow = true;
  gripBody.receiveShadow = true;
  gripGroup.add(gripBody);

  const gripPommelGeo = new THREE.CylinderGeometry(0.115, 0.115, 0.29, 14);
  gripPommelGeo.rotateZ(Math.PI / 2);
  const gripPommel = new THREE.Mesh(gripPommelGeo, materials.woodGrip);
  gripPommel.position.set(0, -0.80, 0);
  gripGroup.add(gripPommel);

  // --- Lower Wooden Handguard (with palm swells) ---
  const lowerHgGeo = new THREE.BoxGeometry(1.12, 0.25, 0.33);
  const lowerHg = new THREE.Mesh(lowerHgGeo, materials.wood);
  lowerHg.position.set(1.38, 0.04, 0);
  lowerHg.castShadow = true;
  lowerHg.receiveShadow = true;
  furnitureGroup.add(lowerHg);

  // Ergonomic palm swell bulge on lower handguard
  const palmSwellGeo = new THREE.CylinderGeometry(0.175, 0.175, 0.72, 16);
  palmSwellGeo.rotateZ(Math.PI / 2);
  const palmSwell = new THREE.Mesh(palmSwellGeo, materials.wood);
  palmSwell.position.set(1.35, 0.06, 0);
  furnitureGroup.add(palmSwell);

  // Lower handguard front steel retainer cap & sling loop
  const hgCapGeo = new THREE.BoxGeometry(0.08, 0.29, 0.35);
  const hgCap = new THREE.Mesh(hgCapGeo, materials.barrelSteel);
  hgCap.position.set(1.96, 0.06, 0);
  furnitureGroup.add(hgCap);

  // --- Upper Wooden Handguard (Gas Tube Cover) ---
  const upperHgGeo = new THREE.CylinderGeometry(0.155, 0.155, 0.92, 16, 1, false, 0, Math.PI);
  upperHgGeo.rotateZ(-Math.PI / 2);
  upperHgGeo.rotateX(-Math.PI / 2);
  const upperHg = new THREE.Mesh(upperHgGeo, materials.wood);
  upperHg.position.set(1.38, 0.26, 0);
  upperHg.castShadow = true;
  upperHg.receiveShadow = true;
  furnitureGroup.add(upperHg);

  // Cooling vent slots between upper and lower handguard
  const ventSlotGeo = new THREE.BoxGeometry(0.22, 0.045, 0.345);
  const vent1 = new THREE.Mesh(ventSlotGeo, materials.buttplateSteel);
  vent1.position.set(1.22, 0.19, 0);
  furnitureGroup.add(vent1);
  const vent2 = new THREE.Mesh(ventSlotGeo, materials.buttplateSteel);
  vent2.position.set(1.56, 0.19, 0);
  furnitureGroup.add(vent2);

  // ============================================================================
  // 10. BARREL, REAR SIGHT TANGENT, GAS BLOCK, FRONT SIGHT & CLEANING ROD
  // ============================================================================
  const barrelGroup = new THREE.Group();
  weaponBody.add(barrelGroup);

  // Rear Sight Block & Adjustable Tangent Leaf (100m - 800m)
  const rsbGeo = new THREE.BoxGeometry(0.42, 0.34, 0.29);
  const rsb = new THREE.Mesh(rsbGeo, materials.barrelSteel);
  rsb.position.set(0.66, 0.24, 0);
  barrelGroup.add(rsb);

  const sightLeafGeo = new THREE.BoxGeometry(0.46, 0.045, 0.14);
  const sightLeaf = new THREE.Mesh(sightLeafGeo, materials.boltCarrierSteel);
  sightLeaf.position.set(0.62, 0.43, 0);
  barrelGroup.add(sightLeaf);

  const sightSliderGeo = new THREE.BoxGeometry(0.09, 0.07, 0.18);
  const sightSlider = new THREE.Mesh(sightSliderGeo, materials.barrelSteel);
  sightSlider.position.set(0.55, 0.43, 0);
  barrelGroup.add(sightSlider);

  // Main Rifled 7.62mm Barrel
  const barrelGeo = new THREE.CylinderGeometry(0.072, 0.088, 2.75, 20);
  barrelGeo.rotateZ(-Math.PI / 2);
  const barrelMesh = new THREE.Mesh(barrelGeo, materials.barrelSteel);
  barrelMesh.position.set(2.12, 0.12, 0);
  barrelMesh.castShadow = true;
  barrelGroup.add(barrelMesh);

  // Gas Tube & Front/Rear Ferrules
  const gasTubeGeo = new THREE.CylinderGeometry(0.088, 0.088, 1.25, 16);
  gasTubeGeo.rotateZ(-Math.PI / 2);
  const gasTube = new THREE.Mesh(gasTubeGeo, materials.barrelSteel);
  gasTube.position.set(1.44, 0.34, 0);
  barrelGroup.add(gasTube);

  // Angled 45-degree AK Gas Block
  const gasBlockGroup = new THREE.Group();
  gasBlockGroup.position.set(2.14, 0.22, 0);
  barrelGroup.add(gasBlockGroup);

  const gbCollarGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.28, 16);
  gbCollarGeo.rotateZ(-Math.PI / 2);
  const gbCollar = new THREE.Mesh(gbCollarGeo, materials.barrelSteel);
  gbCollar.position.y = -0.10;
  gasBlockGroup.add(gbCollar);

  const gbStrutGeo = new THREE.BoxGeometry(0.22, 0.28, 0.14);
  const gbStrut = new THREE.Mesh(gbStrutGeo, materials.barrelSteel);
  gbStrut.position.set(-0.04, 0.03, 0);
  gbStrut.rotation.z = -0.45;
  gasBlockGroup.add(gbStrut);

  const gbCapGeo = new THREE.CylinderGeometry(0.098, 0.098, 0.22, 16);
  gbCapGeo.rotateZ(-Math.PI / 2);
  const gbCap = new THREE.Mesh(gbCapGeo, materials.barrelSteel);
  gbCap.position.set(-0.06, 0.12, 0);
  gasBlockGroup.add(gbCap);

  // Iconic AK-47 Front Sight Tower (with protective ears & post)
  const fsbGroup = new THREE.Group();
  fsbGroup.position.set(3.16, 0.12, 0);
  barrelGroup.add(fsbGroup);

  const fsbCollarGeo = new THREE.CylinderGeometry(0.102, 0.102, 0.32, 16);
  fsbCollarGeo.rotateZ(-Math.PI / 2);
  const fsbCollar = new THREE.Mesh(fsbCollarGeo, materials.barrelSteel);
  fsbGroup.add(fsbCollar);

  // Sight tower triangle upright
  const towerShape = new THREE.Shape();
  towerShape.moveTo(-0.14, 0);
  towerShape.lineTo(0.14, 0);
  towerShape.lineTo(0.06, 0.44);
  towerShape.lineTo(-0.05, 0.44);
  towerShape.closePath();

  const towerExtrude = new THREE.ExtrudeGeometry(towerShape, {
    depth: 0.11,
    bevelEnabled: true,
    bevelThickness: 0.01,
    bevelSize: 0.01,
  });
  towerExtrude.translate(0, 0, -0.055);
  const towerMesh = new THREE.Mesh(towerExtrude, materials.barrelSteel);
  towerMesh.castShadow = true;
  fsbGroup.add(towerMesh);

  // Protective Front Sight Ears (+Z and -Z) & Front Sight Post
  const earGeo = new THREE.BoxGeometry(0.11, 0.16, 0.024);
  const earRight = new THREE.Mesh(earGeo, materials.barrelSteel);
  earRight.position.set(0.01, 0.48, 0.055);
  fsbGroup.add(earRight);

  const earLeft = new THREE.Mesh(earGeo, materials.barrelSteel);
  earLeft.position.set(0.01, 0.48, -0.055);
  fsbGroup.add(earLeft);

  const sightPostGeo = new THREE.CylinderGeometry(0.012, 0.016, 0.13, 10);
  const sightPost = new THREE.Mesh(sightPostGeo, materials.boltCarrierSteel);
  sightPost.position.set(0.01, 0.46, 0);
  fsbGroup.add(sightPost);

  // Slanted AKM Muzzle Brake / Thread Protector
  const muzzleNutGeo = new THREE.CylinderGeometry(0.088, 0.088, 0.22, 18);
  muzzleNutGeo.rotateZ(-Math.PI / 2);
  const muzzleNut = new THREE.Mesh(muzzleNutGeo, materials.barrelSteel);
  muzzleNut.position.set(3.42, 0.12, 0);
  barrelGroup.add(muzzleNut);

  const muzzleHoleGeo = new THREE.CylinderGeometry(0.056, 0.056, 0.05, 16);
  muzzleHoleGeo.rotateZ(-Math.PI / 2);
  const muzzleHole = new THREE.Mesh(muzzleHoleGeo, new THREE.MeshBasicMaterial({ color: 0x050505 }));
  muzzleHole.position.set(3.52, 0.12, 0);
  barrelGroup.add(muzzleHole);

  // Under-barrel Steel Cleaning Rod
  const cleaningRodGeo = new THREE.CylinderGeometry(0.022, 0.022, 2.28, 12);
  cleaningRodGeo.rotateZ(-Math.PI / 2);
  const cleaningRod = new THREE.Mesh(cleaningRodGeo, materials.barrelSteel);
  cleaningRod.position.set(2.12, -0.02, 0);
  barrelGroup.add(cleaningRod);

  const rodHeadGeo = new THREE.CylinderGeometry(0.036, 0.026, 0.09, 12);
  rodHeadGeo.rotateZ(-Math.PI / 2);
  const rodHead = new THREE.Mesh(rodHeadGeo, materials.barrelSteel);
  rodHead.position.set(3.26, -0.02, 0);
  barrelGroup.add(rodHead);

  // Muzzle world anchor for flash, point light, and smoke particles
  const muzzleWorldAnchor = new THREE.Object3D();
  muzzleWorldAnchor.position.set(3.58, 0.12, 0);
  weaponBody.add(muzzleWorldAnchor);

  return {
    root,
    weaponBody,
    selectorGroup,
    boltCarrierGroup,
    magazineGroup,
    magCatchGroup,
    triggerGroup,
    dustCoverGroup,
    hammerGroup,
    recoilSpringGroup,
    chamberRoundGroup,
    chamberBulletMesh,
    magTopRoundGroup,
    muzzleWorldAnchor,
    ejectionWorldAnchor,
    interactiveMeshes,
    partHighlightMeshes,
    cutawayMeshes,
    materials,
  };
}
