import * as THREE from 'three';

const MTL_GRID_YAW = (51.5 * Math.PI) / 180;

/**
 * Generates a soft radial glow CanvasTexture for streetlamp pools & aviation halos.
 */
function createRadialGlowTexture(innerRgba, midRgba, outerRgba = 'rgba(0,0,0,0)') {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const half = size / 2;
  const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0.0, innerRgba);
  grad.addColorStop(0.38, midRgba);
  grad.addColorStop(1.0, outerRgba);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * 1. Atmospheric Gradient Sky Dome (Night/Twilight with faint stars <-> Crisp Montreal Daylight)
 */
function createSkyDome(scene) {
  const skyUniforms = {
    uDayMix: { value: 0.0 },
    uTime: { value: 0.0 },
  };

  const skyMat = new THREE.ShaderMaterial({
    uniforms: skyUniforms,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: /* glsl */ `
      varying vec3 vWorldDir;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uDayMix;
      uniform float uTime;
      varying vec3 vWorldDir;

      float hash21(vec2 p) {
        p = fract(p * vec2(234.34, 435.345));
        p += dot(p, p + 34.23);
        return fract(p.x * p.y);
      }

      void main() {
        vec3 dir = normalize(vWorldDir);
        float h = clamp(dir.y, -0.35, 1.0);
        float up = clamp(dir.y, 0.0, 1.0);

        // --- Montreal Twilight / Dusk-Night Sky ---
        vec3 nightZenith   = vec3(0.016, 0.028, 0.072);
        vec3 nightMid      = vec3(0.055, 0.098, 0.195);
        vec3 nightHorizon  = vec3(0.145, 0.185, 0.295);
        vec3 nightWarmGlow = vec3(0.30, 0.21, 0.22);
        vec3 nightNadir    = vec3(0.022, 0.032, 0.058);

        vec3 nightCol = mix(nightHorizon, nightMid, smoothstep(0.0, 0.28, up));
        nightCol = mix(nightCol, nightZenith, smoothstep(0.22, 0.85, up));
        // Subtle urban Montreal dusk horizon glow
        float duskBand = exp(-abs(dir.y - 0.035) * 14.0);
        nightCol += nightWarmGlow * duskBand * 0.45;
        if (h < 0.0) {
          nightCol = mix(nightHorizon * 0.55, nightNadir, smoothstep(0.0, -0.28, h));
        }

        // Faint procedural twinkling stars in upper hemisphere at night
        if (dir.y > 0.10 && uDayMix < 0.95) {
          vec2 starUv = dir.xz / (dir.y + 0.35) * 52.0;
          vec2 cell = floor(starUv);
          vec2 f = fract(starUv) - 0.5;
          float rnd = hash21(cell);
          if (rnd > 0.968) {
            vec2 offset = vec2(hash21(cell + 13.7), hash21(cell + 71.3)) - 0.5;
            float d = length(f - offset * 0.55);
            float star = smoothstep(0.14, 0.0, d);
            float twinkle = 0.65 + 0.35 * sin(uTime * (1.8 + rnd * 3.5) + rnd * 40.0);
            float elevFade = smoothstep(0.10, 0.34, dir.y);
            vec3 starTint = mix(vec3(0.82, 0.90, 1.0), vec3(1.0, 0.93, 0.82), fract(rnd * 17.3));
            nightCol += starTint * star * twinkle * elevFade * 0.68 * (1.0 - uDayMix);
          }
        }

        // --- Crisp Montreal Daylight Sky ---
        vec3 dayZenith  = vec3(0.16, 0.42, 0.74);
        vec3 dayMid     = vec3(0.42, 0.66, 0.89);
        vec3 dayHorizon = vec3(0.81, 0.90, 0.97);
        vec3 dayNadir   = vec3(0.64, 0.78, 0.90);

        vec3 dayCol = mix(dayHorizon, dayMid, smoothstep(0.0, 0.26, up));
        dayCol = mix(dayCol, dayZenith, smoothstep(0.20, 0.82, up));
        // Subtle sunlit atmospheric scatter toward key light direction
        vec3 sunDir = normalize(vec3(0.54, 0.73, 0.42));
        float sunAmt = max(dot(dir, sunDir), 0.0);
        dayCol += vec3(1.0, 0.96, 0.86) * pow(sunAmt, 14.0) * 0.22;
        if (h < 0.0) {
          dayCol = mix(dayHorizon, dayNadir, smoothstep(0.0, -0.25, h));
        }

        vec3 finalCol = mix(nightCol, dayCol, uDayMix);
        gl_FragColor = vec4(finalCol, 1.0);
      }
    `,
  });

  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(450, 32, 20), skyMat);
  skyDome.renderOrder = -100;
  skyDome.frustumCulled = false;
  scene.add(skyDome);

  return { skyDome, skyUniforms };
}

