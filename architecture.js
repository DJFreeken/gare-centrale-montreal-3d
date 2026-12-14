import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { latLonToWorld, METERS_PER_UNIT } from './geo.js';
import { createBuildingMaps, createBedrockTexture } from './textures.js';
import { buildCityDetails } from './city-details.js';
import { buildStationInteriors } from './station-interiors.js';
import { buildArchitecturalGround } from './ground-3d.js';
import { buildResoUndergroundCity, buildRealisticEscalators } from './reso-escalators.js';

const MTL_GRID_YAW = (51.5 * Math.PI) / 180;
const RAIL_YAW = MTL_GRID_YAW - Math.PI / 2;

export function makeLabel(text, color = '#f8fafc', bg = 'rgba(10, 15, 28, 0.84)', scale = 1) {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  const fontSize = 30;
  ctx.font = `600 ${fontSize}px Inter, system-ui, sans-serif`;
  const textWidth = ctx.measureText(text).width;
  const padX = 20;
  const padY = 11;
  canvas.width = Math.ceil(textWidth + padX * 2);
  canvas.height = Math.ceil(fontSize + padY * 2);

  ctx.fillStyle = bg;
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(4, 4, canvas.width - 8, canvas.height - 8, 14);
  ctx.fill();
  ctx.stroke();

  ctx.font = `600 ${fontSize}px Inter, system-ui, sans-serif`;
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, canvas.width / 2, canvas.height / 2 + 1);

  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 4;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  const aspect = canvas.width / canvas.height;
  sprite.scale.set(2.2 * aspect * scale, 2.2 * scale, 1);
  sprite.renderOrder = 20;
  return sprite;
}

function makeGpsCurve(waypoints, y = 0) {
  const pts = waypoints.map(([lat, lon]) => {
    const p = latLonToWorld(lat, lon);
    return new THREE.Vector3(p.x, y, p.z);
  });
  return new THREE.CatmullRomCurve3(pts, false, 'centripetal', 0.25);
}

function offsetLatLonPerp(lat, lon, offsetMeters, bearingDeg = 325) {
  const perpRad = ((bearingDeg + 90) * Math.PI) / 180;
  const dEast = Math.sin(perpRad) * offsetMeters;
  const dNorth = Math.cos(perpRad) * offsetMeters;
  const dLat = dNorth / 111100;
  const dLon = dEast / (111100 * Math.cos((lat * Math.PI) / 180));
  return [lat + dLat, lon + dLon];
}

/**
 * Loads all 626 real OpenStreetMap 3D buildings & 253 road segments of Downtown Montreal,
 * extrudes every real polygon with properly tiled PBR facade windows & dark gravel roofs,
 * and returns merged high-FPS meshes + road curves for live surface traffic!
 */
