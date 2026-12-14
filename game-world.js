import * as THREE from 'three';

const LEVEL_LABELS = {
  surface: 'Rue (N0)',
  reso: 'RÉSO (N-1)',
  rail: 'Quais REM / Rail (N-2)',
  metro: 'Métro STM (N-3)',
};

function createSoftRingTexture(innerRgba, midRgba) {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const h = size / 2;
  const grad = ctx.createRadialGradient(h, h, h * 0.15, h, h, h);
  grad.addColorStop(0.0, 'rgba(0,0,0,0)');
  grad.addColorStop(0.5, innerRgba);
  grad.addColorStop(0.78, midRgba);
  grad.addColorStop(1.0, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Builds the playable 3D Montreal Commuter Avatar (articulated limbs, glowing foot ring,
 * floating directional goal chevron).
 */
function buildCommuterAvatar(ringTex) {
  const avatar = new THREE.Group();
  avatar.name = 'chronoCommuterAvatar';

  // Glowing ring + soft halo at feet
  const footRingMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.92,
  });
  const footRing = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.055, 8, 28), footRingMat);
  footRing.rotation.x = Math.PI / 2;
  footRing.position.y = 0.08;
  avatar.add(footRing);

  const footGlowMat = new THREE.MeshBasicMaterial({
    map: ringTex,
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.72,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const footGlow = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 2.1), footGlowMat);
  footGlow.rotation.x = -Math.PI / 2;
  footGlow.position.y = 0.06;
  avatar.add(footGlow);

  // Body root (for subtle run bob & forward sprint lean)
  const body = new THREE.Group();
  avatar.add(body);

  const coatMat = new THREE.MeshStandardMaterial({ color: 0x0f2942, roughness: 0.48, metalness: 0.15 });
  const accentMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7 });
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.65 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xf1c29b, roughness: 0.6 });
  const tuqueMat = new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.78 });
  const packMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.55, metalness: 0.2 });

  // Torso (Montreal parka with subtle cyan reflective stripe)
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.58, 0.28), coatMat);
  torso.position.y = 0.94;
  body.add(torso);

  const chestStripe = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.06, 0.3), accentMat);
  chestStripe.position.y = 1.02;
  body.add(chestStripe);

  // Commuter backpack (-Z is back when facing +Z)
  const backpack = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.42, 0.18), packMat);
  backpack.position.set(0, 0.96, -0.21);
  body.add(backpack);

  // Head + Montreal winter tuque (beanie) + pom-pom
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.19, 12, 10), skinMat);
  head.position.y = 1.42;
  body.add(head);

  const tuque = new THREE.Mesh(
    new THREE.SphereGeometry(0.205, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.58),
    tuqueMat
  );
  tuque.position.y = 1.44;
  body.add(tuque);

  const pom = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 6), new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.8 }));
  pom.position.y = 1.66;
  body.add(pom);

  // Articulated Legs (hip pivots at y = 0.64)
  const makeLeg = (xOffset) => {
    const hip = new THREE.Group();
    hip.position.set(xOffset, 0.64, 0);
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.48, 0.17), pantsMat);
    leg.position.y = -0.24;
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.14, 0.25), bootMat);
    boot.position.set(0, -0.52, 0.04);
    hip.add(leg, boot);
    body.add(hip);
    return hip;
  };
  const leftLeg = makeLeg(-0.13);
  const rightLeg = makeLeg(0.13);

  // Articulated Arms (shoulder pivots at y = 1.18)
  const makeArm = (xOffset) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(xOffset, 1.18, 0);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.44, 0.14), coatMat);
    arm.position.y = -0.2;
    const glove = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), bootMat);
    glove.position.y = -0.44;
    shoulder.add(arm, glove);
    body.add(shoulder);
    return shoulder;
  };
  const leftArm = makeArm(-0.31);
  const rightArm = makeArm(0.31);

  // Floating directional arrow pointing horizontally toward goalPos
  const arrowPivot = new THREE.Group();
  arrowPivot.position.y = 2.12;
  const arrowMat = new THREE.MeshBasicMaterial({
    color: 0xfacc15,
    transparent: true,
    opacity: 0.92,
  });
  const arrowCone = new THREE.Mesh(new THREE.ConeGeometry(0.19, 0.46, 4), arrowMat);
  arrowCone.rotation.x = Math.PI / 2; // points along +Z
  arrowCone.position.z = 0.22;
  const arrowTail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.08, 0.3), arrowMat);
  arrowTail.position.z = -0.1;
  arrowPivot.add(arrowCone, arrowTail);
  avatar.add(arrowPivot);

  return {
    avatar,
    body,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    footRing,
    footRingMat,
    footGlow,
    footGlowMat,
    arrowPivot,
  };
}

/**
 * Builds the animated 3D Finish Goal Beacon (vertical emerald/gold light column + pulsing rings).
 */