/**
 * 2. Aviation Warning Beacons & Rooftop Mechanical Penthouses on Montreal's Tallest Towers
 */
function createSkyscraperDetails(surfaceGroup, latLonToWorld, redHaloTex) {
  // Exact GPS coordinates & OSM-matched roof heights (1 unit = 4 meters)
  const TOWERS = [
    {
      name: 'Place Ville Marie',
      lat: 45.5015, lon: -73.5684,
      roofY: 47.2,
      penthouse: { w: 4.4, h: 1.4, d: 4.4 },
      beacons: [
        { dx: 0.0, dz: 0.0, y: 50.3, mastBaseY: 48.6, phase: 0.0 },
        { dx: 3.2, dz: -2.4, y: 48.4, mastBaseY: 47.2, phase: 1.1 },
        { dx: -3.2, dz: 2.4, y: 48.4, mastBaseY: 47.2, phase: 1.1 },
      ],
    },
    {
      name: '1000 DLG',
      lat: 45.49824, lon: -73.56627,
      roofY: 51.2,
      penthouse: { w: 5.2, h: 1.6, d: 5.2 },
      beacons: [
        { dx: 0.0, dz: 0.0, y: 60.5, mastBaseY: 59.8, phase: 0.6 },
        { dx: 2.4, dz: 2.4, y: 52.8, mastBaseY: 51.2, phase: 2.2 },
      ],
    },
    {
      name: '1250 René-Lévesque',
      lat: 45.4971, lon: -73.5704,
      roofY: 49.9,
      penthouse: { w: 4.8, h: 1.5, d: 4.0 },
      beacons: [
        { dx: 0.0, dz: 0.0, y: 60.1, mastBaseY: 59.2, phase: 1.4 },
        { dx: -2.2, dz: 1.8, y: 51.8, mastBaseY: 49.9, phase: 2.9 },
      ],
    },
    {
      name: 'Tour de la Bourse',
      lat: 45.50061, lon: -73.56175,
      roofY: 47.6,
      penthouse: { w: 5.4, h: 1.8, d: 5.4 },
      beacons: [
        { dx: -1.4, dz: -1.2, y: 52.0, mastBaseY: 49.4, phase: 2.1 },
        { dx: 1.4, dz: 1.2, y: 51.4, mastBaseY: 49.4, phase: 2.1 },
      ],
    },
    {
      name: 'Tour Deloitte',
      lat: 45.4967, lon: -73.5681,
      roofY: 33.9,
      penthouse: { w: 4.2, h: 1.5, d: 3.4 },
      beacons: [
        { dx: 0.0, dz: 0.0, y: 37.3, mastBaseY: 35.4, phase: 3.0 },
      ],
    },
    {
      name: 'Tour des Canadiens',
      lat: 45.4956, lon: -73.5682,
      roofY: 42.1,
      penthouse: { w: 4.0, h: 1.6, d: 3.6 },
      beacons: [
        { dx: 0.0, dz: 0.0, y: 45.6, mastBaseY: 43.7, phase: 3.8 },
      ],
    },
    {
      name: '1050 Beaver Hall',
      lat: 45.5023, lon: -73.5645,
      roofY: 24.8,
      penthouse: { w: 4.6, h: 1.8, d: 3.8 },
      beacons: [
        { dx: 0.0, dz: 0.0, y: 28.6, mastBaseY: 26.6, phase: 4.5 },
      ],
    },
  ];

  const dummy = new THREE.Object3D();

  // Instanced mechanical penthouses
  const penthouseMat = new THREE.MeshStandardMaterial({
    color: 0x2a3342,
    roughness: 0.72,
    metalness: 0.35,
  });
  const penthouseMesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1, 1, 1),
    penthouseMat,
    TOWERS.length
  );

  // Instanced HVAC chillers / rooftop equipment boxes (2 per tower)
  const hvacMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    roughness: 0.58,
    metalness: 0.5,
  });
  const hvacMesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1, 1, 1),
    hvacMat,
    TOWERS.length * 2
  );

  const beaconSpecs = [];
  TOWERS.forEach((t, idx) => {
    const p = latLonToWorld(t.lat, t.lon);
    dummy.position.set(p.x, t.roofY + t.penthouse.h * 0.5, p.z);
    dummy.rotation.set(0, MTL_GRID_YAW, 0);
    dummy.scale.set(t.penthouse.w, t.penthouse.h, t.penthouse.d);
    dummy.updateMatrix();
    penthouseMesh.setMatrixAt(idx, dummy.matrix);

    // Pair of rooftop HVAC louver units adjacent to penthouse
    for (let j = 0; j < 2; j++) {
      const side = j === 0 ? -1 : 1;
      const ox = Math.cos(MTL_GRID_YAW) * side * (t.penthouse.w * 0.32);
      const oz = -Math.sin(MTL_GRID_YAW) * side * (t.penthouse.w * 0.32);
      dummy.position.set(p.x + ox, t.roofY + t.penthouse.h + 0.42, p.z + oz);
      dummy.rotation.set(0, MTL_GRID_YAW, 0);
      dummy.scale.set(1.25, 0.82, 1.05);
      dummy.updateMatrix();
      hvacMesh.setMatrixAt(idx * 2 + j, dummy.matrix);
    }

    t.beacons.forEach((b) => {
      beaconSpecs.push({
        x: p.x + b.dx,
        z: p.z + b.dz,
        y: b.y,
        mastBaseY: b.mastBaseY,
        phase: b.phase,
      });
    });
  });

  penthouseMesh.instanceMatrix.needsUpdate = true;
  hvacMesh.instanceMatrix.needsUpdate = true;
  surfaceGroup.add(penthouseMesh, hvacMesh);

  // Instanced antenna masts
  const mastMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    roughness: 0.4,
    metalness: 0.78,
  });
  const mastMesh = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.06, 0.14, 1.0, 6),
    mastMat,
    beaconSpecs.length
  );

  // Instanced blinking red aviation bulbs
  const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const bulbMesh = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.28, 10, 8),
    bulbMat,
    beaconSpecs.length
  );

  // Instanced additive red halo globes around each beacon
  const haloMat = new THREE.MeshBasicMaterial({
    map: redHaloTex,
    color: 0xff2a2a,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const haloMesh = new THREE.InstancedMesh(
    new THREE.SphereGeometry(1.15, 10, 8),
    haloMat,
    beaconSpecs.length
  );

  const initColor = new THREE.Color(0xff2222);
  beaconSpecs.forEach((b, i) => {
    const mastH = Math.max(0.5, b.y - b.mastBaseY);
    dummy.position.set(b.x, b.mastBaseY + mastH * 0.5, b.z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, mastH, 1);
    dummy.updateMatrix();
    mastMesh.setMatrixAt(i, dummy.matrix);

    dummy.position.set(b.x, b.y, b.z);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    bulbMesh.setMatrixAt(i, dummy.matrix);
    bulbMesh.setColorAt(i, initColor);

    haloMesh.setMatrixAt(i, dummy.matrix);
  });

  mastMesh.instanceMatrix.needsUpdate = true;
  bulbMesh.instanceMatrix.needsUpdate = true;
  if (bulbMesh.instanceColor) bulbMesh.instanceColor.needsUpdate = true;
  haloMesh.instanceMatrix.needsUpdate = true;
  surfaceGroup.add(mastMesh, bulbMesh, haloMesh);

  return { beaconSpecs, bulbMesh, haloMesh, haloMat };
}

/**
 * 3A. Warm Montreal Streetlamps along René-Lévesque, De La Gauchetière, McGill College & Sainte-Catherine
 */
function createStreetlamps(surfaceGroup, latLonToWorld, warmPoolTex) {
  const CORRIDORS = [
    // Boul. René-Lévesque Ouest (wide boulevard, lamps on both sides)
    { pts: [[45.4946, -73.5743], [45.4995, -73.5695], [45.5050, -73.5646]], spacing: 9.5, sideOffset: 2.35 },
    // Rue De La Gauchetière Ouest
    { pts: [[45.4958, -73.5698], [45.4988, -73.5670], [45.5015, -73.5645]], spacing: 9.0, sideOffset: 1.75 },
    // Avenue McGill College
    { pts: [[45.5037, -73.5746], [45.5023, -73.5718], [45.5005, -73.5682]], spacing: 8.5, sideOffset: 2.0 },
    // Rue Sainte-Catherine Ouest
    { pts: [[45.4972, -73.5756], [45.5017, -73.5712], [45.5056, -73.5674]], spacing: 9.0, sideOffset: 1.7 },
  ];

  const lamps = [];
  const pA = new THREE.Vector3();
  const pB = new THREE.Vector3();
  const segDir = new THREE.Vector3();
  const perp = new THREE.Vector3();

  CORRIDORS.forEach((corridor) => {
    const worldPts = corridor.pts.map(([lat, lon]) => {
      const w = latLonToWorld(lat, lon);
      return new THREE.Vector3(w.x, 0, w.z);
    });

    for (let s = 0; s < worldPts.length - 1; s++) {
      pA.copy(worldPts[s]);
      pB.copy(worldPts[s + 1]);
      segDir.subVectors(pB, pA);
      const len = segDir.length();
      if (len < 1) continue;
      segDir.normalize();
      perp.set(-segDir.z, 0, segDir.x);

      const count = Math.max(1, Math.floor(len / corridor.spacing));
      for (let i = 0; i <= count; i++) {
        const t = i / count;
        const cx = pA.x + (pB.x - pA.x) * t;
        const cz = pA.z + (pB.z - pA.z) * t;

        // Alternate / paired sidewalks
        [-1, 1].forEach((side) => {
          lamps.push({
            x: cx + perp.x * corridor.sideOffset * side,
            z: cz + perp.z * corridor.sideOffset * side,
          });
        });
      }
    }
  });

  const dummy = new THREE.Object3D();
  const poleH = 2.05;

  const poleMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.55,
    metalness: 0.65,
  });
  const poleMesh = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.055, 0.09, poleH, 5),
    poleMat,
    lamps.length
  );

  const headMat = new THREE.MeshBasicMaterial({
    color: 0xffd082,
  });
  const headMesh = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.18, 6, 6),
    headMat,
    lamps.length
  );

  const poolMat = new THREE.MeshBasicMaterial({
    map: warmPoolTex,
    color: 0xffb85c,
    transparent: true,
    opacity: 0.42,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const poolGeo = new THREE.PlaneGeometry(4.4, 4.4);
  poolGeo.rotateX(-Math.PI / 2);
  const poolMesh = new THREE.InstancedMesh(poolGeo, poolMat, lamps.length);

  lamps.forEach((l, i) => {
    dummy.position.set(l.x, 0.16 + poleH * 0.5, l.z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    poleMesh.setMatrixAt(i, dummy.matrix);

    dummy.position.set(l.x, 0.16 + poleH + 0.08, l.z);
    dummy.updateMatrix();
    headMesh.setMatrixAt(i, dummy.matrix);

    dummy.position.set(l.x, 0.22, l.z);
    dummy.updateMatrix();
    poolMesh.setMatrixAt(i, dummy.matrix);
  });

  poleMesh.instanceMatrix.needsUpdate = true;
  headMesh.instanceMatrix.needsUpdate = true;
  poolMesh.instanceMatrix.needsUpdate = true;
  surfaceGroup.add(poleMesh, headMesh, poolMesh);

  return { headMat, poolMat };
}

/**
 * 3B. Animated Intersection Traffic Lights (InstancedMesh, staggered green-wave cycles)
 */
function createTrafficLights(surfaceGroup, latLonToWorld) {
  const INTERSECTIONS = [
    // Boul. René-Lévesque intersections
    { lat: 45.4974, lon: -73.5715, phase: 0.0 }, // Peel
    { lat: 45.4991, lon: -73.5699, phase: 2.5 }, // Mansfield / Dorchester
    { lat: 45.5005, lon: -73.5685, phase: 5.0 }, // McGill College / PVM
    { lat: 45.5015, lon: -73.5676, phase: 7.5 }, // Robert-Bourassa
    { lat: 45.5030, lon: -73.5662, phase: 10.0 }, // Beaver Hall
    // Rue De La Gauchetière intersections
    { lat: 45.4969, lon: -73.5688, phase: 1.5 }, // Peel / Centre Bell
    { lat: 45.4986, lon: -73.5672, phase: 4.0 }, // Mansfield / Bonaventure
    { lat: 45.5000, lon: -73.5659, phase: 6.5 }, // Robert-Bourassa / Gare Centrale
    { lat: 45.5012, lon: -73.5648, phase: 9.0 }, // Beaver Hall
    // Rue Sainte-Catherine & Avenue McGill College intersections
    { lat: 45.5002, lon: -73.5728, phase: 3.2 }, // Ste-Catherine × Peel
    { lat: 45.5023, lon: -73.5712, phase: 5.8 }, // Ste-Catherine × McGill College
    { lat: 45.5036, lon: -73.5698, phase: 8.4 }, // Ste-Catherine × Robert-Bourassa
    { lat: 45.5032, lon: -73.5736, phase: 1.0 }, // McGill College × De Maisonneuve
  ];

  // 2 signal axes per intersection (A = SW-NE boulevard, B = NW-SE cross-street)
  const signalCount = INTERSECTIONS.length * 2;
  const dummy = new THREE.Object3D();

  const postMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.5,
    metalness: 0.7,
  });
  const postMesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.16, 1.85, 0.16),
    postMat,
    signalCount
  );

  const signalMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const signalMesh = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.24, 8, 6),
    signalMat,
    signalCount
  );

  const signalMeta = [];
  const cosG = Math.cos(MTL_GRID_YAW);
  const sinG = Math.sin(MTL_GRID_YAW);
  const initSignalCol = new THREE.Color(0x22c55e);

  INTERSECTIONS.forEach((inter, idx) => {
    const p = latLonToWorld(inter.lat, inter.lon);
    // Two opposite corners at each intersection
    const corners = [
      { ox: 1.55, oz: 1.55, axis: 0 },
      { ox: -1.55, oz: -1.55, axis: 1 },
    ];

    corners.forEach((c, cIdx) => {
      const i = idx * 2 + cIdx;
      const wx = p.x + c.ox * cosG - c.oz * sinG;
      const wz = p.z + c.ox * sinG + c.oz * cosG;

      dummy.position.set(wx, 0.16 + 0.92, wz);
      dummy.rotation.set(0, MTL_GRID_YAW, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      postMesh.setMatrixAt(i, dummy.matrix);

      dummy.position.set(wx, 0.16 + 1.98, wz);
      dummy.updateMatrix();
      signalMesh.setMatrixAt(i, dummy.matrix);
      signalMesh.setColorAt(i, initSignalCol);

      signalMeta.push({ phase: inter.phase, axis: c.axis });
    });
  });

  postMesh.instanceMatrix.needsUpdate = true;
  signalMesh.instanceMatrix.needsUpdate = true;
  if (signalMesh.instanceColor) signalMesh.instanceColor.needsUpdate = true;
  surfaceGroup.add(postMesh, signalMesh);

  return { signalMesh, signalMeta };
}

