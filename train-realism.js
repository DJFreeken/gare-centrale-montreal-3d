import * as THREE from 'three';

// ============================================================================
// SHARED GEOMETRY & MATERIAL CACHE (prevents GPU leaks across train spawns)
// ============================================================================
const geoCache = new Map();
const matCache = new Map();

function getGeo(key, factory) {
  if (!geoCache.has(key)) {
    geoCache.set(key, factory());
  }
  return geoCache.get(key);
}

function getMat(key, factory) {
  if (!matCache.has(key)) {
    matCache.set(key, factory());
  }
  return matCache.get(key);
}

// ============================================================================
// SCULPTED AERODYNAMIC NOSE GEOMETRY HELPERS (+Z = forward)
// ============================================================================
/**
 * Creates a sculpted sloped nose fairing extruded across X (width),
 * extending from z = 0 (flush with car front) to z = +noseLen.
 */
function createSlopedNoseGeo(key, width, height, noseLen, profilePoints) {
  return getGeo(key, () => {
    // Shape defined in (x: forward Z, y: height Y)
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    for (let i = 0; i < profilePoints.length; i++) {
      const p = profilePoints[i];
      if (p.type === 'q') {
        shape.quadraticCurveTo(p.cx * noseLen, p.cy * height, p.x * noseLen, p.y * height);
      } else {
        shape.lineTo(p.x * noseLen, p.y * height);
      }
    }
    shape.lineTo(0, height);
    shape.closePath();

    const extrude = new THREE.ExtrudeGeometry(shape, {
      depth: width,
      bevelEnabled: true,
      bevelThickness: 0.05,
      bevelSize: 0.04,
      bevelSegments: 2,
      curveSegments: 8,
    });
    // Center along Z (which is the extrusion axis), then rotate so shape's +X -> +Z
    extrude.translate(0, 0, -width / 2);
    extrude.rotateY(-Math.PI / 2);
    extrude.computeVertexNormals();
    return extrude;
  });
}

/**
 * Creates a soft translucent volumetric headlight cone pointing along +Z.
 * Apex starts at local z = 0 and expands forward to z = +length.
 */
function createHeadlightCone(length = 7.2, radius = 1.35, color = 0xfff6d6, opacity = 0.13) {
  const geo = getGeo(`hlCone:${length}:${radius}`, () => {
    const g = new THREE.ConeGeometry(radius, length, 18, 1, true);
    // ConeGeometry has apex at +Y/2 and base at -Y/2.
    // Rotate -90deg around X so apex is at -Z/2 and base at +Z/2, then shift +length/2 so apex is at z=0.
    g.rotateX(-Math.PI / 2);
    g.translate(0, 0, length / 2);
    return g;
  });
  const mat = getMat(`hlConeMat:${color}:${opacity}`, () =>
    new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  const cone = new THREE.Mesh(geo, mat);
  cone.renderOrder = 3;
  cone.raycast = () => {};
  return cone;
}

// ============================================================================
// SHARED COMPONENT BUILDERS (BOGIES, GANGWAYS, PANTOGRAPHS, WINDOWS)
// ============================================================================
function getSharedMaterials() {
  return {
    darkMetal: getMat('darkMetal', () =>
      new THREE.MeshStandardMaterial({ color: 0x1b2230, roughness: 0.55, metalness: 0.65 })
    ),
    bogieSteel: getMat('bogieSteel', () =>
      new THREE.MeshStandardMaterial({ color: 0x141923, roughness: 0.65, metalness: 0.7 })
    ),
    wheelSteel: getMat('wheelSteel', () =>
      new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.35, metalness: 0.85 })
    ),
    gangwayRubber: getMat('gangwayRubber', () =>
      new THREE.MeshStandardMaterial({ color: 0x151a24, roughness: 0.88, metalness: 0.1 })
    ),
    gangwayRib: getMat('gangwayRib', () =>
      new THREE.MeshStandardMaterial({ color: 0x262f40, roughness: 0.8, metalness: 0.15 })
    ),
    windshield: getMat('windshield', () =>
      new THREE.MeshStandardMaterial({
        color: 0x09111f,
        roughness: 0.08,
        metalness: 0.92,
      })
    ),
    windowBand: getMat('windowBand', () =>
      new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.25, metalness: 0.65 })
    ),
    hvacPod: getMat('hvacPod', () =>
      new THREE.MeshStandardMaterial({ color: 0x2d3748, roughness: 0.55, metalness: 0.45 })
    ),
    hvacGrille: getMat('hvacGrille', () =>
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.75, metalness: 0.35 })
    ),
    pantoArm: getMat('pantoArm', () =>
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.35, metalness: 0.8 })
    ),
    pantoInsulator: getMat('pantoInsulator', () =>
      new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.4, metalness: 0.2 })
    ),
    headlight: getMat('headlight', () => new THREE.MeshBasicMaterial({ color: 0xfffef5 })),
    taillight: getMat('taillight', () => new THREE.MeshBasicMaterial({ color: 0xff2a2a })),
    doorSeam: getMat('doorSeam', () =>
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.6 })
    ),
  };
}

function addBogies(carGroup, carLen, carW, shared, isRubberTire = false) {
  const bogieZOffsets = [-carLen * 0.31, carLen * 0.31];
  const frameGeo = getGeo(`bogieFrame:${carW.toFixed(2)}`, () =>
    new THREE.BoxGeometry(carW * 0.76, 0.22, 1.15)
  );
  const wheelGeo = getGeo('wheelDisc', () => {
    const g = new THREE.CylinderGeometry(0.21, 0.21, 0.14, 12);
    g.rotateZ(Math.PI / 2);
    return g;
  });

  for (const bz of bogieZOffsets) {
    const bogie = new THREE.Group();
    bogie.position.set(0, 0.22, bz);

    const frame = new THREE.Mesh(frameGeo, shared.bogieSteel);
    bogie.add(frame);

    const wx = carW * 0.41;
    const wheelMat = isRubberTire ? shared.gangwayRubber : shared.wheelSteel;
    for (const wz of [-0.36, 0.36]) {
      for (const sx of [-wx, wx]) {
        const w = new THREE.Mesh(wheelGeo, wheelMat);
        w.position.set(sx, -0.02, wz);
        bogie.add(w);
      }
    }
    carGroup.add(bogie);
  }
}

