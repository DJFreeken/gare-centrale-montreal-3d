import * as THREE from 'three';
import { createStationSignTexture } from './textures.js';

const MTL_GRID_YAW = (51.5 * Math.PI) / 180;

function offsetLatLonPerp(lat, lon, offsetMeters, bearingDeg = 328) {
  const perpRad = ((bearingDeg + 90) * Math.PI) / 180;
  const dEast = Math.sin(perpRad) * offsetMeters;
  const dNorth = Math.cos(perpRad) * offsetMeters;
  const dLat = dNorth / 111100;
  const dLon = dEast / (111100 * Math.cos((lat * Math.PI) / 180));
  return [lat + dLat, lon + dLon];
}

// ============================================================================
// PROCEDURAL ARCHITECTURAL CANVAS TEXTURES
// ============================================================================

function createArtDecoFriezeTexture() {
  const w = 512;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  // Warm limestone & bronze Art Deco background
  ctx.fillStyle = '#3b332a';
  ctx.fillRect(0, 0, w, h);

  // Top & bottom gleaming brass molding bands
  ctx.fillStyle = '#eab308';
  ctx.fillRect(0, 0, w, 10);
  ctx.fillRect(0, h - 10, w, 10);
  ctx.fillStyle = '#fde68a';
  ctx.fillRect(0, 12, w, 3);
  ctx.fillRect(0, h - 15, w, 3);

  // Stepped Art Deco bas-relief medallions & chevrons (inspired by Gare Centrale's Fritz Brandtner friezes)
  for (let x = 0; x < w; x += 64) {
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x + 8, h - 22);
    ctx.lineTo(x + 32, 24);
    ctx.lineTo(x + 56, h - 22);
    ctx.stroke();

    ctx.strokeStyle = '#fde68a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + 18, h - 24);
    ctx.lineTo(x + 32, 42);
    ctx.lineTo(x + 46, h - 24);
    ctx.stroke();

    // Central golden diamond accent
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.moveTo(x + 32, 54);
    ctx.lineTo(x + 39, 64);
    ctx.lineTo(x + 32, 74);
    ctx.lineTo(x + 25, 64);
    ctx.closePath();
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(4, 1);
  tex.anisotropy = 4;
  return tex;
}

