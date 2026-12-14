import * as THREE from 'three';

const MTL_GRID_YAW = (51.5 * Math.PI) / 180;

/**
 * Generates a crisp procedural architectural map-grid texture (zero satellite imagery).
 */
function createArchitecturalGridTexture({ bg, minorGrid, majorGrid, grainAlpha }) {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  // Matte architectural base fill
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  // Ultra-subtle tactile architectural paper/slate micro-grain
  ctx.fillStyle = `rgba(255, 255, 255, ${grainAlpha})`;
  for (let i = 0; i < 900; i++) {
    const gx = (i * 197) % size;
    const gy = (i * 353) % size;
    ctx.fillRect(gx, gy, 2, 2);
  }

  // Minor precision transit-map grid lines (every 32 px)
  ctx.strokeStyle = minorGrid;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let p = 0; p <= size; p += 32) {
    ctx.moveTo(p + 0.5, 0);
    ctx.lineTo(p + 0.5, size);
    ctx.moveTo(0, p + 0.5);
    ctx.lineTo(size, p + 0.5);
  }
  ctx.stroke();

  // Major coordinate grid lines (every 128 px)
  ctx.strokeStyle = majorGrid;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let p = 0; p <= size; p += 128) {
    ctx.moveTo(p + 0.5, 0);
    ctx.lineTo(p + 0.5, size);
    ctx.moveTo(0, p + 0.5);
    ctx.lineTo(size, p + 0.5);
  }
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 14);
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Classifies a Montreal OSM road by name into architectural half-width (world units; 1 unit = 4 m).
 */
function getRoadProfile(name = '') {
  const n = name.toLowerCase();
  if (
    n.includes('autoroute') ||
    n.includes('rené-lévesque') ||
    n.includes('robert-bourassa') ||
    n.includes('bonaventure') ||
    n.includes('saint-laurent')
  ) {
    return { halfW: 2.15, curbW: 2.52, hasCenterline: true };
  }
  if (
    n.includes('sainte-catherine') ||
    n.includes('maisonneuve') ||
    n.includes('mcgill college') ||
    n.includes('gauchetière') ||
    n.includes('saint-jacques') ||
    n.includes('saint-antoine') ||
    n.includes('peel') ||
    n.includes('mansfield') ||
    n.includes('beaver hall') ||
    n.includes('notre-dame') ||
    n.includes('sherbrooke') ||
    n.includes('drummond') ||
    n.includes('stanley') ||
    n.includes('montagne') ||
    n.includes('university') ||
    n.includes('cathcart')
  ) {
    return { halfW: 1.42, curbW: 1.74, hasCenterline: true };
  }
  return { halfW: 0.94, curbW: 1.2, hasCenterline: false };
}

/**
 * Helper to append a flat horizontal quad (oriented along XZ) into raw position/normal/index arrays.
 */
function pushQuad(posArr, idxArr, x0, z0, x1, z1, halfW, y) {
  const dx = x1 - x0;
  const dz = z1 - z0;
  const len = Math.hypot(dx, dz);
  if (len < 0.05) return;

  const nx = (-dz / len) * halfW;
  const nz = (dx / len) * halfW;
  const base = posArr.length / 3;

  posArr.push(
    x0 + nx, y, z0 + nz,
    x0 - nx, y, z0 - nz,
    x1 + nx, y, z1 + nz,
    x1 - nx, y, z1 - nz
  );
  // Upward-facing winding (+Y normal)
  idxArr.push(base, base + 2, base + 1, base + 1, base + 2, base + 3);
}

/**
 * Helper to append a small octagon cap at road joints so turns/intersections never gap.
 */
function pushDiscCap(posArr, idxArr, cx, cz, radius, y) {
  const segs = 8;
  const centerIdx = posArr.length / 3;
  posArr.push(cx, y, cz);
  for (let i = 0; i < segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    posArr.push(cx + Math.cos(a) * radius, y, cz + Math.sin(a) * radius);
  }
  for (let i = 0; i < segs; i++) {
    const next = (i + 1) % segs;
    idxArr.push(centerIdx, centerIdx + 1 + next, centerIdx + 1 + i);
  }
}

/**
 * Builds a single merged BufferGeometry from flat position & index arrays (all normals = +Y).
 */