function addArticulatedGangway(parent, zPos, width, height, gapLen, shared) {
  const gw = new THREE.Group();
  gw.position.set(0, height * 0.5 + 0.32, zPos);

  const coreGeo = getGeo(`gwCore:${width.toFixed(2)}:${height.toFixed(2)}:${gapLen.toFixed(2)}`, () =>
    new THREE.BoxGeometry(width, height * 0.88, gapLen + 0.14)
  );
  const core = new THREE.Mesh(coreGeo, shared.gangwayRubber);
  gw.add(core);

  // Accordion ribs
  const ribGeo = getGeo(`gwRib:${width.toFixed(2)}:${height.toFixed(2)}`, () =>
    new THREE.BoxGeometry(width + 0.05, height * 0.9, 0.045)
  );
  for (const rz of [-gapLen * 0.28, 0, gapLen * 0.28]) {
    const rib = new THREE.Mesh(ribGeo, shared.gangwayRib);
    rib.position.z = rz;
    gw.add(rib);
  }
  parent.add(gw);
}

function addRoofHvac(carGroup, roofY, carW, carLen, shared, pods = 2) {
  const podLen = pods === 1 ? carLen * 0.34 : carLen * 0.25;
  const podGeo = getGeo(`hvacPod:${carW.toFixed(2)}:${podLen.toFixed(2)}`, () =>
    new THREE.BoxGeometry(carW * 0.56, 0.2, podLen)
  );
  const grilleGeo = getGeo(`hvacGrille:${carW.toFixed(2)}:${podLen.toFixed(2)}`, () =>
    new THREE.BoxGeometry(carW * 0.44, 0.03, podLen * 0.78)
  );

  const zPositions = pods === 1 ? [0] : [-carLen * 0.24, carLen * 0.24];
  for (const pz of zPositions) {
    const pod = new THREE.Mesh(podGeo, shared.hvacPod);
    pod.position.set(0, roofY + 0.1, pz);
    carGroup.add(pod);

    const grille = new THREE.Mesh(grilleGeo, shared.hvacGrille);
    grille.position.set(0, roofY + 0.205, pz);
    carGroup.add(grille);
  }
}

function addPantograph(carGroup, roofY, zPos, shared) {
  const panto = new THREE.Group();
  panto.position.set(0, roofY + 0.06, zPos);

  const baseGeo = getGeo('pantoBase', () => new THREE.BoxGeometry(0.7, 0.08, 0.85));
  const base = new THREE.Mesh(baseGeo, shared.darkMetal);
  panto.add(base);

  // Insulators
  const insGeo = getGeo('pantoIns', () => new THREE.CylinderGeometry(0.04, 0.05, 0.1, 6));
  for (const ix of [-0.24, 0.24]) {
    for (const iz of [-0.28, 0.28]) {
      const ins = new THREE.Mesh(insGeo, shared.pantoInsulator);
      ins.position.set(ix, 0.06, iz);
      panto.add(ins);
    }
  }

  // Lower & upper Z-arm
  const armGeo = getGeo('pantoArmGeo', () => new THREE.BoxGeometry(0.05, 0.05, 0.72));
  const lowerArm = new THREE.Mesh(armGeo, shared.pantoArm);
  lowerArm.position.set(0, 0.24, -0.08);
  lowerArm.rotation.x = -0.45;
  panto.add(lowerArm);

  const upperArm = new THREE.Mesh(armGeo, shared.pantoArm);
  upperArm.position.set(0, 0.52, -0.05);
  upperArm.rotation.x = 0.42;
  panto.add(upperArm);

  // Carbon contact collector bow
  const bowGeo = getGeo('pantoBow', () => new THREE.BoxGeometry(1.12, 0.04, 0.14));
  const bow = new THREE.Mesh(bowGeo, shared.darkMetal);
  bow.position.set(0, 0.68, 0.18);
  panto.add(bow);

  carGroup.add(panto);
}

/**
 * Adds a dark side window band with individual warm-lit window panes along both sides of a car.
 */
function addIndividualWindows(carGroup, carW, carLen, yCenter, winH, winCount, winMat, shared, zStart = -0.42, zEnd = 0.42) {
  const span = (zEnd - zStart) * carLen;
  const bandGeo = getGeo(`winBand:${span.toFixed(2)}:${winH.toFixed(2)}`, () =>
    new THREE.BoxGeometry(0.04, winH + 0.1, span + 0.12)
  );
  const slot = span / winCount;
  const paneLen = slot * 0.72;
  const paneGeo = getGeo(`winPane:${paneLen.toFixed(2)}:${winH.toFixed(2)}`, () =>
    new THREE.BoxGeometry(0.03, winH * 0.84, paneLen)
  );

  const zCenter = ((zStart + zEnd) * 0.5) * carLen;
  for (const side of [-1, 1]) {
    const bandX = side * (carW / 2 + 0.012);
    const band = new THREE.Mesh(bandGeo, shared.windowBand);
    band.position.set(bandX, yCenter, zCenter);
    carGroup.add(band);

    const paneX = side * (carW / 2 + 0.024);
    for (let w = 0; w < winCount; w++) {
      const wz = zStart * carLen + slot * (w + 0.5);
      const pane = new THREE.Mesh(paneGeo, winMat);
      pane.position.set(paneX, yCenter, wz);
      carGroup.add(pane);
    }
  }
}

// ============================================================================
// FLEET-SPECIFIC BUILDERS
// ============================================================================

