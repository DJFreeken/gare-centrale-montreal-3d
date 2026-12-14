import * as THREE from 'three';
import { METERS_PER_UNIT } from './geo.js';
import { createGameWorld } from './game-world.js';
import { createGameUI } from './game-ui.js';

const MTL_GRID_YAW = (51.5 * Math.PI) / 180;
const GRID_COS = Math.cos(MTL_GRID_YAW);
const GRID_SIN = Math.sin(MTL_GRID_YAW);

const MISSIONS = {
  'rem-bell': {
    id: 'rem-bell',
    title: '🏒 Match au Centre Bell',
    startLevel: 'rail',
    startLat: 45.4997,
    startLon: -73.5674,
    goalLevel: 'surface',
    // Avenue des Canadiens-de-Montréal sidewalk just outside Centre Bell entrance
    goalLat: 45.49665,
    goalLon: -73.56895,
    gold: 45,
    silver: 65,
    bronze: 95,
    nextId: 'rem-mcgill',
  },
  'rem-mcgill': {
    id: 'rem-mcgill',
    title: '🟢 REM → Métro McGill',
    startLevel: 'rail',
    startLat: 45.4997,
    startLon: -73.5674,
    goalLevel: 'metro',
    goalLat: 45.5040,
    goalLon: -73.5716,
    gold: 40,
    silver: 60,
    bronze: 85,
    nextId: 'beaver-bell',
  },
  'beaver-bell': {
    id: 'beaver-bell',
    title: '❄️ Beaver Hall → Centre Bell',
    startLevel: 'surface',
    // Sidewalk right beside 1050 Beaver Hall & Accès Beaver Hall édicule
    startLat: 45.5020,
    startLon: -73.5644,
    goalLevel: 'surface',
    goalLat: 45.49665,
    goalLon: -73.56895,
    gold: 50,
    silver: 75,
    bronze: 105,
    nextId: 'peel-sqvic',
  },
  'peel-sqvic': {
    id: 'peel-sqvic',
    title: '🚇 Peel → Square-Victoria',
    startLevel: 'metro',
    startLat: 45.5008,
    startLon: -73.5747,
    goalLevel: 'metro',
    goalLat: 45.5019,
    goalLon: -73.5631,
    gold: 62,
    silver: 88,
    bronze: 120,
    nextId: 'pvm-lucien',
  },
  'pvm-lucien': {
    id: 'pvm-lucien',
    title: "🏢 PVM → Gare Lucien-L'Allier",
    startLevel: 'surface',
    // Esplanade Place Ville Marie near Édicule PVM
    startLat: 45.5011,
    startLon: -73.5681,
    goalLevel: 'rail',
    goalLat: 45.4954,
    goalLon: -73.5699,
    gold: 52,
    silver: 74,
    bronze: 105,
    nextId: 'exo-eaton',
  },
  'exo-eaton': {
    id: 'exo-eaton',
    title: '🛍️ EXO3 → Centre Eaton',
    startLevel: 'rail',
    startLat: 45.4996,
    startLon: -73.5669,
    goalLevel: 'reso',
    goalLat: 45.5028,
    goalLon: -73.5706,
    gold: 36,
    silver: 54,
    bronze: 78,
    nextId: 'windsor-bourse',
  },
  'windsor-bourse': {
    id: 'windsor-bourse',
    title: '🏛️ Gare Windsor → Tour de la Bourse',
    startLevel: 'surface',
    startLat: 45.4975,
    startLon: -73.5687,
    goalLevel: 'surface',
    goalLat: 45.50085,
    goalLon: -73.56195,
    gold: 54,
    silver: 78,
    bronze: 110,
    nextId: 'bonav-mcgill-rem',
  },
  'bonav-mcgill-rem': {
    id: 'bonav-mcgill-rem',
    title: '⚡ Bonaventure → REM McGill',
    startLevel: 'metro',
    startLat: 45.4981,
    startLon: -73.5671,
    goalLevel: 'rail',
    goalLat: 45.5038,
    goalLon: -73.5718,
    gold: 44,
    silver: 66,
    bronze: 92,
    nextId: 'sqvic-cath',
  },
  'sqvic-cath': {
    id: 'sqvic-cath',
    title: '⛪ Sq-Victoria → Cathédrale',
    startLevel: 'surface',
    startLat: 45.5011,
    startLon: -73.5619,
    goalLevel: 'surface',
    goalLat: 45.4992,
    goalLon: -73.5686,
    gold: 42,
    silver: 62,
    bronze: 90,
    nextId: 'grand-tour',
  },
  'grand-tour': {
    id: 'grand-tour',
    title: '🏆 Grand Défi : Centre Bell → Peel',
    startLevel: 'surface',
    startLat: 45.49665,
    startLon: -73.56895,
    goalLevel: 'metro',
    goalLat: 45.5008,
    goalLon: -73.5747,
    gold: 68,
    silver: 96,
    bronze: 130,
    nextId: 'rem-bell',
  },
};