/**
 * 3C. Glowing STM Bus Shelters & BIXI Bike-Share Docks near Gare Centrale, Centre Bell & McGill
 */
function createTransitStreetFurniture(surfaceGroup, latLonToWorld) {
  const STM_SHELTERS = [
    // Gare Centrale (René-Lévesque & De La Gauchetière)
    { lat: 45.4998, lon: -73.5679, yaw: MTL_GRID_YAW },
    { lat: 45.4990, lon: -73.5666, yaw: MTL_GRID_YAW },
    // Centre Bell / Lucien-L'Allier
    { lat: 45.4966, lon: -73.5691, yaw: MTL_GRID_YAW },
    { lat: 45.4959, lon: -73.5701, yaw: MTL_GRID_YAW + Math.PI / 2 },
    // McGill / Centre Eaton / Ste-Catherine
    { lat: 45.5026, lon: -73.5715, yaw: MTL_GRID_YAW },
    { lat: 45.5034, lon: -73.5724, yaw: MTL_GRID_YAW + Math.PI / 2 },
    // Place Ville Marie / Square-Victoria
    { lat: 45.5011, lon: -73.5687, yaw: MTL_GRID_YAW },
    { lat: 45.5018, lon: -73.5634, yaw: MTL_GRID_YAW },
  ];

  const BIXI_DOCKS = [
    // Gare Centrale / Place Bonaventure
    { lat: 45.4993, lon: -73.5676, yaw: MTL_GRID_YAW },
    // Centre Bell (Avenue des Canadiens-de-Montréal)
    { lat: 45.4964, lon: -73.5686, yaw: MTL_GRID_YAW },
    // McGill College / Sainte-Catherine
    { lat: 45.5029, lon: -73.5721, yaw: MTL_GRID_YAW + Math.PI / 2 },
    // McGill Gates / Sherbrooke approach
    { lat: 45.5036, lon: -73.5742, yaw: MTL_GRID_YAW + Math.PI / 2 },
    // Square Dorchester
    { lat: 45.4995, lon: -73.5697, yaw: MTL_GRID_YAW },
  ];

  const dummy = new THREE.Object3D();

  // --- STM Bus Shelters (3 InstancedMeshes: frame/canopy, glass back, glowing STM cyan lightbox) ---
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.72 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xbae6fd,
    transparent: true,
    opacity: 0.36,
    roughness: 0.12,
    metalness: 0.1,
  });
  const stmGlowMat = new THREE.MeshBasicMaterial({ color: 0x0ea5e9 });

  const shelterRoofMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1.9, 0.14, 0.95), frameMat, STM_SHELTERS.length);
  const shelterGlassMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1.75, 0.92, 0.1), glassMat, STM_SHELTERS.length);
  const shelterSignMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.18, 0.88, 0.72), stmGlowMat, STM_SHELTERS.length);

  STM_SHELTERS.forEach((s, i) => {
    const p = latLonToWorld(s.lat, s.lon);
    dummy.rotation.set(0, s.yaw, 0);
    dummy.scale.set(1, 1, 1);

    dummy.position.set(p.x, 1.18, p.z);
    dummy.updateMatrix();
    shelterRoofMesh.setMatrixAt(i, dummy.matrix);

    const bx = -Math.sin(s.yaw) * 0.36;
    const bz = -Math.cos(s.yaw) * 0.36;
    dummy.position.set(p.x + bx, 0.66, p.z + bz);
    dummy.updateMatrix();
    shelterGlassMesh.setMatrixAt(i, dummy.matrix);

    const sx = Math.cos(s.yaw) * 0.84;
    const sz = -Math.sin(s.yaw) * 0.84;
    dummy.position.set(p.x + sx, 0.66, p.z + sz);
    dummy.updateMatrix();
    shelterSignMesh.setMatrixAt(i, dummy.matrix);
  });

  shelterRoofMesh.instanceMatrix.needsUpdate = true;
  shelterGlassMesh.instanceMatrix.needsUpdate = true;
  shelterSignMesh.instanceMatrix.needsUpdate = true;
  surfaceGroup.add(shelterRoofMesh, shelterGlassMesh, shelterSignMesh);

  // --- BIXI Docks (3 InstancedMeshes: metallic rail, glowing BIXI red terminal, docked bikes) ---
  const railMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.5, metalness: 0.65 });
  const bixiRedMat = new THREE.MeshBasicMaterial({ color: 0xf43f5e });
  const bikeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.4, metalness: 0.6 });

  const BIKES_PER_DOCK = 5;
  const dockRailMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(2.8, 0.14, 0.45), railMat, BIXI_DOCKS.length);
  const dockKioskMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.28, 0.95, 0.32), bixiRedMat, BIXI_DOCKS.length);
  const bikeMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.14, 0.36, 0.62), bikeMat, BIXI_DOCKS.length * BIKES_PER_DOCK);

  BIXI_DOCKS.forEach((d, i) => {
    const p = latLonToWorld(d.lat, d.lon);
    dummy.rotation.set(0, d.yaw, 0);
    dummy.scale.set(1, 1, 1);

    dummy.position.set(p.x, 0.24, p.z);
    dummy.updateMatrix();
    dockRailMesh.setMatrixAt(i, dummy.matrix);

    const kx = -Math.cos(d.yaw) * 1.48;
    const kz = Math.sin(d.yaw) * 1.48;
    dummy.position.set(p.x + kx, 0.64, p.z + kz);
    dummy.updateMatrix();
    dockKioskMesh.setMatrixAt(i, dummy.matrix);

    for (let b = 0; b < BIKES_PER_DOCK; b++) {
      const offset = -1.0 + b * 0.5;
      const bx = Math.cos(d.yaw) * offset;
      const bz = -Math.sin(d.yaw) * offset;
      dummy.position.set(p.x + bx, 0.48, p.z + bz);
      dummy.updateMatrix();
      bikeMesh.setMatrixAt(i * BIKES_PER_DOCK + b, dummy.matrix);
    }
  });

  dockRailMesh.instanceMatrix.needsUpdate = true;
  dockKioskMesh.instanceMatrix.needsUpdate = true;
  bikeMesh.instanceMatrix.needsUpdate = true;
  surfaceGroup.add(dockRailMesh, dockKioskMesh, bikeMesh);

  return { stmGlowMat, bixiRedMat };
}