function buildREMTrain(group, numCars, shared) {
  const carLen = 4.3;
  const gap = 0.24;
  const carW = 1.95;
  const carH = 2.02;
  const totalLen = numCars * carLen + (numCars - 1) * gap;

  const bodyMat = getMat('remBody', () =>
    new THREE.MeshStandardMaterial({ color: 0xe6edf5, roughness: 0.26, metalness: 0.52 })
  );
  const roofMat = getMat('remRoof', () =>
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.48, metalness: 0.4 })
  );
  const limeMat = getMat('remLime', () =>
    new THREE.MeshStandardMaterial({
      color: 0x84cc16,
      emissive: 0x65a30d,
      emissiveIntensity: 0.35,
      roughness: 0.3,
      metalness: 0.25,
    })
  );
  const winMat = getMat('remWin', () => new THREE.MeshBasicMaterial({ color: 0xffe4a8 }));
  const destLedMat = getMat('remDestLed', () => new THREE.MeshBasicMaterial({ color: 0xbef264 }));

  const bodyGeo = getGeo('remBodyGeo', () => new THREE.BoxGeometry(carW, carH, carLen));
  const roofGeo = getGeo('remRoofGeo', () => new THREE.BoxGeometry(carW * 0.88, 0.2, carLen * 0.96));
  const skirtGeo = getGeo('remSkirtGeo', () => new THREE.BoxGeometry(carW * 0.94, 0.26, carLen * 0.98));
  const stripeGeo = getGeo('remStripeGeo', () => new THREE.BoxGeometry(0.05, 0.3, carLen * 0.99));

  const noseLen = 0.88;
  const noseGeo = createSlopedNoseGeo('remNose', carW - 0.08, carH - 0.08, noseLen, [
    { type: 'l', x: 0.92, y: 0.0 },
    { type: 'q', cx: 1.04, cy: 0.24, x: 0.92, y: 0.46 },
    { type: 'q', cx: 0.7, cy: 0.82, x: 0.28, y: 0.98 },
    { type: 'l', x: 0.0, y: 1.0 },
  ]);

  for (let i = 0; i < numCars; i++) {
    const zOff = -totalLen / 2 + carLen / 2 + i * (carLen + gap);
    const car = new THREE.Group();
    car.position.z = zOff;

    const body = new THREE.Mesh(bodyGeo, bodyMat);
    body.position.y = carH / 2 + 0.3;
    car.add(body);

    const skirt = new THREE.Mesh(skirtGeo, shared.darkMetal);
    skirt.position.y = 0.36;
    car.add(skirt);

    const roof = new THREE.Mesh(roofGeo, roofMat);
    roof.position.y = carH + 0.36;
    car.add(roof);

    // Vibrant #84cc16 lime-green livery stripe
    for (const side of [-1, 1]) {
      const stripe = new THREE.Mesh(stripeGeo, limeMat);
      stripe.position.set(side * (carW / 2 + 0.015), 0.78, 0);
      car.add(stripe);
    }

    // Warm lit individual windows
    addIndividualWindows(car, carW, carLen, 1.54, 0.56, 5, winMat, shared, -0.43, 0.43);

    // Bogies & Roof equipment
    addBogies(car, carLen, carW, shared, false);
    if (i === 1 || (numCars <= 2 && i === 0)) {
      addPantograph(car, carH + 0.42, 0, shared);
    } else {
      addRoofHvac(car, carH + 0.42, carW, carLen, shared, 2);
    }

    // Aerodynamic front (+Z) & rear (-Z) nose fairings
    const isFront = i === numCars - 1;
    const isRear = i === 0;
    if (isFront || isRear) {
      const dir = isFront ? 1 : -1;
      const noseGroup = new THREE.Group();
      noseGroup.position.set(0, 0.34, dir * (carLen / 2 - 0.02));
      if (!isFront) noseGroup.rotation.y = Math.PI;

      const noseMesh = new THREE.Mesh(noseGeo, bodyMat);
      noseGroup.add(noseMesh);

      // Wraparound dark glossy windshield
      const wsGeo = getGeo('remWindshield', () => new THREE.BoxGeometry(carW * 0.86, 0.82, 0.24));
      const ws = new THREE.Mesh(wsGeo, shared.windshield);
      ws.position.set(0, 1.24, noseLen * 0.56);
      ws.rotation.x = -0.48;
      noseGroup.add(ws);

      // Lime-green nose accent bar
      const noseStripeGeo = getGeo('remNoseStripe', () => new THREE.BoxGeometry(carW * 0.88, 0.2, 0.16));
      const noseStripe = new THREE.Mesh(noseStripeGeo, limeMat);
      noseStripe.position.set(0, 0.46, noseLen * 0.88);
      noseGroup.add(noseStripe);

      // Destination LED strip above windshield
      const ledGeo = getGeo('remLed', () => new THREE.BoxGeometry(carW * 0.46, 0.11, 0.06));
      const led = new THREE.Mesh(ledGeo, destLedMat);
      led.position.set(0, 1.68, noseLen * 0.36);
      led.rotation.x = -0.45;
      noseGroup.add(led);

      // Dual headlights or taillights
      const lampGeo = getGeo('remLamp', () => new THREE.BoxGeometry(0.28, 0.14, 0.08));
      const lampMat = isFront ? shared.headlight : shared.taillight;
      for (const lx of [-carW * 0.3, carW * 0.3]) {
        const lamp = new THREE.Mesh(lampGeo, lampMat);
        lamp.position.set(lx, 0.64, noseLen * 0.9);
        noseGroup.add(lamp);
      }

      if (isFront) {
        const cone = createHeadlightCone(7.8, 1.45, 0xfff8dc, 0.13);
        cone.position.set(0, 0.64, noseLen * 0.92);
        noseGroup.add(cone);
      }

      car.add(noseGroup);
    }

    group.add(car);

    // Articulated dark accordion gangway between cars
    if (i < numCars - 1) {
      addArticulatedGangway(group, zOff + carLen / 2 + gap / 2, carW * 0.72, carH * 0.86, gap, shared);
    }
  }

  return totalLen + noseLen * 2;
}