function buildGoalBeacon(ringTex) {
  const goalBeacon = new THREE.Group();
  goalBeacon.name = 'chronoGoalBeacon';

  // Tall outer emerald light column
  const outerBeamMat = new THREE.MeshBasicMaterial({
    color: 0x10b981,
    transparent: true,
    opacity: 0.24,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const outerBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.85, 42, 16, 1, true), outerBeamMat);
  outerBeam.position.y = 21;
  goalBeacon.add(outerBeam);

  // Inner bright gold core beam
  const innerBeamMat = new THREE.MeshBasicMaterial({
    color: 0xfde047,
    transparent: true,
    opacity: 0.42,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const innerBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.52, 40, 12, 1, true), innerBeamMat);
  innerBeam.position.y = 20;
  goalBeacon.add(innerBeam);

  // Crisp static ground finish ring
  const baseRingMat = new THREE.MeshBasicMaterial({ color: 0x34d399 });
  const baseRing = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.14, 8, 36), baseRingMat);
  baseRing.rotation.x = Math.PI / 2;
  baseRing.position.y = 0.16;
  goalBeacon.add(baseRing);

  // Expanding pulsing target ring
  const pulseRingMat = new THREE.MeshBasicMaterial({
    map: ringTex,
    color: 0xfacc15,
    transparent: true,
    opacity: 0.8,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const pulseRing = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 7.2), pulseRingMat);
  pulseRing.rotation.x = -Math.PI / 2;
  pulseRing.position.y = 0.14;
  goalBeacon.add(pulseRing);

  // Floating rotating finish diamond marker
  const diamondMat = new THREE.MeshBasicMaterial({ color: 0xfde047 });
  const diamond = new THREE.Mesh(new THREE.OctahedronGeometry(0.75, 0), diamondMat);
  diamond.position.y = 3.2;
  goalBeacon.add(diamond);

  return {
    goalBeacon,
    outerBeamMat,
    innerBeamMat,
    pulseRing,
    pulseRingMat,
    diamond,
  };
}

/**
 * Creates the 3D world entities & interaction detector for Chrono RÉSO speedrun mode.
 *
 * @param {THREE.Scene} scene
 * @param {(lat: number, lon: number) => {x: number, z: number}} latLonToWorld
 */