async function loadRealMontrealCity(surfGroup, buildingMaterials, architecturalGround, buildingColliders) {
  const res = await fetch('./montreal_osm.json');
  const data = await res.json();

  // Build real merged 3D Montreal streets from OSM road segments
  if (architecturalGround && data.roads) {
    architecturalGround.buildRoadsFromOsm(data.roads);
  }

  // Properly repeating PBR facade maps for world-unit ExtrudeGeometry UVs!
  const setupTileTex = (maps, rx, ry) => {
    [maps.map, maps.roughnessMap, maps.emissiveMap].forEach((t) => {
      if (!t) return;
      t.wrapS = THREE.RepeatWrapping;
      t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(rx, ry);
    });
    return maps;
  };

  const glassMaps = setupTileTex(createBuildingMaps('glass', 8, 10), 0.11, 0.11);
  const limestoneMaps = setupTileTex(createBuildingMaps('limestone', 6, 8), 0.12, 0.12);
  const sandstoneMaps = setupTileTex(createBuildingMaps('sandstone', 6, 6), 0.13, 0.13);
  const brutalMaps = setupTileTex(createBuildingMaps('brutalist', 7, 5), 0.12, 0.12);

  const roofMat = new THREE.MeshStandardMaterial({
    color: 0x242a34,
    roughness: 0.9,
    metalness: 0.1,
    side: THREE.DoubleSide,
  });

  const makeWallMat = (maps, tint, emHex, emIntensity, roughness, metalness) => {
    const m = new THREE.MeshStandardMaterial({
      map: maps.map,
      roughnessMap: maps.roughnessMap,
      emissiveMap: maps.emissiveMap,
      emissive: new THREE.Color(emHex),
      emissiveIntensity: emIntensity,
      color: tint,
      roughness,
      metalness,
      transparent: true,
      opacity: 0.92,
    });
    buildingMaterials.push(m);
    return m;
  };

  const styleMats = {
    glass:     makeWallMat(glassMaps,     0xdbe8f6, 0xd8d2c5, 0.22, 1.0, 0.52),
    limestone: makeWallMat(limestoneMaps, 0xe4e0d8, 0xd4cbb8, 0.14, 1.0, 0.08),
    sandstone: makeWallMat(sandstoneMaps, 0xdac8ba, 0xcabca8, 0.12, 1.0, 0.06),
    brutalist: makeWallMat(brutalMaps,    0xc9ced6, 0xbfc7d1, 0.08, 1.0, 0.10),
  };

  const buckets = { glass: [], limestone: [], sandstone: [], brutalist: [] };
  const roofGeos = [];

  data.buildings.forEach((b) => {
    if (!b.p || b.p.length < 3) return;
    const hUnits = Math.max(1.5, (b.h - (b.mh || 0)) / METERS_PER_UNIT);
    const minY = (b.mh || 0) / METERS_PER_UNIT;

    const worldPts = [];
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    const shape = new THREE.Shape();
    b.p.forEach(([lat, lon], idx) => {
      const pt = latLonToWorld(lat, lon);
      worldPts.push(pt);
      if (pt.x < minX) minX = pt.x;
      if (pt.x > maxX) maxX = pt.x;
      if (pt.z < minZ) minZ = pt.z;
      if (pt.z > maxZ) maxZ = pt.z;
      if (idx === 0) shape.moveTo(pt.x, -pt.z);
      else shape.lineTo(pt.x, -pt.z);
    });
    shape.closePath();

    // Collect 2D world-space footprint collider for ground-level buildings
    if (buildingColliders && (b.mh || 0) < 4 && worldPts.length >= 3) {
      buildingColliders.push({ minX, maxX, minZ, maxZ, pts: worldPts });
    }

    try {
      const geo = new THREE.ExtrudeGeometry(shape, {
        depth: hUnits,
        bevelEnabled: false,
      });
      geo.rotateX(-Math.PI / 2);
      if (minY > 0.01) geo.translate(0, minY, 0);

      // Clean solid dark architectural roof cap (eliminates windows on rooftops!)
      const rGeo = new THREE.ShapeGeometry(shape);
      rGeo.rotateX(-Math.PI / 2);
      rGeo.translate(0, minY + hUnits + 0.15, 0);
      roofGeos.push(rGeo);

      const nameLow = (b.n || '').toLowerCase();
      const matLow = (b.m || '').toLowerCase();
      let bucket = 'limestone';
      if (nameLow.includes('windsor') || nameLow.includes('cathédrale') || matLow.includes('brick') || matLow.includes('sandstone')) {
        bucket = 'sandstone';
      } else if (nameLow.includes('bonaventure') || nameLow.includes('centre bell') || matLow.includes('concrete')) {
        bucket = 'brutalist';
      } else if (b.h >= 75 || matLow.includes('glass') || nameLow.includes('ville marie') || nameLow.includes('gauchetière') || nameLow.includes('bourse') || nameLow.includes('deloitte') || nameLow.includes('canadiens')) {
        bucket = 'glass';
      }
      buckets[bucket].push(geo);
    } catch {
      // Skip degenerate OSM polygons safely
    }
  });

  // Merge each architectural style into 1 single high-FPS mesh (single material => zero group mismatch!)
  Object.entries(buckets).forEach(([key, geos]) => {
    if (!geos.length) return;
    const merged = mergeGeometries(geos, false);
    if (!merged) return;
    const mesh = new THREE.Mesh(merged, styleMats[key]);
    mesh.position.y = 0.08;
    surfGroup.add(mesh);
    geos.forEach((g) => g.dispose());
  });

  if (roofGeos.length) {
    const mergedRoofs = mergeGeometries(roofGeos, false);
    if (mergedRoofs) {
      const roofMesh = new THREE.Mesh(mergedRoofs, roofMat);
      roofMesh.position.y = 0.08;
      surfGroup.add(roofMesh);
    }
    roofGeos.forEach((g) => g.dispose());
  }

  // Build road polylines for live glowing street traffic!
  const roadCurves = [];
  data.roads.forEach((r) => {
    if (!r.p || r.p.length < 2) return;
    const pts = r.p.map(([lat, lon]) => {
      const p = latLonToWorld(lat, lon);
      return new THREE.Vector3(p.x, 0.32, p.z);
    });
    const curve = new THREE.CatmullRomCurve3(pts);
    if (curve.getLength() > 14) roadCurves.push(curve);
  });

  return roadCurves;
}

/**
 * Full GPS-accurate Downtown Montreal Underground Complex:
 * 626 real extruded OSM Montreal buildings + Esri Satellite Earth + Hero Architectural Crowns
 * + exact GPS underground levels (RÉSO, REM/Tunnel Mont-Royal, EXO3, Lucien-L'Allier EXO 1/2/4, VIA, 3-station STM Orange Line).
 */