function buildEXOTrain(group, numCars, shared) {
  const carLen = 4.9;
  const gap = 0.24;
  const carW = 1.98;
  const coachH = 2.48;
  const locoH = 2.34;
  const totalLen = numCars * carLen + (numCars - 1) * gap;

  const coachBodyMat = getMat('exoBody', () =>
    new THREE.MeshStandardMaterial({ color: 0xdbe4ee, roughness: 0.3, metalness: 0.48 })
  );
  const locoBodyMat = getMat('exoLocoBody', () =>
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.32, metalness: 0.58 })
  );
  const roofMat = getMat('exoRoof', () =>
    new THREE.MeshStandardMaterial({ color: 0x1e3a5f, roughness: 0.5, metalness: 0.38 })
  );
  const skyStripeMat = getMat('exoSkyStripe', () =>
    new THREE.MeshStandardMaterial({
      color: 0x0ea5e9,
      emissive: 0x0284c7,
      emissiveIntensity: 0.32,
      roughness: 0.28,
      metalness: 0.25,
    })
  );
  const winMat = getMat('exoWin', () => new THREE.MeshBasicMaterial({ color: 0xffdf9e }));

  const coachBodyGeo = getGeo('exoCoachBody', () => new THREE.BoxGeometry(carW, coachH, carLen));
  const coachUpperGeo = getGeo('exoCoachUpper', () => new THREE.BoxGeometry(carW * 0.86, 0.28, carLen * 0.96));
  const stripeGeo = getGeo('exoStripeGeo', () => new THREE.BoxGeometry(0.05, 0.32, carLen * 0.99));

  // ALP-45DP locomotive sloped nose
  const locoNoseLen = 0.92;
  const locoNoseGeo = createSlopedNoseGeo('exoLocoNose', carW - 0.06, locoH - 0.06, locoNoseLen, [
    { type: 'l', x: 0.94, y: 0.0 },
    { type: 'l', x: 1.0, y: 0.38 },
    { type: 'l', x: 0.62, y: 0.94 },
    { type: 'l', x: 0.0, y: 1.0 },
  ]);

  for (let i = 0; i < numCars; i++) {
    const zOff = -totalLen / 2 + carLen / 2 + i * (carLen + gap);
    const car = new THREE.Group();
    car.position.z = zOff;

    const isLoco = i === numCars - 1;
    const isRear = i === 0;

    if (isLoco) {
      // ALP-45DP Lead Locomotive (+Z)
      const locoBody = new THREE.Mesh(
        getGeo('exoLocoBodyGeo', () => new THREE.BoxGeometry(carW, locoH, carLen)),
        locoBodyMat
      );
      locoBody.position.y = locoH / 2 + 0.32;
      car.add(locoBody);

      // Upper light-grey side shoulder panels & sky-blue EXO stripe
      for (const side of [-1, 1]) {
        const stripe = new THREE.Mesh(stripeGeo, skyStripeMat);
        stripe.position.set(side * (carW / 2 + 0.015), 1.02, 0);
        car.add(stripe);

        // Locomotive side louver vents
        const vent = new THREE.Mesh(
          getGeo('exoLocoVent', () => new THREE.BoxGeometry(0.04, 0.56, carLen * 0.45)),
          shared.hvacGrille
        );
        vent.position.set(side * (carW / 2 + 0.012), 1.82, -carLen * 0.14);
        car.add(vent);

        // Cab side window
        const cabWin = new THREE.Mesh(
          getGeo('exoCabSideWin', () => new THREE.BoxGeometry(0.04, 0.46, 0.72)),
          shared.windshield
        );
        cabWin.position.set(side * (carW / 2 + 0.018), 1.88, carLen * 0.34);
        car.add(cabWin);
      }

      // Locomotive roof radiator housing + dual-mode Pantograph
      const roofRad = new THREE.Mesh(
        getGeo('exoLocoRoof', () => new THREE.BoxGeometry(carW * 0.78, 0.24, carLen * 0.64)),
        roofMat
      );
      roofRad.position.set(0, locoH + 0.4, -carLen * 0.1);
      car.add(roofRad);
      addPantograph(car, locoH + 0.46, -carLen * 0.26, shared);

      // Sloped ALP-45DP cab nose
      const noseGroup = new THREE.Group();
      noseGroup.position.set(0, 0.34, carLen / 2 - 0.02);

      const noseMesh = new THREE.Mesh(locoNoseGeo, locoBodyMat);
      noseGroup.add(noseMesh);

      // Front sky-blue chevron band
      const noseStripe = new THREE.Mesh(
        getGeo('exoNoseStripe', () => new THREE.BoxGeometry(carW * 0.94, 0.28, 0.16)),
        skyStripeMat
      );
      noseStripe.position.set(0, 0.64, locoNoseLen * 0.9);
      noseGroup.add(noseStripe);

      // Split recessed cab windshield
      const ws = new THREE.Mesh(
        getGeo('exoWindshield', () => new THREE.BoxGeometry(carW * 0.82, 0.62, 0.2)),
        shared.windshield
      );
      ws.position.set(0, 1.62, locoNoseLen * 0.68);
      ws.rotation.x = -0.42;
      noseGroup.add(ws);

      // Pilot / snowplow cowcatcher
      const pilot = new THREE.Mesh(
        getGeo('exoPilot', () => new THREE.BoxGeometry(carW * 0.92, 0.26, 0.3)),
        shared.darkMetal
      );
      pilot.position.set(0, 0.08, locoNoseLen * 0.9);
      noseGroup.add(pilot);

      // Classic North American triangle headlights (top + 2 ditch lights)
      const topHl = new THREE.Mesh(
        getGeo('exoTopHl', () => new THREE.BoxGeometry(0.32, 0.16, 0.08)),
        shared.headlight
      );
      topHl.position.set(0, 2.04, locoNoseLen * 0.56);
      noseGroup.add(topHl);

      const ditchGeo = getGeo('exoDitchHl', () => new THREE.BoxGeometry(0.22, 0.15, 0.08));
      for (const lx of [-carW * 0.32, carW * 0.32]) {
        const dl = new THREE.Mesh(ditchGeo, shared.headlight);
        dl.position.set(lx, 0.44, locoNoseLen * 0.94);
        noseGroup.add(dl);
      }

      const cone = createHeadlightCone(8.2, 1.55, 0xfff5d1, 0.14);
      cone.position.set(0, 0.8, locoNoseLen * 0.95);
      noseGroup.add(cone);

      car.add(noseGroup);
    } else {
      // MultiLevel Bi-Level Commuter Coach
      const body = new THREE.Mesh(coachBodyGeo, coachBodyMat);
      body.position.y = coachH / 2 + 0.3;
      car.add(body);

      // Beveled upper deck roof crown
      const upperRoof = new THREE.Mesh(coachUpperGeo, roofMat);
      upperRoof.position.y = coachH + 0.38;
      car.add(upperRoof);

      // #0ea5e9 sky-blue stripe
      for (const side of [-1, 1]) {
        const stripe = new THREE.Mesh(stripeGeo, skyStripeMat);
        stripe.position.set(side * (carW / 2 + 0.015), 0.72, 0);
        car.add(stripe);
      }

      // Two rows of warm lit individual windows (lower deck + upper deck)
      addIndividualWindows(car, carW, carLen, 1.28, 0.36, 5, winMat, shared, -0.38, 0.38);
      addIndividualWindows(car, carW, carLen, 2.08, 0.38, 6, winMat, shared, -0.42, 0.42);

      // Roof HVAC pods
      addRoofHvac(car, coachH + 0.48, carW, carLen, shared, 2);

      // Rear cab car red marker taillights (-Z)
      if (isRear) {
        const rearMask = new THREE.Mesh(
          getGeo('exoRearMask', () => new THREE.BoxGeometry(carW * 0.88, coachH * 0.78, 0.08)),
          shared.darkMetal
        );
        rearMask.position.set(0, coachH * 0.54 + 0.3, -carLen / 2 - 0.02);
        car.add(rearMask);

        const tlGeo = getGeo('exoTl', () => new THREE.BoxGeometry(0.24, 0.16, 0.08));
        for (const lx of [-carW * 0.32, carW * 0.32]) {
          const tl = new THREE.Mesh(tlGeo, shared.taillight);
          tl.position.set(lx, 1.05, -carLen / 2 - 0.05);
          car.add(tl);
        }
      }
    }

    addBogies(car, carLen, carW, shared, false);
    group.add(car);

    if (i < numCars - 1) {
      addArticulatedGangway(group, zOff + carLen / 2 + gap / 2, carW * 0.62, coachH * 0.78, gap, shared);
    }
  }

  return totalLen + locoNoseLen;
}