function buildFlatGeometry(posArr, idxArr) {
  if (!posArr.length || !idxArr.length) return null;
  const geo = new THREE.BufferGeometry();
  const positions = new Float32Array(posArr);
  const normals = new Float32Array(posArr.length);
  for (let i = 1; i < normals.length; i += 3) normals[i] = 1;
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.setIndex(idxArr);
  geo.computeBoundingSphere();
  return geo;
}

/**
 * Builds a clean 3D architectural urban ground deck, real merged 3D OSM Montreal streets,
 * raised 3D downtown parks/plazas (Square Dorchester, Place du Canada, Square Victoria),
 * and the concrete rail viaduct deck south of Gare Centrale.
 *
 * @param {THREE.Group} surfaceGroup
 * @param {(lat: number, lon: number) => {x: number, z: number}} latLonToWorld
 * @returns {{
 *   groundMat: THREE.MeshStandardMaterial,
 *   buildRoadsFromOsm: (osmRoads: Array<{n?: string, p: Array<[number, number]>}>) => void,
 *   setDayMode: (isDayMode: boolean) => void,
 *   setOpacity: (op: number) => void,
 * }}
 */
export function buildArchitecturalGround(surfaceGroup, latLonToWorld) {
  const rootGroup = new THREE.Group();
  rootGroup.name = 'architecturalGround3D';
  surfaceGroup.add(rootGroup);

  const managedMaterials = [];
  const registerMat = (mat) => {
    managedMaterials.push(mat);
    return mat;
  };

  let currentDayMode = false;
  let currentOpacity = 0.92;

  // =========================================================================
  // 1. CLEAN 3D URBAN BASE DECK (MATTE ARCHITECTURAL TRANSIT-MAP GRID)
  // =========================================================================
  const duskGridTex = createArchitecturalGridTexture({
    bg: '#141a24',
    minorGrid: '#1d2636',
    majorGrid: '#28354b',
    grainAlpha: 0.015,
  });
  const dayGridTex = createArchitecturalGridTexture({
    bg: '#cfd8e3',
    minorGrid: '#bfc9d7',
    majorGrid: '#aebbc9',
    grainAlpha: 0.025,
  });

  const groundMat = registerMat(
    new THREE.MeshStandardMaterial({
      map: duskGridTex,
      color: 0xffffff,
      roughness: 0.9,
      metalness: 0.06,
      transparent: true,
      opacity: currentOpacity,
      side: THREE.DoubleSide,
    })
  );

  const baseDeck = new THREE.Mesh(new THREE.PlaneGeometry(430, 430), groundMat);
  baseDeck.rotation.x = -Math.PI / 2;
  baseDeck.position.set(0, 0, 0);
  rootGroup.add(baseDeck);

  // =========================================================================
  // 2. REAL 3D MONTREAL STREETS FROM OSM (MERGED CURBS, ASPHALT, CENTERLINES)
  // =========================================================================
  const curbMat = registerMat(
    new THREE.MeshStandardMaterial({
      color: 0x263040,
      roughness: 0.86,
      metalness: 0.08,
      transparent: true,
      opacity: currentOpacity,
      side: THREE.DoubleSide,
    })
  );

  const asphaltMat = registerMat(
    new THREE.MeshStandardMaterial({
      color: 0x1b222e,
      roughness: 0.78,
      metalness: 0.12,
      transparent: true,
      opacity: currentOpacity,
      side: THREE.DoubleSide,
    })
  );

  const centerlineMat = registerMat(
    new THREE.MeshBasicMaterial({
      color: 0x4f5f75,
      transparent: true,
      opacity: currentOpacity * 0.75,
      side: THREE.DoubleSide,
    })
  );

  const roadsGroup = new THREE.Group();
  roadsGroup.name = 'osmRoads3D';
  rootGroup.add(roadsGroup);

  function buildRoadsFromOsm(osmRoads) {
    // Clean up any prior build
    while (roadsGroup.children.length) {
      const child = roadsGroup.children.pop();
      if (child.geometry) child.geometry.dispose();
    }

    if (!Array.isArray(osmRoads) || !osmRoads.length) return;

    const curbPos = [];
    const curbIdx = [];
    const roadPos = [];
    const roadIdx = [];
    const linePos = [];
    const lineIdx = [];

    const DASH_LEN = 1.6;
    const GAP_LEN = 1.9;
    const DASH_STEP = DASH_LEN + GAP_LEN;

    for (let r = 0; r < osmRoads.length; r++) {
      const road = osmRoads[r];
      if (!road || !road.p || road.p.length < 2) continue;
      const profile = getRoadProfile(road.n || '');
      const worldPts = road.p.map(([lat, lon]) => latLonToWorld(lat, lon));

      for (let i = 0; i < worldPts.length - 1; i++) {
        const a = worldPts[i];
        const b = worldPts[i + 1];
        const segLen = Math.hypot(b.x - a.x, b.z - a.z);
        if (segLen < 0.08) continue;

        pushQuad(curbPos, curbIdx, a.x, a.z, b.x, b.z, profile.curbW, 0.025);
        pushQuad(roadPos, roadIdx, a.x, a.z, b.x, b.z, profile.halfW, 0.045);

        // Smooth joint caps at vertices
        pushDiscCap(curbPos, curbIdx, a.x, a.z, profile.curbW, 0.025);
        pushDiscCap(roadPos, roadIdx, a.x, a.z, profile.halfW, 0.045);
        if (i === worldPts.length - 2) {
          pushDiscCap(curbPos, curbIdx, b.x, b.z, profile.curbW, 0.025);
          pushDiscCap(roadPos, roadIdx, b.x, b.z, profile.halfW, 0.045);
        }

        // Subtle dashed centerlines on major boulevards & avenues
        if (profile.hasCenterline && segLen > 2.2) {
          const ux = (b.x - a.x) / segLen;
          const uz = (b.z - a.z) / segLen;
          for (let d = 0.6; d + 0.8 < segLen; d += DASH_STEP) {
            const dEnd = Math.min(d + DASH_LEN, segLen - 0.4);
            pushQuad(
              linePos,
              lineIdx,
              a.x + ux * d,
              a.z + uz * d,
              a.x + ux * dEnd,
              a.z + uz * dEnd,
              0.09,
              0.064
            );
          }
        }
      }
    }

    const curbGeo = buildFlatGeometry(curbPos, curbIdx);
    if (curbGeo) roadsGroup.add(new THREE.Mesh(curbGeo, curbMat));

    const roadGeo = buildFlatGeometry(roadPos, roadIdx);
    if (roadGeo) roadsGroup.add(new THREE.Mesh(roadGeo, asphaltMat));

    const lineGeo = buildFlatGeometry(linePos, lineIdx);
    if (lineGeo) roadsGroup.add(new THREE.Mesh(lineGeo, centerlineMat));

    // Sync opacity & day mode
    setOpacity(currentOpacity);
  }

  // =========================================================================
  // 3. REAL 3D PARKS & PLAZAS + CONCRETE RAIL VIADUCT SOUTH OF GARE CENTRALE
  // =========================================================================
  const grassMat = registerMat(
    new THREE.MeshStandardMaterial({
      color: 0x1c3829,
      roughness: 0.92,
      metalness: 0.02,
      transparent: true,
      opacity: currentOpacity,
    })
  );
  const stonePathMat = registerMat(
    new THREE.MeshStandardMaterial({
      color: 0x3b4554,
      roughness: 0.82,
      metalness: 0.06,
      transparent: true,
      opacity: currentOpacity,
    })
  );
  const copingMat = registerMat(
    new THREE.MeshStandardMaterial({
      color: 0x475569,
      roughness: 0.75,
      metalness: 0.1,
      transparent: true,
      opacity: currentOpacity,
    })
  );
  const waterMat = registerMat(
    new THREE.MeshStandardMaterial({
      color: 0x1e3a5f,
      roughness: 0.18,
      metalness: 0.35,
      transparent: true,
      opacity: currentOpacity * 0.92,
    })
  );
  const treeCrownMat = registerMat(
    new THREE.MeshStandardMaterial({
      color: 0x244632,
      roughness: 0.88,
      metalness: 0.02,
      transparent: true,
      opacity: currentOpacity,
    })
  );
  const treeTrunkMat = registerMat(
    new THREE.MeshStandardMaterial({
      color: 0x3f332a,
      roughness: 0.9,
      transparent: true,
      opacity: currentOpacity,
    })
  );

  const PARKS = [
    // Square Dorchester
    { lat: 45.4994, lon: -73.5700, w: 23.0, d: 16.5, hasBasin: false },
    // Place du Canada
    { lat: 45.4980, lon: -73.5688, w: 21.5, d: 15.5, hasBasin: false },
    // Square Victoria
    { lat: 45.5011, lon: -73.5619, w: 16.5, d: 13.5, hasBasin: true },
  ];

  const treePositions = [];

  PARKS.forEach((pk) => {
    const p = latLonToWorld(pk.lat, pk.lon);
    const g = new THREE.Group();
    g.position.set(p.x, 0.07, p.z);
    g.rotation.y = MTL_GRID_YAW;

    // Stone perimeter coping slab
    const coping = new THREE.Mesh(new THREE.BoxGeometry(pk.w + 1.1, 0.18, pk.d + 1.1), copingMat);
    coping.position.y = 0.09;
    g.add(coping);

    // Raised 3D grass lawn
    const lawn = new THREE.Mesh(new THREE.BoxGeometry(pk.w, 0.22, pk.d), grassMat);
    lawn.position.y = 0.14;
    g.add(lawn);

    // Crisscrossing diagonal stone walkways
    const diagLen = Math.hypot(pk.w, pk.d) * 0.92;
    const diagAngle = Math.atan2(pk.d, pk.w);
    [-diagAngle, diagAngle].forEach((ang) => {
      const path = new THREE.Mesh(new THREE.BoxGeometry(diagLen, 0.06, 1.35), stonePathMat);
      path.position.y = 0.26;
      path.rotation.y = ang;
      g.add(path);
    });

    // Central circular stone plaza
    const plaza = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.8, 0.08, 20), stonePathMat);
    plaza.position.y = 0.27;
    g.add(plaza);

    if (pk.hasBasin) {
      // Square Victoria reflecting basin
      const basin = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.1, 2.2), waterMat);
      basin.position.set(0, 0.3, 0);
      g.add(basin);
    } else {
      // Classic Montreal square monument plinth
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.9, 1.1), copingMat);
      plinth.position.y = 0.72;
      g.add(plinth);
    }

    rootGroup.add(g);

    // Scatter architectural park trees cleanly in the 4 lawn quadrants
    const cosY = Math.cos(MTL_GRID_YAW);
    const sinY = Math.sin(MTL_GRID_YAW);
    const localTrees = [
      [-pk.w * 0.34, -pk.d * 0.28, 1.05],
      [pk.w * 0.34, -pk.d * 0.28, 0.95],
      [-pk.w * 0.34, pk.d * 0.28, 1.1],
      [pk.w * 0.34, pk.d * 0.28, 0.9],
      [0, -pk.d * 0.36, 0.88],
      [0, pk.d * 0.36, 0.92],
    ];
    localTrees.forEach(([lx, lz, s]) => {
      treePositions.push({
        x: p.x + lx * cosY + lz * sinY,
        z: p.z - lx * sinY + lz * cosY,
        scale: s,
      });
    });
  });

  // Instanced architectural park trees (2 draw calls for all 3 squares)
  const dummy = new THREE.Object3D();
  const trunkMesh = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.14, 0.2, 1.1, 5),
    treeTrunkMat,
    treePositions.length
  );
  const crownMesh = new THREE.InstancedMesh(
    new THREE.DodecahedronGeometry(1.05, 1),
    treeCrownMat,
    treePositions.length
  );
  treePositions.forEach((tp, i) => {
    dummy.position.set(tp.x, 0.85, tp.z);
    dummy.rotation.set(0, i * 1.1, 0);
    dummy.scale.set(tp.scale, tp.scale, tp.scale);
    dummy.updateMatrix();
    trunkMesh.setMatrixAt(i, dummy.matrix);

    dummy.position.set(tp.x, 1.85 * tp.scale, tp.z);
    dummy.scale.set(tp.scale, tp.scale * 1.08, tp.scale);
    dummy.updateMatrix();
    crownMesh.setMatrixAt(i, dummy.matrix);
  });
  trunkMesh.instanceMatrix.needsUpdate = true;
  crownMesh.instanceMatrix.needsUpdate = true;
  rootGroup.add(trunkMesh, crownMesh);

  // =========================================================================
  // 4. CONCRETE RAIL TRENCH / VIADUCT DECK SOUTH OF GARE CENTRALE
  // =========================================================================
  const viaductMat = registerMat(
    new THREE.MeshStandardMaterial({
      color: 0x262f3c,
      roughness: 0.86,
      metalness: 0.14,
      transparent: true,
      opacity: currentOpacity,
    })
  );
  const ballastMat = registerMat(
    new THREE.MeshStandardMaterial({
      color: 0x1a202a,
      roughness: 0.94,
      metalness: 0.05,
      transparent: true,
      opacity: currentOpacity,
    })
  );

  const vStart = latLonToWorld(45.4986, -73.5662);
  const vEnd = latLonToWorld(45.4943, -73.5623);
  const vDx = vEnd.x - vStart.x;
  const vDz = vEnd.z - vStart.z;
  const vLen = Math.hypot(vDx, vDz);
  const vYaw = Math.atan2(vDx, vDz);

  const viaductGroup = new THREE.Group();
  viaductGroup.position.set((vStart.x + vEnd.x) * 0.5, 0.06, (vStart.z + vEnd.z) * 0.5);
  viaductGroup.rotation.y = vYaw;

  // Main concrete viaduct deck & dark rail ballast bed
  const viaductSlab = new THREE.Mesh(new THREE.BoxGeometry(15.5, 0.22, vLen), viaductMat);
  viaductSlab.position.y = 0.08;
  const ballastBed = new THREE.Mesh(new THREE.BoxGeometry(13.2, 0.08, vLen - 0.6), ballastMat);
  ballastBed.position.y = 0.21;
  viaductGroup.add(viaductSlab, ballastBed);

  // Side concrete parapet walls flanking the rail corridor
  [-7.55, 7.55].forEach((sx) => {
    const parapet = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.72, vLen), copingMat);
    parapet.position.set(sx, 0.44, 0);
    viaductGroup.add(parapet);
  });
  rootGroup.add(viaductGroup);

  // =========================================================================
  // 5. DAY / NIGHT PALETTE & X-RAY OPACITY CONTROLS
  // =========================================================================
  function setDayMode(isDayMode) {
    currentDayMode = Boolean(isDayMode);
    if (currentDayMode) {
      groundMat.map = dayGridTex;
      curbMat.color.setHex(0xb4bfcc);
      asphaltMat.color.setHex(0x697585);
      centerlineMat.color.setHex(0xdce4ee);
      grassMat.color.setHex(0x66966a);
      stonePathMat.color.setHex(0xd4dae2);
      copingMat.color.setHex(0xa8b4c2);
      waterMat.color.setHex(0x4b82b5);
      treeCrownMat.color.setHex(0x4b7d52);
      treeTrunkMat.color.setHex(0x6b5645);
      viaductMat.color.setHex(0x9aa6b5);
      ballastMat.color.setHex(0x6f7b8a);
    } else {
      groundMat.map = duskGridTex;
      curbMat.color.setHex(0x263040);
      asphaltMat.color.setHex(0x1b222e);
      centerlineMat.color.setHex(0x4f5f75);
      grassMat.color.setHex(0x1c3829);
      stonePathMat.color.setHex(0x3b4554);
      copingMat.color.setHex(0x475569);
      waterMat.color.setHex(0x1e3a5f);
      treeCrownMat.color.setHex(0x244632);
      treeTrunkMat.color.setHex(0x3f332a);
      viaductMat.color.setHex(0x262f3c);
      ballastMat.color.setHex(0x1a202a);
    }
    groundMat.needsUpdate = true;
  }

  function setOpacity(op) {
    const clamped = Math.max(0, Math.min(1, Number.isFinite(op) ? op : 1));
    currentOpacity = clamped;
    rootGroup.visible = clamped > 0.005;
    const writeDepth = clamped >= 0.88;

    for (let i = 0; i < managedMaterials.length; i++) {
      const m = managedMaterials[i];
      if (m === centerlineMat) {
        m.opacity = clamped * 0.75;
      } else if (m === waterMat) {
        m.opacity = clamped * 0.92;
      } else {
        m.opacity = clamped;
      }
      m.depthWrite = writeDepth;
    }
  }

  // Apply initial Dusk state & opacity
  setDayMode(false);
  setOpacity(currentOpacity);

  return {
    groundMat,
    buildRoadsFromOsm,
    setDayMode,
    setOpacity,
  };
}