const LEVEL_FLOOR_OFFSETS = {
  surface: 0.16,
  reso: 0.34,
  rail: 0.34,
  metro: 1.04,
};

const LEVEL_LABELS = {
  surface: 'N0 Rue',
  reso: 'N-1 RÉSO',
  rail: 'N-2 Quais',
  metro: 'N-3 Métro',
};

const WORLD_BOUND = 205;
const PLAYER_RADIUS = 0.9;

// ============================================================================
// 2D GEOMETRY & COLLISION HELPERS (ZERO-GC HOT PATH)
// ============================================================================

function pointInPolygonXZ(x, z, pts) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const xi = pts[i].x;
    const zi = pts[i].z;
    const xj = pts[j].x;
    const zj = pts[j].z;
    const intersect = (zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function pointToSegmentDistSq(px, pz, ax, az, bx, bz) {
  const abx = bx - ax;
  const abz = bz - az;
  const lenSq = abx * abx + abz * abz;
  let t = 0;
  if (lenSq > 1e-9) {
    t = ((px - ax) * abx + (pz - az) * abz) / lenSq;
    if (t < 0) t = 0;
    else if (t > 1) t = 1;
  }
  const cx = ax + abx * t;
  const cz = az + abz * t;
  const dx = px - cx;
  const dz = pz - cz;
  return dx * dx + dz * dz;
}

/**
 * Checks if (x, z) collides with any ground-level OSM building polygon (with radius margin).
 * If outNormal is provided, writes the outward normal of the closest blocking edge.
 */
function checkBuildingCollision(x, z, buildingColliders, radius = PLAYER_RADIUS, outNormal = null) {
  if (!buildingColliders || !buildingColliders.length) return false;
  const rSq = radius * radius;

  for (let i = 0; i < buildingColliders.length; i++) {
    const b = buildingColliders[i];
    if (
      x < b.minX - radius ||
      x > b.maxX + radius ||
      z < b.minZ - radius ||
      z > b.maxZ + radius
    ) {
      continue;
    }

    const pts = b.pts;
    if (!pts || pts.length < 3) continue;

    let hit = pointInPolygonXZ(x, z, pts);
    let bestDistSq = Infinity;
    let bestEx = 0;
    let bestEz = 0;
    let bestCx = 0;
    let bestCz = 0;

    for (let k = 0; k < pts.length; k++) {
      const a = pts[k];
      const c = pts[(k + 1) % pts.length];
      const abx = c.x - a.x;
      const abz = c.z - a.z;
      const lenSq = abx * abx + abz * abz;
      let t = 0;
      if (lenSq > 1e-9) {
        t = ((x - a.x) * abx + (z - a.z) * abz) / lenSq;
        if (t < 0) t = 0;
        else if (t > 1) t = 1;
      }
      const cx = a.x + abx * t;
      const cz = a.z + abz * t;
      const dx = x - cx;
      const dz = z - cz;
      const dSq = dx * dx + dz * dz;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestEx = abx;
        bestEz = abz;
        bestCx = cx;
        bestCz = cz;
      }
      if (dSq < rSq) hit = true;
    }

    if (hit) {
      if (outNormal) {
        const dx = x - bestCx;
        const dz = z - bestCz;
        const dLen = Math.hypot(dx, dz);
        if (dLen > 1e-5) {
          outNormal.x = dx / dLen;
          outNormal.z = dz / dLen;
        } else {
          const eLen = Math.hypot(bestEx, bestEz) || 1;
          outNormal.x = -bestEz / eLen;
          outNormal.z = bestEx / eLen;
        }
      }
      return true;
    }
  }
  return false;
}

/**
 * Finds the nearest point outside all ground-level building footprints via concentric spiral search.
 */
function findSafeSurfacePoint(x, z, buildingColliders, radius = PLAYER_RADIUS + 0.35) {
  if (!checkBuildingCollision(x, z, buildingColliders, radius)) {
    return { x, z };
  }
  for (let r = 1.4; r <= 28; r += 1.4) {
    const steps = 16;
    for (let s = 0; s < steps; s++) {
      const ang = (s / steps) * Math.PI * 2;
      const tx = x + Math.cos(ang) * r;
      const tz = z + Math.sin(ang) * r;
      if (!checkBuildingCollision(tx, tz, buildingColliders, radius)) {
        return { x: tx, z: tz };
      }
    }
  }
  return { x, z };
}

/**
 * Playable speedrun game engine for "Chrono RÉSO — Course REM → Centre Bell".
 *
 * @param {object} opts
 * @returns {{ openMenu: () => void, isActive: () => boolean, update: (dt: number, elapsed: number) => void }}
 */