function createDepartureBoardTexture() {
  const w = 512;
  const h = 160;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#090d16';
  ctx.fillRect(0, 0, w, h);

  // Header bar
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 0, w, 30);
  ctx.fillStyle = '#fde68a';
  ctx.font = '700 17px Inter, system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText('GARE CENTRALE  •  DÉPARTS EN DIRECT', 16, 16);

  const rows = [
    { badge: 'REM', bg: '#65a30d', dest: 'Brossard / Rive-Sud', voie: 'Q.1', eta: '2 min' },
    { badge: 'REM', bg: '#65a30d', dest: 'Deux-Montagnes', voie: 'Q.2', eta: '4 min' },
    { badge: 'EXO3', bg: '#0284c7', dest: 'Mont-Saint-Hilaire', voie: 'V.14', eta: '17:15' },
    { badge: 'VIA', bg: '#ca8a04', dest: 'Québec • Corridor #24', voie: 'V.18', eta: 'À QUAI' },
  ];

  rows.forEach((r, idx) => {
    const y = 38 + idx * 29;
    ctx.fillStyle = idx % 2 === 0 ? '#0f172a' : '#131d31';
    ctx.fillRect(6, y, w - 12, 25);

    ctx.fillStyle = r.bg;
    ctx.fillRect(12, y + 3, 56, 19);
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 13px Inter, system-ui, sans-serif';
    ctx.fillText(r.badge, 19, y + 13);

    ctx.fillStyle = '#f8fafc';
    ctx.font = '600 15px Inter, system-ui, sans-serif';
    ctx.fillText(r.dest, 82, y + 13);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 14px Inter, system-ui, sans-serif';
    ctx.fillText(r.voie, 368, y + 13);

    ctx.fillStyle = r.eta === 'À QUAI' ? '#fde047' : '#86efac';
    ctx.font = '700 14px Inter, system-ui, sans-serif';
    ctx.fillText(r.eta, 434, y + 13);
  });

  // Outer brass bezel
  ctx.strokeStyle = '#ca8a04';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, w - 4, h - 4);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createStorefrontTexture() {
  const w = 512;
  const h = 160;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  // Dark bronze architectural storefront surround
  ctx.fillStyle = '#1c1917';
  ctx.fillRect(0, 0, w, h);

  // Top fascia signboard
  ctx.fillStyle = '#292524';
  ctx.fillRect(0, 0, w, 34);
  ctx.fillStyle = '#fcd34d';
  ctx.font = '700 16px Inter, system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText('CAFÉ RÉSO       •       BOULANGERIE       •       GALERIE', 26, 18);

  // 4 warm illuminated boutique vitrines
  for (let i = 0; i < 4; i++) {
    const x = 14 + i * 124;
    const grad = ctx.createLinearGradient(x, 42, x, 146);
    grad.addColorStop(0, '#fef3c7');
    grad.addColorStop(0.55, '#f59e0b');
    grad.addColorStop(1, '#78350f');
    ctx.fillStyle = grad;
    ctx.fillRect(x, 42, 108, 104);

    // Subtle interior shelving & warm display silhouettes
    ctx.fillStyle = 'rgba(28, 25, 23, 0.32)';
    ctx.fillRect(x + 8, 74, 92, 5);
    ctx.fillRect(x + 8, 108, 92, 5);
    ctx.fillRect(x + 20, 56, 16, 18);
    ctx.fillRect(x + 62, 86, 22, 22);

    // Glass mullion reflection
    ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.fillRect(x + 52, 42, 3, 104);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createMetroOrangeWallTexture() {
  const w = 512;
  const h = 160;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  // Concrete lower plinth + upper dark header
  ctx.fillStyle = '#334155';
  ctx.fillRect(0, 0, w, h);

  // Warm terracotta / burnt-orange ceramic tile band (authentic Bonaventure / Orange Line)
  const tileTop = 22;
  const tileBot = 128;
  const tileColors = ['#c2410c', '#ea580c', '#d97706', '#b45309'];
  for (let y = tileTop; y < tileBot; y += 18) {
    for (let x = 0; x < w; x += 32) {
      const ci = ((x / 32) + Math.floor(y / 18) * 3) % tileColors.length;
      ctx.fillStyle = tileColors[ci];
      ctx.fillRect(x + 1, y + 1, 30, 16);
    }
  }

  // Crisp bright orange line stripe & aluminum trim
  ctx.fillStyle = '#f97316';
  ctx.fillRect(0, 10, w, 10);
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(0, tileBot, w, 4);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.repeat.set(3, 1);
  tex.anisotropy = 4;
  return tex;
}

function createMetroGreenWallTexture() {
  const w = 512;
  const h = 160;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  // Concrete base
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 0, w, h);

  // Upper stained-glass inspired backlit frieze (homage to Station McGill & Peel art!)
  const glassColors = ['#10b981', '#34d399', '#38bdf8', '#fbbf24', '#059669', '#a7f3d0'];
  for (let x = 0; x < w; x += 32) {
    ctx.fillStyle = glassColors[(x / 32) % glassColors.length];
    ctx.fillRect(x + 2, 8, 28, 36);
    // Lead came divider
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(x, 8, 2, 36);
    ctx.fillRect(x + 15, 8, 2, 36);
  }

  // Emerald-green Montreal Metro ceramic tile field
  const tileGreens = ['#047857', '#059669', '#065f46', '#0d9488'];
  for (let y = 50; y < 128; y += 18) {
    for (let x = 0; x < w; x += 32) {
      const ci = ((x / 32) + Math.floor(y / 18) * 2) % tileGreens.length;
      ctx.fillStyle = tileGreens[ci];
      ctx.fillRect(x + 1, y + 1, 30, 16);
    }
  }

  // Bright STM Green Line stripe
  ctx.fillStyle = '#10b981';
  ctx.fillRect(0, 44, w, 5);
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(0, 128, w, 4);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.repeat.set(3, 1);
  tex.anisotropy = 4;
  return tex;
}

// ============================================================================
// INSTANCED MESH HELPER (keeps draw calls ultra-lean)
// ============================================================================

function makeInstancedBoxes(geometry, material, transforms) {
  const mesh = new THREE.InstancedMesh(geometry, material, transforms.length);
  const dummy = new THREE.Object3D();
  transforms.forEach((tr, i) => {
    dummy.position.set(tr.x || 0, tr.y || 0, tr.z || 0);
    dummy.rotation.set(tr.rx || 0, tr.ry || 0, tr.rz || 0);
    dummy.scale.set(tr.sx ?? 1, tr.sy ?? 1, tr.sz ?? 1);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  });
  mesh.instanceMatrix.needsUpdate = true;
  return mesh;
}

// ============================================================================
// MAIN BUILDER
// ============================================================================

export function buildStationInteriors(levels, latLonToWorld) {
  const animatedMaterials = [];
  const upAxis = new THREE.Vector3(0, 1, 0);

  // ==========================================================================
  // 1. GARE CENTRALE GRAND HALL ART DECO INTERIOR (levels.reso.group)
  // ==========================================================================
  const reso = levels.reso.group;
  const gcPos = latLonToWorld(45.4997, -73.5670);

  const hallInterior = new THREE.Group();
  hallInterior.position.set(gcPos.x, 0, gcPos.z);
  hallInterior.rotation.y = MTL_GRID_YAW;
  reso.add(hallInterior);

  // 1a. Warm illuminated limestone perimeter columns (16 columns around the 30x22 Grand Hall)
  const colPositions = [
    // North & South walls (leaving center entrance wide open)
    [-13.2, -9.2], [-8.4, -9.2], [-3.8, -9.2], [3.8, -9.2], [8.4, -9.2], [13.2, -9.2],
    [-13.2,  9.2], [-8.4,  9.2], [-3.8,  9.2], [3.8,  9.2], [8.4,  9.2], [13.2,  9.2],
    // West & East walls
    [-13.2, -3.4], [-13.2, 3.4], [13.2, -3.4], [13.2, 3.4],
  ];

  const limestoneMat = new THREE.MeshStandardMaterial({
    color: 0xd6c7b2,
    emissive: 0x5c462c,
    emissiveIntensity: 0.35,
    roughness: 0.55,
    metalness: 0.08,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd9a441,
    emissive: 0x92600a,
    emissiveIntensity: 0.38,
    roughness: 0.32,
    metalness: 0.72,
  });
  const colUplightMat = new THREE.MeshBasicMaterial({ color: 0xfde68a });

  hallInterior.add(
    makeInstancedBoxes(
      new THREE.BoxGeometry(0.85, 3.85, 0.85),
      limestoneMat,
      colPositions.map(([x, z]) => ({ x, y: 2.3, z }))
    )
  );
  // Bronze plinth bases + golden Art Deco capitals
  const capBaseTransforms = [];
  colPositions.forEach(([x, z]) => {
    capBaseTransforms.push({ x, y: 0.55, z, sx: 1.05, sy: 0.35, sz: 1.05 });
    capBaseTransforms.push({ x, y: 4.18, z, sx: 1.12, sy: 0.22, sz: 1.12 });
  });
  hallInterior.add(makeInstancedBoxes(new THREE.BoxGeometry(1, 1, 1), brassMat, capBaseTransforms));

  // Warm illuminated sconce bands on each column
  hallInterior.add(
    makeInstancedBoxes(
      new THREE.BoxGeometry(0.94, 0.24, 0.94),
      colUplightMat,
      colPositions.map(([x, z]) => ({ x, y: 3.72, z }))
    )
  );

  // 1b. Art Deco golden frieze strips running along the upper entablature on all 4 sides
  const friezeTex = createArtDecoFriezeTexture();
  const friezeMat = new THREE.MeshStandardMaterial({
    map: friezeTex,
    emissiveMap: friezeTex,
    emissive: new THREE.Color(0xffcf70),
    emissiveIntensity: 0.62,
    roughness: 0.38,
    metalness: 0.45,
    side: THREE.DoubleSide,
  });
  const friezeSpecs = [
    { w: 27.2, x: 0, z: -9.5, ry: 0 },
    { w: 27.2, x: 0, z:  9.5, ry: Math.PI },
    { w: 19.2, x: -13.5, z: 0, ry: Math.PI / 2 },
    { w: 19.2, x:  13.5, z: 0, ry: -Math.PI / 2 },
  ];
  friezeSpecs.forEach((f) => {
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(f.w, 0.95), friezeMat);
    strip.position.set(f.x, 4.55, f.z);
    strip.rotation.y = f.ry;
    hallInterior.add(strip);
  });

  // 1c. Glowing central information / ticket rotunda (complements architecture.js kioskRing at r=2.4, y=1.1)
  const rotundaBase = new THREE.Mesh(
    new THREE.CylinderGeometry(2.25, 2.35, 0.72, 24),
    new THREE.MeshStandardMaterial({ color: 0x3b2f26, roughness: 0.4, metalness: 0.25 })
  );
  rotundaBase.position.y = 0.74;
  hallInterior.add(rotundaBase);

  const rotundaGlowMat = new THREE.MeshStandardMaterial({
    color: 0xffedd5,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.85,
    roughness: 0.25,
    transparent: true,
    opacity: 0.88,
  });
  animatedMaterials.push({ mat: rotundaGlowMat, base: 0.82, amp: 0.22, speed: 1.8, phase: 0 });

  const rotundaCore = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.45, 1.45, 20), rotundaGlowMat);
  rotundaCore.position.y = 1.75;
  hallInterior.add(rotundaCore);

  const rotundaCanopy = new THREE.Mesh(new THREE.CylinderGeometry(2.55, 2.75, 0.24, 24), brassMat);
  rotundaCanopy.position.y = 2.6;
  hallInterior.add(rotundaCanopy);

  const rotundaHalo = new THREE.Mesh(
    new THREE.TorusGeometry(2.65, 0.08, 8, 28),
    new THREE.MeshBasicMaterial({ color: 0xfef08a })
  );
  rotundaHalo.rotation.x = Math.PI / 2;
  rotundaHalo.position.y = 2.76;
  hallInterior.add(rotundaHalo);

  // 1d. Suspended luminous departure board gantries (2 double-sided boards flanking the rotunda)
  const depTex = createDepartureBoardTexture();
  const depScreenMat = new THREE.MeshBasicMaterial({ map: depTex });
  const depFrameMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.65, roughness: 0.35 });

  [-6.8, 6.8].forEach((bx) => {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.35, 5.4), depFrameMat);
    frame.position.set(bx, 3.6, 0);
    hallInterior.add(frame);

    const facePos = new THREE.Mesh(new THREE.PlaneGeometry(5.1, 1.2), depScreenMat);
    facePos.position.set(bx + 0.16, 3.6, 0);
    facePos.rotation.y = Math.PI / 2;
    hallInterior.add(facePos);

    const faceNeg = new THREE.Mesh(new THREE.PlaneGeometry(5.1, 1.2), depScreenMat);
    faceNeg.position.set(bx - 0.16, 3.6, 0);
    faceNeg.rotation.y = -Math.PI / 2;
    hallInterior.add(faceNeg);
  });

  // 1e. Warm RÉSO boutique storefronts along the Hall perimeter & Centre Eaton / McGill corridor
  const shopTex = createStorefrontTexture();
  const shopMat = new THREE.MeshStandardMaterial({
    map: shopTex,
    emissiveMap: shopTex,
    emissive: new THREE.Color(0xffb85c),
    emissiveIntensity: 0.72,
    roughness: 0.3,
    side: THREE.DoubleSide,
  });

  // Storefronts recessed along Grand Hall north & south perimeter bays
  const hallShops = [
    { x: -10.8, z: -9.6, ry: 0 },
    { x:  10.8, z: -9.6, ry: 0 },
    { x: -10.8, z:  9.6, ry: Math.PI },
    { x:  10.8, z:  9.6, ry: Math.PI },
  ];
  hallInterior.add(
    makeInstancedBoxes(
      new THREE.PlaneGeometry(4.2, 2.0),
      shopMat,
      hallShops.map((s) => ({ x: s.x, y: 1.45, z: s.z, ry: s.ry }))
    )
  );

  // Warm RÉSO boutique vitrines along the Place Ville Marie -> Centre Eaton -> McGill -> Peel corridor
  const corridorWaypoints = [
    [45.5015, -73.5684], // PVM
    [45.50215, -73.5695],
    [45.5028, -73.5706], // Centre Eaton
    [45.5034, -73.5711],
    [45.5023, -73.5716], // Toward Place Montréal Trust / Peel
    [45.5013, -73.5736],
  ];
  const corridorTransforms = [];
  const corridorFrameTransforms = [];
  for (let i = 0; i < corridorWaypoints.length - 1; i++) {
    if (i === 3) continue; // Skip jump from McGill branch to Peel branch
    const pA = latLonToWorld(corridorWaypoints[i][0], corridorWaypoints[i][1]);
    const pB = latLonToWorld(corridorWaypoints[i + 1][0], corridorWaypoints[i + 1][1]);
    const dx = pB.x - pA.x;
    const dz = pB.z - pA.z;
    const len = Math.hypot(dx, dz);
    if (len < 1) continue;
    const midX = (pA.x + pB.x) * 0.5;
    const midZ = (pA.z + pB.z) * 0.5;
    const nx = -dz / len;
    const nz = dx / len;
    const yaw = Math.atan2(dx, dz);

    // Place boutique storefronts on both sides of the RÉSO walkway (offset 2.05 units clear of commuters)
    [-2.05, 2.05].forEach((side) => {
      const sx = midX + nx * side;
      const sz = midZ + nz * side;
      corridorTransforms.push({ x: sx, y: 1.25, z: sz, ry: yaw + (side > 0 ? -Math.PI / 2 : Math.PI / 2) });
      corridorFrameTransforms.push({ x: sx + nx * (side > 0 ? 0.14 : -0.14), y: 1.25, z: sz + nz * (side > 0 ? 0.14 : -0.14), ry: yaw });
    });
  }
  reso.add(makeInstancedBoxes(new THREE.PlaneGeometry(4.4, 1.85), shopMat, corridorTransforms));
  reso.add(
    makeInstancedBoxes(
      new THREE.BoxGeometry(0.24, 2.0, 4.6),
      new THREE.MeshStandardMaterial({ color: 0x26212e, roughness: 0.65 }),
      corridorFrameTransforms
    )
  );

  // 1f. Gare Centrale Art Deco concourse benches (dark walnut + brass legs, clear of walkways)
  const woodBenchMat = new THREE.MeshStandardMaterial({ color: 0x7c4a26, roughness: 0.55, metalness: 0.08 });
  const hallBenchCoords = [
    [-6.2, -5.8, 0], [6.2, -5.8, 0],
    [-6.2,  5.8, 0], [6.2,  5.8, 0],
    [-9.8,  0.0, Math.PI / 2], [9.8, 0.0, Math.PI / 2],
  ];
  hallInterior.add(
    makeInstancedBoxes(
      new THREE.BoxGeometry(2.4, 0.16, 0.62),
      woodBenchMat,
      hallBenchCoords.map(([x, z, ry]) => ({ x, y: 0.78, z, ry }))
    )
  );
  hallInterior.add(
    makeInstancedBoxes(
      new THREE.BoxGeometry(2.1, 0.34, 0.44),
      brassMat,
      hallBenchCoords.map(([x, z, ry]) => ({ x, y: 0.55, z, ry }))
    )
  );

  // ==========================================================================
  // 2. REM, EXO3 & VIA RAIL PLATFORM DETAILS (levels.rail.group)
  // ==========================================================================
  const rail = levels.rail.group;

  // Compute exact rail corridor tangent & perpendicular at Gare Centrale so gantries never touch trains!
  const pGcSouth = latLonToWorld(45.4976, -73.5651);
  const pGcNorth = latLonToWorld(45.5016, -73.5689);
  const gcFwd = new THREE.Vector3(pGcNorth.x - pGcSouth.x, 0, pGcNorth.z - pGcSouth.z).normalize();
  const gcRight = new THREE.Vector3().crossVectors(gcFwd, upAxis).normalize();
  const gcTrackYaw = Math.atan2(-gcRight.z, gcRight.x);

  const gcRailGroup = new THREE.Group();
  gcRailGroup.position.set(gcPos.x, 0, gcPos.z);
  gcRailGroup.rotation.y = gcTrackYaw;
  rail.add(gcRailGroup);

  const steelMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.78, roughness: 0.34 });
  const wireMat = new THREE.MeshBasicMaterial({ color: 0x94a3b8 });
  const canopyLightMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe });

  // Track centerlines in gcRailGroup local X:
  // remNorth: -4.5, remSouth: -2.5, exo1: +1.5, exo2: +3.5, via1: +6.0, via2: +8.0
  // Safe pillar X positions (well outside all train envelopes!): -6.2, -0.5, +4.75, +9.6
  const gantryZList = [-11.0, -5.5, 0.0, 5.5, 11.0];
  const pillarXList = [-6.2, -0.5, 4.75, 9.6];

  const steelTransforms = [];
  const lightBarTransforms = [];

  gantryZList.forEach((gz) => {
    // Vertical steel H-columns (y = 0..5.1)
    pillarXList.forEach((px) => {
      steelTransforms.push({ x: px, y: 2.55, z: gz, sx: 0.28, sy: 5.1, sz: 0.28 });
    });
    // Overhead horizontal catenary portal truss beam (bottom at y = 4.65 >= 4.2, clear of Cab View at y = 2.7!)
    steelTransforms.push({ x: 1.7, y: 4.82, z: gz, sx: 16.2, sy: 0.32, sz: 0.32 });
    steelTransforms.push({ x: 1.7, y: 5.15, z: gz, sx: 16.0, sy: 0.14, sz: 0.18 });
    // Overhead linear platform lighting under the gantry beam
    lightBarTransforms.push({ x: -3.5, y: 4.62, z: gz, sx: 4.2, sy: 0.08, sz: 0.16 });
    lightBarTransforms.push({ x:  2.5, y: 4.62, z: gz, sx: 4.2, sy: 0.08, sz: 0.16 });
    lightBarTransforms.push({ x:  7.0, y: 4.62, z: gz, sx: 4.2, sy: 0.08, sz: 0.16 });
  });

  // Longitudinal steel purlins tying gantries together along safe pillar lines
  pillarXList.forEach((px) => {
    steelTransforms.push({ x: px, y: 4.95, z: 0, sx: 0.16, sy: 0.18, sz: 22.4 });
  });

  gcRailGroup.add(makeInstancedBoxes(new THREE.BoxGeometry(1, 1, 1), steelMat, steelTransforms));
  gcRailGroup.add(makeInstancedBoxes(new THREE.BoxGeometry(1, 1, 1), canopyLightMat, lightBarTransforms));

  // Overhead catenary contact wires above all 6 tracks at y = 4.42 (high above Cab View!)
  const trackXList = [-4.5, -2.5, 1.5, 3.5, 6.0, 8.0];
  gcRailGroup.add(
    makeInstancedBoxes(
      new THREE.BoxGeometry(0.05, 0.05, 25.0),
      wireMat,
      trackXList.map((tx) => ({ x: tx, y: 4.42, z: 0 }))
    )
  );

  // Backlit hanging track/network signs (bottom edge at y = 4.22 >= 4.2, double-sided for both directions!)
  const addHangingRailSign = (parentGroup, title, subtitle, accent, x, z, y = 4.52) => {
    const tex = createStationSignTexture(title, subtitle, accent);
    const signMat = new THREE.MeshBasicMaterial({ map: tex });
    const housing = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 0.64, 0.14),
      new THREE.MeshStandardMaterial({ color: 0x111827, metalness: 0.6, roughness: 0.4 })
    );
    housing.position.set(x, y, z);
    parentGroup.add(housing);

    const front = new THREE.Mesh(new THREE.PlaneGeometry(3.1, 0.58), signMat);
    front.position.set(x, y, z + 0.08);
    parentGroup.add(front);

    const back = new THREE.Mesh(new THREE.PlaneGeometry(3.1, 0.58), signMat);
    back.position.set(x, y, z - 0.08);
    back.rotation.y = Math.PI;
    parentGroup.add(back);
  };

  addHangingRailSign(gcRailGroup, 'REM • Gare Centrale', 'Brossard • Deux-Montagnes', '#84cc16', -3.5, -5.5);
  addHangingRailSign(gcRailGroup, 'EXO3 • Voies 14-15', 'Mont-Saint-Hilaire', '#38bdf8', 2.5, 0.0);
  addHangingRailSign(gcRailGroup, 'VIA Rail • Corridor', 'Québec • Ottawa • Toronto', '#facc15', 7.0, 5.5);

  // Rail platform benches on the wide safe island platforms (x = -0.5, +4.75, +9.4)
  const railBenchSeatTransforms = [];
  const railBenchBaseTransforms = [];
  [-0.5, 4.75, 9.4].forEach((bx) => {
    [-7.5, -2.5, 2.5, 7.5].forEach((bz) => {
      railBenchSeatTransforms.push({ x: bx, y: 0.44, z: bz });
      railBenchBaseTransforms.push({ x: bx, y: 0.2, z: bz });
    });
  });
  const metalBenchMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.72, roughness: 0.3 });
  const darkBaseMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.65 });
  gcRailGroup.add(makeInstancedBoxes(new THREE.BoxGeometry(0.45, 0.1, 1.9), metalBenchMat, railBenchSeatTransforms));
  gcRailGroup.add(makeInstancedBoxes(new THREE.BoxGeometry(0.36, 0.34, 1.65), darkBaseMat, railBenchBaseTransforms));

  // Subtle pulsing LED platform edge indicators along REM, EXO3 & VIA platform edges
  const makeLedStripMat = (hex, phase) => {
    const m = new THREE.MeshStandardMaterial({
      color: hex,
      emissive: hex,
      emissiveIntensity: 0.9,
      roughness: 0.2,
    });
    animatedMaterials.push({ mat: m, base: 0.75, amp: 0.35, speed: 2.2, phase });
    return m;
  };

  const remLedMat = makeLedStripMat(0x84cc16, 0.0);
  const exoLedMat = makeLedStripMat(0x38bdf8, 1.4);
  const viaLedMat = makeLedStripMat(0xfacc15, 2.8);

  const ledGeo = new THREE.BoxGeometry(0.12, 0.08, 22.0);
  gcRailGroup.add(
    makeInstancedBoxes(ledGeo, remLedMat, [
      { x: -5.45, y: 0.06, z: 0 },
      { x: -1.45, y: 0.06, z: 0 },
    ])
  );
  gcRailGroup.add(
    makeInstancedBoxes(ledGeo, exoLedMat, [
      { x: 0.45, y: 0.06, z: 0 },
      { x: 4.35, y: 0.06, z: 0 },
    ])
  );
  gcRailGroup.add(
    makeInstancedBoxes(ledGeo, viaLedMat, [
      { x: 5.15, y: 0.06, z: 0 },
      { x: 8.95, y: 0.06, z: 0 },
    ])
  );

  // 2b. Station REM McGill overhead catenary portals, hanging sign & platform details
  const pMcSouth = latLonToWorld(45.5016, -73.5689);
  const pMcNorth = latLonToWorld(45.5060, -73.5742);
  const mcFwd = new THREE.Vector3(pMcNorth.x - pMcSouth.x, 0, pMcNorth.z - pMcSouth.z).normalize();
  const mcRight = new THREE.Vector3().crossVectors(mcFwd, upAxis).normalize();
  const mcTrackYaw = Math.atan2(-mcRight.z, mcRight.x);

  const [mcLat, mcLon] = offsetLatLonPerp(45.5038, -73.5718, -14, 328);
  const remMcGillPos = latLonToWorld(mcLat, mcLon);

  const mcgillInterior = new THREE.Group();
  mcgillInterior.position.set(remMcGillPos.x, 0, remMcGillPos.z);
  mcgillInterior.rotation.y = mcTrackYaw;
  rail.add(mcgillInterior);

  const mcSteelTransforms = [];
  [-7.0, 0.0, 7.0].forEach((gz) => {
    // Pillars safely outside the two REM tracks (tracks are at local x = -1.0 and +1.0)
    mcSteelTransforms.push({ x: -2.4, y: 2.5, z: gz, sx: 0.24, sy: 5.0, sz: 0.24 });
    mcSteelTransforms.push({ x:  2.4, y: 2.5, z: gz, sx: 0.24, sy: 5.0, sz: 0.24 });
    mcSteelTransforms.push({ x:  0.0, y: 4.82, z: gz, sx: 5.1, sy: 0.26, sz: 0.26 });
  });
  mcgillInterior.add(makeInstancedBoxes(new THREE.BoxGeometry(1, 1, 1), steelMat, mcSteelTransforms));

  // Backlit hanging sign at Station REM McGill (bottom >= 4.2)
  addHangingRailSign(mcgillInterior, 'REM • Station McGill', 'Correspondance Ligne 1 Verte', '#84cc16', 0, 0, 4.52);

  // Island platform benches & pulsing LED edges at Station REM McGill
  mcgillInterior.add(
    makeInstancedBoxes(
      new THREE.BoxGeometry(0.4, 0.1, 1.8),
      metalBenchMat,
      [{ x: 0, y: 0.78, z: -5.0 }, { x: 0, y: 0.78, z: 5.0 }]
    )
  );
  mcgillInterior.add(
    makeInstancedBoxes(
      new THREE.BoxGeometry(0.1, 0.08, 20.0),
      remLedMat,
      [{ x: -0.62, y: 0.56, z: 0 }, { x: 0.62, y: 0.56, z: 0 }]
    )
  );

  // ==========================================================================
  // 3. STM METRO STATION INTERIORS (levels.metro.group)
  // ==========================================================================
  const metro = levels.metro.group;

  const ORANGE_STATIONS = [
    { name: "Lucien-L'Allier",      sub: 'Ligne 2 Orange • Centre Bell',   lat: 45.4952, lon: -73.5706 },
    { name: 'Bonaventure',          sub: 'Ligne 2 Orange • Gare Centrale', lat: 45.4981, lon: -73.5671 },
    { name: 'Square-Victoria–OACI', sub: 'Ligne 2 Orange • Quartier Intl', lat: 45.5019, lon: -73.5631 },
  ];
  const GREEN_STATIONS = [
    { name: 'Peel',   sub: 'Ligne 1 Verte • Cours Mont-Royal', lat: 45.5008, lon: -73.5747 },
    { name: 'McGill', sub: 'Ligne 1 Verte • Centre Eaton / REM', lat: 45.5040, lon: -73.5716 },
  ];

  const orangeWallTex = createMetroOrangeWallTexture();
  const orangeWallMat = new THREE.MeshStandardMaterial({
    map: orangeWallTex,
    emissiveMap: orangeWallTex,
    emissive: new THREE.Color(0xf97316),
    emissiveIntensity: 0.28,
    roughness: 0.42,
    side: THREE.DoubleSide,
  });

  const greenWallTex = createMetroGreenWallTexture();
  const greenWallMat = new THREE.MeshStandardMaterial({
    map: greenWallTex,
    emissiveMap: greenWallTex,
    emissive: new THREE.Color(0x34d399),
    emissiveIntensity: 0.42,
    roughness: 0.38,
    side: THREE.DoubleSide,
  });

  const coveLightMat = new THREE.MeshBasicMaterial({ color: 0xfff7ed });
  const concreteBenchMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.78 });
  const metroWoodMat = new THREE.MeshStandardMaterial({ color: 0xa16207, roughness: 0.52 });

  const orangeEdgeLedMat = makeLedStripMat(0xf97316, 0.7);
  const greenEdgeLedMat = makeLedStripMat(0x10b981, 2.1);

  const buildMetroStationInterior = (st, isGreen) => {
    const p = latLonToWorld(st.lat, st.lon);
    const group = new THREE.Group();
    group.position.set(p.x, 0, p.z);
    group.rotation.y = MTL_GRID_YAW;
    metro.add(group);

    const wallMat = isGreen ? greenWallMat : orangeWallMat;
    const accentHex = isGreen ? '#10b981' : '#f97316';
    const edgeMat = isGreen ? greenEdgeLedMat : orangeEdgeLedMat;

    // Authentic architectural tile/stained-glass bands along BOTH side platform walls
    // (positioned at z = ±5.02, y = 1.85 so they sit cleanly inside the 5.8-radius vault ribs!)
    const wallGeo = new THREE.PlaneGeometry(24.8, 1.65);
    [-5.02, 5.02].forEach((wz) => {
      const wall = new THREE.Mesh(wallGeo, wallMat);
      wall.position.set(0, 1.85, wz);
      wall.rotation.y = wz < 0 ? 0 : Math.PI;
      group.add(wall);
    });

    // Warm architectural cove lighting strips along both upper platform walls
    group.add(
      makeInstancedBoxes(
        new THREE.BoxGeometry(24.0, 0.1, 0.14),
        coveLightMat,
        [{ x: 0, y: 2.75, z: -4.92 }, { x: 0, y: 2.75, z: 4.92 }]
      )
    );

    // Subtle pulsing platform edge LED strips (offset right on the platform inner lip at z = ±3.18)
    group.add(
      makeInstancedBoxes(
        new THREE.BoxGeometry(24.4, 0.06, 0.1),
        edgeMat,
        [{ x: 0, y: 1.09, z: -3.18 }, { x: 0, y: 1.09, z: 3.18 }]
      )
    );

    // Backlit STM station signs mounted on both side walls facing inward toward the tracks
    const signTex = createStationSignTexture(st.name, st.sub, accentHex);
    const signMat = new THREE.MeshBasicMaterial({ map: signTex });
    const signTransforms = [
      { x: -6.5, y: 2.38, z: -4.88, ry: 0 },
      { x:  6.5, y: 2.38, z: -4.88, ry: 0 },
      { x: -6.5, y: 2.38, z:  4.88, ry: Math.PI },
      { x:  6.5, y: 2.38, z:  4.88, ry: Math.PI },
    ];
    group.add(makeInstancedBoxes(new THREE.PlaneGeometry(3.4, 0.82), signMat, signTransforms));

    // Iconic Montreal Metro concrete + wooden-slat benches on the side platforms (z = ±4.45, NEVER on tracks!)
    const benchTransforms = [];
    [-4.45, 4.45].forEach((bz) => {
      [-8.5, -2.5, 3.5, 8.5].forEach((bx) => {
        benchTransforms.push({ x: bx, z: bz });
      });
    });
    group.add(
      makeInstancedBoxes(
        new THREE.BoxGeometry(2.1, 0.34, 0.56),
        concreteBenchMat,
        benchTransforms.map((b) => ({ x: b.x, y: 1.17, z: b.z }))
      )
    );
    group.add(
      makeInstancedBoxes(
        new THREE.BoxGeometry(2.15, 0.1, 0.62),
        metroWoodMat,
        benchTransforms.map((b) => ({ x: b.x, y: 1.38, z: b.z }))
      )
    );
  };

  ORANGE_STATIONS.forEach((st) => buildMetroStationInterior(st, false));
  GREEN_STATIONS.forEach((st) => buildMetroStationInterior(st, true));

  // ==========================================================================
  // UPDATE LOOP (subtle animated LED & architectural lighting)
  // ==========================================================================
  function update(_dt, elapsed = 0) {
    for (let i = 0; i < animatedMaterials.length; i++) {
      const item = animatedMaterials[i];
      item.mat.emissiveIntensity = item.base + Math.sin(elapsed * item.speed + item.phase) * item.amp;
    }
  }

  return { update };
}