function buildVIATrain(group, numCars, shared) {
  const carLen = 4.9;
  const gap = 0.22;
  const carW = 1.96;
  const carH = 2.08;
  const totalLen = numCars * carLen + (numCars - 1) * gap;

  const silverBodyMat = getMat('viaSilver', () =>
    new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.22, metalness: 0.72 })
  );
  const charcoalMat = getMat('viaCharcoal', () =>
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.38, metalness: 0.55 })
  );
  const yellowMat = getMat('viaYellow', () =>
    new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xca8a04,
      emissiveIntensity: 0.35,
      roughness: 0.28,
      metalness: 0.22,
    })
  );
  const winMat = getMat('viaWin', () => new THREE.MeshBasicMaterial({ color: 0xffe6a3 }));

  const bodyGeo = getGeo('viaBodyGeo', () => new THREE.BoxGeometry(carW, carH, carLen));
  const roofGeo = getGeo('viaRoofGeo', () => new THREE.BoxGeometry(carW * 0.88, 0.22, carLen * 0.97));
  const stripeGeo = getGeo('viaStripeGeo', () => new THREE.BoxGeometry(0.05, 0.28, carLen * 0.99));
  const skirtGeo = getGeo('viaSkirtGeo', () => new THREE.BoxGeometry(carW * 0.96, 0.32, carLen * 0.99));

  // Siemens Venture / Charger sleek aerodynamic nose
  const noseLen = 1.15;
  const noseGeo = createSlopedNoseGeo('viaNose', carW - 0.06, carH - 0.06, noseLen, [
    { type: 'l', x: 0.92, y: 0.0 },
    { type: 'q', cx: 1.06, cy: 0.18, x: 0.96, y: 0.38 },
    { type: 'q', cx: 0.72, cy: 0.78, x: 0.24, y: 0.98 },
    { type: 'l', x: 0.0, y: 1.0 },
  ]);

  for (let i = 0; i < numCars; i++) {
    const zOff = -totalLen / 2 + carLen / 2 + i * (carLen + gap);
    const car = new THREE.Group();
    car.position.z = zOff;

    const isFront = i === numCars - 1;
    const isRear = i === 0;

    // Lead Siemens Charger loco is dark charcoal/silver; Venture coaches are brushed silver
    const body = new THREE.Mesh(bodyGeo, isFront ? charcoalMat : silverBodyMat);
    body.position.y = carH / 2 + 0.3;
    car.add(body);

    const skirt = new THREE.Mesh(skirtGeo, charcoalMat);
    skirt.position.y = 0.42;
    car.add(skirt);

    const roof = new THREE.Mesh(roofGeo, charcoalMat);
    roof.position.y = carH + 0.38;
    car.add(roof);

    // Bright #facc15 yellow VIA Rail livery stripe
    for (const side of [-1, 1]) {
      const stripe = new THREE.Mesh(stripeGeo, yellowMat);
      stripe.position.set(side * (carW / 2 + 0.015), 0.84, 0);
      car.add(stripe);
    }

    if (isFront) {
      // Charger locomotive side cooling vents + cab side window
      for (const side of [-1, 1]) {
        const vent = new THREE.Mesh(
          getGeo('viaLocoVent', () => new THREE.BoxGeometry(0.04, 0.52, carLen * 0.56)),
          shared.hvacGrille
        );
        vent.position.set(side * (carW / 2 + 0.014), 1.66, -carLen * 0.12);
        car.add(vent);

        const cabWin = new THREE.Mesh(
          getGeo('viaCabWin', () => new THREE.BoxGeometry(0.04, 0.44, 0.78)),
          shared.windshield
        );
        cabWin.position.set(side * (carW / 2 + 0.018), 1.68, carLen * 0.34);
        car.add(cabWin);
      }
      addRoofHvac(car, carH + 0.44, carW, carLen, shared, 1);
    } else {
      // Venture coach individual warm lit windows
      addIndividualWindows(car, carW, carLen, 1.56, 0.54, 6, winMat, shared, -0.43, 0.43);
      addRoofHvac(car, carH + 0.44, carW, carLen, shared, 2);
    }

    addBogies(car, carLen, carW, shared, false);

    // Sleek aerodynamic nose on both front (+Z) and rear (-Z) cab car
    if (isFront || isRear) {
      const dir = isFront ? 1 : -1;
      const noseGroup = new THREE.Group();
      noseGroup.position.set(0, 0.34, dir * (carLen / 2 - 0.02));
      if (!isFront) noseGroup.rotation.y = Math.PI;

      // Iconic bright #facc15 yellow front fascia!
      const noseMesh = new THREE.Mesh(noseGeo, yellowMat);
      noseGroup.add(noseMesh);

      // Charcoal crown cap over the nose top
      const crown = new THREE.Mesh(
        getGeo('viaNoseCrown', () => new THREE.BoxGeometry(carW * 0.78, 0.16, noseLen * 0.46)),
        charcoalMat
      );
      crown.position.set(0, carH - 0.18, noseLen * 0.2);
      crown.rotation.x = 0.24;
      noseGroup.add(crown);

      // Swept glossy dark windshield
      const ws = new THREE.Mesh(
        getGeo('viaWindshield', () => new THREE.BoxGeometry(carW * 0.84, 0.78, 0.22)),
        shared.windshield
      );
      ws.position.set(0, 1.32, noseLen * 0.52);
      ws.rotation.x = -0.58;
      noseGroup.add(ws);

      // LED headlamps or tail lamps
      const lampGeo = getGeo('viaLamp', () => new THREE.BoxGeometry(0.3, 0.13, 0.08));
      const lampMat = isFront ? shared.headlight : shared.taillight;
      for (const lx of [-carW * 0.3, carW * 0.3]) {
        const lamp = new THREE.Mesh(lampGeo, lampMat);
        lamp.position.set(lx, 0.58, noseLen * 0.92);
        noseGroup.add(lamp);
      }

      if (isFront) {
        const cone = createHeadlightCone(8.5, 1.5, 0xfff8db, 0.14);
        cone.position.set(0, 0.58, noseLen * 0.94);
        noseGroup.add(cone);
      }

      car.add(noseGroup);
    }

    group.add(car);

    if (i < numCars - 1) {
      addArticulatedGangway(group, zOff + carLen / 2 + gap / 2, carW * 0.68, carH * 0.84, gap, shared);
    }
  }

  return totalLen + noseLen * 2;
}

