import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { createAKMaterials } from '../three/akMaterials';
import {
  AK47ModelHandles,
  buildAK47Model,
  createCartridgeMesh,
  InteractivePartId,
} from '../three/buildAK47Model';
import {
  ChamberStatus,
  FireSelectorMode,
  MagazineStatus,
  WeaponTelemetryState,
} from '../types/weaponState';
import { weaponAudio } from '../audio/weaponAudio';

export type CameraPresetId = 'profile' | 'operator' | 'receiver' | 'muzzle' | 'left_side';

export interface AKWorkbenchController {
  setCameraPreset: (preset: CameraPresetId) => void;
  toggleCutaway: () => void;
  toggleSlowMotion: () => void;
  refillMagazine: () => void;
  fieldRackBolt: () => void;
}

interface Props {
  onTelemetryChange: (state: WeaponTelemetryState) => void;
  controllerRef: React.MutableRefObject<AKWorkbenchController | null>;
}

interface EjectedShell {
  mesh: THREE.Group;
  velocity: THREE.Vector3;
  angularVelocity: THREE.Vector3;
  age: number;
}

interface SmokeParticle {
  mesh: THREE.Mesh;
  velocity: THREE.Vector3;
  age: number;
  maxAge: number;
}

export const AKWorkbenchCanvas: React.FC<Props> = ({
  onTelemetryChange,
  controllerRef,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    // ==========================================================================
    // 1. SCENE, CAMERA, RENDERER & ORBIT CONTROLS (360° FREE CAMERA)
    // ==========================================================================
    const scene = new THREE.Scene();

    const camera = new THREE.PerspectiveCamera(
      38,
      container.clientWidth / container.clientHeight,
      0.1,
      100
    );
    // Default iconic right-side ¾ profile matching the reference image
    camera.position.set(0.35, 0.32, 6.25);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.22;
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0.15, -0.12, 0);
    controls.enableDamping = true;
    controls.dampingFactor = 0.065;
    controls.enablePan = true;
    controls.panSpeed = 0.7;
    controls.rotateSpeed = 0.85;
    controls.zoomSpeed = 1.0;
    controls.minDistance = 1.55;
    controls.maxDistance = 12.5;
    // Allow full 360° spherical orbit
    controls.minPolarAngle = 0.05;
    controls.maxPolarAngle = Math.PI - 0.05;
    controls.update();

    // ==========================================================================
    // 2. THREE-POINT ARMORY STUDIO LIGHTING
    // ==========================================================================
    const ambientLight = new THREE.AmbientLight(0x98a8c0, 0.65);
    scene.add(ambientLight);

    const hemiLight = new THREE.HemisphereLight(0xdbe6f5, 0x1c1917, 0.75);
    scene.add(hemiLight);

    // Key light (overhead softbox highlighting wood grain & receiver steel)
    const keyLight = new THREE.DirectionalLight(0xfff7ed, 2.6);
    keyLight.position.set(2.5, 5.5, 4.8);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.width = 2048;
    keyLight.shadow.mapSize.height = 2048;
    keyLight.shadow.camera.near = 0.5;
    keyLight.shadow.camera.far = 16;
    const d = 4.5;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    // Cool steel rim light from rear-left
    const rimLight = new THREE.DirectionalLight(0x7aa2f7, 1.55);
    rimLight.position.set(-4.5, 3.2, -4.2);
    scene.add(rimLight);

    // Warm under-fill light for magazine ribs and walnut grip
    const fillLight = new THREE.DirectionalLight(0xf59e0b, 0.55);
    fillLight.position.set(1.2, -3.5, 3.0);
    scene.add(fillLight);

    // Dynamic Muzzle Flash PointLight
    const muzzleLight = new THREE.PointLight(0xff9e2c, 0, 9, 1.8);
    scene.add(muzzleLight);

    // Subtle dark shadow-catcher floor plane below the floating AK-47
    const shadowPlaneGeo = new THREE.PlaneGeometry(18, 18);
    shadowPlaneGeo.rotateX(-Math.PI / 2);
    const shadowPlaneMat = new THREE.ShadowMaterial({ opacity: 0.42 });
    const shadowPlane = new THREE.Mesh(shadowPlaneGeo, shadowPlaneMat);
    shadowPlane.position.y = -1.95;
    shadowPlane.receiveShadow = true;
    scene.add(shadowPlane);

    // ==========================================================================
    // 3. BUILD THE 3D AK-47 MODEL & MUZZLE FLASH / DRAG VECTOR GUIDES
    // ==========================================================================
    const materials = createAKMaterials();
    const ak: AK47ModelHandles = buildAK47Model(materials);
    scene.add(ak.root);

    // 3D Muzzle Flash Starburst Mesh
    const flashGroup = new THREE.Group();
    flashGroup.visible = false;
    const flashMat = new THREE.MeshBasicMaterial({
      color: 0xffb732,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const flashCoreMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.98,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const flashConeGeo = new THREE.ConeGeometry(0.18, 0.95, 10);
    flashConeGeo.rotateZ(-Math.PI / 2);
    const flashCone = new THREE.Mesh(flashConeGeo, flashMat);
    flashCone.position.x = 0.46;
    flashGroup.add(flashCone);

    const flashCoreGeo = new THREE.SphereGeometry(0.14, 12, 12);
    flashCoreGeo.scale(2.2, 0.9, 0.9);
    const flashCore = new THREE.Mesh(flashCoreGeo, flashCoreMat);
    flashCore.position.x = 0.18;
    flashGroup.add(flashCore);

    for (let i = 0; i < 4; i++) {
      const petalGeo = new THREE.PlaneGeometry(0.65, 0.24);
      const petal = new THREE.Mesh(petalGeo, flashMat);
      petal.position.x = 0.32;
      petal.rotation.x = (i * Math.PI) / 4;
      flashGroup.add(petal);
    }
    ak.muzzleWorldAnchor.add(flashGroup);

    // 3D Interactive Drag Vector Arrow Guide (appears next to grabbed/hovered part)
    const guideArrowGroup = new THREE.Group();
    guideArrowGroup.visible = false;
    const arrowMat = new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.85,
      depthTest: false,
    });
    const shaftGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.44, 10);
    shaftGeo.rotateZ(-Math.PI / 2);
    const shaftMesh = new THREE.Mesh(shaftGeo, arrowMat);
    guideArrowGroup.add(shaftMesh);

    const headGeo = new THREE.ConeGeometry(0.036, 0.11, 12);
    headGeo.rotateZ(-Math.PI / 2);
    const headFwd = new THREE.Mesh(headGeo, arrowMat);
    headFwd.position.x = 0.25;
    guideArrowGroup.add(headFwd);

    const headBack = new THREE.Mesh(headGeo, arrowMat);
    headBack.rotation.z = Math.PI;
    headBack.position.x = -0.25;
    guideArrowGroup.add(headBack);
    ak.weaponBody.add(guideArrowGroup);

    // ==========================================================================
    // 4. MECHANICAL STATE MACHINE VARIABLES
    // ==========================================================================
    const mech = {
      selectorMode: 'AUTO' as FireSelectorMode, // Start in AUTO (АВ) so user can immediately rack or fire, or switch to SAFE/SEMI
      selectorNorm: 0.5, // 0 = SAFE, 0.5 = AUTO, 1.0 = SEMI
      boltPosition: 0.0, // 0 = Forward in battery, 1 = Full rear stroke
      boltVelocity: 0.0,
      boltPeakDuringStroke: 0.0,
      extractedDuringCurrentStroke: false,
      hammerCocked: true, // Ready to fire out-of-the-box, or user can manually cycle everything
      chamberState: 'LIVE' as ChamberStatus,
      magState: 'LOCKED' as MagazineStatus,
      magInsertionProgress: 1.0, // 1 = Locked in well, 0 = Detached
      magCatchProgress: 0.0,
      triggerProgress: 0.0,
      triggerDisconnectorReset: true, // For Semi-Auto sear reset
      dustCoverProgress: 0.0,
      magAmmo: 30,
      totalShotsFired: 0,
      cutawayMode: false,
      slowMotion: false,
      activePart: null as InteractivePartId | null,
      hoveredPart: null as InteractivePartId | null,
      lastAutoFireTime: 0,
      muzzleFlashTimer: 0,
      recoilKickBack: 0,
      recoilPitchUp: 0,
      recoilRoll: 0,
      cameraPresetTarget: null as { pos: THREE.Vector3; target: THREE.Vector3 } | null,
      lastAction: {
        title: 'WORKBENCH READY // 7.62×39MM',
        detail: 'Grab & drag any weapon component directly by hand, or drag background to orbit 360°.',
        tone: 'neutral' as 'neutral' | 'amber' | 'green' | 'red',
        timestamp: performance.now(),
      },
    };

    const ejectedShells: EjectedShell[] = [];
    const smokeParticles: SmokeParticle[] = [];
    const smokeGeo = new THREE.SphereGeometry(0.07, 8, 8);

    function logAction(
      title: string,
      detail: string,
      tone: 'neutral' | 'amber' | 'green' | 'red' = 'neutral'
    ) {
      mech.lastAction = {
        title,
        detail,
        tone,
        timestamp: performance.now(),
      };
    }

    // Spawn flying 7.62x39mm cartridge or spent brass casing out of ejection port
    function ejectCartridgeFromChamber(includeBullet: boolean) {
      const worldPos = new THREE.Vector3();
      ak.ejectionWorldAnchor.getWorldPosition(worldPos);

      const cartridgeObj = createCartridgeMesh(
        materials.brassCase,
        materials.copperJacket,
        includeBullet
      );
      cartridgeObj.group.position.copy(worldPos);
      cartridgeObj.group.rotation.set(
        Math.random() * 0.4,
        Math.random() * 0.4,
        Math.random() * 0.4
      );
      scene.add(cartridgeObj.group);

      ejectedShells.push({
        mesh: cartridgeObj.group,
        velocity: new THREE.Vector3(
          -0.8 - Math.random() * 0.9,
          2.6 + Math.random() * 1.2,
          2.8 + Math.random() * 1.4
        ),
        angularVelocity: new THREE.Vector3(
          10 + Math.random() * 18,
          14 + Math.random() * 20,
          18 + Math.random() * 22
        ),
        age: 0,
      });
    }

    // Spawn muzzle & ejection port gunsmoke puffs
    function spawnGunsmoke() {
      const muzzlePos = new THREE.Vector3();
      ak.muzzleWorldAnchor.getWorldPosition(muzzlePos);

      for (let i = 0; i < 5; i++) {
        const mat = new THREE.MeshBasicMaterial({
          color: 0xcbd5e1,
          transparent: true,
          opacity: 0.28,
          depthWrite: false,
        });
        const puff = new THREE.Mesh(smokeGeo, mat);
        puff.position.copy(muzzlePos).add(
          new THREE.Vector3(
            Math.random() * 0.2,
            (Math.random() - 0.5) * 0.1,
            (Math.random() - 0.5) * 0.1
          )
        );
        scene.add(puff);
        smokeParticles.push({
          mesh: puff,
          velocity: new THREE.Vector3(
            1.6 + Math.random() * 1.8,
            0.35 + Math.random() * 0.45,
            (Math.random() - 0.5) * 0.6
          ),
          age: 0,
          maxAge: 0.65 + Math.random() * 0.45,
        });
      }
    }

    // Execute a live 7.62x39mm firing cycle
    function fireLiveRound() {
      if (mech.chamberState !== 'LIVE' || !mech.hammerCocked) return;

      weaponAudio.playGunshot();
      mech.totalShotsFired += 1;
      mech.chamberState = 'EMPTY';
      mech.hammerCocked = false;
      mech.muzzleFlashTimer = 0.055;

      // Recoil impulse on weapon body
      mech.recoilKickBack = 0.24;
      mech.recoilPitchUp = 0.075;
      mech.recoilRoll = (Math.random() - 0.5) * 0.05;

      // Eject spent brass casing & gunsmoke
      ejectCartridgeFromChamber(false);
      spawnGunsmoke();

      // Long-stroke gas piston violently drives bolt carrier to full rear stroke
      mech.boltPosition = 0.98;
      mech.boltVelocity = -6.5; // Will slam back forward under recoil spring tension
      mech.hammerCocked = true; // Bolt carrier immediately re-cocks hammer on blowback

      // Strip & chamber next round if magazine is locked and has ammo
      if (mech.magState === 'LOCKED' && mech.magAmmo > 0) {
        mech.magAmmo -= 1;
        mech.chamberState = 'LIVE';
        logAction(
          `FIRED 7.62×39MM [${mech.selectorMode}]`,
          `Gas piston cycled bolt carrier • Ejected spent casing • Fed round (${mech.magAmmo}/30 left)`,
          'amber'
        );
      } else {
        mech.chamberState = 'EMPTY';
        logAction(
          'FIRED LAST ROUND // CHAMBER EMPTY',
          'Magazine is empty (0/30). Release magazine, reload 30 rounds, rock-and-lock, and rack bolt.',
          'red'
        );
      }
    }

    // ==========================================================================
    // 5. IMPERATIVE CONTROLLER FOR UI HUD QUICK ACTIONS & CAMERA PRESETS
    // ==========================================================================
    controllerRef.current = {
      setCameraPreset: (preset: CameraPresetId) => {
        const presets: Record<CameraPresetId, { pos: THREE.Vector3; target: THREE.Vector3 }> = {
          profile: {
            pos: new THREE.Vector3(0.35, 0.32, 6.25),
            target: new THREE.Vector3(0.15, -0.12, 0),
          },
          operator: {
            pos: new THREE.Vector3(-2.65, 0.54, 0.38),
            target: new THREE.Vector3(1.85, 0.32, 0),
          },
          receiver: {
            pos: new THREE.Vector3(-0.05, 0.42, 2.55),
            target: new THREE.Vector3(-0.08, 0.02, 0),
          },
          muzzle: {
            pos: new THREE.Vector3(3.65, 0.45, 2.85),
            target: new THREE.Vector3(1.25, 0.05, 0),
          },
          left_side: {
            pos: new THREE.Vector3(0.25, 0.32, -6.25),
            target: new THREE.Vector3(0.15, -0.12, 0),
          },
        };
        mech.cameraPresetTarget = presets[preset];
      },

      toggleCutaway: () => {
        mech.cutawayMode = !mech.cutawayMode;
        ak.cutawayMeshes.forEach((mesh) => {
          const mat = mesh.material as THREE.MeshStandardMaterial;
          mat.transparent = mech.cutawayMode;
          mat.opacity = mech.cutawayMode ? 0.22 : 1.0;
          mat.depthWrite = !mech.cutawayMode;
          mat.needsUpdate = true;
        });
        logAction(
          mech.cutawayMode ? 'X-RAY CUTAWAY ENABLED' : 'STANDARD EXTERIOR STEEL',
          mech.cutawayMode
            ? 'Internal recoil spring, rotary hammer, disconnector, and chambered 7.62×39mm round exposed.'
            : 'Restored opaque blued steel receiver walls and ribbed top dust cover.',
          'amber'
        );
      },

      toggleSlowMotion: () => {
        mech.slowMotion = !mech.slowMotion;
        logAction(
          mech.slowMotion ? 'SLOW-MOTION KINEMATICS (0.22×)' : 'REAL-TIME SPEED (1.0×)',
          mech.slowMotion
            ? 'Bolt carrier reciprocation, recoil spring, and shell ejection slowed for mechanical inspection.'
            : 'Restored real-time 600 RPM mechanical cyclic rate.',
          'neutral'
        );
      },

      refillMagazine: () => {
        mech.magAmmo = 30;
        weaponAudio.playMagInsertLock();
        logAction(
          'MAGAZINE LOADED (30 / 30 RDS)',
          mech.magState === 'DETACHED'
            ? 'Fresh 30-round 7.62×39mm magazine ready — Grab magazine and drag UP into receiver to Rock & Lock!'
            : 'Loaded 30 rounds of 7.62×39mm FMJ into the curved steel magazine.',
          'green'
        );
      },

      fieldRackBolt: () => {
        if (mech.selectorMode === 'SAFE') {
          mech.selectorMode = 'SEMI';
          mech.selectorNorm = 1.0;
          weaponAudio.playSelectorClick('SEMI');
        }
        weaponAudio.playBoltPullBack(true);
        if (mech.chamberState !== 'EMPTY') {
          ejectCartridgeFromChamber(mech.chamberState === 'LIVE');
          mech.chamberState = 'EMPTY';
        }
        mech.boltPosition = 1.0;
        mech.hammerCocked = true;
        setTimeout(() => {
          const fed = mech.magState === 'LOCKED' && mech.magAmmo > 0;
          if (fed) {
            mech.magAmmo -= 1;
            mech.chamberState = 'LIVE';
          }
          mech.boltVelocity = -8.5;
          weaponAudio.playBoltSlamForward(fed);
          logAction(
            fed ? 'BOLT RACKED // ROUND CHAMBERED' : 'BOLT RACKED // HAMMER COCKED',
            fed
              ? `Stripped 7.62×39mm cartridge from magazine into chamber (${mech.magAmmo}/30 remaining).`
              : 'Bolt slammed home on an empty chamber. Hammer is cocked.',
            fed ? 'green' : 'neutral'
          );
        }, 180);
      },
    };

    // ==========================================================================
    // 6. RAYCASTING & CAMERA-RELATIVE 3D PART GRABBING / DRAGGING
    // ==========================================================================
    const raycaster = new THREE.Raycaster();
    const pointerNDC = new THREE.Vector2();
    let lastPointerScreen = { x: 0, y: 0 };
    let scrubSoundAccumulator = 0;

    // Project a 3D world-space direction vector at a 3D anchor point into 2D screen pixels
    function getScreenDirectionVector(
      localAnchor: THREE.Vector3,
      localDirection: THREE.Vector3
    ): { vx: number; vy: number } {
      const worldStart = localAnchor.clone();
      ak.weaponBody.localToWorld(worldStart);

      const worldEnd = localAnchor.clone().add(localDirection);
      ak.weaponBody.localToWorld(worldEnd);

      const ndcStart = worldStart.clone().project(camera);
      const ndcEnd = worldEnd.clone().project(camera);

      const sx1 = ((ndcStart.x + 1) * 0.5) * container!.clientWidth;
      const sy1 = ((-ndcStart.y + 1) * 0.5) * container!.clientHeight;
      const sx2 = ((ndcEnd.x + 1) * 0.5) * container!.clientWidth;
      const sy2 = ((-ndcEnd.y + 1) * 0.5) * container!.clientHeight;

      const dx = sx2 - sx1;
      const dy = sy2 - sy1;
      const len = Math.hypot(dx, dy) || 1;
      return { vx: dx / len, vy: dy / len };
    }

    // Convert a 3D local position on the rifle to 2D screen coordinates for floating HUD callout
    function getPartScreenCoords(partId: InteractivePartId): { x: number; y: number } {
      const anchors: Record<InteractivePartId, THREE.Vector3> = {
        selector: new THREE.Vector3(-0.35, 0.06, 0.22),
        bolt_carrier: new THREE.Vector3(0.42 - mech.boltPosition * 1.15, 0.20, 0.26),
        mag_catch: new THREE.Vector3(-0.33, -0.34, 0.14),
        magazine: new THREE.Vector3(
          0.26,
          -0.95 - (1 - mech.magInsertionProgress) * 0.85,
          0.16
        ),
        trigger: new THREE.Vector3(-0.52, -0.35, 0.14),
        dust_cover: new THREE.Vector3(-0.45, 0.35 + mech.dustCoverProgress * 0.55, 0.14),
      };

      const worldPt = anchors[partId].clone();
      ak.weaponBody.localToWorld(worldPt);
      worldPt.project(camera);

      return {
        x: ((worldPt.x + 1) * 0.5) * container!.clientWidth,
        y: ((-worldPt.y + 1) * 0.5) * container!.clientHeight,
      };
    }

    // Highlight hovered/active mechanical part with subtle warm tactical rim emission
    function updatePartHighlights() {
      const allParts: InteractivePartId[] = [
        'selector',
        'bolt_carrier',
        'magazine',
        'mag_catch',
        'trigger',
        'dust_cover',
      ];

      allParts.forEach((partId) => {
        const isGrabbed = mech.activePart === partId;
        const isHovered = mech.hoveredPart === partId;
        const meshes = ak.partHighlightMeshes[partId];

        meshes.forEach((mesh) => {
          const mat = mesh.material as THREE.MeshStandardMaterial;
          if (!mat || !mat.emissive) return;
          if (isGrabbed) {
            mat.emissive.setHex(0xd97706);
            mat.emissiveIntensity = 0.38;
          } else if (isHovered) {
            mat.emissive.setHex(0xf59e0b);
            mat.emissiveIntensity = 0.20;
          } else {
            mat.emissive.setHex(0x000000);
            mat.emissiveIntensity = 0;
          }
        });
      });

      // Position 3D trajectory guide arrow on active or hovered part
      const focusPart = mech.activePart || mech.hoveredPart;
      if (!focusPart) {
        guideArrowGroup.visible = false;
      } else {
        guideArrowGroup.visible = true;
        if (focusPart === 'bolt_carrier') {
          guideArrowGroup.position.set(0.15, 0.32, 0.32);
          guideArrowGroup.rotation.set(0, 0, 0);
        } else if (focusPart === 'selector') {
          guideArrowGroup.position.set(-0.22, 0.04, 0.28);
          guideArrowGroup.rotation.set(0, 0, Math.PI / 2);
        } else if (focusPart === 'mag_catch') {
          guideArrowGroup.position.set(-0.33, -0.45, 0.22);
          guideArrowGroup.rotation.set(0, 0, 0);
        } else if (focusPart === 'magazine') {
          guideArrowGroup.position.set(0.32, -1.05, 0.26);
          guideArrowGroup.rotation.set(0, 0, -1.15);
        } else if (focusPart === 'trigger') {
          guideArrowGroup.position.set(-0.52, -0.44, 0.22);
          guideArrowGroup.rotation.set(0, 0, 0);
        } else if (focusPart === 'dust_cover') {
          guideArrowGroup.position.set(-0.45, 0.48, 0.22);
          guideArrowGroup.rotation.set(0, 0, Math.PI / 2);
        }
      }
    }

    function updatePointerNDC(clientX: number, clientY: number) {
      const rect = renderer.domElement.getBoundingClientRect();
      pointerNDC.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointerNDC.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    }

    function pickInteractivePart(clientX: number, clientY: number): InteractivePartId | null {
      updatePointerNDC(clientX, clientY);
      raycaster.setFromCamera(pointerNDC, camera);
      const hits = raycaster.intersectObjects(ak.interactiveMeshes, false);
      if (hits.length > 0) {
        const partId = hits[0].object.userData.partId as InteractivePartId | undefined;
        return partId || null;
      }
      return null;
    }

    // ==========================================================================
    // POINTER DOWN: Grab Mechanical Part OR Orbit 360° Camera
    // ==========================================================================
    function onPointerDown(e: PointerEvent) {
      // Right-click or Middle-click always orbits/pans camera
      if (e.button === 2 || e.button === 1) {
        return;
      }

      const hitPart = pickInteractivePart(e.clientX, e.clientY);
      if (hitPart) {
        // Lock OrbitControls so 100% of hand drag manipulates the mechanical part!
        controls.enabled = false;
        mech.cameraPresetTarget = null;
        mech.activePart = hitPart;
        mech.hoveredPart = hitPart;
        lastPointerScreen = { x: e.clientX, y: e.clientY };
        scrubSoundAccumulator = 0;

        if (hitPart === 'bolt_carrier') {
          mech.boltVelocity = 0;
          mech.boltPeakDuringStroke = mech.boltPosition;
          mech.extractedDuringCurrentStroke = false;
          weaponAudio.playSubtleScrub(1.1);
        } else if (hitPart === 'trigger') {
          weaponAudio.playSubtleScrub(0.9);
        } else if (hitPart === 'mag_catch') {
          weaponAudio.playSubtleScrub(1.2);
        }

        renderer.domElement.style.cursor = 'grabbing';
        updatePartHighlights();
      } else {
        renderer.domElement.style.cursor = 'move';
      }
    }

    // ==========================================================================
    // POINTER MOVE: Dragging the Grabbed Mechanical Part in 3D Space
    // ==========================================================================
    function onPointerMove(e: PointerEvent) {
      if (!mech.activePart) {
        // Hover detection when not dragging
        const hovered = pickInteractivePart(e.clientX, e.clientY);
        if (hovered !== mech.hoveredPart) {
          mech.hoveredPart = hovered;
          renderer.domElement.style.cursor = hovered ? 'grab' : 'default';
          updatePartHighlights();
        }
        return;
      }

      const dx = e.clientX - lastPointerScreen.x;
      const dy = e.clientY - lastPointerScreen.y;
      lastPointerScreen = { x: e.clientX, y: e.clientY };

      const part = mech.activePart;

      // ------------------------------------------------------------------------
      // PART 1: CHARGING HANDLE & BOLT CARRIER ('bolt_carrier')
      // Pull rearward along local (-1, 0, 0) against recoil spring
      // ------------------------------------------------------------------------
      if (part === 'bolt_carrier') {
        const pullAxis = getScreenDirectionVector(
          new THREE.Vector3(0.35, 0.17, 0.22),
          new THREE.Vector3(-1, 0, 0)
        );
        const projectedPixels = dx * pullAxis.vx + dy * pullAxis.vy;
        const deltaTravel = projectedPixels / 155; // 155px for full 100% bolt stroke

        const prevBolt = mech.boltPosition;
        // Authentic AK-47 rule: if Selector is on SAFE, the dust cover flange blocks the charging handle at 26%!
        const maxAllowedTravel = mech.selectorMode === 'SAFE' ? 0.26 : 1.0;
        mech.boltPosition = THREE.MathUtils.clamp(
          mech.boltPosition + deltaTravel,
          0,
          maxAllowedTravel
        );

        if (mech.selectorMode === 'SAFE' && mech.boltPosition >= 0.25 && deltaTravel > 0.01) {
          weaponAudio.playDryFire(true);
          logAction(
            'BOLT BLOCKED BY SAFETY LEVER (ПРЕД)',
            'On an AK-47, the SAFE selector position blocks full bolt travel. Drag the Selector Lever DOWN first!',
            'amber'
          );
        }

        // Subtle metallic slide audio feedback
        scrubSoundAccumulator += Math.abs(mech.boltPosition - prevBolt);
        if (scrubSoundAccumulator > 0.18) {
          scrubSoundAccumulator = 0;
          weaponAudio.playSubtleScrub(0.85 + mech.boltPosition * 0.5);
        }

        // Extract & eject chambered round/casing when pulled past 78%
        if (
          mech.boltPosition >= 0.78 &&
          !mech.extractedDuringCurrentStroke &&
          mech.chamberState !== 'EMPTY'
        ) {
          const wasLive = mech.chamberState === 'LIVE';
          ejectCartridgeFromChamber(wasLive);
          mech.chamberState = 'EMPTY';
          mech.extractedDuringCurrentStroke = true;
          weaponAudio.playBoltPullBack(false);
          logAction(
            wasLive ? 'EXTRACTED LIVE 7.62×39MM ROUND' : 'EXTRACTED SPENT CASING',
            'Extractor claw pulled cartridge from chamber and ejected it clear of the receiver.',
            'amber'
          );
        }

        // Cock internal rotary hammer when pulled past 82%
        if (mech.boltPosition >= 0.82 && prevBolt < 0.82) {
          const newlyCocked = !mech.hammerCocked;
          mech.hammerCocked = true;
          weaponAudio.playBoltPullBack(true);
          logAction(
            newlyCocked ? 'HAMMER COCKED // FULL REAR STROKE' : 'BOLT AT FULL REAR STROKE',
            'Release charging handle to let the recoil spring slam the bolt forward and strip a round.',
            'green'
          );
        }

        mech.boltPeakDuringStroke = Math.max(mech.boltPeakDuringStroke, mech.boltPosition);
      }

      // ------------------------------------------------------------------------
      // PART 2: SAFETY / FIRE SELECTOR LEVER ('selector')
      // Drag UP (SAFE / ПРЕД) or DOWN (AUTO / АВ -> SEMI / ОД)
      // ------------------------------------------------------------------------
      else if (part === 'selector') {
        const downAxis = getScreenDirectionVector(
          new THREE.Vector3(-0.35, 0.04, 0.18),
          new THREE.Vector3(0, -1, 0)
        );
        const projectedPixels = dx * downAxis.vx + dy * downAxis.vy;
        const deltaNorm = projectedPixels / 110;

        mech.selectorNorm = THREE.MathUtils.clamp(mech.selectorNorm + deltaNorm, 0, 1);

        // Determine which detent zone the lever is in
        const newMode: FireSelectorMode =
          mech.selectorNorm < 0.25 ? 'SAFE' : mech.selectorNorm < 0.75 ? 'AUTO' : 'SEMI';

        if (newMode !== mech.selectorMode) {
          mech.selectorMode = newMode;
          weaponAudio.playSelectorClick(newMode);
          const descriptions: Record<FireSelectorMode, string> = {
            SAFE: 'Safety engaged (ПРЕД) — Blocks trigger sear and covers charging handle slot.',
            AUTO: 'Full-Automatic selected (АВ) — Continuous cyclic fire (600 RPM) while trigger is held.',
            SEMI: 'Semi-Automatic selected (ОД) — Fires single 7.62×39mm round per trigger pull.',
          };
          logAction(
            `SELECTOR DETENT: ${newMode}`,
            descriptions[newMode],
            newMode === 'SAFE' ? 'neutral' : 'amber'
          );
        }
      }

      // ------------------------------------------------------------------------
      // PART 3: MAGAZINE RELEASE PADDLE ('mag_catch')
      // Push forward toward magazine (+X) to unlatch rear magazine lug
      // ------------------------------------------------------------------------
      else if (part === 'mag_catch') {
        const fwdAxis = getScreenDirectionVector(
          new THREE.Vector3(-0.33, -0.34, 0),
          new THREE.Vector3(1, -0.3, 0).normalize()
        );
        const projectedPixels = dx * fwdAxis.vx + dy * fwdAxis.vy;
        const prevCatch = mech.magCatchProgress;
        mech.magCatchProgress = THREE.MathUtils.clamp(
          mech.magCatchProgress + projectedPixels / 65,
          0,
          1
        );

        if (mech.magCatchProgress >= 0.72 && prevCatch < 0.72) {
          weaponAudio.playMagCatchRelease();
          if (mech.magState === 'LOCKED') {
            mech.magState = 'UNLOCKED';
            mech.magInsertionProgress = 0.82; // Rear lug drops slightly free
            logAction(
              'MAGAZINE LATCH RELEASED',
              'Rear locking lug disengaged! Now grab the curved magazine and drag it DOWN/FORWARD to remove.',
              'amber'
            );
          }
        }
      }

      // ------------------------------------------------------------------------
      // PART 4: 30-ROUND CURVED BANANA MAGAZINE ('magazine')
      // Drag DOWN/FORWARD to Rock-Out, or drag UP/REARWARD to Rock-and-Lock
      // ------------------------------------------------------------------------
      else if (part === 'magazine') {
        const insertAxis = getScreenDirectionVector(
          new THREE.Vector3(0.22, -0.85, 0),
          new THREE.Vector3(-0.32, 0.94, 0).normalize()
        );
        const projectedPixels = dx * insertAxis.vx + dy * insertAxis.vy;
        const deltaInsert = projectedPixels / 150;

        const prevInsert = mech.magInsertionProgress;

        // If currently LOCKED and user pulls firmly downward, depress catch paddle and unlatch!
        if (mech.magState === 'LOCKED' && deltaInsert < 0) {
          mech.magCatchProgress = THREE.MathUtils.clamp(
            mech.magCatchProgress + Math.abs(deltaInsert) * 3.2,
            0,
            1
          );
          if (mech.magCatchProgress >= 0.75) {
            mech.magState = 'UNLOCKED';
            weaponAudio.playMagCatchRelease();
          } else {
            return;
          }
        }

        mech.magInsertionProgress = THREE.MathUtils.clamp(
          mech.magInsertionProgress + deltaInsert,
          0,
          1
        );

        // Transition to fully DETACHED when pulled down below 18%
        if (mech.magInsertionProgress <= 0.18 && prevInsert > 0.18) {
          mech.magState = 'DETACHED';
          mech.magInsertionProgress = 0;
          mech.magCatchProgress = 0;
          weaponAudio.playMagRemove();

          // Automatically top up fresh 30 rounds when magazine is fully pulled out so reloading by hand is seamless!
          const wasLessThanFull = mech.magAmmo < 30;
          mech.magAmmo = 30;
          logAction(
            wasLessThanFull
              ? 'MAGAZINE REMOVED // FRESH 30-RD MAG READY'
              : 'MAGAZINE REMOVED FROM WELL',
            'Fresh 30-round magazine staged below receiver — Grab magazine and drag UP into well to Rock-and-Lock!',
            'amber'
          );
        }

        // Transition to LOCKED when rocked up into receiver well >= 92%
        if (mech.magInsertionProgress >= 0.92 && prevInsert < 0.92) {
          mech.magState = 'LOCKED';
          mech.magInsertionProgress = 1.0;
          mech.magCatchProgress = 0;
          weaponAudio.playMagInsertLock();
          logAction(
            `MAGAZINE ROCKED & LOCKED (${mech.magAmmo}/30 RDS)`,
            mech.chamberState === 'LIVE' && mech.hammerCocked
              ? 'Magazine locked in well. Weapon is chambered and ready to fire.'
              : 'Magazine locked in well! Now grab the Charging Handle and pull it back & release to chamber a round.',
            'green'
          );
        }
      }

      // ------------------------------------------------------------------------
      // PART 5: TRIGGER ('trigger')
      // Pull rearward along local (-1, 0, 0) to drop hammer & fire
      // ------------------------------------------------------------------------
      else if (part === 'trigger') {
        const pullAxis = getScreenDirectionVector(
          new THREE.Vector3(-0.52, -0.35, 0),
          new THREE.Vector3(-1, 0, 0)
        );
        const projectedPixels = dx * pullAxis.vx + dy * pullAxis.vy;
        const prevTrigger = mech.triggerProgress;

        // If selector is on SAFE, trigger is mechanically blocked at 18%
        const maxTrigger = mech.selectorMode === 'SAFE' ? 0.18 : 1.0;
        mech.triggerProgress = THREE.MathUtils.clamp(
          mech.triggerProgress + projectedPixels / 55,
          0,
          maxTrigger
        );

        if (mech.selectorMode === 'SAFE' && mech.triggerProgress >= 0.17 && prevTrigger < 0.17) {
          weaponAudio.playDryFire(true);
          logAction(
            'TRIGGER BLOCKED BY SAFETY (ПРЕД)',
            'Safety lever physically blocks the trigger tail. Drag Selector Lever down to AUTO (АВ) or SEMI (ОД).',
            'red'
          );
          return;
        }

        // Sear wall break at 72% trigger pull
        if (mech.triggerProgress >= 0.72 && prevTrigger < 0.72 && mech.triggerDisconnectorReset) {
          if (mech.selectorMode === 'SEMI') {
            mech.triggerDisconnectorReset = false;
          }

          if (mech.hammerCocked && mech.chamberState === 'LIVE') {
            fireLiveRound();
            mech.lastAutoFireTime = performance.now();
          } else if (mech.hammerCocked && mech.chamberState !== 'LIVE') {
            // Dry fire click on empty chamber!
            mech.hammerCocked = false;
            weaponAudio.playDryFire(false);
            logAction(
              'DRY FIRE // HAMMER DROPPED ON EMPTY CHAMBER',
              'Click! No cartridge in chamber. Ensure a loaded magazine is locked in, then pull & release the Charging Handle.',
              'red'
            );
          } else {
            weaponAudio.playDryFire(true);
            logAction(
              'HAMMER IS UNCOCKED (DEAD TRIGGER)',
              'Pull the Charging Handle fully to the rear and release to cock the internal hammer.',
              'amber'
            );
          }
        }

        // Reset disconnector if user eases trigger forward below 35% while still holding
        if (mech.triggerProgress < 0.35 && !mech.triggerDisconnectorReset) {
          mech.triggerDisconnectorReset = true;
          weaponAudio.playSubtleScrub(1.4);
        }
      }

      // ------------------------------------------------------------------------
      // PART 6: RIBBED DUST COVER ('dust_cover')
      // Pull UPWARD to lift receiver cover off and inspect internal mechanism
      // ------------------------------------------------------------------------
      else if (part === 'dust_cover') {
        const upAxis = getScreenDirectionVector(
          new THREE.Vector3(-0.45, 0.32, 0),
          new THREE.Vector3(0, 1, 0)
        );
        const projectedPixels = dx * upAxis.vx + dy * upAxis.vy;
        const prevCover = mech.dustCoverProgress;
        mech.dustCoverProgress = THREE.MathUtils.clamp(
          mech.dustCoverProgress + projectedPixels / 95,
          0,
          1
        );

        if (mech.dustCoverProgress >= 0.85 && prevCover < 0.85) {
          weaponAudio.playMagCatchRelease();
          logAction(
            'RECEIVER DUST COVER OPENED',
            'Internal recoil spring assembly, rotary hammer, and bolt carrier rails exposed for live inspection.',
            'amber'
          );
        } else if (mech.dustCoverProgress <= 0.12 && prevCover > 0.12) {
          weaponAudio.playMagInsertLock();
          logAction(
            'RECEIVER DUST COVER LOCKED',
            'Stamped steel ribbed cover seated onto receiver takedown latch.',
            'neutral'
          );
        }
      }
    }

    // ==========================================================================
    // POINTER UP: Release Mechanical Part (Springs Snap Back!)
    // ==========================================================================
    function onPointerUp() {
      if (!mech.activePart) {
        renderer.domElement.style.cursor = mech.hoveredPart ? 'grab' : 'default';
        return;
      }

      const releasedPart = mech.activePart;
      mech.activePart = null;
      controls.enabled = true;
      renderer.domElement.style.cursor = mech.hoveredPart ? 'grab' : 'default';

      // 1. Releasing Charging Handle -> Recoil Spring slams bolt carrier home!
      if (releasedPart === 'bolt_carrier') {
        if (mech.boltPosition > 0.08) {
          const canFeedRound =
            mech.boltPeakDuringStroke >= 0.72 &&
            mech.magState === 'LOCKED' &&
            mech.magAmmo > 0 &&
            mech.chamberState === 'EMPTY';

          if (canFeedRound) {
            mech.magAmmo -= 1;
            mech.chamberState = 'LIVE';
            weaponAudio.playBoltSlamForward(true);
            logAction(
              'BOLT SLAMMED HOME // 7.62×39MM CHAMBERED',
              `Recoil spring drove bolt forward, stripping 1 cartridge into the chamber (${mech.magAmmo}/30 in magazine).`,
              'green'
            );
          } else {
            weaponAudio.playBoltSlamForward(false);
            if (mech.boltPeakDuringStroke < 0.72 && mech.boltPosition > 0.2) {
              logAction(
                'SHORT-STROKED BOLT CARRIER',
                'Pull the Charging Handle all the way back (>80%) before releasing to strip a round and cock the hammer.',
                'amber'
              );
            }
          }
          mech.boltVelocity = -9.5;
        }
      }

      // 2. Releasing Selector Lever -> Snap crisply into nearest detent notch
      else if (releasedPart === 'selector') {
        if (mech.selectorMode === 'SAFE') mech.selectorNorm = 0.0;
        else if (mech.selectorMode === 'AUTO') mech.selectorNorm = 0.5;
        else mech.selectorNorm = 1.0;
      }

      // 3. Releasing Magazine in mid-travel -> Snap to nearest state
      else if (releasedPart === 'magazine') {
        if (mech.magState !== 'DETACHED' && mech.magInsertionProgress < 0.45) {
          mech.magState = 'DETACHED';
          mech.magInsertionProgress = 0;
          mech.magAmmo = 30;
          weaponAudio.playMagRemove();
          logAction(
            'MAGAZINE DETACHED // RELOADED TO 30/30',
            'Drag the magazine UP into the receiver well to Rock-and-Lock it back in.',
            'amber'
          );
        } else if (mech.magInsertionProgress >= 0.78 && mech.magState !== 'LOCKED') {
          mech.magState = 'LOCKED';
          mech.magInsertionProgress = 1.0;
          weaponAudio.playMagInsertLock();
          logAction(
            `MAGAZINE ROCKED & LOCKED (${mech.magAmmo}/30 RDS)`,
            'Rear magazine catch snapped shut.',
            'green'
          );
        }
      }

      // 4. Releasing Trigger -> Trigger return spring pushes trigger forward & resets disconnector
      else if (releasedPart === 'trigger') {
        mech.triggerDisconnectorReset = true;
      }

      // 5. Releasing Dust Cover -> Snap open or closed
      else if (releasedPart === 'dust_cover') {
        mech.dustCoverProgress = mech.dustCoverProgress >= 0.5 ? 1.0 : 0.0;
      }

      updatePartHighlights();
    }

    // Keyboard shortcut support (Spacebar to pull trigger, R to rack bolt)
    function onKeyDown(e: KeyboardEvent) {
      if (e.code === 'Space' && !e.repeat && mech.activePart !== 'trigger') {
        e.preventDefault();
        if (mech.selectorMode === 'SAFE') {
          mech.triggerProgress = 0.18;
          weaponAudio.playDryFire(true);
          logAction(
            'TRIGGER BLOCKED BY SAFETY (ПРЕД)',
            'Drag the Selector Lever down from SAFE to AUTO or SEMI first.',
            'red'
          );
        } else {
          mech.activePart = 'trigger';
          mech.triggerProgress = 1.0;
          if (mech.hammerCocked && mech.chamberState === 'LIVE') {
            fireLiveRound();
            mech.lastAutoFireTime = performance.now();
          } else if (mech.hammerCocked) {
            mech.hammerCocked = false;
            weaponAudio.playDryFire(false);
            logAction(
              'DRY FIRE // EMPTY CHAMBER',
              'Pull the Charging Handle rearward and release to chamber a 7.62×39mm cartridge.',
              'red'
            );
          } else {
            weaponAudio.playDryFire(true);
          }
        }
      }
    }

    function onKeyUp(e: KeyboardEvent) {
      if (e.code === 'Space') {
        if (mech.activePart === 'trigger') {
          mech.activePart = null;
          controls.enabled = true;
        }
        mech.triggerDisconnectorReset = true;
      }
    }

    const domElem = renderer.domElement;
    domElem.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    // ==========================================================================
    // 7. MAIN 60FPS KINEMATICS & PHYSICS ANIMATION LOOP
    // ==========================================================================
    let lastFrameTime = performance.now();
    let animationFrameId = 0;
    let lastHudSyncTime = 0;

    function animate(now: number) {
      animationFrameId = requestAnimationFrame(animate);

      const rawDt = Math.min((now - lastFrameTime) / 1000, 0.05);
      lastFrameTime = now;
      const dt = mech.slowMotion ? rawDt * 0.22 : rawDt;

      // ------------------------------------------------------------------------
      // A. Full-Auto (АВ) Continuous Firing Loop (600 RPM = 100ms interval)
      // ------------------------------------------------------------------------
      const autoIntervalMs = mech.slowMotion ? 420 : 100;
      if (
        mech.activePart === 'trigger' &&
        mech.triggerProgress >= 0.72 &&
        mech.selectorMode === 'AUTO' &&
        mech.chamberState === 'LIVE' &&
        mech.hammerCocked &&
        now - mech.lastAutoFireTime >= autoIntervalMs
      ) {
        fireLiveRound();
        mech.lastAutoFireTime = now;
      }

      // ------------------------------------------------------------------------
      // B. Bolt Carrier Recoil Spring Return Kinematics
      // ------------------------------------------------------------------------
      if (mech.activePart !== 'bolt_carrier') {
        if (mech.boltPosition > 0.001 || Math.abs(mech.boltVelocity) > 0.01) {
          // Strong recoil spring tension accelerates carrier forward
          mech.boltVelocity -= 62.0 * dt;
          mech.boltPosition += mech.boltVelocity * dt;
          if (mech.boltPosition <= 0) {
            mech.boltPosition = 0;
            mech.boltVelocity = 0;
          }
        }
      }

      // Apply Bolt Carrier 3D translation (-1.18 units full stroke)
      ak.boltCarrierGroup.position.x = -mech.boltPosition * 1.18;

      // Compress Internal Recoil Spring Coils dynamically with bolt carrier position
      const springRings = ak.recoilSpringGroup.getObjectByName('springRings');
      if (springRings) {
        springRings.scale.x = Math.max(0.22, 1.0 - mech.boltPosition * 0.76);
      }

      // ------------------------------------------------------------------------
      // C. Internal Rotary Hammer Kinematics
      // ------------------------------------------------------------------------
      // Pushed down when bolt carrier rides over it, or held down when cocked
      const targetHammerAngle =
        mech.boltPosition > 0.45
          ? 1.18
          : mech.hammerCocked
            ? 1.02
            : 0.08;
      ak.hammerGroup.rotation.z = THREE.MathUtils.lerp(
        ak.hammerGroup.rotation.z,
        targetHammerAngle,
        Math.min(1, dt * 32)
      );

      // ------------------------------------------------------------------------
      // D. Safety / Fire Selector Lever Rotation
      // ------------------------------------------------------------------------
      // 0 (SAFE) -> +0.23 rad, 0.5 (AUTO) -> +0.02 rad, 1.0 (SEMI) -> -0.18 rad
      const targetSelectorAngle = THREE.MathUtils.lerp(0.23, -0.18, mech.selectorNorm);
      ak.selectorGroup.rotation.z = THREE.MathUtils.lerp(
        ak.selectorGroup.rotation.z,
        targetSelectorAngle,
        Math.min(1, rawDt * 24)
      );

      // ------------------------------------------------------------------------
      // E. Trigger & Magazine Catch Return Springs
      // ------------------------------------------------------------------------
      if (mech.activePart !== 'trigger') {
        mech.triggerProgress = THREE.MathUtils.lerp(
          mech.triggerProgress,
          0,
          Math.min(1, rawDt * 18)
        );
      }
      ak.triggerGroup.rotation.z = mech.triggerProgress * 0.42;

      if (mech.activePart !== 'mag_catch') {
        const restingCatch = mech.magState === 'UNLOCKED' ? 0.35 : 0.0;
        mech.magCatchProgress = THREE.MathUtils.lerp(
          mech.magCatchProgress,
          restingCatch,
          Math.min(1, rawDt * 18)
        );
      }
      ak.magCatchGroup.rotation.z = -mech.magCatchProgress * 0.45;

      // ------------------------------------------------------------------------
      // F. Curved 30-Round Magazine "Rock-and-Lock" 3D Kinematics
      // ------------------------------------------------------------------------
      // p = 1.0: Seated & locked at (0.14, -0.18, 0), rotation.z = 0
      // p = 0.80: Rear lug unlatched & rocked forward (+0.26 rad)
      // p = 0.0: Detached & staged visibly below magazine well at (0.48, -1.08, 0), rotation.z = +0.34 rad
      const p = mech.magInsertionProgress;
      let magX = 0.14;
      let magY = -0.18;
      let magRotZ = 0;

      if (p >= 0.78) {
        // Rock-and-lock pivot phase (hooking front lug and rocking rear lug into catch)
        const rockT = (1.0 - p) / 0.22; // 0 when locked, 1 when unlatched
        magX = 0.14 + rockT * 0.05;
        magY = -0.18 - rockT * 0.06;
        magRotZ = rockT * 0.28;
      } else {
        // Extraction / Insertion translation phase below receiver well
        const dropT = (0.78 - p) / 0.78; // 0 at well lip, 1 at staging rest
        magX = 0.19 + dropT * 0.32;
        magY = -0.24 - dropT * 0.78;
        magRotZ = 0.28 + dropT * 0.08;
      }
      ak.magazineGroup.position.set(magX, magY, 0);
      ak.magazineGroup.rotation.z = magRotZ;

      // Show or hide top cartridges in magazine & chamber
      ak.magTopRoundGroup.visible = mech.magAmmo > 0;
      ak.chamberRoundGroup.visible = mech.chamberState !== 'EMPTY';
      ak.chamberBulletMesh.visible = mech.chamberState === 'LIVE';

      // ------------------------------------------------------------------------
      // G. Ribbed Dust Cover Inspection Lift
      // ------------------------------------------------------------------------
      ak.dustCoverGroup.position.y = 0.26 + mech.dustCoverProgress * 0.52;
      ak.dustCoverGroup.rotation.z = -mech.dustCoverProgress * 0.18;

      // ------------------------------------------------------------------------
      // H. Weapon Recoil Impulse & Smooth Recovery
      // ------------------------------------------------------------------------
      mech.recoilKickBack = THREE.MathUtils.lerp(mech.recoilKickBack, 0, Math.min(1, dt * 18));
      mech.recoilPitchUp = THREE.MathUtils.lerp(mech.recoilPitchUp, 0, Math.min(1, dt * 15));
      mech.recoilRoll = THREE.MathUtils.lerp(mech.recoilRoll, 0, Math.min(1, dt * 20));

      ak.weaponBody.position.x = -mech.recoilKickBack;
      ak.weaponBody.position.y = mech.recoilPitchUp * 0.25;
      ak.weaponBody.rotation.z = mech.recoilPitchUp;
      ak.weaponBody.rotation.x = mech.recoilRoll;

      // ------------------------------------------------------------------------
      // I. Muzzle Flash, Ejected Brass Casings & Gunsmoke Physics
      // ------------------------------------------------------------------------
      if (mech.muzzleFlashTimer > 0) {
        mech.muzzleFlashTimer -= dt;
        flashGroup.visible = true;
        flashGroup.rotation.x = Math.random() * Math.PI * 2;
        const flashScale = 0.85 + Math.random() * 0.45;
        flashGroup.scale.set(flashScale, flashScale, flashScale);

        const muzzleWorld = new THREE.Vector3();
        ak.muzzleWorldAnchor.getWorldPosition(muzzleWorld);
        muzzleLight.position.copy(muzzleWorld);
        muzzleLight.intensity = 10.0;
      } else {
        flashGroup.visible = false;
        muzzleLight.intensity = THREE.MathUtils.lerp(muzzleLight.intensity, 0, Math.min(1, dt * 35));
      }

      // Update flying ejected 7.62x39mm shells
      for (let i = ejectedShells.length - 1; i >= 0; i--) {
        const s = ejectedShells[i];
        s.age += dt;
        s.velocity.y -= 9.8 * dt; // Gravity
        s.mesh.position.addScaledVector(s.velocity, dt);
        s.mesh.rotation.x += s.angularVelocity.x * dt;
        s.mesh.rotation.y += s.angularVelocity.y * dt;
        s.mesh.rotation.z += s.angularVelocity.z * dt;

        // Bounce off studio workbench floor plane (-1.92)
        if (s.mesh.position.y < -1.90 && s.velocity.y < 0) {
          s.mesh.position.y = -1.90;
          s.velocity.y *= -0.42;
          s.velocity.x *= 0.7;
          s.velocity.z *= 0.7;
        }

        if (s.age > 3.2) {
          scene.remove(s.mesh);
          ejectedShells.splice(i, 1);
        }
      }

      // Update gunsmoke particles
      for (let i = smokeParticles.length - 1; i >= 0; i--) {
        const pSmoke = smokeParticles[i];
        pSmoke.age += dt;
        pSmoke.mesh.position.addScaledVector(pSmoke.velocity, dt);
        pSmoke.velocity.multiplyScalar(0.95);
        pSmoke.velocity.y += 0.4 * dt;
        const progress = pSmoke.age / pSmoke.maxAge;
        const scale = 1 + progress * 3.8;
        pSmoke.mesh.scale.set(scale, scale, scale);
        (pSmoke.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(
          0,
          0.26 * (1 - progress)
        );
        if (pSmoke.age >= pSmoke.maxAge) {
          scene.remove(pSmoke.mesh);
          (pSmoke.mesh.material as THREE.Material).dispose();
          smokeParticles.splice(i, 1);
        }
      }

      // ------------------------------------------------------------------------
      // J. Smooth Camera Preset Interpolation & OrbitControls Update
      // ------------------------------------------------------------------------
      if (mech.cameraPresetTarget) {
        camera.position.lerp(mech.cameraPresetTarget.pos, Math.min(1, rawDt * 7));
        controls.target.lerp(mech.cameraPresetTarget.target, Math.min(1, rawDt * 7));
        if (
          camera.position.distanceTo(mech.cameraPresetTarget.pos) < 0.02 &&
          controls.target.distanceTo(mech.cameraPresetTarget.target) < 0.02
        ) {
          mech.cameraPresetTarget = null;
        }
      }
      controls.update();

      renderer.render(scene, camera);

      // Sync telemetry to React HUD ~30 times/sec
      if (now - lastHudSyncTime > 32) {
        lastHudSyncTime = now;
        onTelemetryChange({
          selectorMode: mech.selectorMode,
          selectorNorm: mech.selectorNorm,
          boltPosition: mech.boltPosition,
          hammerCocked: mech.hammerCocked,
          chamberState: mech.chamberState,
          magState: mech.magState,
          magInsertionProgress: mech.magInsertionProgress,
          magCatchProgress: mech.magCatchProgress,
          triggerProgress: mech.triggerProgress,
          dustCoverProgress: mech.dustCoverProgress,
          magAmmo: mech.magAmmo,
          totalShotsFired: mech.totalShotsFired,
          cutawayMode: mech.cutawayMode,
          slowMotion: mech.slowMotion,
          activePart: mech.activePart,
          hoveredPart: mech.hoveredPart,
          activePartScreenPos: mech.activePart ? getPartScreenCoords(mech.activePart) : null,
          hoveredPartScreenPos: mech.hoveredPart ? getPartScreenCoords(mech.hoveredPart) : null,
          lastAction: mech.lastAction,
        });
      }
    }

    animationFrameId = requestAnimationFrame(animate);

    // Handle responsive viewport resize
    function onResize() {
      if (!container) return;
      camera.aspect = container.clientWidth / container.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(container.clientWidth, container.clientHeight);
    }
    window.addEventListener('resize', onResize);

    return () => {
      cancelAnimationFrame(animationFrameId);
      window.removeEventListener('resize', onResize);
      domElem.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      controls.dispose();
      renderer.dispose();
      if (domElem.parentNode === container) {
        container.removeChild(domElem);
      }
    };
  }, [controllerRef, onTelemetryChange]);

  return (
    <div
      ref={containerRef}
      className="relative w-full h-full overflow-hidden studio-vignette blueprint-grid"
      onContextMenu={(e) => e.preventDefault()}
    />
  );
};