/**
 * Builds high-FPS Montreal exterior atmospheric & street-level details:
 * - Gradient Sky Dome (twilight-dusk with faint stars <-> crisp daylight blue)
 * - Aviation Warning Beacons & Rooftop Mechanical Penthouses on 7 tallest towers
 * - Warm Montreal Streetlamps, Animated Intersection Traffic Lights, STM Shelters & BIXI Docks
 *
 * @param {THREE.Scene} scene
 * @param {THREE.Group} surfaceGroup
 * @param {(lat: number, lon: number) => {x: number, z: number}} latLonToWorld
 * @returns {{ update(dt: number, elapsed: number, isDayMode: boolean): void }}
 */
export function buildCityDetails(scene, surfaceGroup, latLonToWorld) {
  const redHaloTex = createRadialGlowTexture(
    'rgba(255, 90, 90, 1.0)',
    'rgba(255, 24, 24, 0.45)',
    'rgba(255, 0, 0, 0.0)'
  );
  const warmPoolTex = createRadialGlowTexture(
    'rgba(255, 224, 150, 0.9)',
    'rgba(255, 178, 76, 0.35)',
    'rgba(255, 140, 40, 0.0)'
  );

  const { skyUniforms } = createSkyDome(scene);
  const { beaconSpecs, bulbMesh, haloMesh, haloMat } = createSkyscraperDetails(
    surfaceGroup,
    latLonToWorld,
    redHaloTex
  );
  const { headMat, poolMat } = createStreetlamps(surfaceGroup, latLonToWorld, warmPoolTex);
  const { signalMesh, signalMeta } = createTrafficLights(surfaceGroup, latLonToWorld);
  const { stmGlowMat } = createTransitStreetFurniture(surfaceGroup, latLonToWorld);

  // Pre-allocated helpers for zero-GC 60 FPS update loop
  const tmpColor = new THREE.Color();
  const tmpMatrix = new THREE.Matrix4();
  const tmpPos = new THREE.Vector3();
  const tmpQuat = new THREE.Quaternion();
  const tmpScale = new THREE.Vector3();

  const colGreen = new THREE.Color(0x22c55e);
  const colAmber = new THREE.Color(0xf59e0b);
  const colRed = new THREE.Color(0xef4444);

  const lampNightCol = new THREE.Color(0xffd082);
  const lampDayCol = new THREE.Color(0x94a3b8);
  const stmNightCol = new THREE.Color(0x38bdf8);
  const stmDayCol = new THREE.Color(0x0284c7);

  let dayMix = 0.0;

  function update(dt, elapsed, isDayMode) {
    const safeDt = Math.min(Math.max(dt || 0.016, 0.0), 0.1);
    const t = elapsed || 0;
    const targetDay = isDayMode ? 1.0 : 0.0;

    // 1. Smoothly transition sky dome & street illumination between night/dusk and daylight
    dayMix += (targetDay - dayMix) * Math.min(1.0, safeDt * 3.5);
    skyUniforms.uDayMix.value = dayMix;
    skyUniforms.uTime.value = t;

    // Warm streetlamp pools fade out naturally during daylight
    poolMat.opacity = THREE.MathUtils.lerp(0.42, 0.03, dayMix);
    headMat.color.copy(lampNightCol).lerp(lampDayCol, dayMix);
    stmGlowMat.color.copy(stmNightCol).lerp(stmDayCol, dayMix);

    // 2. Softly blinking red aviation beacons on Montreal's tallest skyscrapers
    const nightBoost = THREE.MathUtils.lerp(1.0, 0.38, dayMix);
    haloMat.opacity = THREE.MathUtils.lerp(0.82, 0.22, dayMix);

    for (let i = 0; i < beaconSpecs.length; i++) {
      const b = beaconSpecs[i];
      // Realistic Transport Canada ~0.65 Hz smooth obstruction beacon pulse
      const wave = 0.5 + 0.5 * Math.sin(t * 4.1 + b.phase);
      const pulse = Math.pow(wave, 2.6);
      const intensity = (0.18 + 0.82 * pulse) * nightBoost;

      tmpColor.setRGB(
        0.35 + 0.65 * intensity,
        0.04 + 0.14 * pulse * nightBoost,
        0.04 + 0.08 * pulse * nightBoost
      );
      bulbMesh.setColorAt(i, tmpColor);

      const haloScale = 0.45 + 0.95 * pulse * nightBoost;
      tmpPos.set(b.x, b.y, b.z);
      tmpScale.set(haloScale, haloScale, haloScale);
      tmpMatrix.compose(tmpPos, tmpQuat, tmpScale);
      haloMesh.setMatrixAt(i, tmpMatrix);
    }
    if (bulbMesh.instanceColor) bulbMesh.instanceColor.needsUpdate = true;
    haloMesh.instanceMatrix.needsUpdate = true;

    // 3. Animated intersection traffic lights (12s full cycle: 5s green, 1s amber, 6s red; opposite axis offset by 6s)
    const CYCLE = 12.0;
    for (let i = 0; i < signalMeta.length; i++) {
      const m = signalMeta[i];
      const localT = (((t + m.phase + m.axis * (CYCLE * 0.5)) % CYCLE) + CYCLE) % CYCLE;
      if (localT < 4.8) {
        signalMesh.setColorAt(i, colGreen);
      } else if (localT < 5.8) {
        signalMesh.setColorAt(i, colAmber);
      } else {
        signalMesh.setColorAt(i, colRed);
      }
    }
    if (signalMesh.instanceColor) signalMesh.instanceColor.needsUpdate = true;
  }

  return { update };
}