function buildSTMAzurTrain(group, numCars, isGreenLine, shared) {
  const carLen = 3.9;
  const gap = 0.24;
  const carW = 1.72;
  const carH = 2.0;
  const totalLen = numCars * carLen + (numCars - 1) * gap;

  const bodyMat = getMat('stmBody', () =>
    new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.24, metalness: 0.45 })
  );
  const roofMat = getMat('stmRoof', () =>
    new THREE.MeshStandardMaterial({ color: 0x263142, roughness: 0.48, metalness: 0.38 })
  );
  const blueStripeMat = getMat('stmBlueStripe', () =>
    new THREE.MeshStandardMaterial({
      color: 0x0284c7,
      emissive: 0x0369a1,
      emissiveIntensity: 0.35,
      roughness: 0.28,
      metalness: 0.25,
    })
  );
  const winMat = getMat('stmWin', () => new THREE.MeshBasicMaterial({ color: 0xfff0c4 }));
  const cyanBrowMat = getMat('stmCyanBrow', () => new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
  const routeLedMat = isGreenLine
    ? getMat('stmRouteGreen', () => new THREE.MeshBasicMaterial({ color: 0x10b981 }))
    : getMat('stmRouteOrange', () => new THREE.MeshBasicMaterial({ color: 0xf97316 }));

  const bodyGeo = getGeo('stmBodyGeo', () => new THREE.BoxGeometry(carW, carH, carLen));
  const roofGeo = getGeo('stmRoofGeo', () => new THREE.BoxGeometry(carW * 0.88, 0.18, carLen * 0.96));
  const stripeGeo = getGeo('stmStripeGeo', () => new THREE.BoxGeometry(0.05, 0.32, carLen * 0.99));

  // Aerodynamic rounded-sloped AZUR MPM-10 front cab
  const noseLen = 0.72;
  const noseGeo = createSlopedNoseGeo('stmNose', carW - 0.06, carH - 0.06, noseLen, [
    { type: 'l', x: 0.88, y: 0.0 },
    { type: 'q', cx: 1.04, cy: 0.28, x: 0.94, y: 0.56 },
    { type: 'q', cx: 0.82, cy: 0.88, x: 0.32, y: 0.98 },
    { type: 'l', x: 0.0, y: 1.0 },
  ]);

  for (let i = 0; i < numCars; i++) {
    const zOff = -totalLen / 2 + carLen / 2 + i * (carLen + gap);
    const car = new THREE.Group();
    car.position.z = zOff;

    const body = new THREE.Mesh(bodyGeo, bodyMat);
    body.position.y = carH / 2 + 0.28;
    car.add(body);

    const roof = new THREE.Mesh(roofGeo, roofMat);
    roof.position.y = carH + 0.34;
    car.add(roof);

    // #0284c7 STM blue lower livery stripe
    for (const side of [-1, 1]) {
      const stripe = new THREE.Mesh(stripeGeo, blueStripeMat);
      stripe.position.set(side * (carW / 2 + 0.015), 0.76, 0);
      car.add(stripe);
    }

    // Individual warm lit windows along both sides
    addIndividualWindows(car, carW, carLen, 1.5, 0.56, 4, winMat, shared, -0.43, 0.43);

    // Subtle low-profile ventilation pods & rubber-tire metro bogies
    addRoofHvac(car, carH + 0.4, carW, carLen, shared, 1);
    addBogies(car, carLen, carW, shared, true);

    const isFront = i === numCars - 1;
    const isRear = i === 0;
    if (isFront || isRear) {
      const dir = isFront ? 1 : -1;
      const noseGroup = new THREE.Group();
      noseGroup.position.set(0, 0.32, dir * (carLen / 2 - 0.02));
      if (!isFront) noseGroup.rotation.y = Math.PI;

      const noseMesh = new THREE.Mesh(noseGeo, bodyMat);
      noseGroup.add(noseMesh);

      // Charcoal front cab mask & wraparound windshield
      const mask = new THREE.Mesh(
        getGeo('stmFrontMask', () => new THREE.BoxGeometry(carW * 0.84, 1.1, 0.2)),
        shared.windshield
      );
      mask.position.set(0, 1.18, noseLen * 0.68);
      mask.rotation.x = -0.26;
      noseGroup.add(mask);

      // Signature glowing cyan LED brow strip across the AZUR cab top!
      const brow = new THREE.Mesh(
        getGeo('stmCyanBrowGeo', () => new THREE.BoxGeometry(carW * 0.82, 0.085, 0.08)),
        cyanBrowMat
      );
      brow.position.set(0, 1.72, noseLen * 0.56);
      brow.rotation.x = -0.26;
      noseGroup.add(brow);

      // Route destination LED (#10b981 Green Line or #f97316 Orange Line)
      const routeLed = new THREE.Mesh(
        getGeo('stmRouteLedGeo', () => new THREE.BoxGeometry(carW * 0.44, 0.13, 0.06)),
        routeLedMat
      );
      routeLed.position.set(0, 1.52, noseLen * 0.64);
      routeLed.rotation.x = -0.26;
      noseGroup.add(routeLed);

      // Lower STM blue bumper stripe on front
      const noseBlue = new THREE.Mesh(
        getGeo('stmNoseBlue', () => new THREE.BoxGeometry(carW * 0.88, 0.2, 0.14)),
        blueStripeMat
      );
      noseBlue.position.set(0, 0.42, noseLen * 0.88);
      noseGroup.add(noseBlue);

      // Dual headlights / taillights
      const lampGeo = getGeo('stmLamp', () => new THREE.BoxGeometry(0.24, 0.13, 0.08));
      const lampMat = isFront ? shared.headlight : shared.taillight;
      for (const lx of [-carW * 0.28, carW * 0.28]) {
        const lamp = new THREE.Mesh(lampGeo, lampMat);
        lamp.position.set(lx, 0.68, noseLen * 0.88);
        noseGroup.add(lamp);
      }

      if (isFront) {
        const cone = createHeadlightCone(7.0, 1.32, 0xe0f7ff, 0.14);
        cone.position.set(0, 0.68, noseLen * 0.9);
        noseGroup.add(cone);
      }

      car.add(noseGroup);
    }

    group.add(car);

    // Wide articulated boa gangways between AZUR cars
    if (i < numCars - 1) {
      addArticulatedGangway(group, zOff + carLen / 2 + gap / 2, carW * 0.82, carH * 0.88, gap, shared);
    }
  }

  return totalLen + noseLen * 2;
}

