import * as THREE from 'three';

const MTL_GRID_YAW = (51.5 * Math.PI) / 180;
const COS_MTL = Math.cos(MTL_GRID_YAW);
const SIN_MTL = Math.sin(MTL_GRID_YAW);

// ============================================================================
// PROCEDURAL ARCHITECTURAL CANVAS TEXTURES (TERRRAZZO, VITRINES, RÉSO, STEPS)
// ============================================================================

function createTerrazzoTexture() {
  const w = 512;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  // Warm Montreal architectural limestone/terrazzo base
  ctx.fillStyle = '#52525b';
  ctx.fillRect(0, 0, w, h);

  // Subtle polished stone tile grid
  for (let y = 0; y < h; y += 64) {
    for (let x = 0; x < w; x += 64) {
      const shade = ((x / 64 + y / 64) % 2 === 0) ? '#5a5a63' : '#505058';
      ctx.fillStyle = shade;
      ctx.fillRect(x + 1, y + 1, 62, 62);
    }
  }

  // Fine terrazzo marble & quartz aggregate flecks (deterministic PRNG)
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  const flecks = ['#a1a1aa', '#d6d3d1', '#3f3f46', '#78716c', '#e7e5e4'];
  for (let i = 0; i < 1400; i++) {
    ctx.fillStyle = flecks[Math.floor(rand() * flecks.length)];
    ctx.globalAlpha = 0.25 + rand() * 0.35;
    const fx = rand() * w;
    const fy = rand() * h;
    const fr = 1 + rand() * 2.4;
    ctx.fillRect(fx, fy, fr, fr);
  }
  ctx.globalAlpha = 1;

  // Dark granite border inlays along left & right walkway edges
  ctx.fillStyle = '#27272a';
  ctx.fillRect(0, 0, 38, h);
  ctx.fillRect(w - 38, 0, 38, h);

  // Subtle brushed-brass expansion joints
  ctx.fillStyle = '#b49456';
  ctx.fillRect(38, 0, 4, h);
  ctx.fillRect(w - 42, 0, 4, h);
  for (let y = 0; y < h; y += 128) {
    ctx.fillRect(38, y, w - 76, 3);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

function createGalleryVitrineTexture() {
  const w = 512;
  const h = 192;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  // Anodized dark bronze gallery framing
  ctx.fillStyle = '#18181b';
  ctx.fillRect(0, 0, w, h);

  // Clean architectural signage fascia
  ctx.fillStyle = '#27272a';
  ctx.fillRect(0, 0, w, 34);
  ctx.fillStyle = '#e7e5e4';
  ctx.font = '600 15px Inter, system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText('GALERIE RÉSO     •     CAFÉ & BISTRO     •     BOUTIQUES', 24, 18);

  // Three warm illuminated boutique/café display bays
  for (let i = 0; i < 3; i++) {
    const x = 14 + i * 164;
    const grad = ctx.createLinearGradient(x, 42, x, 178);
    grad.addColorStop(0, '#fef3c7');
    grad.addColorStop(0.5, '#d9a462');
    grad.addColorStop(1, '#443326');
    ctx.fillStyle = grad;
    ctx.fillRect(x, 42, 150, 136);

    // Subtle interior architectural shelves & warm silhouettes
    ctx.fillStyle = 'rgba(24, 24, 27, 0.28)';
    ctx.fillRect(x + 10, 86, 130, 5);
    ctx.fillRect(x + 10, 128, 130, 5);
    ctx.fillRect(x + 26, 62, 22, 24);
    ctx.fillRect(x + 92, 96, 26, 32);

    // Specular glass reflection streak
    ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
    ctx.fillRect(x + 74, 42, 3, 136);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createResoTotemTexture() {
  const w = 128;
  const h = 384;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  // Sleek dark slate Montreal RÉSO wayfinding pylon
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, w, h);

  // Subtle brushed aluminum side trim
  ctx.fillStyle = '#64748b';
  ctx.fillRect(0, 0, 5, h);
  ctx.fillRect(w - 5, 0, 5, h);

  // Clean RÉSO Montreal emblem header
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(10, 16, w - 20, 72);
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 3;
  ctx.strokeRect(14, 20, w - 28, 64);

  ctx.fillStyle = '#f8fafc';
  ctx.font = '800 28px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('RÉSO', w / 2, 46);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 11px Inter, system-ui, sans-serif';
  ctx.fillText('MONTRÉAL', w / 2, 70);

  // Clean directional wayfinding lines
  const items = [
    { dot: '#84cc16', label: 'REM' },
    { dot: '#f97316', label: 'MÉTRO 2' },
    { dot: '#10b981', label: 'MÉTRO 1' },
    { dot: '#38bdf8', label: 'EXO / VIA' },
    { dot: '#fde68a', label: 'GALERIES' },
  ];
  ctx.textAlign = 'left';
  items.forEach((it, idx) => {
    const y = 118 + idx * 46;
    ctx.fillStyle = it.dot;
    ctx.beginPath();
    ctx.arc(26, y, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '700 14px Inter, system-ui, sans-serif';
    ctx.fillText(it.label, 42, y + 1);
    ctx.fillStyle = '#334155';
    ctx.fillRect(14, y + 20, w - 28, 1);
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createEscalatorStepTexture() {
  const w = 128;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  // Ribbed dark anodized aluminum escalator treads
  ctx.fillStyle = '#1f2937';
  ctx.fillRect(0, 0, w, h);

  // Fine longitudinal anti-slip grooves
  ctx.fillStyle = '#374151';
  for (let x = 4; x < w; x += 6) {
    ctx.fillRect(x, 0, 2, h);
  }

  // Horizontal step risers & crisp yellow safety nosing lines (8 steps per tile)
  const stepH = h / 8;
  for (let y = 0; y < h; y += stepH) {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, y, w, 4);
    ctx.fillStyle = '#eab308';
    ctx.fillRect(4, y + 4, w - 8, 3);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(0, y + stepH - 2, w, 2);
  }

  // Yellow side demarcation stripes
  ctx.fillStyle = '#ca8a04';
  ctx.fillRect(0, 0, 4, h);
  ctx.fillRect(w - 4, 0, 4, h);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 3);
  tex.anisotropy = 4;
  return tex;
}

// ============================================================================
// INSTANCED MESH HELPER
// ============================================================================

function makeInstancedMesh(geometry, material, transforms) {
  if (!transforms.length) return null;
  const mesh = new THREE.InstancedMesh(geometry, material, transforms.length);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < transforms.length; i++) {
    const tr = transforms[i];
    dummy.position.set(tr.x || 0, tr.y || 0, tr.z || 0);
    dummy.rotation.set(tr.rx || 0, tr.ry || 0, tr.rz || 0);
    dummy.scale.set(tr.sx ?? 1, tr.sy ?? 1, tr.sz ?? 1);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  }
  mesh.instanceMatrix.needsUpdate = true;
  return mesh;
}

// ============================================================================
// 1. REALISTIC ARCHITECTURAL RÉSO UNDERGROUND CITY (N-1)
// ============================================================================

export function buildResoUndergroundCity(resoGroup, latLonToWorld, resoLinks) {
  const resoCurves = [];
  const gcPos = latLonToWorld(45.4997, -73.5670);

  // 4 Subterranean Concourse Plazas complementing Gare Centrale's 30x22 Art Deco Hall
  const PLAZAS = [
    { name: 'Place Ville Marie',      lat: 45.5015,  lon: -73.5684, radius: 7.0, ringColor: 0xfef3c7 },
    { name: 'Centre Eaton / McGill',  lat: 45.5028,  lon: -73.5706, radius: 6.6, ringColor: 0xffe4b5 },
    { name: '1000 DLG / Bonaventure', lat: 45.49824, lon: -73.56627, radius: 6.4, ringColor: 0xe0f2fe },
    { name: 'Cour Windsor / C. Bell', lat: 45.4968,  lon: -73.5690, radius: 6.2, ringColor: 0xfde68a },
  ].map((pl) => ({ ...pl, ...latLonToWorld(pl.lat, pl.lon) }));

  // Helper: check if world point (x, z) lies inside Gare Centrale's 30x22 Grand Hall footprint
  const isInsideGrandHall = (x, z, pad = 0.6) => {
    const dx = x - gcPos.x;
    const dz = z - gcPos.z;
    // Inverse rotY(MTL_GRID_YAW): localX = dx*cos - dz*sin, localZ = dx*sin + dz*cos
    const lx = dx * COS_MTL - dz * SIN_MTL;
    const lz = dx * SIN_MTL + dz * COS_MTL;
    return Math.abs(lx) < 14.5 - pad && Math.abs(lz) < 10.5 - pad;
  };

  // Helper: check if world point (x, z) lies inside one of the 4 concourse plazas
  const isInsidePlaza = (x, z, margin = 0.4) => {
    for (let i = 0; i < PLAZAS.length; i++) {
      const pl = PLAZAS[i];
      if (Math.hypot(x - pl.x, z - pl.z) < pl.radius - margin) return true;
    }
    return false;
  };

  // Shared PBR architectural materials
  const terrazzoTex = createTerrazzoTexture();
  const terrazzoMat = new THREE.MeshStandardMaterial({
    map: terrazzoTex,
    color: 0xd4d4d8,
    roughness: 0.36,
    metalness: 0.08,
  });
  const graniteCurbMat = new THREE.MeshStandardMaterial({
    color: 0x27272a,
    roughness: 0.58,
    metalness: 0.14,
  });
  const aluminumMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    roughness: 0.28,
    metalness: 0.78,
  });
  const glassWallMat = new THREE.MeshPhysicalMaterial({
    color: 0xcbe3f5,
    transparent: true,
    opacity: 0.24,
    roughness: 0.12,
    metalness: 0.12,
    depthWrite: false,
  });
  const soffitRibMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.48,
    metalness: 0.45,
  });
  const warmLightMat = new THREE.MeshBasicMaterial({ color: 0xfff1d6 });
  const vitrineTex = createGalleryVitrineTexture();
  const vitrineMat = new THREE.MeshStandardMaterial({
    map: vitrineTex,
    emissiveMap: vitrineTex,
    emissive: new THREE.Color(0xffc978),
    emissiveIntensity: 0.55,
    roughness: 0.3,
    side: THREE.DoubleSide,
  });

  const deckTransforms = [];
  const padTransforms = [];
  const curbTransforms = [];
  const glassTransforms = [];
  const mullionTransforms = [];
  const ribTransforms = [];
  const lightTransforms = [];
  const vitrineTransforms = [];

  const seenPads = new Set();
  const addPad = (x, z) => {
    const key = `${Math.round(x * 2)},${Math.round(z * 2)}`;
    if (seenPads.has(key) || isInsideGrandHall(x, z, 1.0) || isInsidePlaza(x, z, 0.8)) return;
    seenPads.add(key);
    padTransforms.push({ x, y: 0.12, z });
  };

  // Sample every RÉSO corridor polyline into crisp flat architectural gallery segments
  resoLinks.forEach((pts) => {
    const vPts = pts.map(([lat, lon]) => {
      const p = latLonToWorld(lat, lon);
      return new THREE.Vector3(p.x, 0.28, p.z);
    });
    const curve = new THREE.CatmullRomCurve3(vPts, false, 'centripetal', 0.25);
    resoCurves.push(curve);

    // Add seamless circular junction pads at each waypoint
    vPts.forEach((vp) => addPad(vp.x, vp.z));

    const totalLen = curve.getLength();
    const segCount = Math.max(4, Math.round(totalLen / 3.4));

    for (let i = 0; i < segCount; i++) {
      const p0 = curve.getPointAt(i / segCount);
      const p1 = curve.getPointAt((i + 1) / segCount);
      const midX = (p0.x + p1.x) * 0.5;
      const midZ = (p0.z + p1.z) * 0.5;

      // Never collide with Gare Centrale's 30x22 Art Deco Grand Hall interior
      if (isInsideGrandHall(midX, midZ, 0.2)) continue;

      const dx = p1.x - p0.x;
      const dz = p1.z - p0.z;
      const segLen = Math.hypot(dx, dz);
      if (segLen < 0.2) continue;

      const yaw = Math.atan2(dx, dz);
      const nx = dz / segLen;   // unit right perpendicular in XZ
      const nz = -dx / segLen;

      // Wide flat terrazzo walkway deck (slight overlap along Z to seal curve bends cleanly)
      deckTransforms.push({
        x: midX,
        y: 0.12,
        z: midZ,
        ry: yaw,
        sx: 3.3,
        sy: 0.24,
        sz: segLen + 0.42,
      });

      // Open seamlessly when entering a concourse plaza (deck continues, side walls open up)
      if (isInsidePlaza(midX, midZ, 0.2)) continue;

      // Both sides: dark granite curbs, sleek glass balustrades, aluminum mullions & top rail
      for (const side of [-1, 1]) {
        const sx = midX + nx * (1.64 * side);
        const sz = midZ + nz * (1.64 * side);

        curbTransforms.push({
          x: sx,
          y: 0.32,
          z: sz,
          ry: yaw,
          sx: 0.18,
          sy: 0.24,
          sz: segLen + 0.18,
        });
        glassTransforms.push({
          x: sx,
          y: 1.38,
          z: sz,
          ry: yaw,
          sx: 0.06,
          sy: 1.88,
          sz: segLen + 0.08,
        });
        // Top brushed-aluminum coping rail
        mullionTransforms.push({
          x: sx,
          y: 2.34,
          z: sz,
          ry: yaw,
          sx: 0.11,
          sy: 0.08,
          sz: segLen + 0.14,
        });
        // Vertical mullion post at segment start
        mullionTransforms.push({
          x: p0.x + nx * (1.64 * side),
          y: 1.32,
          z: p0.z + nz * (1.64 * side),
          ry: yaw,
          sx: 0.09,
          sy: 2.08,
          sz: 0.09,
        });
      }

      // Subtle warm recessed overhead ceiling soffit ribs & warm light strips every 2 segments
      if (i % 2 === 0) {
        ribTransforms.push({
          x: midX,
          y: 2.48,
          z: midZ,
          ry: yaw,
          sx: 3.45,
          sy: 0.14,
          sz: 0.38,
        });
        lightTransforms.push({
          x: midX,
          y: 2.4,
          z: midZ,
          ry: yaw,
          sx: 2.75,
          sy: 0.05,
          sz: 0.14,
        });
      }

      // Warm illuminated boutique / café vitrine bays along the main axes (every 3rd segment)
      if (i % 3 === 1 && segLen >= 2.2) {
        const side = (i % 6 === 1) ? 1 : -1;
        const vx = midX + nx * (1.76 * side);
        const vz = midZ + nz * (1.76 * side);
        vitrineTransforms.push({
          x: vx,
          y: 1.28,
          z: vz,
          ry: yaw + (side > 0 ? -Math.PI / 2 : Math.PI / 2),
          sx: Math.min(3.4, segLen * 0.92),
          sy: 1.72,
          sz: 1,
        });
      }
    }
  });

  const addIfNonNull = (m) => { if (m) resoGroup.add(m); };
  addIfNonNull(makeInstancedMesh(new THREE.BoxGeometry(1, 1, 1), terrazzoMat, deckTransforms));
  addIfNonNull(makeInstancedMesh(new THREE.CylinderGeometry(1.85, 1.92, 0.24, 18), terrazzoMat, padTransforms));
  addIfNonNull(makeInstancedMesh(new THREE.BoxGeometry(1, 1, 1), graniteCurbMat, curbTransforms));
  addIfNonNull(makeInstancedMesh(new THREE.BoxGeometry(1, 1, 1), glassWallMat, glassTransforms));
  addIfNonNull(makeInstancedMesh(new THREE.BoxGeometry(1, 1, 1), aluminumMat, mullionTransforms));
  addIfNonNull(makeInstancedMesh(new THREE.BoxGeometry(1, 1, 1), soffitRibMat, ribTransforms));
  addIfNonNull(makeInstancedMesh(new THREE.BoxGeometry(1, 1, 1), warmLightMat, lightTransforms));
  addIfNonNull(makeInstancedMesh(new THREE.PlaneGeometry(1, 1), vitrineMat, vitrineTransforms));

  // Build the 4 Subterranean Concourse Plazas (batched where shared!)
  const plazaWoodMat = new THREE.MeshStandardMaterial({ color: 0x7c4a26, roughness: 0.52, metalness: 0.08 });
  const totemBodyMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.38, metalness: 0.6 });
  const totemFaceMat = new THREE.MeshBasicMaterial({ map: createResoTotemTexture() });

  const plazaColTransforms = [];
  const plazaBenchWoodTransforms = [];
  const plazaBenchLegTransforms = [];
  const totemBodyTransforms = [];
  const totemFaceTransforms = [];

  PLAZAS.forEach((pl) => {
    // Terrazzo plaza floor disc + dark granite outer border rim
    const floor = new THREE.Mesh(new THREE.CylinderGeometry(pl.radius, pl.radius + 0.25, 0.28, 28), terrazzoMat);
    floor.position.set(pl.x, 0.13, pl.z);
    resoGroup.add(floor);

    const rim = new THREE.Mesh(new THREE.TorusGeometry(pl.radius, 0.16, 8, 32), graniteCurbMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.set(pl.x, 0.27, pl.z);
    resoGroup.add(rim);

    // Overhead illuminated architectural atrium skylight halo
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(pl.radius * 0.62, 0.12, 8, 32),
      new THREE.MeshBasicMaterial({ color: pl.ringColor })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.set(pl.x, 2.95, pl.z);
    resoGroup.add(ring);

    const ringFrame = new THREE.Mesh(new THREE.TorusGeometry(pl.radius * 0.64, 0.16, 8, 32), aluminumMat);
    ringFrame.rotation.x = Math.PI / 2;
    ringFrame.position.set(pl.x, 3.04, pl.z);
    resoGroup.add(ringFrame);

    // 4 slender brushed-steel atrium columns & 4 perimeter benches (clear of central walkways!)
    for (let k = 0; k < 4; k++) {
      const a = MTL_GRID_YAW + (k * Math.PI) / 2 + Math.PI / 4;
      const cr = pl.radius * 0.64;
      plazaColTransforms.push({ x: pl.x + Math.cos(a) * cr, y: 1.62, z: pl.z + Math.sin(a) * cr });

      const br = pl.radius * 0.74;
      const bx = pl.x + Math.cos(a) * br;
      const bz = pl.z + Math.sin(a) * br;
      plazaBenchWoodTransforms.push({ x: bx, y: 0.68, z: bz, ry: -a });
      plazaBenchLegTransforms.push({ x: bx, y: 0.44, z: bz, ry: -a });
    }

    // Clean Montreal RÉSO wayfinding totem on plaza edge
    const ta = MTL_GRID_YAW + Math.PI * 0.75;
    const tx = pl.x + Math.cos(ta) * (pl.radius * 0.56);
    const tz = pl.z + Math.sin(ta) * (pl.radius * 0.56);
    const tryaw = -ta + Math.PI / 2;
    totemBodyTransforms.push({ x: tx, y: 1.22, z: tz, ry: tryaw });
    // Front & back signage faces
    const fnx = Math.sin(tryaw) * 0.13;
    const fnz = Math.cos(tryaw) * 0.13;
    totemFaceTransforms.push({ x: tx + fnx, y: 1.24, z: tz + fnz, ry: tryaw });
    totemFaceTransforms.push({ x: tx - fnx, y: 1.24, z: tz - fnz, ry: tryaw + Math.PI });
  });

  addIfNonNull(makeInstancedMesh(new THREE.CylinderGeometry(0.14, 0.16, 2.8, 10), aluminumMat, plazaColTransforms));
  addIfNonNull(makeInstancedMesh(new THREE.BoxGeometry(0.54, 0.1, 1.9), plazaWoodMat, plazaBenchWoodTransforms));
  addIfNonNull(makeInstancedMesh(new THREE.BoxGeometry(0.4, 0.36, 1.6), aluminumMat, plazaBenchLegTransforms));
  addIfNonNull(makeInstancedMesh(new THREE.BoxGeometry(0.58, 1.9, 0.24), totemBodyMat, totemBodyTransforms));
  addIfNonNull(makeInstancedMesh(new THREE.PlaneGeometry(0.52, 1.78), totemFaceMat, totemFaceTransforms));

  return { resoCurves };
}