export function createGameWorld(scene, latLonToWorld) {
  const cyanRingTex = createSoftRingTexture('rgba(56, 189, 248, 0.85)', 'rgba(250, 204, 21, 0.35)');
  const goldRingTex = createSoftRingTexture('rgba(52, 211, 153, 0.9)', 'rgba(250, 204, 21, 0.45)');

  const commuter = buildCommuterAvatar(cyanRingTex);
  const beacon = buildGoalBeacon(goldRingTex);

  commuter.avatar.visible = false;
  beacon.goalBeacon.visible = false;
  scene.add(commuter.avatar);
  scene.add(beacon.goalBeacon);

  const colWalk = new THREE.Color(0x38bdf8);
  const colSprint = new THREE.Color(0xfacc15);

  let isActive = false;
  let stridePhase = 0;

  function setActive(active) {
    isActive = Boolean(active);
    commuter.avatar.visible = isActive;
    beacon.goalBeacon.visible = isActive;
  }

  function updateVisuals(dt, elapsed, playerPos, playerYaw, isMoving, isSprinting, goalPos, active) {
    if (active !== undefined && Boolean(active) !== isActive) {
      setActive(active);
    }
    if (!isActive) return;

    const safeDt = Math.min(Math.max(dt || 0.016, 0), 0.1);
    const t = elapsed || 0;

    // 1. Position & orient avatar
    if (playerPos) {
      commuter.avatar.position.set(playerPos.x, playerPos.y, playerPos.z);
    }
    const yaw = Number.isFinite(playerYaw) ? playerYaw : 0;
    commuter.avatar.rotation.y = yaw;

    // 2. Articulated limb swing, stride bob & sprint lean
    if (isMoving) {
      const freq = isSprinting ? 14.5 : 9.5;
      stridePhase += safeDt * freq;
      const swing = Math.sin(stridePhase) * (isSprinting ? 0.78 : 0.52);
      commuter.leftLeg.rotation.x = swing;
      commuter.rightLeg.rotation.x = -swing;
      commuter.leftArm.rotation.x = -swing * 0.85;
      commuter.rightArm.rotation.x = swing * 0.85;
      commuter.body.position.y = Math.abs(Math.sin(stridePhase)) * (isSprinting ? 0.11 : 0.06);
      commuter.body.rotation.x = THREE.MathUtils.lerp(commuter.body.rotation.x, isSprinting ? 0.16 : 0.06, safeDt * 10);
    } else {
      const damp = Math.min(1, safeDt * 10);
      commuter.leftLeg.rotation.x = THREE.MathUtils.lerp(commuter.leftLeg.rotation.x, 0, damp);
      commuter.rightLeg.rotation.x = THREE.MathUtils.lerp(commuter.rightLeg.rotation.x, 0, damp);
      commuter.leftArm.rotation.x = THREE.MathUtils.lerp(commuter.leftArm.rotation.x, 0, damp);
      commuter.rightArm.rotation.x = THREE.MathUtils.lerp(commuter.rightArm.rotation.x, 0, damp);
      commuter.body.position.y = THREE.MathUtils.lerp(commuter.body.position.y, 0, damp);
      commuter.body.rotation.x = THREE.MathUtils.lerp(commuter.body.rotation.x, 0, damp);
    }

    // Glowing foot ring shifts cyan -> gold when sprinting
    const targetRingCol = isSprinting ? colSprint : colWalk;
    commuter.footRingMat.color.lerp(targetRingCol, Math.min(1, safeDt * 10));
    commuter.footGlowMat.color.lerp(targetRingCol, Math.min(1, safeDt * 10));
    const ringPulse = 1.0 + 0.08 * Math.sin(t * 5.0);
    commuter.footRing.scale.set(ringPulse, ringPulse, 1);

    // 3. Goal beacon & floating directional chevron
    if (goalPos) {
      beacon.goalBeacon.visible = true;
      beacon.goalBeacon.position.set(goalPos.x, goalPos.y, goalPos.z);

      // Point chevron horizontally toward goalPos in world space
      const dx = goalPos.x - commuter.avatar.position.x;
      const dz = goalPos.z - commuter.avatar.position.z;
      const worldAngle = Math.atan2(dx, dz);
      commuter.arrowPivot.rotation.y = worldAngle - yaw;
      commuter.arrowPivot.position.y = 2.12 + Math.sin(t * 4.2) * 0.1;

      // Animate beacon beam, pulsing target ring & floating diamond
      const cycle = (t * 0.75) % 1.0;
      const pScale = 0.65 + cycle * 1.15;
      beacon.pulseRing.scale.set(pScale, pScale, 1);
      beacon.pulseRingMat.opacity = (1.0 - cycle) * 0.85;

      beacon.outerBeamMat.opacity = 0.19 + 0.08 * Math.sin(t * 3.0);
      beacon.innerBeamMat.opacity = 0.34 + 0.12 * Math.sin(t * 3.8 + 0.7);
      beacon.diamond.rotation.y = t * 2.2;
      beacon.diamond.position.y = 3.2 + Math.sin(t * 3.2) * 0.32;
    } else {
      beacon.goalBeacon.visible = false;
    }
  }

  /**
   * Detects the nearest interactive escalator (<= 6.5 units) or docked REM/STM train (<= 9.0 units)
   * on the player's current level.
   */
  function findNearestInteraction(playerPos, playerLevel, dynamicConnectors, trains) {
    if (!playerPos || !playerLevel) return null;

    let bestEscalator = null;
    let bestEscDist = 6.5;

    if (Array.isArray(dynamicConnectors)) {
      for (let i = 0; i < dynamicConnectors.length; i++) {
        const c = dynamicConnectors[i];
        if (!c || !c.spec) continue;

        if (c.spec.from === playerLevel && c.startVec) {
          const d = Math.hypot(playerPos.x - c.startVec.x, playerPos.z - c.startVec.z);
          if (d <= bestEscDist) {
            bestEscDist = d;
            const destName = LEVEL_LABELS[c.spec.to] || c.spec.to;
            const tag = c.spec.label ? ` • ${c.spec.label}` : '';
            bestEscalator = {
              type: 'escalator',
              connector: c,
              fromStart: true,
              targetLevel: c.spec.to,
              label: `Descendre → ${destName}${tag}`,
              dist: d,
            };
          }
        }

        if (c.spec.to === playerLevel && c.endVec) {
          const d = Math.hypot(playerPos.x - c.endVec.x, playerPos.z - c.endVec.z);
          if (d <= bestEscDist) {
            bestEscDist = d;
            const destName = LEVEL_LABELS[c.spec.from] || c.spec.from;
            const tag = c.spec.label ? ` • ${c.spec.label}` : '';
            bestEscalator = {
              type: 'escalator',
              connector: c,
              fromStart: false,
              targetLevel: c.spec.from,
              label: `Monter → ${destName}${tag}`,
              dist: d,
            };
          }
        }
      }
    }

    let bestTrain = null;
    let bestTrainDist = 9.0;

    if (Array.isArray(trains)) {
      for (let i = 0; i < trains.length; i++) {
        const tr = trains[i];
        if (!tr || tr.state !== 'A_QUAI') continue;
        if (tr.network !== 'REM' && tr.network !== 'STM') continue;

        const trainLevel = tr.level || (tr.network === 'STM' ? 'metro' : 'rail');
        if (trainLevel !== playerLevel) continue;
        if (!tr.mesh || !tr.mesh.position) continue;

        const d = Math.hypot(playerPos.x - tr.mesh.position.x, playerPos.z - tr.mesh.position.z);
        if (d <= bestTrainDist) {
          bestTrainDist = d;
          const destStr = tr.dest ? ` ${tr.dest}` : '';
          bestTrain = {
            type: 'board_train',
            train: tr,
            label: `Embarquer : ${tr.code}${destStr}`,
            dist: d,
          };
        }
      }
    }

    if (bestTrain && bestEscalator) {
      return bestTrain.dist <= bestEscalator.dist + 1.5 ? bestTrain : bestEscalator;
    }
    return bestTrain || bestEscalator || null;
  }

  return {
    avatar: commuter.avatar,
    goalBeacon: beacon.goalBeacon,
    updateVisuals,
    setActive,
    findNearestInteraction,
  };
}