// ============================================================================
// PUBLIC EXPORT 1: REALISTIC PBR MONTREAL TRAIN FACTORY
// ============================================================================
/**
 * Builds a realistic PBR 3D Montreal transit consist oriented with +Z forward.
 * Includes a hidden child mesh named 'selectionHalo' for selection highlighting.
 *
 * @param {'REM'|'EXO'|'VIA'|'STM'} network
 * @param {number} [numCars=4]
 * @param {boolean} [isGreenLine=false] Used for STM AZUR Ligne 1 Verte vs Ligne 2 Orange LED
 * @returns {THREE.Group}
 */
export function createRealisticTrain(network, numCars = 4, isGreenLine = false) {
  const group = new THREE.Group();
  const shared = getSharedMaterials();

  let fullSpan;
  if (network === 'REM') {
    fullSpan = buildREMTrain(group, numCars, shared);
  } else if (network === 'EXO') {
    fullSpan = buildEXOTrain(group, numCars, shared);
  } else if (network === 'VIA') {
    fullSpan = buildVIATrain(group, numCars, shared);
  } else {
    fullSpan = buildSTMAzurTrain(group, numCars, isGreenLine, shared);
  }

  // Hidden selection halo child (matched by name 'selectionHalo' in app.js)
  const haloRadius = fullSpan * 0.51;
  const halo = new THREE.Mesh(
    getGeo(`halo:${haloRadius.toFixed(1)}`, () => new THREE.RingGeometry(haloRadius, haloRadius + 0.72, 36)),
    getMat('selectionHaloMat', () =>
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.9,
      })
    )
  );
  halo.rotation.x = -Math.PI / 2;
  halo.position.y = 0.15;
  halo.visible = false;
  halo.name = 'selectionHalo';
  group.add(halo);

  return group;
}

// ============================================================================
// PUBLIC EXPORT 2: AUTHENTIC MONTREAL TRANSIT WEB AUDIO SOUNDSCAPE
// ============================================================================
/**
 * Creates a Web Audio API soundscape for Gare Centrale & Montreal Metro:
 * - Authentic warm harmonic 3-note STM AZUR chime (F#4 - A#4 - C#5) with tiled-station reverb tail
 * - Crisp futuristic 2-tone REM chime
 * - Warm classic Gare Centrale rail concourse chime for EXO / VIA
 * - Very gentle low-volume underground station ambience hum when enabled
 */