// ============================================================================
// 2. REALISTIC ARCHITECTURAL 3D DUAL-LANE ESCALATORS (dynamicConnectors)
// ============================================================================

export function buildRealisticEscalators(connectorsGroup, levels, connectorSpecs, latLonToWorld) {
  const STEPS_PER_ESCALATOR = 14;

  // Shared high-realism architectural escalator materials
  const stainlessMat = new THREE.MeshStandardMaterial({
    color: 0xb8c4d0,
    metalness: 0.82,
    roughness: 0.26,
  });
  const darkTrussMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    metalness: 0.65,
    roughness: 0.44,
  });
  const combPlateMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    metalness: 0.72,
    roughness: 0.38,
  });
  const glassBalustradeMat = new THREE.MeshPhysicalMaterial({
    color: 0xdbeafe,
    transparent: true,
    opacity: 0.28,
    roughness: 0.1,
    metalness: 0.1,
    depthWrite: false,
  });
  const rubberHandrailMat = new THREE.MeshStandardMaterial({
    color: 0x111827,
    roughness: 0.72,
    metalness: 0.08,
  });
  const ledHandrailMat = new THREE.MeshBasicMaterial({ color: 0xffe8b6 });
  const stepTex = createEscalatorStepTexture();
  const stepDeckMat = new THREE.MeshStandardMaterial({
    map: stepTex,
    color: 0xcbd5e1,
    metalness: 0.58,
    roughness: 0.42,
  });
  const step3dMat = new THREE.MeshStandardMaterial({
    color: 0x27303f,
    metalness: 0.62,
    roughness: 0.42,
  });
  const safetyNosingMat = new THREE.MeshBasicMaterial({ color: 0xeab308 });

  // Shared unit geometries
  const landingPlateGeo = new THREE.BoxGeometry(1.96, 0.14, 1.15);
  const combGeo = new THREE.BoxGeometry(1.74, 0.04, 0.18);
  const accentStripGeo = new THREE.BoxGeometry(1.72, 0.03, 0.08);
  const newelPostGeo = new THREE.BoxGeometry(0.11, 0.72, 0.55);
  const newelGlassGeo = new THREE.BoxGeometry(0.04, 0.54, 0.48);
  const newelRailGeo = new THREE.BoxGeometry(0.09, 0.07, 0.58);

  const sideTrussGeo = new THREE.BoxGeometry(0.14, 0.44, 1.0);
  const soffitGeo = new THREE.BoxGeometry(1.94, 0.12, 1.0);
  const centerSpineGeo = new THREE.BoxGeometry(0.12, 0.34, 1.0);
  const balustradeGeo = new THREE.BoxGeometry(0.04, 0.56, 1.0);
  const handrailGeo = new THREE.BoxGeometry(0.09, 0.07, 1.0);
  const ledGeo = new THREE.BoxGeometry(0.03, 0.03, 1.0);
  const stepDeckGeo = new THREE.BoxGeometry(0.76, 0.08, 1.0);

  // Build one horizontal landing assembly (top or bottom)
  const makeLandingGroup = (accentHex, isTop) => {
    const g = new THREE.Group();
    const dir = isTop ? -1 : 1; // extends away from slope onto floor

    const plate = new THREE.Mesh(landingPlateGeo, stainlessMat);
    plate.position.set(0, -0.05, dir * 0.52);
    g.add(plate);

    const comb = new THREE.Mesh(combGeo, combPlateMat);
    comb.position.set(0, 0.025, dir * 0.06);
    g.add(comb);

    // Subtle transit-line color accent inlaid flush in landing plate
    const accent = new THREE.Mesh(accentStripGeo, new THREE.MeshBasicMaterial({ color: accentHex }));
    accent.position.set(0, 0.025, dir * 0.96);
    g.add(accent);

    // Dual-lane left, center & right stainless/glass newel entries with rubber handrails
    [-0.92, 0, 0.92].forEach((nx) => {
      const post = new THREE.Mesh(newelPostGeo, stainlessMat);
      post.position.set(nx, 0.36, dir * 0.28);
      g.add(post);

      const gl = new THREE.Mesh(newelGlassGeo, glassBalustradeMat);
      gl.position.set(nx, 0.44, dir * 0.62);
      g.add(gl);

      const rail = new THREE.Mesh(newelRailGeo, rubberHandrailMat);
      rail.position.set(nx, 0.74, dir * 0.32);
      g.add(rail);
    });

    return g;
  };

  // Shared InstancedMeshes for crisp 3D horizontal stair treads + yellow safety nosing across ALL escalators!
  const totalSteps = connectorSpecs.length * STEPS_PER_ESCALATOR;
  const stepTreadInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1.68, 0.1, 0.34), step3dMat, totalSteps);
  const stepNosingInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1.66, 0.025, 0.05), safetyNosingMat, totalSteps);
  stepTreadInst.frustumCulled = false;
  stepNosingInst.frustumCulled = false;
  connectorsGroup.add(stepTreadInst, stepNosingInst);

  const dynamicConnectors = connectorSpecs.map((spec, index) => {
    const basePt = latLonToWorld(spec.lat, spec.lon);
    const horizLen = Math.max(0.5, Math.hypot(spec.dx, spec.dz));
    const hDirX = spec.dx / horizLen;
    const hDirZ = spec.dz / horizLen;
    const yaw = Math.atan2(hDirX, hDirZ);
    const sideAxis = new THREE.Vector3(hDirZ, 0, -hDirX);

    const rootGroup = new THREE.Group();
    rootGroup.position.set(basePt.x, 0, basePt.z);
    rootGroup.rotation.y = yaw;
    connectorsGroup.add(rootGroup);

    const topLanding = makeLandingGroup(spec.color, true);
    const bottomLanding = makeLandingGroup(spec.color, false);
    rootGroup.add(topLanding, bottomLanding);

    // Inclined dual-lane escalator truss & glass balustrade unit (unit Z = 1.0, scaled by slopeLen)
    const slopeGroup = new THREE.Group();
    const soffit = new THREE.Mesh(soffitGeo, darkTrussMat);
    soffit.position.set(0, -0.24, 0);
    slopeGroup.add(soffit);

    const spine = new THREE.Mesh(centerSpineGeo, stainlessMat);
    spine.position.set(0, 0.02, 0);
    slopeGroup.add(spine);

    [-0.92, 0.92].forEach((sx) => {
      const truss = new THREE.Mesh(sideTrussGeo, stainlessMat);
      truss.position.set(sx, -0.04, 0);
      slopeGroup.add(truss);

      const led = new THREE.Mesh(ledGeo, ledHandrailMat);
      led.position.set(sx * 0.92, 0.66, 0);
      slopeGroup.add(led);
    });

    [-0.92, 0, 0.92].forEach((bx) => {
      const glass = new THREE.Mesh(balustradeGeo, glassBalustradeMat);
      glass.position.set(bx, 0.44, 0);
      slopeGroup.add(glass);

      const rail = new THREE.Mesh(handrailGeo, rubberHandrailMat);
      rail.position.set(bx, 0.74, 0);
      slopeGroup.add(rail);
    });

    // Dual-lane ribbed step decks (left & right lanes)
    [-0.46, 0.46].forEach((lx) => {
      const deck = new THREE.Mesh(stepDeckGeo, stepDeckMat);
      deck.position.set(lx, 0.03, 0);
      slopeGroup.add(deck);
    });

    rootGroup.add(slopeGroup);

    return {
      spec,
      index,
      basePt,
      horizLen,
      hDirX,
      hDirZ,
      yaw,
      sideAxis,
      mesh: rootGroup,
      topLanding,
      bottomLanding,
      slopeGroup,
      startVec: new THREE.Vector3(),
      endVec: new THREE.Vector3(),
    };
  });

  // Pre-allocated scratch objects for zero-GC updates
  const stepDummy = new THREE.Object3D();
  const nosingDummy = new THREE.Object3D();

  function updateVerticalConnectors() {
    for (let i = 0; i < dynamicConnectors.length; i++) {
      const c = dynamicConnectors[i];
      const fromLvl = levels[c.spec.from];
      const toLvl = levels[c.spec.to];
      const visible = Boolean(fromLvl.visible && toLvl.visible);
      c.mesh.visible = visible;

      const yTop = fromLvl.group.position.y + 0.12;
      const yBot = toLvl.group.position.y + 0.12;
      const dy = yTop - yBot;
      const slopeLen = Math.max(0.5, Math.hypot(c.horizLen, dy));
      const pitch = Math.atan2(dy, c.horizLen);

      // Anchor flush top & bottom stainless landings to each level's floor
      c.topLanding.position.set(0, yTop, 0);
      c.bottomLanding.position.set(0, yBot, c.horizLen);

      // Align inclined dual-lane truss & glass balustrades cleanly between landings
      c.slopeGroup.position.set(0, (yTop + yBot) * 0.5, c.horizLen * 0.5);
      c.slopeGroup.rotation.set(pitch, 0, 0);
      c.slopeGroup.scale.set(1, 1, slopeLen);

      // Expose commuter step-path endpoints (slightly above treads so riders stand ON the steps)
      c.startVec.set(c.basePt.x, yTop + 0.24, c.basePt.z);
      c.endVec.set(c.basePt.x + c.spec.dx, yBot + 0.24, c.basePt.z + c.spec.dz);

      // Position horizontal 3D stair treads + yellow safety nosings along the slope
      const baseIdx = c.index * STEPS_PER_ESCALATOR;
      for (let s = 0; s < STEPS_PER_ESCALATOR; s++) {
        const idx = baseIdx + s;
        if (!visible) {
          stepDummy.scale.set(0, 0, 0);
          stepDummy.updateMatrix();
          stepTreadInst.setMatrixAt(idx, stepDummy.matrix);
          stepNosingInst.setMatrixAt(idx, stepDummy.matrix);
          continue;
        }
        const t = (s + 0.5) / STEPS_PER_ESCALATOR;
        const sx = c.basePt.x + c.spec.dx * t;
        const sy = yTop - dy * t + 0.04;
        const sz = c.basePt.z + c.spec.dz * t;

        stepDummy.position.set(sx, sy, sz);
        stepDummy.rotation.set(0, c.yaw, 0);
        stepDummy.scale.set(1, 1, 1);
        stepDummy.updateMatrix();
        stepTreadInst.setMatrixAt(idx, stepDummy.matrix);

        nosingDummy.position.set(sx + c.hDirX * 0.14, sy + 0.055, sz + c.hDirZ * 0.14);
        nosingDummy.rotation.set(0, c.yaw, 0);
        nosingDummy.scale.set(1, 1, 1);
        nosingDummy.updateMatrix();
        stepNosingInst.setMatrixAt(idx, nosingDummy.matrix);
      }
    }

    stepTreadInst.instanceMatrix.needsUpdate = true;
    stepNosingInst.instanceMatrix.needsUpdate = true;
  }

  updateVerticalConnectors();
  return { dynamicConnectors, updateVerticalConnectors };
}