export function buildGareCentraleArchitecture(scene) {
  const levels = {
    surface: { group: new THREE.Group(), baseY: 14,  explodeOffset: 18,  visible: true },
    reso:    { group: new THREE.Group(), baseY: 5,   explodeOffset: 6.5, visible: true },
    rail:    { group: new THREE.Group(), baseY: -4,  explodeOffset: -6,  visible: true },
    metro:   { group: new THREE.Group(), baseY: -15, explodeOffset: -18, visible: true },
  };

  Object.values(levels).forEach((lvl) => {
    lvl.group.position.y = lvl.baseY;
    scene.add(lvl.group);
  });

  const bedrockTex = createBedrockTexture();
  const buildingMaterials = [];
  const buildingColliders = [];

  const copperMat = new THREE.MeshStandardMaterial({
    color: 0x2e8b6f,
    metalness: 0.55,
    roughness: 0.38,
    transparent: true,
    opacity: 0.94,
  });
  buildingMaterials.push(copperMat);

  // =========================================================================
  // LEVEL 0: PURE 3D ARCHITECTURAL GROUND + REAL OSM STREETS, PARKS & BUILDINGS
  // =========================================================================
  const surf = levels.surface.group;
  const architecturalGround = buildArchitecturalGround(surf, latLonToWorld);

  // Clean hollow perimeter rim around the 430x430 architectural urban base deck
  const rimMat = new THREE.MeshStandardMaterial({ map: bedrockTex, roughness: 0.92, transparent: true, opacity: 0.78 });
  const rimSize = 430;
  const rimThick = 2.5;
  const rimH = 2.2;
  [
    [rimSize, rimH, rimThick, 0, -rimSize / 2],
    [rimSize, rimH, rimThick, 0, rimSize / 2],
    [rimThick, rimH, rimSize, -rimSize / 2, 0],
    [rimThick, rimH, rimSize, rimSize / 2, 0],
  ].forEach(([w, h, d, dx, dz]) => {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), rimMat);
    bar.position.set(dx, -1.15, dz);
    surf.add(bar);
  });

  // Hero architectural crowns & iconic glowing Montreal details layered seamlessly on the real OSM footprints!
  // 1. Place Ville Marie Rotating Beacon (188 m => 47 units)
  const pvmPos = latLonToWorld(45.5015, -73.5684);
  const pvmBeacon = new THREE.Mesh(
    new THREE.CylinderGeometry(0.6, 0.6, 2.2, 12),
    new THREE.MeshBasicMaterial({ color: 0xfff3a8 })
  );
  pvmBeacon.position.set(pvmPos.x, 48.5, pvmPos.z);
  surf.add(pvmBeacon);

  // 2. 1000 De La Gauchetière Oxidized Green Copper Pyramid Crown
  const dlgPos = latLonToWorld(45.49824, -73.56627);
  const dlgSpire = new THREE.Mesh(new THREE.ConeGeometry(7.8, 11.5, 4), copperMat);
  dlgSpire.rotation.y = MTL_GRID_YAW + Math.PI / 4;
  dlgSpire.position.set(dlgPos.x, 54.5, dlgPos.z);
  surf.add(dlgSpire);

  // 3. 1250 René-Lévesque Iconic Glowing White/Blue Spire (west of Cathedral!)
  const rl1250Pos = latLonToWorld(45.4971, -73.5704);
  const rlSpire = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.55, 11.5, 8),
    new THREE.MeshBasicMaterial({ color: 0xbae6fd })
  );
  rlSpire.position.set(rl1250Pos.x, 54.0, rl1250Pos.z);
  surf.add(rlSpire);

  // 4. Centre Bell Glowing Montreal Canadiens Tricolore Roof Halo
  const cbPos = latLonToWorld(45.49615, -73.56935);
  const cbHalo = new THREE.Group();
  const chRed = new THREE.Mesh(new THREE.TorusGeometry(13.5, 0.34, 8, 40), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
  chRed.rotation.x = Math.PI / 2;
  chRed.scale.set(1.22, 0.88, 1);
  const chBlue = new THREE.Mesh(new THREE.TorusGeometry(11.2, 0.25, 8, 40), new THREE.MeshBasicMaterial({ color: 0x3b82f6 }));
  chBlue.rotation.x = Math.PI / 2;
  chBlue.scale.set(1.22, 0.88, 1);
  chBlue.position.y = 0.25;
  cbHalo.add(chRed, chBlue);
  cbHalo.position.set(cbPos.x, 11.2, cbPos.z);
  cbHalo.rotation.y = MTL_GRID_YAW;
  surf.add(cbHalo);

  // 5. Cathédrale Marie-Reine-du-Monde Green Copper Dome
  const cathPos = latLonToWorld(45.4992, -73.5686);
  const cathDome = new THREE.Mesh(new THREE.SphereGeometry(4.2, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), copperMat);
  cathDome.position.set(cathPos.x, 9.5, cathPos.z);
  surf.add(cathDome);

  // Crisp, high-contrast 3D floating skyline landmark labels positioned cleanly ABOVE real OSM roof heights
  const addSurfLbl = (text, color, lat, lon, y, scale = 1.05) => {
    const p = latLonToWorld(lat, lon);
    const l = makeLabel(text, color, 'rgba(8, 13, 24, 0.92)', scale);
    l.position.set(p.x, y, p.z);
    surf.add(l);
  };
  addSurfLbl('Place Ville Marie', '#bfdbfe', 45.5015, -73.5684, 55.5, 1.12);
  addSurfLbl('1000 De La Gauchetière', '#6ee7b7', 45.49824, -73.56627, 63.5, 1.12);
  addSurfLbl('1250 René-Lévesque', '#bae6fd', 45.4971, -73.5704, 63.0, 1.12);
  addSurfLbl('Fairmont Le Reine Elizabeth', '#fde68a', 45.5003, -73.5681, 26.5, 1.02);
  addSurfLbl('Place Bonaventure', '#cbd5e1', 45.4994, -73.5651, 23.0, 1.04);
  addSurfLbl('Gare Windsor', '#fcd34d', 45.4975, -73.5687, 21.5, 1.06);
  addSurfLbl('Centre Bell', '#fca5a5', 45.49615, -73.56935, 17.5, 1.12);
  addSurfLbl('Tour Deloitte', '#a5f3fc', 45.4967, -73.5681, 41.0, 1.05);
  addSurfLbl('Cathédrale Marie-Reine', '#6ee7b7', 45.4992, -73.5686, 18.5, 1.02);
  addSurfLbl('Édifice Sun Life', '#fef08a', 45.5005, -73.5704, 35.5, 1.06);
  addSurfLbl('Square Dorchester', '#86efac', 45.4994, -73.5700, 10.5, 1.0);
  addSurfLbl('1050 Beaver Hall (Bell)', '#7dd3fc', 45.5023, -73.5645, 33.0, 1.05);
  addSurfLbl('Tour de la Bourse', '#ddd6fe', 45.50061, -73.56175, 55.5, 1.1);
  addSurfLbl('OACI', '#93c5fd', 45.5003, -73.5639, 22.5, 1.02);
  addSurfLbl('Centre Eaton • McGill', '#86efac', 45.5032, -73.5710, 29.5, 1.08);
  addSurfLbl('Peel • Cours Mont-Royal', '#86efac', 45.5008, -73.5747, 28.0, 1.06);

  // Kick off async load of all real OSM Montreal buildings + 3D roads!
  const roadCurvesPromise = loadRealMontrealCity(surf, buildingMaterials, architecturalGround, buildingColliders);

  // =========================================================================
  // LEVEL -1: REAL-WORLD RÉSO UNDERGROUND CITY & GARE CENTRALE GRAND HALL
  // =========================================================================
  const reso = levels.reso.group;
  const gcPos = latLonToWorld(45.4997, -73.5670);

  const hallGroup = new THREE.Group();
  const hallFloor = new THREE.Mesh(
    new THREE.BoxGeometry(30, 0.7, 22),
    new THREE.MeshStandardMaterial({ color: 0x262933, roughness: 0.42, metalness: 0.15 })
  );
  hallGroup.add(hallFloor);
  const terrazzo = new THREE.Mesh(
    new THREE.PlaneGeometry(26, 17),
    new THREE.MeshStandardMaterial({ color: 0x3b3834, roughness: 0.35 })
  );
  terrazzo.rotation.x = -Math.PI / 2;
  terrazzo.position.y = 0.38;
  hallGroup.add(terrazzo);

  const kioskRing = new THREE.Mesh(
    new THREE.TorusGeometry(2.4, 0.14, 8, 24),
    new THREE.MeshBasicMaterial({ color: 0xffd28a })
  );
  kioskRing.rotation.x = Math.PI / 2;
  kioskRing.position.y = 1.1;
  hallGroup.add(kioskRing);

  hallGroup.position.set(gcPos.x, 0, gcPos.z);
  hallGroup.rotation.y = MTL_GRID_YAW;
  reso.add(hallGroup);

  const resoLinks = [
    [[45.49615, -73.56935], [45.4975, -73.5687], [45.49824, -73.56627], [45.4994, -73.5651], [45.4997, -73.5670], [45.5015, -73.5684]],
    [[45.4997, -73.5670], [45.5004, -73.5640], [45.5019, -73.5631], [45.50061, -73.56175]],
    [[45.5004, -73.5640], [45.5023, -73.5645]],
    [[45.49615, -73.56935], [45.4952, -73.5706]],
    // RÉSO Nord: Place Ville Marie -> Centre Eaton -> Station McGill -> Place Montréal Trust -> Station Peel!
    [[45.5015, -73.5684], [45.5028, -73.5706], [45.5040, -73.5716]],
    [[45.5028, -73.5706], [45.5018, -73.5726], [45.5008, -73.5747]],
  ];

  // Realistic flat terrazzo pedestrian galleries, glass balustrades, boutiques & 4 concourse plazas
  const { resoCurves } = buildResoUndergroundCity(reso, latLonToWorld, resoLinks);

  const lblHall = makeLabel('Hall Principal • RÉSO', '#fde68a', 'rgba(15,20,30,0.86)', 0.82);
  lblHall.position.set(gcPos.x, 4.8, gcPos.z);
  reso.add(lblHall);

  // =========================================================================
  // LEVEL -2: EXACT GPS RAIL CORRIDORS (REM, EXO3, VIA RAIL, LUCIEN-L'ALLIER)
  // =========================================================================
  const rail = levels.rail.group;

  const buildCurveTrack = (curve, accentColor, isTunnelStart = false) => {
    const bed = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 56, 1.05, 6, false),
      new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.72, roughness: 0.35 })
    );
    bed.scale.y = 0.16;
    rail.add(bed);

    const glow = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 56, 0.2, 6, false),
      new THREE.MeshBasicMaterial({ color: accentColor })
    );
    glow.position.y = 0.14;
    rail.add(glow);

    if (isTunnelStart) {
      const tPos = curve.getPointAt(0.62);
      const tTan = curve.getTangentAt(0.62);
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(4.4, 0.24, 10, 28, Math.PI),
        new THREE.MeshBasicMaterial({ color: 0x84cc16 })
      );
      ring.position.set(tPos.x, 0.1, tPos.z);
      ring.rotation.y = Math.atan2(tTan.x, tTan.z);
      rail.add(ring);
    }
  };

  const gcAxis = [
    [45.4945, -73.5625], // South viaduct
    [45.4976, -73.5651],
    [45.4997, -73.5670], // Gare Centrale!
    [45.5016, -73.5689], // Tunnel Mont-Royal under PVM
    [45.5038, -73.5718], // Station REM McGill!
    [45.5060, -73.5742], // Toward Édouard-Montpetit
  ];

  const makeOffsetCurve = (axisPts, offsetMeters) =>
    makeGpsCurve(axisPts.map(([la, lo]) => offsetLatLonPerp(la, lo, offsetMeters, 328)), 0.1);

  const CURVES = {
    remNorth: makeOffsetCurve(gcAxis, -18),
    remSouth: makeOffsetCurve([...gcAxis].reverse(), -10),
    exo1:     makeOffsetCurve(gcAxis.slice(0, 3), 6),
    exo2:     makeOffsetCurve(gcAxis.slice(0, 3), 14),
    via1:     makeOffsetCurve(gcAxis.slice(0, 3), 24),
    via2:     makeOffsetCurve(gcAxis.slice(0, 3), 32),
    lucien1: makeGpsCurve([[45.4922, -73.5742], [45.4940, -73.5718], [45.4956, -73.5698]], 0.1),
    lucien2: makeGpsCurve([[45.4919, -73.5738], [45.4937, -73.5714], [45.4953, -73.5694]], 0.1),
  };

  buildCurveTrack(CURVES.remNorth, 0x84cc16, true);
  buildCurveTrack(CURVES.remSouth, 0x84cc16, false);
  buildCurveTrack(CURVES.exo1, 0x38bdf8);
  buildCurveTrack(CURVES.exo2, 0x38bdf8);
  buildCurveTrack(CURVES.via1, 0xfacc15);
  buildCurveTrack(CURVES.via2, 0xfacc15);
  buildCurveTrack(CURVES.lucien1, 0x38bdf8);
  buildCurveTrack(CURVES.lucien2, 0x38bdf8);

  const deckGroup = new THREE.Group();
  const deckSlab = new THREE.Mesh(
    new THREE.BoxGeometry(24, 0.7, 26),
    new THREE.MeshStandardMaterial({ color: 0x262c36, roughness: 0.72 })
  );
  deckSlab.position.set(2, -0.35, 0);
  deckGroup.add(deckSlab);

  const remPsdDoors = [];
  const psdGlass = new THREE.MeshPhysicalMaterial({ color: 0xd9f99d, transparent: true, opacity: 0.25, roughness: 0.1 });
  const psdFrame = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7 });
  [-4.6, -2.6].forEach((sideX, sIdx) => {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.0, 22), psdGlass);
    wall.position.set(sideX, 1.4, 0);
    deckGroup.add(wall);
    for (let z = -8; z <= 8; z += 4) {
      const panel = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.8, 1.5), psdFrame);
      panel.position.set(sideX, 1.3, z);
      deckGroup.add(panel);
      remPsdDoors.push({ mesh: panel, baseZ: z, side: sIdx === 0 ? 'west' : 'east' });
    }
  });
  deckGroup.position.set(gcPos.x, 0, gcPos.z);
  deckGroup.rotation.y = RAIL_YAW;
  rail.add(deckGroup);

  // Subterranean Station REM McGill island platform (cleanly centered between REM tracks)
  const [mcLat, mcLon] = offsetLatLonPerp(45.5038, -73.5718, -14, 328);
  const remMcGillPos = latLonToWorld(mcLat, mcLon);
  const mcgillRemGroup = new THREE.Group();
  const mcgillPlat = new THREE.Mesh(
    new THREE.BoxGeometry(1.4, 0.5, 22),
    new THREE.MeshStandardMaterial({ color: 0x262c36, roughness: 0.7 })
  );
  mcgillPlat.position.y = 0.25;
  mcgillRemGroup.add(mcgillPlat);
  [-0.65, 0.65].forEach((sx) => {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 22), new THREE.MeshBasicMaterial({ color: 0x84cc16 }));
    strip.position.set(sx, 0.52, 0);
    mcgillRemGroup.add(strip);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.8, 20), psdGlass);
    glass.position.set(sx, 1.45, 0);
    mcgillRemGroup.add(glass);
  });
  mcgillRemGroup.position.set(remMcGillPos.x, 0, remMcGillPos.z);
  mcgillRemGroup.rotation.y = RAIL_YAW;
  rail.add(mcgillRemGroup);

  const addRailLbl = (text, color, bg, lat, lon, y = 4.6) => {
    const p = latLonToWorld(lat, lon);
    const l = makeLabel(text, color, bg, 0.78);
    l.position.set(p.x, y, p.z);
    rail.add(l);
  };
  addRailLbl('Station REM McGill', '#bef264', 'rgba(12,26,12,0.9)', 45.5038, -73.5718, 5.4);
  addRailLbl('Tunnel Mont-Royal (REM)', '#bef264', 'rgba(12,26,12,0.88)', 45.5016, -73.5689, 5.2);
  addRailLbl('Quais REM • EXO3 • VIA', '#fef08a', 'rgba(20,24,36,0.88)', 45.4992, -73.5664, 5.2);
  addRailLbl("Gare Lucien-L'Allier (EXO)", '#7dd3fc', 'rgba(8,26,42,0.88)', 45.4948, -73.5705, 4.8);

  // =========================================================================
  // LEVEL -3: STM MÉTRO LIGNE 2 ORANGE — 3 REAL STATIONS!
  // =========================================================================
  const metro = levels.metro.group;

  const orangePts = [
    [45.4926, -73.5734],
    [45.4952, -73.5706],
    [45.4981, -73.5671],
    [45.5019, -73.5631],
    [45.5044, -73.5602],
  ];

  const METRO_CURVES = {
    montmorency: makeGpsCurve(orangePts.map(([la, lo]) => offsetLatLonPerp(la, lo, -4.5, 38)), 0.1),
    coteVertu:   makeGpsCurve([...orangePts].reverse().map(([la, lo]) => offsetLatLonPerp(la, lo, -4.5, 218)), 0.1),
  };

  // STM LIGNE 1 VERTE (De Maisonneuve Ouest: Guy-Concordia -> Peel -> McGill -> Place-des-Arts!)
  const greenPts = [
    [45.4982, -73.5772], // Approach from Guy-Concordia
    [45.5008, -73.5747], // Station Peel
    [45.5040, -73.5716], // Station McGill (correspondance REM + Centre Eaton!)
    [45.5065, -73.5688], // Toward Place-des-Arts
  ];

  const GREEN_CURVES = {
    honore:    makeGpsCurve(greenPts.map(([la, lo]) => offsetLatLonPerp(la, lo, -4.5, 38)), 0.1),
    angrignon: makeGpsCurve([...greenPts].reverse().map(([la, lo]) => offsetLatLonPerp(la, lo, -4.5, 218)), 0.1),
  };

  const buildMetroTrack = (curve, hexColor) => {
    const trackTube = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 64, 0.9, 6, false),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6 })
    );
    trackTube.scale.y = 0.2;
    metro.add(trackTube);

    const stripe = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 64, 0.22, 6, false),
      new THREE.MeshBasicMaterial({ color: hexColor })
    );
    stripe.position.y = 0.15;
    metro.add(stripe);
  };

  Object.values(METRO_CURVES).forEach((c) => buildMetroTrack(c, 0xf97316));
  Object.values(GREEN_CURVES).forEach((c) => buildMetroTrack(c, 0x10b981));

  const METRO_STATIONS = [
    { name: "STM Lucien-L'Allier",  lat: 45.4952, lon: -73.5706, tForward: 0.24, tReverse: 0.76 },
    { name: 'STM Bonaventure',      lat: 45.4981, lon: -73.5671, tForward: 0.50, tReverse: 0.50 },
    { name: 'STM Sq-Victoria–OACI', lat: 45.5019, lon: -73.5631, tForward: 0.78, tReverse: 0.22 },
  ];

  const GREEN_STATIONS = [
    { name: 'STM Peel',   lat: 45.5008, lon: -73.5747, tForward: 0.30, tReverse: 0.70 },
    { name: 'STM McGill', lat: 45.5040, lon: -73.5716, tForward: 0.70, tReverse: 0.30 },
  ];

  const addMetroStationMesh = (st, accentHex, labelColor, labelBg, lineSuffix) => {
    const p = latLonToWorld(st.lat, st.lon);
    const stGroup = new THREE.Group();

    for (let x = -11; x <= 11; x += 5.5) {
      const rib = new THREE.Mesh(
        new THREE.TorusGeometry(5.8, 0.3, 8, 22, Math.PI),
        new THREE.MeshStandardMaterial({ color: 0x3b424d, roughness: 0.7 })
      );
      rib.rotation.y = Math.PI / 2;
      rib.position.x = x;
      stGroup.add(rib);
    }

    [-4.3, 4.3].forEach((pz, idx) => {
      const plat = new THREE.Mesh(
        new THREE.BoxGeometry(26, 1.0, 2.5),
        new THREE.MeshStandardMaterial({ color: 0x3a3d47, roughness: 0.65 })
      );
      plat.position.set(0, 0.5, pz);
      stGroup.add(plat);
      const edge = new THREE.Mesh(
        new THREE.BoxGeometry(26, 0.12, 0.22),
        new THREE.MeshBasicMaterial({ color: accentHex })
      );
      edge.position.set(0, 1.04, idx === 0 ? pz + 1.1 : pz - 1.1);
      stGroup.add(edge);
    });

    const shaft = new THREE.Mesh(
      new THREE.BoxGeometry(3.0, 10, 2.4),
      new THREE.MeshPhysicalMaterial({ color: accentHex, transparent: true, opacity: 0.22, depthWrite: false })
    );
    shaft.position.set(0, 5.5, -5.2); // Offset onto side platform so trains have a completely clear tunnel!
    stGroup.add(shaft);

    stGroup.position.set(p.x, 0, p.z);
    stGroup.rotation.y = MTL_GRID_YAW;
    metro.add(stGroup);

    const lbl = makeLabel(`${st.name} • ${lineSuffix}`, labelColor, labelBg, 0.78);
    lbl.position.set(p.x, 7.2, p.z);
    metro.add(lbl);
  };

  METRO_STATIONS.forEach((st) => addMetroStationMesh(st, 0xf97316, '#fdba74', 'rgba(40,16,6,0.88)', 'Orange'));
  GREEN_STATIONS.forEach((st) => addMetroStationMesh(st, 0x10b981, '#6ee7b7', 'rgba(6,38,24,0.88)', 'Verte'));

  // =========================================================================
  // VERTICAL & INCLINED PEDESTRIAN CONNECTIONS (Rue ↔ RÉSO ↔ REM/EXO ↔ Métro)
  // Dynamically stretch/follow the Exploded View slider so levels stay linked!
  // =========================================================================
  const connectorsGroup = new THREE.Group();
  scene.add(connectorsGroup);

  const CONNECTOR_SPECS = [
    // --- RUE (N0) ↔ RÉSO (N-1): Street Édicules & Sidewalk Escalator Access ---
    { from: 'surface', to: 'reso', lat: 45.4995, lon: -73.5673, dx: 2.2, dz: 1.8, color: 0x38bdf8, label: 'Accès Rue • Gare Centrale' },
    { from: 'surface', to: 'reso', lat: 45.5011, lon: -73.5681, dx: -1.8, dz: 2.0, color: 0x60a5fa, label: 'Édicule PVM' },
    { from: 'surface', to: 'reso', lat: 45.4980, lon: -73.5673, dx: 1.8, dz: -1.8, color: 0xf97316, label: 'Édicule Bonaventure' },
    { from: 'surface', to: 'reso', lat: 45.4986, lon: -73.5659, dx: -2.0, dz: 1.5, color: 0x34d399, label: 'Accès 1000 DLG' },
    { from: 'surface', to: 'reso', lat: 45.4966, lon: -73.5690, dx: 2.0, dz: 1.6, color: 0xf87171, label: 'Accès Centre Bell' },
    { from: 'surface', to: 'reso', lat: 45.4952, lon: -73.5706, dx: 2.0, dz: -1.8, color: 0xf97316, label: "Édicule Lucien-L'Allier" },
    { from: 'surface', to: 'reso', lat: 45.5019, lon: -73.5631, dx: -2.0, dz: 1.8, color: 0xf97316, label: 'Édicule Sq-Victoria' },
    { from: 'surface', to: 'reso', lat: 45.5020, lon: -73.5644, dx: 1.8, dz: 1.8, color: 0x7dd3fc, label: 'Accès Beaver Hall' },

    // --- RÉSO (N-1) ↔ QUAIS RAIL (N-2): Escalators to REM, EXO3, VIA & Lucien-L'Allier ---
    { from: 'reso', to: 'rail', lat: 45.4997, lon: -73.5674, dx: -2.6, dz: -2.2, color: 0x84cc16, label: 'Escaliers REM' },
    { from: 'reso', to: 'rail', lat: 45.4996, lon: -73.5669, dx: 2.4, dz: -2.0, color: 0x38bdf8, label: 'Escaliers EXO3' },
    { from: 'reso', to: 'rail', lat: 45.4994, lon: -73.5664, dx: 2.6, dz: 2.2, color: 0xfacc15, label: 'Escaliers VIA' },
    { from: 'reso', to: 'rail', lat: 45.4954, lon: -73.5699, dx: -2.4, dz: 2.4, color: 0x38bdf8, label: "Accès Gare Lucien-L'Allier" },

    // --- RÉSO (N-1) ↔ MÉTRO STM ORANGE (N-3): Deep Escalator Transfer Corridors ---
    { from: 'reso', to: 'metro', lat: 45.4981, lon: -73.5671, dx: 3.6, dz: 3.2, color: 0xf97316, label: 'Correspondance Bonaventure' },
    { from: 'reso', to: 'metro', lat: 45.4952, lon: -73.5706, dx: -3.2, dz: 3.2, color: 0xf97316, label: "Correspondance Lucien-L'Allier" },
    { from: 'reso', to: 'metro', lat: 45.5019, lon: -73.5631, dx: 3.4, dz: -3.0, color: 0xf97316, label: 'Correspondance Sq-Victoria' },

    // --- EXTENSION NORD: MCGILL, CENTRE EATON & PEEL (LIGNE 1 VERTE + REM MCGILL!) ---
    { from: 'surface', to: 'reso', lat: 45.5034, lon: -73.5712, dx: 2.0, dz: 1.8, color: 0x10b981, label: 'Édicule McGill / Centre Eaton' },
    { from: 'surface', to: 'reso', lat: 45.5008, lon: -73.5747, dx: 2.0, dz: -1.8, color: 0x10b981, label: 'Édicule Peel' },
    { from: 'reso', to: 'rail',    lat: 45.5038, lon: -73.5718, dx: -2.4, dz: -2.0, color: 0x84cc16, label: 'Escaliers REM McGill' },
    { from: 'reso', to: 'metro',   lat: 45.5040, lon: -73.5716, dx: 3.2, dz: 3.0, color: 0x10b981, label: 'Correspondance Métro McGill' },
    { from: 'reso', to: 'metro',   lat: 45.5008, lon: -73.5747, dx: -3.0, dz: 2.8, color: 0x10b981, label: 'Correspondance Métro Peel' },
  ];

  // Glass street-level STM / RÉSO édicule kiosks right on Level 0!
  const ediculeGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0xe0f2fe, transparent: true, opacity: 0.45, roughness: 0.15, metalness: 0.2,
  });
  CONNECTOR_SPECS.filter((s) => s.from === 'surface').forEach((s) => {
    const p = latLonToWorld(s.lat, s.lon);
    const kGroup = new THREE.Group();
    const roof = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 0.22, 2.2),
      new THREE.MeshBasicMaterial({ color: s.color })
    );
    roof.position.y = 1.65;
    const glass = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.5, 1.9), ediculeGlassMat);
    glass.position.y = 0.8;
    kGroup.add(glass, roof);
    kGroup.position.set(p.x, 0.15, p.z);
    kGroup.rotation.y = MTL_GRID_YAW;
    surf.add(kGroup);
  });

  // Realistic 3D dual-lane brushed-steel & glass escalators (anchored floor-to-floor at any Exploded View!)
  const { dynamicConnectors, updateVerticalConnectors } = buildRealisticEscalators(
    connectorsGroup,
    levels,
    CONNECTOR_SPECS,
    latLonToWorld
  );

  // Layer realistic exterior Montreal city details & authentic underground station interiors
  const cityDetails = buildCityDetails(scene, levels.surface.group, latLonToWorld);
  const stationInteriors = buildStationInteriors(levels, latLonToWorld);

  return {
    levels,
    CURVES,
    METRO_CURVES,
    METRO_STATIONS,
    GREEN_CURVES,
    GREEN_STATIONS,
    resoCurves,
    remPsdDoors,
    pvmBeacon,
    cbHalo,
    architecturalGround,
    satelliteMat: architecturalGround.groundMat,
    buildingMaterials,
    buildingColliders,
    roadCurvesPromise,
    dynamicConnectors,
    updateVerticalConnectors,
    cityDetails,
    stationInteriors,
  };
}