export function createSoundscape() {
  let ctx = null;
  let enabled = false;
  let masterGain = null;
  let reverbNode = null;
  let reverbWetGain = null;
  let ambienceGain = null;
  let ambienceStarted = false;
  let lastChimeTime = 0;

  function buildImpulseResponse(audioCtx, duration = 0.95, decay = 2.8) {
    const rate = audioCtx.sampleRate;
    const length = Math.floor(rate * duration);
    const impulse = audioCtx.createBuffer(2, length, rate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      let prev = 0;
      for (let i = 0; i < length; i++) {
        const t = i / length;
        const env = Math.pow(1 - t, decay);
        // Slightly low-passed noise for warm concrete/tiled underground station tail
        const white = Math.random() * 2 - 1;
        prev = prev * 0.65 + white * 0.35;
        data[i] = prev * env * 0.55;
      }
    }
    return impulse;
  }

  function ensureContext() {
    if (!ctx) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return null;
      ctx = new AudioContextClass();

      masterGain = ctx.createGain();
      masterGain.gain.value = enabled ? 1.0 : 0.0;
      masterGain.connect(ctx.destination);

      // Subtle station reverb bus
      reverbNode = ctx.createConvolver();
      reverbNode.buffer = buildImpulseResponse(ctx, 0.95, 2.7);
      reverbWetGain = ctx.createGain();
      reverbWetGain.gain.value = 0.34;
      reverbNode.connect(reverbWetGain);
      reverbWetGain.connect(masterGain);

      // Gentle underground station ambience hum (created muted until enabled)
      ambienceGain = ctx.createGain();
      ambienceGain.gain.value = 0.0001;
      ambienceGain.connect(masterGain);
    }

    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function startAmbience() {
    if (ambienceStarted || !ctx || !ambienceGain) return;
    ambienceStarted = true;

    try {
      // 1. Soft low-passed air/ventilation rumble
      const bufSize = ctx.sampleRate * 3;
      const noiseBuf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
      const out = noiseBuf.getChannelData(0);
      let b0 = 0;
      for (let i = 0; i < bufSize; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.985 * b0 + 0.015 * white;
        out[i] = b0 * 2.2;
      }
      const noiseSrc = ctx.createBufferSource();
      noiseSrc.buffer = noiseBuf;
      noiseSrc.loop = true;

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 165;

      const noiseLevel = ctx.createGain();
      noiseLevel.gain.value = 0.022;

      noiseSrc.connect(lp);
      lp.connect(noiseLevel);
      noiseLevel.connect(ambienceGain);
      noiseSrc.start();

      // 2. Subtle underground electrical/transformer hum (60 Hz + 120 Hz)
      const hum1 = ctx.createOscillator();
      hum1.type = 'sine';
      hum1.frequency.value = 60;
      const hum1Gain = ctx.createGain();
      hum1Gain.gain.value = 0.0065;
      hum1.connect(hum1Gain);
      hum1Gain.connect(ambienceGain);
      hum1.start();

      const hum2 = ctx.createOscillator();
      hum2.type = 'sine';
      hum2.frequency.value = 120;
      const hum2Gain = ctx.createGain();
      hum2Gain.gain.value = 0.003;
      hum2.connect(hum2Gain);
      hum2Gain.connect(ambienceGain);
      hum2.start();
    } catch {
      // Ignore Web Audio edge cases
    }
  }

  function scheduleHarmonicNote(freq, startOffset, dur, {
    type = 'triangle',
    vol = 0.055,
    overtoneRatio = 2.0,
    overtoneVol = 0.016,
    attack = 0.018,
    reverbSend = 0.45,
  } = {}) {
    if (!ctx || !masterGain) return;
    const now = ctx.currentTime + startOffset;

    const noteGain = ctx.createGain();
    noteGain.gain.setValueAtTime(0.0001, now);
    noteGain.gain.linearRampToValueAtTime(vol, now + attack);
    noteGain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    const osc1 = ctx.createOscillator();
    osc1.type = type;
    osc1.frequency.setValueAtTime(freq, now);
    osc1.connect(noteGain);

    // Warm harmonic overtone
    const osc2 = ctx.createOscillator();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(freq * overtoneRatio, now);
    const ovGain = ctx.createGain();
    ovGain.gain.setValueAtTime(0.0001, now);
    ovGain.gain.linearRampToValueAtTime(overtoneVol, now + attack);
    ovGain.gain.exponentialRampToValueAtTime(0.0001, now + dur * 0.72);
    osc2.connect(ovGain);
    ovGain.connect(noteGain);

    // Dry + Wet (station reverb) routing
    noteGain.connect(masterGain);
    if (reverbNode && reverbSend > 0) {
      const send = ctx.createGain();
      send.gain.value = reverbSend;
      noteGain.connect(send);
      send.connect(reverbNode);
    }

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + dur + 0.06);
    osc2.stop(now + dur + 0.06);
  }

  function unlock() {
    try {
      const audioCtx = ensureContext();
      if (audioCtx && audioCtx.state === 'suspended') {
        audioCtx.resume().catch(() => {});
      }
    } catch {
      // Ignore autoplay blocks
    }
  }

  function setEnabled(flag) {
    enabled = Boolean(flag);
    try {
      const audioCtx = ensureContext();
      if (!audioCtx || !masterGain || !ambienceGain) return;
      const now = audioCtx.currentTime;
      if (enabled) {
        startAmbience();
        masterGain.gain.cancelScheduledValues(now);
        masterGain.gain.setValueAtTime(masterGain.gain.value, now);
        masterGain.gain.linearRampToValueAtTime(1.0, now + 0.12);

        ambienceGain.gain.cancelScheduledValues(now);
        ambienceGain.gain.setValueAtTime(Math.max(0.0001, ambienceGain.gain.value), now);
        ambienceGain.gain.linearRampToValueAtTime(0.85, now + 0.6);
      } else {
        ambienceGain.gain.cancelScheduledValues(now);
        ambienceGain.gain.setValueAtTime(ambienceGain.gain.value, now);
        ambienceGain.gain.linearRampToValueAtTime(0.0001, now + 0.2);

        masterGain.gain.cancelScheduledValues(now);
        masterGain.gain.setValueAtTime(masterGain.gain.value, now);
        masterGain.gain.linearRampToValueAtTime(0.0, now + 0.15);
      }
    } catch {
      // Ignore audio restrictions
    }
  }

  function playDepartureChime(network, isGreenLine = false) {
    if (!enabled) return;
    try {
      const audioCtx = ensureContext();
      if (!audioCtx) return;

      const nowMs = performance.now();
      if (nowMs - lastChimeTime < 320) return;
      lastChimeTime = nowMs;

      if (network === 'STM') {
        // Authentic Montreal Metro AZUR 3-note door-closing chime: F#4 - A#4 - C#5
        const shimmer = isGreenLine ? 0.019 : 0.015;
        scheduleHarmonicNote(369.99, 0.0, 0.28, {
          type: 'triangle',
          vol: 0.056,
          overtoneRatio: 2.0,
          overtoneVol: shimmer,
          reverbSend: 0.58,
        });
        scheduleHarmonicNote(466.16, 0.21, 0.28, {
          type: 'triangle',
          vol: 0.058,
          overtoneRatio: 2.0,
          overtoneVol: shimmer,
          reverbSend: 0.58,
        });
        scheduleHarmonicNote(554.37, 0.42, 0.56, {
          type: 'triangle',
          vol: 0.068,
          overtoneRatio: 2.0,
          overtoneVol: shimmer * 1.2,
          reverbSend: 0.65,
        });
      } else if (network === 'REM') {
        // Crisp futuristic REM 2-tone departure chime (D5 -> A5)
        scheduleHarmonicNote(587.33, 0.0, 0.3, {
          type: 'sine',
          vol: 0.044,
          overtoneRatio: 3.0,
          overtoneVol: 0.012,
          attack: 0.01,
          reverbSend: 0.42,
        });
        scheduleHarmonicNote(880.0, 0.17, 0.48, {
          type: 'sine',
          vol: 0.05,
          overtoneRatio: 2.0,
          overtoneVol: 0.014,
          attack: 0.01,
          reverbSend: 0.48,
        });
      } else {
        // Warm classic Gare Centrale concourse chime for EXO / VIA (C5 -> E5 -> G5)
        scheduleHarmonicNote(523.25, 0.0, 0.34, {
          type: 'sine',
          vol: 0.045,
          overtoneRatio: 2.0,
          overtoneVol: 0.014,
          attack: 0.022,
          reverbSend: 0.55,
        });
        scheduleHarmonicNote(659.25, 0.24, 0.36, {
          type: 'sine',
          vol: 0.046,
          overtoneRatio: 2.0,
          overtoneVol: 0.014,
          attack: 0.022,
          reverbSend: 0.55,
        });
        scheduleHarmonicNote(783.99, 0.48, 0.62, {
          type: 'sine',
          vol: 0.05,
          overtoneRatio: 2.0,
          overtoneVol: 0.016,
          attack: 0.022,
          reverbSend: 0.62,
        });
      }
    } catch {
      // Ignore audio errors
    }
  }

  return {
    unlock,
    setEnabled,
    playDepartureChime,
  };
}