export function createChronoGame({
  scene,
  camera,
  controls,
  levels,
  latLonToWorld,
  dynamicConnectors,
  trains,
  buildingColliders = [],
  resoCurves = [],
  METRO_STATIONS = [],
  GREEN_STATIONS = [],
  getSimFlags,
  soundscape,
  onExitToOverview,
}) {
  const world = createGameWorld(scene, latLonToWorld);

  // ============================================================================
  // UNDERGROUND WALKABLE ZONES (RÉSO N-1, RAIL N-2, MÉTRO N-3)
  // ============================================================================
  const undergroundZones = {
    reso: { circles: [], segments: [], obbs: [] },
    rail: { circles: [], segments: [], obbs: [] },
    metro: { circles: [], segments: [], obbs: [] },
  };
  let zonesBuilt = false;

  function buildUndergroundZones() {
    if (zonesBuilt) return;
    zonesBuilt = true;

    const addCircle = (lvl, lat, lon, r) => {
      const p = latLonToWorld(lat, lon);
      undergroundZones[lvl].circles.push({ x: p.x, z: p.z, r, rSq: r * r });
    };
    const addWorldCircle = (lvl, x, z, r) => {
      undergroundZones[lvl].circles.push({ x, z, r, rSq: r * r });
    };
    const addSegment = (lvl, ax, az, bx, bz, r) => {
      undergroundZones[lvl].segments.push({ ax, az, bx, bz, r, rSq: r * r });
    };
    const addObb = (lvl, lat, lon, yaw, halfW, halfD) => {
      const p = latLonToWorld(lat, lon);
      undergroundZones[lvl].obbs.push({
        cx: p.x,
        cz: p.z,
        cos: Math.cos(yaw),
        sin: Math.sin(yaw),
        halfW,
        halfD,
      });
    };

    // --- N-1 RÉSO: Exact 30x22 Rotated Gare Centrale Grand Hall + 4 Concourse Plazas + Corridors ---
    // Strictly inside the 30x22 Art Deco Grand Hall slab (half-extents 13.8 x 9.6 so avatar never overhangs walls)
    addObb('reso', 45.4997, -73.5670, MTL_GRID_YAW, 13.8, 9.6);
    addCircle('reso', 45.5015, -73.5684, 7.8); // Place Ville Marie Plaza
    addCircle('reso', 45.5028, -73.5706, 7.8); // Centre Eaton / McGill Plaza
    addCircle('reso', 45.49824, -73.56627, 7.8); // 1000 DLG / Bonaventure Plaza
    addCircle('reso', 45.4968, -73.5690, 7.8); // Cour Windsor / Centre Bell Plaza

    if (Array.isArray(resoCurves)) {
      for (let i = 0; i < resoCurves.length; i++) {
        const curve = resoCurves[i];
        if (!curve || typeof curve.getPoints !== 'function') continue;
        const len = typeof curve.getLength === 'function' ? curve.getLength() : 30;
        const divisions = Math.max(8, Math.min(28, Math.ceil(len / 4)));
        const pts = curve.getPoints(divisions);
        for (let k = 0; k < pts.length - 1; k++) {
          addSegment('reso', pts[k].x, pts[k].z, pts[k + 1].x, pts[k + 1].z, 2.75);
        }
      }
    }

    // --- N-2 RAIL: Gare Centrale REM/EXO/VIA Platforms + REM McGill + Lucien-L'Allier ---
    const gcRail = latLonToWorld(45.4995, -73.5670);
    const railYaw = MTL_GRID_YAW - Math.PI / 2;
    const rCos = Math.cos(railYaw);
    const rSin = Math.sin(railYaw);
    // Elongated platform concourse along Gare Centrale tracks
    addSegment(
      'rail',
      gcRail.x - rSin * 18,
      gcRail.z - rCos * 18,
      gcRail.x + rSin * 18,
      gcRail.z + rCos * 18,
      13.5
    );
    addCircle('rail', 45.5038, -73.5718, 13.5); // REM Station McGill
    addCircle('rail', 45.4954, -73.5699, 13.5); // Gare Lucien-L'Allier

    // --- N-3 MÉTRO: Orange & Green Line Station Platforms ---
    const allMetroStations = [
      ...(Array.isArray(METRO_STATIONS) ? METRO_STATIONS : []),
      ...(Array.isArray(GREEN_STATIONS) ? GREEN_STATIONS : []),
    ];
    for (let i = 0; i < allMetroStations.length; i++) {
      const st = allMetroStations[i];
      if (!st) continue;
      const p = latLonToWorld(st.lat, st.lon);
      // 26-unit station platform oriented along MTL_GRID_YAW
      addSegment(
        'metro',
        p.x - GRID_COS * 12.2,
        p.z + GRID_SIN * 12.2,
        p.x + GRID_COS * 12.2,
        p.z - GRID_SIN * 12.2,
        7.2
      );
    }

    // --- Escalator Landing Zones on every underground level ---
    if (Array.isArray(dynamicConnectors)) {
      for (let i = 0; i < dynamicConnectors.length; i++) {
        const c = dynamicConnectors[i];
        if (!c || !c.spec) continue;
        if (c.spec.from !== 'surface' && undergroundZones[c.spec.from] && c.startVec) {
          const r = c.spec.from === 'reso' ? 3.4 : 5.2;
          addWorldCircle(c.spec.from, c.startVec.x, c.startVec.z, r);
        }
        if (c.spec.to !== 'surface' && undergroundZones[c.spec.to] && c.endVec) {
          const r = c.spec.to === 'reso' ? 3.4 : 5.2;
          addWorldCircle(c.spec.to, c.endVec.x, c.endVec.z, r);
        }
      }
    }
  }

  /**
   * Returns 0 if (x, z) is inside the walkable underground area for `lvl`,
   * otherwise returns the squared distance outside the nearest walkable zone.
   */
  function undergroundOutsideDistSq(lvl, x, z) {
    const zSet = undergroundZones[lvl];
    if (!zSet) return 0;

    let minExcessSq = Infinity;

    const obbs = zSet.obbs;
    for (let i = 0; i < obbs.length; i++) {
      const o = obbs[i];
      const dx = x - o.cx;
      const dz = z - o.cz;
      const lx = dx * o.cos - dz * o.sin;
      const lz = dx * o.sin + dz * o.cos;
      const ex = Math.max(0, Math.abs(lx) - o.halfW);
      const ez = Math.max(0, Math.abs(lz) - o.halfD);
      const exSq = ex * ex + ez * ez;
      if (exSq === 0) return 0;
      if (exSq < minExcessSq) minExcessSq = exSq;
    }

    const circles = zSet.circles;
    for (let i = 0; i < circles.length; i++) {
      const c = circles[i];
      const dx = x - c.x;
      const dz = z - c.z;
      const dSq = dx * dx + dz * dz;
      if (dSq <= c.rSq) return 0;
      const excess = Math.sqrt(dSq) - c.r;
      const exSq = excess * excess;
      if (exSq < minExcessSq) minExcessSq = exSq;
    }

    const segs = zSet.segments;
    for (let i = 0; i < segs.length; i++) {
      const s = segs[i];
      const dSq = pointToSegmentDistSq(x, z, s.ax, s.az, s.bx, s.bz);
      if (dSq <= s.rSq) return 0;
      const excess = Math.sqrt(dSq) - s.r;
      const exSq = excess * excess;
      if (exSq < minExcessSq) minExcessSq = exSq;
    }

    return minExcessSq === Infinity ? 0 : minExcessSq;
  }

  // ============================================================================
  // STATE
  // ============================================================================
  let mode = 'idle'; // 'idle' | 'menu' | 'playing' | 'victory'
  let currentMission = MISSIONS['rem-bell'];
  let playerLevel = 'rail';
  const playerPos = new THREE.Vector3();
  const goalPos = new THREE.Vector3();
  let playerYaw = 0;
  let stamina = 1.0;
  let timeSec = 0;
  let camMode = 'chase'; // 'chase' | 'first'
  let camYaw = 0;
  let camPitch = 0.36;
  let lastColliderCount = 0;

  // Route badges
  let usedReso = false;
  let usedMetro = false;
  let usedStreet = false;

  // Active transitions
  let ridingEscalator = null; // { connector, targetLevel, startVec, endVec, t, duration }
  let boardedTrain = null;
  let currentInteraction = null;

  // Input state (keyboard + multi-touch virtual joystick)
  const keys = new Set();
  let isDragging = false;
  let dragPointerId = null;
  let lastPointerX = 0;
  let lastPointerY = 0;
  let touchJoyX = 0;
  let touchJoyY = 0;
  let touchSprint = false;

  // Reusable scratch objects (zero-GC per frame)
  const tmpMove = new THREE.Vector3();
  const tmpCamTarget = new THREE.Vector3();
  const tmpCamPos = new THREE.Vector3();
  const tmpTrainPos = new THREE.Vector3();
  const tmpLookAt = new THREE.Vector3();
  const tmpNormal = { x: 0, z: 0 };

  function getLevelFloorY(lvlKey) {
    const grp = levels?.[lvlKey]?.group;
    const baseY = grp ? grp.position.y : 0;
    return baseY + (LEVEL_FLOOR_OFFSETS[lvlKey] ?? 0.2);
  }

  function recordLevelVisit(lvlKey) {
    if (lvlKey === 'reso') usedReso = true;
    else if (lvlKey === 'metro') usedMetro = true;
    else if (lvlKey === 'surface') usedStreet = true;
  }

  function computeGoalPosition(mission) {
    const g = latLonToWorld(mission.goalLat, mission.goalLon);
    let gx = g.x;
    let gz = g.z;
    if (mission.goalLevel === 'surface' && buildingColliders.length) {
      const safe = findSafeSurfacePoint(gx, gz, buildingColliders, PLAYER_RADIUS + 0.5);
      gx = safe.x;
      gz = safe.z;
    }
    goalPos.set(gx, getLevelFloorY(mission.goalLevel), gz);
  }

  function movePlayerWithCollision(dx, dz) {
    const curX = playerPos.x;
    const curZ = playerPos.z;
    const nextX = Math.max(-WORLD_BOUND, Math.min(WORLD_BOUND, curX + dx));
    const nextZ = Math.max(-WORLD_BOUND, Math.min(WORLD_BOUND, curZ + dz));

    if (playerLevel === 'surface') {
      if (!checkBuildingCollision(nextX, nextZ, buildingColliders, PLAYER_RADIUS, tmpNormal)) {
        playerPos.x = nextX;
        playerPos.z = nextZ;
        return;
      }

      // 1. Tangent slide along the blocking Montreal building wall (handles 51.5° angled streets!)
      const tx = -tmpNormal.z;
      const tz = tmpNormal.x;
      const dot = dx * tx + dz * tz;
      const slideX = Math.max(-WORLD_BOUND, Math.min(WORLD_BOUND, curX + tx * dot));
      const slideZ = Math.max(-WORLD_BOUND, Math.min(WORLD_BOUND, curZ + tz * dot));
      if (!checkBuildingCollision(slideX, slideZ, buildingColliders, PLAYER_RADIUS)) {
        playerPos.x = slideX;
        playerPos.z = slideZ;
        return;
      }

      // 2. Fallback axis-aligned sliding (X-only, then Z-only)
      if (!checkBuildingCollision(nextX, curZ, buildingColliders, PLAYER_RADIUS)) {
        playerPos.x = nextX;
        return;
      }
      if (!checkBuildingCollision(curX, nextZ, buildingColliders, PLAYER_RADIUS)) {
        playerPos.z = nextZ;
        return;
      }
      return;
    }

    // Underground levels (N-1 RÉSO, N-2 Rail, N-3 Métro)
    buildUndergroundZones();
    const curOut = undergroundOutsideDistSq(playerLevel, curX, curZ);
    const nextOut = undergroundOutsideDistSq(playerLevel, nextX, nextZ);

    // Accept if inside walkable zone, OR if currently outside and moving strictly closer to walkable zone
    if (nextOut === 0 || (curOut > 0 && nextOut < curOut)) {
      playerPos.x = nextX;
      playerPos.z = nextZ;
      return;
    }

    // Smooth wall sliding along Montreal's 51.5° corridor grid axes first
    const dotA = dx * GRID_COS - dz * GRID_SIN;
    const slideAX = curX + dotA * GRID_COS;
    const slideAZ = curZ - dotA * GRID_SIN;
    if (undergroundOutsideDistSq(playerLevel, slideAX, slideAZ) === 0) {
      playerPos.x = slideAX;
      playerPos.z = slideAZ;
      return;
    }

    const dotB = dx * GRID_SIN + dz * GRID_COS;
    const slideBX = curX + dotB * GRID_SIN;
    const slideBZ = curZ + dotB * GRID_COS;
    if (undergroundOutsideDistSq(playerLevel, slideBX, slideBZ) === 0) {
      playerPos.x = slideBX;
      playerPos.z = slideBZ;
      return;
    }

    // Fallback X-only / Z-only sliding
    if (undergroundOutsideDistSq(playerLevel, nextX, curZ) === 0) {
      playerPos.x = nextX;
      return;
    }
    if (undergroundOutsideDistSq(playerLevel, curX, nextZ) === 0) {
      playerPos.z = nextZ;
    }
  }

  function startMission(missionOrId) {
    buildUndergroundZones();
    const id = typeof missionOrId === 'string' ? missionOrId : missionOrId?.id;
    const mission = MISSIONS[id] || MISSIONS['rem-bell'];
    currentMission = mission;
    mode = 'playing';

    playerLevel = mission.startLevel;
    const s = latLonToWorld(mission.startLat, mission.startLon);
    let sx = s.x;
    let sz = s.z;
    if (playerLevel === 'surface' && buildingColliders.length) {
      const safe = findSafeSurfacePoint(sx, sz, buildingColliders, PLAYER_RADIUS + 0.4);
      sx = safe.x;
      sz = safe.z;
    }
    playerPos.set(sx, getLevelFloorY(playerLevel), sz);
    computeGoalPosition(mission);
    lastColliderCount = buildingColliders.length;

    // Orient player & camera directly toward the goal beacon
    const dx = goalPos.x - playerPos.x;
    const dz = goalPos.z - playerPos.z;
    playerYaw = Math.atan2(dx, dz);
    camYaw = playerYaw;
    camPitch = 0.36;

    stamina = 1.0;
    timeSec = 0;
    ridingEscalator = null;
    boardedTrain = null;
    currentInteraction = null;
    touchJoyX = 0;
    touchJoyY = 0;
    touchSprint = false;
    dragPointerId = null;

    usedReso = false;
    usedMetro = false;
    usedStreet = false;
    recordLevelVisit(playerLevel);

    if (controls) controls.enabled = false;
    world.setActive(true);
    world.updateVisuals(0, 0, playerPos, playerYaw, false, false, goalPos, true);

    // Snap camera immediately behind player so there's no disorienting jump
    const snapDist = camMode === 'first' ? 0.1 : 10.5;
    const snapH = camMode === 'first' ? 1.55 : 4.6;
    camera.position.set(
      playerPos.x - Math.sin(camYaw) * snapDist,
      playerPos.y + snapH,
      playerPos.z - Math.cos(camYaw) * snapDist
    );
    tmpLookAt.set(
      playerPos.x + Math.sin(camYaw) * 8,
      playerPos.y + 1.2,
      playerPos.z + Math.cos(camYaw) * 8
    );
    camera.lookAt(tmpLookAt);
    if (controls) controls.target.copy(tmpLookAt);

    if (soundscape) {
      soundscape.unlock?.();
      soundscape.playDepartureChime?.('REM', false);
    }

    pushHudUpdate(false);
  }

  function exitGame() {
    mode = 'idle';
    ridingEscalator = null;
    boardedTrain = null;
    currentInteraction = null;
    touchJoyX = 0;
    touchJoyY = 0;
    touchSprint = false;
    dragPointerId = null;
    keys.clear();
    isDragging = false;
    dragPointerId = null;
    touchJoyX = 0;
    touchJoyY = 0;
    touchSprint = false;
    world.setActive(false);
    ui.hideAll();
    if (controls) controls.enabled = true;
    if (typeof onExitToOverview === 'function') {
      onExitToOverview();
    }
  }

  function toggleCam() {
    camMode = camMode === 'chase' ? 'first' : 'chase';
  }

  const ui = createGameUI({
    onStartMission: (missionId) => startMission(missionId),
    onExit: () => exitGame(),
    onToggleCam: () => toggleCam(),
    onTouchMove: (dx, dy) => {
      touchJoyX = dx;
      touchJoyY = dy;
    },
    onTouchSprint: (active) => {
      touchSprint = Boolean(active);
    },
    onTouchInteract: () => triggerInteraction(),
  });

  function openMenu() {
    if (mode === 'playing') {
      ridingEscalator = null;
      boardedTrain = null;
      keys.clear();
      world.setActive(false);
      if (controls) controls.enabled = true;
    }
    mode = 'menu';
    ui.showMenu();
  }

  function triggerInteraction() {
    if (mode !== 'playing' || ridingEscalator) return;

    // If currently aboard a train, disembark when docked (A_QUAI)
    if (boardedTrain) {
      if (boardedTrain.state === 'A_QUAI') {
        boardedTrain.mesh.getWorldPosition(tmpTrainPos);
        const sideAngle = boardedTrain.mesh.rotation.y + Math.PI / 2;
        playerPos.set(
          tmpTrainPos.x + Math.sin(sideAngle) * 2.8,
          getLevelFloorY(playerLevel),
          tmpTrainPos.z + Math.cos(sideAngle) * 2.8
        );
        boardedTrain = null;
        soundscape?.playDepartureChime?.('REM', false);
      }
      return;
    }

    if (!currentInteraction) return;

    if (currentInteraction.type === 'escalator') {
      const { connector, fromStart, targetLevel } = currentInteraction;
      const sVec = fromStart ? connector.startVec.clone() : connector.endVec.clone();
      const eVec = fromStart ? connector.endVec.clone() : connector.startVec.clone();
      ridingEscalator = {
        connector,
        targetLevel,
        startVec: sVec,
        endVec: eVec,
        t: 0,
        duration: 1.5,
      };
      const dx = eVec.x - sVec.x;
      const dz = eVec.z - sVec.z;
      if (dx * dx + dz * dz > 0.01) {
        playerYaw = Math.atan2(dx, dz);
      }
    } else if (currentInteraction.type === 'board_train') {
      const tr = currentInteraction.train;
      if (tr && tr.state === 'A_QUAI') {
        boardedTrain = tr;
        if (tr.network === 'STM') usedMetro = true;
        soundscape?.playDepartureChime?.(tr.network, tr.trackKey?.startsWith('stmGreen'));
      }
    }
  }

  // Keyboard listeners
  function onKeyDown(e) {
    if (mode === 'idle') return;

    const code = e.code;
    if (code === 'Escape') {
      e.preventDefault();
      exitGame();
      return;
    }

    if (mode !== 'playing') return;

    if (
      code === 'KeyW' || code === 'KeyA' || code === 'KeyS' || code === 'KeyD' ||
      code === 'ArrowUp' || code === 'ArrowDown' || code === 'ArrowLeft' || code === 'ArrowRight' ||
      code === 'ShiftLeft' || code === 'ShiftRight'
    ) {
      keys.add(code);
    } else if (code === 'KeyE' || code === 'Space') {
      e.preventDefault();
      triggerInteraction();
    } else if (code === 'KeyV') {
      e.preventDefault();
      toggleCam();
    }
  }

  function onKeyUp(e) {
    keys.delete(e.code);
  }

  // Pointer drag to smoothly rotate chase/first-person camera yaw & pitch (multi-touch safe)
  function onPointerDown(e) {
    if (mode !== 'playing' || isDragging) return;
    if (e.target && e.target.tagName !== 'CANVAS') return;
    isDragging = true;
    dragPointerId = e.pointerId;
    lastPointerX = e.clientX;
    lastPointerY = e.clientY;
  }

  function onPointerMove(e) {
    if (!isDragging || e.pointerId !== dragPointerId || mode !== 'playing') return;
    const dx = e.clientX - lastPointerX;
    const dy = e.clientY - lastPointerY;
    lastPointerX = e.clientX;
    lastPointerY = e.clientY;
    camYaw -= dx * 0.0055;
    camPitch = Math.max(0.08, Math.min(1.05, camPitch + dy * 0.004));
  }

  function onPointerUp(e) {
    if (e.pointerId !== dragPointerId) return;
    isDragging = false;
    dragPointerId = null;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerUp);

  function pushHudUpdate(snowPenalty) {
    const dx = goalPos.x - playerPos.x;
    const dz = goalPos.z - playerPos.z;
    const distUnits = Math.hypot(dx, dz);
    const distMeters = Math.round(distUnits * METERS_PER_UNIT);

    let promptText = '';
    if (ridingEscalator) {
      const targetLbl = LEVEL_LABELS[ridingEscalator.targetLevel] || ridingEscalator.targetLevel;
      promptText = `Escalier mécanique → ${targetLbl}...`;
    } else if (boardedTrain) {
      if (boardedTrain.state === 'A_QUAI') {
        promptText = `[E] Descendre • ${boardedTrain.trackLabel || 'Quai'}`;
      } else {
        promptText = `À bord de ${boardedTrain.code} (${boardedTrain.dest}) • Prochain arrêt…`;
      }
    } else if (currentInteraction) {
      promptText = currentInteraction.label || '[E] Interagir';
    }

    ui.updateHud({
      timeSec,
      level: playerLevel,
      stamina,
      promptText,
      missionTitle: currentMission.title,
      distMeters,
      boardedTrain: boardedTrain ? `${boardedTrain.code} ${boardedTrain.dest}` : null,
      snowPenalty,
    });
  }

  function completeMission() {
    mode = 'victory';
    keys.clear();
    isDragging = false;

    let medal = 'TERMINÉ';
    if (timeSec <= currentMission.gold) medal = 'OR';
    else if (timeSec <= currentMission.silver) medal = 'ARGENT';
    else if (timeSec <= currentMission.bronze) medal = 'BRONZE';

    if (soundscape) {
      soundscape.playDepartureChime?.('STM', true);
    }

    ui.showVictory({
      timeSec,
      mission: currentMission,
      medal,
      usedMetro,
      usedReso,
      usedStreet,
    });
  }

  function update(dt, elapsed) {
    if (mode !== 'playing' && mode !== 'victory') return;

    // If OSM building colliders just finished loading async, ensure player & goal are safely outside buildings
    if (buildingColliders.length !== lastColliderCount) {
      lastColliderCount = buildingColliders.length;
      computeGoalPosition(currentMission);
      if (playerLevel === 'surface' && !ridingEscalator && !boardedTrain) {
        const safe = findSafeSurfacePoint(playerPos.x, playerPos.z, buildingColliders, PLAYER_RADIUS + 0.2);
        playerPos.x = safe.x;
        playerPos.z = safe.z;
      }
    } else {
      // Keep goal Y synced in case Exploded View slider changed
      goalPos.y = getLevelFloorY(currentMission.goalLevel);
    }

    const flags = (typeof getSimFlags === 'function' ? getSimFlags() : null) || {};
    const snowPenalty = Boolean(flags.snowActive && playerLevel === 'surface');
    const crowdPenalty = Boolean(flags.matchNight && playerLevel === 'reso');

    let isMoving = false;
    let isSprinting = false;

    if (mode === 'playing') {
      timeSec += dt;

      if (ridingEscalator) {
        ridingEscalator.t = Math.min(1, ridingEscalator.t + dt / ridingEscalator.duration);
        const s = ridingEscalator.t;
        const ease = s * s * (3 - 2 * s);
        playerPos.lerpVectors(ridingEscalator.startVec, ridingEscalator.endVec, ease);

        if (ridingEscalator.t >= 1) {
          playerLevel = ridingEscalator.targetLevel;
          playerPos.y = getLevelFloorY(playerLevel);
          // If exiting an escalator onto street level, nudge cleanly outside any adjacent building footprint
          if (playerLevel === 'surface' && buildingColliders.length) {
            const safe = findSafeSurfacePoint(playerPos.x, playerPos.z, buildingColliders, PLAYER_RADIUS + 0.3);
            playerPos.x = safe.x;
            playerPos.z = safe.z;
          }
          recordLevelVisit(playerLevel);
          ridingEscalator = null;
        }
      } else if (boardedTrain) {
        if (!trains.includes(boardedTrain)) {
          boardedTrain = null;
        } else {
          boardedTrain.mesh.getWorldPosition(tmpTrainPos);
          playerPos.set(tmpTrainPos.x, getLevelFloorY(playerLevel), tmpTrainPos.z);
          playerYaw = boardedTrain.mesh.rotation.y;
          if (!isDragging) {
            let diff = playerYaw - camYaw;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            camYaw += diff * Math.min(1, dt * 3.0);
          }
        }
      } else {
        // Normal on-foot movement relative to camera yaw (keyboard + virtual touch joystick)
        const keyFwd = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) -
                       (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0);
        const keyStrafe = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) -
                          (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
        const joyMag = Math.hypot(touchJoyX, touchJoyY);
        const fwd = keyFwd + (joyMag > 0.12 ? -touchJoyY : 0);
        const strafe = keyStrafe + (joyMag > 0.12 ? touchJoyX : 0);

        if (Math.abs(fwd) > 0.05 || Math.abs(strafe) > 0.05) {
          isMoving = true;
          const sinY = Math.sin(camYaw);
          const cosY = Math.cos(camYaw);
          tmpMove.set(
            fwd * sinY - strafe * cosY,
            0,
            fwd * cosY + strafe * sinY
          ).normalize();

          const wantSprint = keys.has('ShiftLeft') || keys.has('ShiftRight') || touchSprint;
          if (wantSprint && stamina > 0.05) {
            isSprinting = true;
            stamina = Math.max(0, stamina - dt * 0.34);
          } else {
            stamina = Math.min(1, stamina + dt * 0.16);
          }

          let speed = isSprinting ? 7.2 : 4.4;
          if (snowPenalty) speed *= 0.65; // -35% on surface in snow
          if (crowdPenalty) speed *= 0.85; // -15% in RÉSO on match night

          movePlayerWithCollision(tmpMove.x * speed * dt, tmpMove.z * speed * dt);

          // Smoothly rotate avatar toward movement direction
          const targetYaw = Math.atan2(tmpMove.x, tmpMove.z);
          let yawDiff = targetYaw - playerYaw;
          while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
          while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
          playerYaw += yawDiff * Math.min(1, dt * 12);
        } else {
          stamina = Math.min(1, stamina + dt * 0.26);
        }

        playerPos.y = getLevelFloorY(playerLevel);

        // Query nearest escalator or docked train
        currentInteraction = world.findNearestInteraction(
          playerPos,
          playerLevel,
          dynamicConnectors,
          trains
        );

        // Victory check: within 8.5 units of goal on goal's level
        if (playerLevel === currentMission.goalLevel) {
          const distGoal = Math.hypot(goalPos.x - playerPos.x, goalPos.z - playerPos.z);
          if (distGoal <= 8.5) {
            completeMission();
          }
        }
      }

      pushHudUpdate(snowPenalty);
    }

    // Update 3D avatar & goal beacon visuals
    world.updateVisuals(dt, elapsed, playerPos, playerYaw, isMoving, isSprinting, goalPos, true);
    const showAvatar = !boardedTrain && camMode !== 'first';
    if (world.avatar) world.avatar.visible = showAvatar;

    // Update game camera
    if (mode === 'victory') {
      const orbitAngle = elapsed * 0.55;
      tmpCamPos.set(
        goalPos.x + Math.sin(orbitAngle) * 18,
        goalPos.y + 10,
        goalPos.z + Math.cos(orbitAngle) * 18
      );
      camera.position.lerp(tmpCamPos, Math.min(1, dt * 4));
      tmpLookAt.set(goalPos.x, goalPos.y + 1.8, goalPos.z);
      camera.lookAt(tmpLookAt);
      if (controls) controls.target.copy(tmpLookAt);
    } else if (camMode === 'first') {
      const eyeY = playerPos.y + (boardedTrain ? 2.1 : 1.55);
      tmpCamPos.set(
        playerPos.x + Math.sin(camYaw) * 0.35,
        eyeY,
        playerPos.z + Math.cos(camYaw) * 0.35
      );
      camera.position.lerp(tmpCamPos, Math.min(1, dt * 14));
      tmpLookAt.set(
        playerPos.x + Math.sin(camYaw) * 16,
        eyeY - Math.sin(camPitch - 0.15) * 6,
        playerPos.z + Math.cos(camYaw) * 16
      );
      camera.lookAt(tmpLookAt);
      if (controls) controls.target.copy(tmpLookAt);
    } else {
      const dist = boardedTrain ? 15.5 : 10.8;
      const horiz = Math.cos(camPitch) * dist;
      const vert = Math.sin(camPitch) * dist + 1.8;
      tmpCamPos.set(
        playerPos.x - Math.sin(camYaw) * horiz,
        playerPos.y + vert,
        playerPos.z - Math.cos(camYaw) * horiz
      );
      camera.position.lerp(tmpCamPos, Math.min(1, dt * 8.5));
      tmpCamTarget.set(
        playerPos.x + Math.sin(camYaw) * 3.0,
        playerPos.y + 1.35,
        playerPos.z + Math.cos(camYaw) * 3.0
      );
      camera.lookAt(tmpCamTarget);
      if (controls) controls.target.copy(tmpCamTarget);
    }
  }

  return {
    openMenu,
    isActive: () => mode === 'playing' || mode === 'victory',
    update,
  };
}
