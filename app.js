import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { latLonToWorld } from './geo.js';
import { buildGareCentraleArchitecture } from './architecture.js';
import { createSteamTexture } from './textures.js';
import { createRealisticTrain, createSoundscape } from './train-realism.js';
import { createChronoGame } from './game-engine.js';
import { createFullNetworkStreamer } from './network-streamer.js?v=4';
import { createChronoNetworkGame } from './chrono-network-game.js?v=4';

// ============================================================================
// 1. PBR RENDERER, ENVIRONMENT REFLECTIONS & SUBTLE PHOTOGRAPHIC BLOOM
// ============================================================================
const container = document.getElementById('canvas-container');
const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x090e1a, 0.0014);

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.5, 1200);
camera.position.set(104, 136, 212);

const isMobile = window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 768;

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, isMobile ? 1.5 : 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
container.appendChild(renderer.domElement);

// PBR Environment Map for realistic glass/metal/wet-street reflections
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.35;

// EffectComposer with subtle UnrealBloomPass (lighter on mobile GPUs for 60 FPS)
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight),
  isMobile ? 0.22 : 0.34,
  0.52,
  0.82
);
composer.addPass(bloomPass);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.055;
controls.maxDistance = 420;
controls.minDistance = 14;
controls.target.set(0, 2, 0);

// Dusk / Twilight Lighting
const hemiLight = new THREE.HemisphereLight(0x6b93cc, 0x161b26, 0.92);
scene.add(hemiLight);

const keyLight = new THREE.DirectionalLight(0xc2dcff, 1.3);
keyLight.position.set(110, 160, 85);
scene.add(keyLight);

const warmRim = new THREE.DirectionalLight(0xffb56b, 0.55);
warmRim.position.set(-110, 50, -80);
scene.add(warmRim);

// Build full GPS-aligned 4-level Montreal Complex with PBR dusk textures
const arch = buildGareCentraleArchitecture(scene);
const {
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
  buildingMaterials,
  buildingColliders,
  roadCurvesPromise,
  dynamicConnectors,
  updateVerticalConnectors,
  cityDetails,
  stationInteriors,
} = arch;

// Live glowing traffic gliding along all 253 real OSM Montreal streets!
const STREET_CAR_COUNT = 140;
const streetCarMesh = new THREE.InstancedMesh(
  new THREE.BoxGeometry(0.65, 0.35, 1.35),
  new THREE.MeshBasicMaterial({ color: 0xffffff }),
  STREET_CAR_COUNT
);
levels.surface.group.add(streetCarMesh);
const streetCars = [];

roadCurvesPromise.then((roadCurves) => {
  if (!roadCurves || !roadCurves.length) return;
  const carColor = new THREE.Color();
  for (let i = 0; i < STREET_CAR_COUNT; i++) {
    const curve = roadCurves[i % roadCurves.length];
    const dir = i % 2 === 0 ? 1 : -1;
    streetCars.push({
      curve,
      len: curve.getLength(),
      u: Math.random(),
      speed: dir * (4.5 + Math.random() * 5.0),
    });
    // Warm headlights vs red taillights glow!
    carColor.setHex(dir > 0 ? 0xfff3c4 : 0xff5a5a);
    streetCarMesh.setColorAt(i, carColor);
  }
  streetCarMesh.instanceColor.needsUpdate = true;
});

// Day / Night toggle
let isDayMode = false;
function applyTheme() {
  if (isDayMode) {
    document.body.style.background = 'linear-gradient(180deg, #6fa8dc 0%, #a5c9ea 100%)';
    scene.fog.color.setHex(0x8bb8e8);
    scene.fog.density = 0.0009;
    hemiLight.intensity = 1.55;
    keyLight.intensity = 2.0;
    bloomPass.strength = 0.16;
  } else {
    document.body.style.background = 'radial-gradient(circle at 50% 42%, #131c2e 0%, #090d16 62%, #05070c 100%)';
    scene.fog.color.setHex(0x090e1a);
    scene.fog.density = 0.0014;
    hemiLight.intensity = 0.92;
    keyLight.intensity = 1.3;
    bloomPass.strength = isMobile ? 0.22 : 0.34;
  }
  architecturalGround.setDayMode(isDayMode);
}

// ============================================================================
// 2. RISING MONTREAL STEAM PLUMES (GARE CENTRALE & CENTRE BELL ROOFTOPS)
// ============================================================================
const steamTex = createSteamTexture();
const steamPuffs = [];
const steamLocations = [
  { ...latLonToWorld(45.5003, -73.5681), y: 20, maxH: 14 }, // Reine-Elizabeth / Gare Centrale
  { ...latLonToWorld(45.49615, -73.56935), y: 12, maxH: 11 }, // Centre Bell
  { ...latLonToWorld(45.5023, -73.5645), y: 28, maxH: 12 }, // 1050 Beaver Hall
];

steamLocations.forEach((src) => {
  for (let i = 0; i < 8; i++) {
    const sp = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: steamTex, transparent: true, opacity: 0.4, depthWrite: false })
    );
    levels.surface.group.add(sp);
    steamPuffs.push({
      sprite: sp,
      src,
      life: Math.random(),
      speed: 0.16 + Math.random() * 0.12,
      drift: (Math.random() - 0.3) * 1.4,
    });
  }
});

// ============================================================================
// 2B. 3D MONTREAL SNOWFALL PARTICLE SYSTEM (TOGGLED IN MODE GESTIONNAIRE)
// ============================================================================
const SNOW_COUNT = isMobile ? 1000 : 2400;
const snowPos = new Float32Array(SNOW_COUNT * 3);
const snowVel = new Float32Array(SNOW_COUNT);
for (let i = 0; i < SNOW_COUNT; i++) {
  snowPos[i * 3] = (Math.random() - 0.5) * 360;
  snowPos[i * 3 + 1] = -20 + Math.random() * 140;
  snowPos[i * 3 + 2] = (Math.random() - 0.5) * 360;
  snowVel[i] = 4.5 + Math.random() * 5.5;
}
const snowGeo = new THREE.BufferGeometry();
snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
const snowMat = new THREE.PointsMaterial({
  color: 0xe0f2fe,
  size: 1.15,
  map: steamTex,
  transparent: true,
  opacity: 0.78,
  depthWrite: false,
});
const snowPoints = new THREE.Points(snowGeo, snowMat);
snowPoints.visible = false;
scene.add(snowPoints);

// Mode Gestionnaire state
let matchNight = false;
let incidentActive = false;
let snowActive = false;
let crowdLevel = 42; // 0..100%

const elBanner = document.getElementById('event-banner');
function updateEventBanner(toastMsg = null) {
  if (toastMsg) {
    elBanner.textContent = toastMsg;
    elBanner.className = 'event-banner';
    clearTimeout(elBanner._t);
    elBanner._t = setTimeout(() => updateEventBanner(), 3200);
    return;
  }
  const parts = [];
  if (incidentActive) parts.push('⚠️ CODE 900-04 • Ralentissement Ligne 2 Orange');
  if (matchNight) parts.push('🏒 SOIR DE MATCH • Centre Bell (+180% affluence)');
  if (snowActive) parts.push('❄️ TEMPÊTE DE NEIGE • Montréal');

  if (!parts.length) {
    elBanner.className = 'event-banner hidden';
  } else {
    elBanner.textContent = parts.join('   •   ');
    elBanner.className = `event-banner ${incidentActive ? 'alert' : matchNight ? 'match' : 'snow'}`;
  }
}

// ============================================================================
// 3. WEB AUDIO API — AUTHENTIC MONTREAL TRANSIT SOUNDSCAPE
// ============================================================================
let audioEnabled = false;
const soundscape = createSoundscape();

// ============================================================================
// 5. LIVE GPS SPLINE TRAIN ENGINE
// ============================================================================
const trains = [];
let nextTrainId = 1;
let selectedTrainId = null;
let followSelected = false;
let cabMode = false;
let cabTrainId = null;

const REM_NORTH_DESTS = ['Deux-Montagnes', "Anse-à-l'Orme", 'YUL Aéroport', 'Côte-de-Liesse'];
const VIA_DESTS = ['Ottawa • Train 33', 'Toronto Union • Train 65', 'Québec • Train 24', "Halifax • L'Océan"];
const LUCIEN_EXO_LINES = [
  { codePrefix: 'EXO1', dest: 'Vaudreuil-Hudson' },
  { codePrefix: 'EXO2', dest: 'Saint-Jérôme' },
  { codePrefix: 'EXO4', dest: 'Candiac' },
];

function positionTrainOnCurve(t) {
  const u = Math.max(0.001, Math.min(0.999, t.u));
  const pt = t.curve.getPointAt(u);
  const tan = t.curve.getTangentAt(u);
  t.mesh.position.copy(pt);
  t.mesh.rotation.y = Math.atan2(tan.x, tan.z);
}

function spawnCurveTrain(config) {
  const id = `TR-${nextTrainId++}`;
  const isGreenLine = Boolean(config.trackKey && config.trackKey.startsWith('stmGreen'));
  const mesh = createRealisticTrain(config.network, config.cars, isGreenLine);
  const parentGroup = config.level === 'metro' ? levels.metro.group : levels.rail.group;
  parentGroup.add(mesh);

  const train = {
    id,
    code: config.code,
    network: config.network,
    dest: config.dest,
    trackKey: config.trackKey,
    trackLabel: config.stops[0].name,
    curve: config.curve,
    curveLen: config.curve.getLength(),
    u: config.startU ?? 0.02,
    isTerminus: Boolean(config.isTerminus),
    stops: config.stops,
    stopIdx: 0,
    maxSpeed: config.maxSpeed,
    speed: config.maxSpeed * 0.7,
    state: 'APPROCHE',
    dwellTime: config.dwellTime,
    dwellRemaining: config.dwellTime,
    mesh,
    chimePlayed: false,
  };

  mesh.traverse((obj) => {
    obj.userData.trainId = id;
  });

  positionTrainOnCurve(train);
  trains.push(train);
  return train;
}

const isTrackBusy = (k) => trains.some((t) => t.trackKey === k && t.state !== 'DONE');
const isMetroClear = (k) => !trains.some((t) => t.trackKey === k && t.u < 0.34);

function trySpawnREMNorth() {
  if (isTrackBusy('remNorth')) return;
  const dest = REM_NORTH_DESTS[Math.floor(Math.random() * REM_NORTH_DESTS.length)];
  spawnCurveTrain({
    code: `REM-${100 + (nextTrainId % 899)}`,
    network: 'REM',
    dest: `→ ${dest}`,
    trackKey: 'remNorth',
    level: 'rail',
    curve: CURVES.remNorth,
    stops: [
      { u: 0.45, name: 'REM Gare Centrale' },
      { u: 0.81, name: 'REM Station McGill' },
    ],
    cars: 4,
    maxSpeed: 13.5,
    dwellTime: 8,
  });
}

function trySpawnREMSouth() {
  if (isTrackBusy('remSouth')) return;
  spawnCurveTrain({
    code: `REM-${200 + (nextTrainId % 799)}`,
    network: 'REM',
    dest: '→ Brossard (Rive-Sud)',
    trackKey: 'remSouth',
    level: 'rail',
    curve: CURVES.remSouth,
    stops: [
      { u: 0.19, name: 'REM Station McGill' },
      { u: 0.55, name: 'REM Gare Centrale' },
    ],
    cars: 4,
    maxSpeed: 13.5,
    dwellTime: 8,
  });
}

function trySpawnEXO() {
  const slot = !isTrackBusy('exo1')
    ? { key: 'exo1', curve: CURVES.exo1, label: 'Gare Centrale • Voie 14' }
    : !isTrackBusy('exo2')
      ? { key: 'exo2', curve: CURVES.exo2, label: 'Gare Centrale • Voie 15' }
      : null;
  if (!slot) return;
  spawnCurveTrain({
    code: `EXO3-${800 + (nextTrainId % 99)}`,
    network: 'EXO',
    dest: 'Mont-Saint-Hilaire',
    trackKey: slot.key,
    level: 'rail',
    curve: slot.curve,
    isTerminus: true,
    stops: [{ u: 0.92, name: slot.label }],
    cars: 5,
    maxSpeed: 9.5,
    dwellTime: 20,
  });
}

function trySpawnLucienEXO() {
  const slot = !isTrackBusy('lucien1')
    ? { key: 'lucien1', curve: CURVES.lucien1, label: "Lucien-L'Allier • Quai 1" }
    : !isTrackBusy('lucien2')
      ? { key: 'lucien2', curve: CURVES.lucien2, label: "Lucien-L'Allier • Quai 2" }
      : null;
  if (!slot) return;
  const line = LUCIEN_EXO_LINES[Math.floor(Math.random() * LUCIEN_EXO_LINES.length)];
  spawnCurveTrain({
    code: `${line.codePrefix}-${100 + (nextTrainId % 89)}`,
    network: 'EXO',
    dest: line.dest,
    trackKey: slot.key,
    level: 'rail',
    curve: slot.curve,
    isTerminus: true,
    stops: [{ u: 0.90, name: slot.label }],
    cars: 4,
    maxSpeed: 9,
    dwellTime: 18,
  });
}

function trySpawnVIA() {
  const slot = !isTrackBusy('via1')
    ? { key: 'via1', curve: CURVES.via1, label: 'Gare Centrale • Voie 18' }
    : !isTrackBusy('via2')
      ? { key: 'via2', curve: CURVES.via2, label: 'Gare Centrale • Voie 19' }
      : null;
  if (!slot) return;
  const dest = VIA_DESTS[Math.floor(Math.random() * VIA_DESTS.length)];
  spawnCurveTrain({
    code: `VIA-${20 + (nextTrainId % 70)}`,
    network: 'VIA',
    dest,
    trackKey: slot.key,
    level: 'rail',
    curve: slot.curve,
    isTerminus: true,
    stops: [{ u: 0.92, name: slot.label }],
    cars: 5,
    maxSpeed: 10.5,
    dwellTime: 24,
  });
}

function trySpawnSTMMontmorency() {
  if (!isMetroClear('stmMontmorency')) return;
  spawnCurveTrain({
    code: `AZUR-${40 + (nextTrainId % 59)}`,
    network: 'STM',
    dest: '→ Montmorency',
    trackKey: 'stmMontmorency',
    level: 'metro',
    curve: METRO_CURVES.montmorency,
    stops: METRO_STATIONS.map((s) => ({ u: s.tForward, name: s.name })),
    cars: 6,
    maxSpeed: 15,
    dwellTime: 7,
  });
}

function trySpawnSTMCoteVertu() {
  if (!isMetroClear('stmCoteVertu')) return;
  spawnCurveTrain({
    code: `AZUR-${10 + (nextTrainId % 29)}`,
    network: 'STM',
    dest: '→ Côte-Vertu (Orange)',
    trackKey: 'stmCoteVertu',
    level: 'metro',
    curve: METRO_CURVES.coteVertu,
    stops: [...METRO_STATIONS].reverse().map((s) => ({ u: s.tReverse, name: s.name })),
    cars: 6,
    maxSpeed: 15,
    dwellTime: 7,
  });
}

function trySpawnSTMGreenEast() {
  if (!isMetroClear('stmGreenEast')) return;
  spawnCurveTrain({
    code: `AZUR-V${40 + (nextTrainId % 59)}`,
    network: 'STM',
    dest: '→ Honoré-Beaugrand (Verte)',
    trackKey: 'stmGreenEast',
    level: 'metro',
    curve: GREEN_CURVES.honore,
    stops: GREEN_STATIONS.map((s) => ({ u: s.tForward, name: s.name })),
    cars: 6,
    maxSpeed: 15,
    dwellTime: 7,
  });
}

function trySpawnSTMGreenWest() {
  if (!isMetroClear('stmGreenWest')) return;
  spawnCurveTrain({
    code: `AZUR-V${10 + (nextTrainId % 29)}`,
    network: 'STM',
    dest: '→ Angrignon (Verte)',
    trackKey: 'stmGreenWest',
    level: 'metro',
    curve: GREEN_CURVES.angrignon,
    stops: [...GREEN_STATIONS].reverse().map((s) => ({ u: s.tReverse, name: s.name })),
    cars: 6,
    maxSpeed: 15,
    dwellTime: 7,
  });
}

// Seed lively activity on load across Orange Line, Green Line, REM (Gare Centrale + McGill), EXO & VIA!
trySpawnREMNorth();
trySpawnEXO();
trySpawnLucienEXO();
trySpawnVIA();
trySpawnSTMMontmorency();
trySpawnSTMCoteVertu();
trySpawnSTMGreenEast();
trySpawnSTMGreenWest();
setTimeout(() => {
  trySpawnREMSouth();
  trySpawnLucienEXO();
}, 1400);

// ============================================================================
// 6. ANIMATED PASSENGERS ALONG REAL RÉSO CORRIDORS
// ============================================================================
const PAX_COUNT = 320;
const paxMesh = new THREE.InstancedMesh(
  new THREE.CapsuleGeometry(0.18, 0.55, 4, 6),
  new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xe2e8f0, emissiveIntensity: 0.35 }),
  PAX_COUNT
);
scene.add(paxMesh);

const paxData = [];
const dummy = new THREE.Object3D();
const tmpColor = new THREE.Color();

for (let i = 0; i < PAX_COUNT; i++) {
  const cIdx = i % resoCurves.length;
  const dir = Math.random() < 0.5 ? 1 : -1;
  paxData.push({
    curve: resoCurves[cIdx],
    u: Math.random(),
    speed: dir * (0.015 + Math.random() * 0.024),
    lateral: (Math.random() - 0.5) * 1.4,
    phase: Math.random() * Math.PI * 2,
  });
  tmpColor.setHex(i % 3 === 0 ? 0xf5d0fe : i % 3 === 1 ? 0xbae6fd : 0xfde68a);
  paxMesh.setColorAt(i, tmpColor);
}
paxMesh.instanceColor.needsUpdate = true;

// 140 animated commuters riding escalators & walking between Street ↔ RÉSO ↔ Rail ↔ Métro!
const VERT_PAX_COUNT = 140;
const vertPaxMesh = new THREE.InstancedMesh(
  new THREE.CapsuleGeometry(0.19, 0.55, 4, 6),
  new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.45 }),
  VERT_PAX_COUNT
);
scene.add(vertPaxMesh);

const vertPaxData = [];
for (let i = 0; i < VERT_PAX_COUNT; i++) {
  const conn = dynamicConnectors[i % dynamicConnectors.length];
  const dir = i % 2 === 0 ? 1 : -1;
  vertPaxData.push({
    conn,
    t: Math.random(),
    speed: dir * (0.12 + Math.random() * 0.14),
    lane: dir > 0 ? 0.46 : -0.46,
  });
  tmpColor.setHex(conn.spec.color);
  vertPaxMesh.setColorAt(i, tmpColor);
}
vertPaxMesh.instanceColor.needsUpdate = true;

// ============================================================================
// 7. MINIMALIST HUD CONTROLS, LAYERS, CAMERA PRESETS & RAYCASTING
// ============================================================================
let simSpeed = 1;
let isPaused = false;
let explodeFactor = 0.35;
let simSeconds = (() => {
  const d = new Date();
  return d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds();
})();

function updateExplodedLayout() {
  Object.values(levels).forEach((lvl) => {
    lvl.group.position.y = lvl.baseY + lvl.explodeOffset * explodeFactor;
  });
  updateVerticalConnectors();
}
updateExplodedLayout();

const explodeSlider = document.getElementById('explode-slider');
const explodeVal = document.getElementById('explode-val');
explodeSlider.addEventListener('input', (e) => {
  const v = Number(e.target.value);
  explodeFactor = v / 100;
  explodeVal.textContent = `${v}%`;
  updateExplodedLayout();
});

const satSlider = document.getElementById('sat-slider');
const satVal = document.getElementById('sat-val');
function applySurfaceOpacity(pct) {
  const op = pct / 100;
  architecturalGround.setOpacity(op);
  buildingMaterials.forEach((m) => {
    m.opacity = Math.min(0.95, op + 0.22);
  });
}
applySurfaceOpacity(92);
satSlider.addEventListener('input', (e) => {
  const v = Number(e.target.value);
  satVal.textContent = `${v}%`;
  applySurfaceOpacity(v);
});

document.querySelectorAll('.layer-chip').forEach((chip) => {
  chip.addEventListener('click', () => {
    const key = chip.dataset.layer;
    const lvl = levels[key];
    lvl.visible = !lvl.visible;
    lvl.group.visible = lvl.visible;
    chip.classList.toggle('active', lvl.visible);
    updateVerticalConnectors();
  });
});

let camTween = null;
function glideCamera(pos, target) {
  exitCabMode(false);
  followSelected = false;
  document.getElementById('btn-stop-follow').classList.add('hidden');
  camTween = {
    sPos: camera.position.clone(),
    ePos: new THREE.Vector3(...pos),
    sTgt: controls.target.clone(),
    eTgt: new THREE.Vector3(...target),
    t: 0,
  };
}

const ptGare = latLonToWorld(45.4997, -73.5670);
const ptBell = latLonToWorld(45.4968, -73.5690);
const ptBeaver = latLonToWorld(45.5015, -73.5635);
const ptMetro = latLonToWorld(45.4981, -73.5671);
const ptMcGill = latLonToWorld(45.5038, -73.5718);

const CAM_MODES = {
  overview: () => [[116, 148, 228], [-6, 2, 0]],
  windsor:  () => [[ptBell.x - 56, 74, ptBell.z + 86], [ptBell.x, 12, ptBell.z]],
  hall:     () => [[ptGare.x + 54, levels.reso.group.position.y + 38, ptGare.z + 56], [ptGare.x, levels.reso.group.position.y, ptGare.z]],
  mcgill:   () => [[ptMcGill.x + 56, levels.rail.group.position.y + 10, ptMcGill.z + 62], [ptMcGill.x - 10, levels.metro.group.position.y + 5, ptMcGill.z + 4]],
  beaver:   () => [[ptBeaver.x + 80, 82, ptBeaver.z + 84], [ptBeaver.x, 14, ptBeaver.z]],
  metro:    () => [[ptMetro.x + 68, levels.metro.group.position.y + 34, ptMetro.z + 82], [ptMetro.x, levels.metro.group.position.y + 1, ptMetro.z]],
};

document.querySelectorAll('.mode-btn[data-cam]').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.mode-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    const [p, t] = CAM_MODES[btn.dataset.cam]();
    glideCamera(p, t);
  });
});

// First-Person Driver Cab Mode (REM, STM Ligne 1 Verte, STM Ligne 2 Orange, EXO)
const cabHud = document.getElementById('cab-hud');
const btnCabMode = document.getElementById('btn-cab-mode');

function restoreAllTrainVisibility() {
  trains.forEach((tr) => { tr.mesh.visible = true; });
}

function enterCabMode(preferredId = null) {
  if (!trains.length) return;
  restoreAllTrainVisibility();
  let target = preferredId ? trains.find((t) => t.id === preferredId) : null;
  if (!target) {
    target = trains.find((t) => t.network === 'REM') || trains.find((t) => t.network === 'STM') || trains[0];
  }
  cabMode = true;
  cabTrainId = target.id;
  target.mesh.visible = false; // Unobstructed windshield view!
  followSelected = false;
  camTween = null;
  controls.enabled = false;
  cabHud.classList.remove('hidden');
  document.querySelectorAll('.mode-btn').forEach((b) => b.classList.remove('active'));
  btnCabMode.classList.add('active');
  updateCabHud(target);
}

function exitCabMode(returnOverview = true) {
  if (!cabMode) return;
  restoreAllTrainVisibility();
  cabMode = false;
  cabTrainId = null;
  controls.enabled = true;
  cabHud.classList.add('hidden');
  btnCabMode.classList.remove('active');
  if (returnOverview) {
    document.querySelector('.mode-btn[data-cam="overview"]')?.classList.add('active');
    const [p, t] = CAM_MODES.overview();
    glideCamera(p, t);
  }
}

function updateCabHud(t) {
  const isGreen = t.trackKey.startsWith('stmGreen');
  const badge = document.getElementById('cab-badge');
  badge.className = `dep-tag ${isGreen ? 'tag-STM1' : `tag-${t.network}`}`;
  badge.textContent = isGreen ? 'STM 1' : t.network === 'STM' ? 'STM 2' : t.network;
  document.getElementById('cab-dest').textContent = `${t.code} • ${t.dest}`;
  const statusStr = t.state === 'A_QUAI' ? `À quai (${Math.ceil(t.dwellRemaining)}s)` : `Prochain arrêt : ${t.trackLabel}`;
  document.getElementById('cab-next').textContent = statusStr;
  document.getElementById('cab-speed').textContent = String(Math.round(Math.abs(t.speed) * 5.4));
}

btnCabMode.addEventListener('click', () => {
  if (typeof fullNetwork !== 'undefined' && fullNetwork.isNetworkCabActive()) {
    fullNetwork.exitNetworkCabView();
    controls.enabled = true;
    cabHud.classList.add('hidden');
    btnCabMode.classList.remove('active');
    btnHeroPlay?.classList.remove('hidden');
    return;
  }
  if (cabMode) {
    exitCabMode(true);
    return;
  }
  // When full 94-station STM+REM network is loaded, launch Full-Network Cab View directly!
  if (typeof fullNetwork !== 'undefined' && fullNetwork.isReady()) {
    launchFullNetworkCabView();
  } else {
    enterCabMode(selectedTrainId);
  }
});

document.getElementById('btn-cab-skip')?.addEventListener('click', () => {
  if (typeof fullNetwork !== 'undefined' && fullNetwork.isNetworkCabActive()) {
    fullNetwork.skipToNextCabStation();
  }
});

document.getElementById('btn-cab-next').addEventListener('click', () => {
  if (typeof fullNetwork !== 'undefined' && fullNetwork.isNetworkCabActive()) {
    fullNetwork.cycleNetworkCabLine();
    return;
  }
  if (!trains.length) return;
  const idx = trains.findIndex((t) => t.id === cabTrainId);
  const next = trains[(idx + 1) % trains.length];
  enterCabMode(next.id);
});

document.getElementById('btn-cab-exit').addEventListener('click', () => {
  if (typeof fullNetwork !== 'undefined' && fullNetwork.isNetworkCabActive()) {
    fullNetwork.exitNetworkCabView();
    controls.enabled = true;
    cabHud.classList.add('hidden');
    btnCabMode.classList.remove('active');
    btnHeroPlay?.classList.remove('hidden');
    return;
  }
  exitCabMode(true);
});

// Playable Speedrun Mode: Chrono RÉSO (REM -> Centre Bell / McGill / Beaver Hall)
const btnChronoMode = document.getElementById('btn-chrono-mode');
const btnHeroPlay = document.getElementById('btn-hero-play');

function syncHeroCtaVisibility() {
  if (!btnHeroPlay) return;
  btnHeroPlay.classList.toggle('hidden', cabMode || chronoGame.isActive());
}

const chronoGame = createChronoGame({
  scene,
  camera,
  controls,
  levels,
  latLonToWorld,
  dynamicConnectors,
  trains,
  buildingColliders,
  resoCurves,
  METRO_STATIONS,
  GREEN_STATIONS,
  getSimFlags: () => ({ snowActive, matchNight, incidentActive }),
  soundscape,
  onExitToOverview: () => {
    btnChronoMode.classList.remove('active');
    btnHeroPlay?.classList.remove('hidden');
    document.querySelectorAll('.mode-btn').forEach((b) => b.classList.toggle('active', b.dataset.cam === 'overview'));
    const [p, t] = CAM_MODES.overview();
    glideCamera(p, t);
  },
});

function openChronoReso() {
  exitCabMode(false);
  followSelected = false;
  camTween = null;
  document.getElementById('btn-stop-follow').classList.add('hidden');
  ctrlDrawer.classList.add('hidden');
  layersDrawer.classList.add('hidden');
  depDrawer.classList.add('hidden');
  netDrawer?.classList.add('hidden');
  document.querySelectorAll('.mode-btn').forEach((b) => b.classList.remove('active'));
  btnChronoMode.classList.add('active');
  btnHeroPlay?.classList.add('hidden');
  chronoGame.openMenu();
}

btnChronoMode.addEventListener('click', openChronoReso);
btnHeroPlay?.addEventListener('click', openChronoReso);

window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (typeof fullNetwork !== 'undefined' && fullNetwork.isNetworkCabActive()) {
      fullNetwork.exitNetworkCabView();
      controls.enabled = true;
      cabHud.classList.add('hidden');
      btnCabMode.classList.remove('active');
      btnHeroPlay?.classList.remove('hidden');
    } else if (cabMode) {
      exitCabMode(true);
    }
  }
});

document.getElementById('btn-zoom-in').addEventListener('click', () => camera.position.lerp(controls.target, 0.22));
document.getElementById('btn-zoom-out').addEventListener('click', () => {
  const dir = camera.position.clone().sub(controls.target);
  camera.position.addScaledVector(dir, 0.25);
});
document.getElementById('btn-reset').addEventListener('click', () => {
  document.querySelectorAll('.mode-btn').forEach((b) => b.classList.toggle('active', b.dataset.cam === 'overview'));
  const [p, t] = CAM_MODES.overview();
  glideCamera(p, t);
});

const speeds = [1, 5, 20];
let speedIdx = 0;
const btnSpeed = document.getElementById('btn-speed');
btnSpeed.addEventListener('click', () => {
  speedIdx = (speedIdx + 1) % speeds.length;
  simSpeed = speeds[speedIdx];
  btnSpeed.textContent = `${simSpeed}×`;
});

const btnTheme = document.getElementById('btn-theme');
btnTheme.addEventListener('click', () => {
  isDayMode = !isDayMode;
  btnTheme.textContent = isDayMode ? '🌙' : '☀';
  btnTheme.classList.toggle('active', isDayMode);
  applyTheme();
});

const btnPause = document.getElementById('btn-pause');
btnPause.addEventListener('click', () => {
  isPaused = !isPaused;
  btnPause.textContent = isPaused ? '▶' : '⏸';
  btnPause.classList.toggle('active', isPaused);
});

const btnAudio = document.getElementById('btn-audio');
btnAudio.addEventListener('click', () => {
  audioEnabled = !audioEnabled;
  if (audioEnabled) soundscape.unlock();
  soundscape.setEnabled(audioEnabled);
  btnAudio.textContent = audioEnabled ? '🔊' : '🔇';
  btnAudio.classList.toggle('active', audioEnabled);
});

document.getElementById('btn-fullscreen').addEventListener('click', () => {
  if (!document.fullscreenElement) document.documentElement.requestFullscreen?.();
  else document.exitFullscreen?.();
});

const ctrlDrawer = document.getElementById('ctrl-drawer');
const layersDrawer = document.getElementById('layers-drawer');
const depDrawer = document.getElementById('departures-drawer');
const netDrawer = document.getElementById('network-drawer');
const btnNetToggle = document.getElementById('btn-network-toggle');

document.getElementById('btn-ctrl-toggle').addEventListener('click', () => {
  ctrlDrawer.classList.toggle('hidden');
  layersDrawer.classList.add('hidden');
  depDrawer.classList.add('hidden');
  netDrawer?.classList.add('hidden');
});
document.getElementById('btn-layers-toggle').addEventListener('click', () => {
  layersDrawer.classList.toggle('hidden');
  ctrlDrawer.classList.add('hidden');
  depDrawer.classList.add('hidden');
  netDrawer?.classList.add('hidden');
});
document.getElementById('btn-board-toggle').addEventListener('click', () => {
  depDrawer.classList.toggle('hidden');
  ctrlDrawer.classList.add('hidden');
  layersDrawer.classList.add('hidden');
  netDrawer?.classList.add('hidden');
});
btnNetToggle?.addEventListener('click', () => {
  netDrawer?.classList.toggle('hidden');
  ctrlDrawer.classList.add('hidden');
  layersDrawer.classList.add('hidden');
  depDrawer.classList.add('hidden');
});

// Full STM + REM 94-Station Network & On-Demand OSM Tile Streamer
let netFilterLine = 'all';
let netStationsCache = [];
const LINE_COLOR_MAP = {
  'stm-1': '#009E49',
  'stm-2': '#F38221',
  'stm-4': '#FFD400',
  'stm-5': '#0083CA',
  'rem-a1': '#7AC143',
  'rem-a2': '#7AC143',
  'rem-a3': '#7AC143',
};

function renderNetworkStationList() {
  const listEl = document.getElementById('net-station-list');
  const searchEl = document.getElementById('net-search');
  if (!listEl) return;
  const q = (searchEl?.value || '').trim().toLowerCase();
  const filtered = netStationsCache.filter((st) => {
    const matchLine =
      netFilterLine === 'all' ||
      (netFilterLine === 'REM' ? st.network === 'REM' : st.lines.includes(netFilterLine));
    const matchText = !q || st.name.toLowerCase().includes(q);
    return matchLine && matchText;
  });
  listEl.innerHTML = filtered
    .map((st) => {
      const dots = st.lines
        .slice(0, 3)
        .map((lid) => `<span class="net-st-dot" style="background:${LINE_COLOR_MAP[lid] || '#38bdf8'}"></span>`)
        .join('');
      const elevLabel =
        st.elevation_type === 'elevated' ? 'Viaduc' : st.elevation_type === 'surface' ? 'Surface' : 'Souterrain';
      return `<button class="net-station-row" data-sid="${st.id}">
        <div style="min-width:0">
          <div class="net-st-name">${st.name}</div>
          <div class="net-st-meta">${st.network} • ${elevLabel}</div>
        </div>
        <div class="net-st-dots">${dots}</div>
      </button>`;
    })
    .join('');
  listEl.querySelectorAll('.net-station-row').forEach((btn) => {
    btn.addEventListener('click', () => {
      fullNetwork.flyToStation(btn.dataset.sid);
    });
  });
}

const fullNetwork = createFullNetworkStreamer({
  scene,
  camera,
  controls,
  onFlyTo: (pos, tgt) => {
    exitCabMode(false);
    followSelected = false;
    document.getElementById('btn-stop-follow')?.classList.add('hidden');
    glideCamera(pos, tgt);
  },
  onStatus: (info) => {
    if (!info.ready) return;
    netStationsCache = info.stations || [];
    btnNetToggle?.classList.remove('hidden');
    const titleEl = document.getElementById('net-drawer-title');
    if (titleEl) {
      titleEl.textContent = `RÉSEAU COMPLET • ${info.stationCount} STATIONS`;
    }
    renderNetworkStationList();
  },
});

document.getElementById('btn-net-overview')?.addEventListener('click', () => {
  if (fullNetwork.isNetworkCabActive()) {
    fullNetwork.exitNetworkCabView();
    controls.enabled = true;
    cabHud.classList.add('hidden');
  }
  fullNetwork.flyToFullNetworkOverview();
});

function launchFullNetworkCabView() {
  exitCabMode(false);
  followSelected = false;
  camTween = null;
  netDrawer?.classList.add('hidden');
  ctrlDrawer.classList.add('hidden');
  layersDrawer.classList.add('hidden');
  depDrawer.classList.add('hidden');
  btnHeroPlay?.classList.add('hidden');
  document.querySelectorAll('.mode-btn').forEach((b) => b.classList.remove('active'));
  btnCabMode.classList.add('active');
  controls.enabled = false;
  cabHud.classList.remove('hidden');
  fullNetwork.startNetworkCabView((info) => {
    const badge = document.getElementById('cab-badge');
    const tagMap = { 'stm-1': 'tag-STM1', 'stm-2': 'tag-STM', 'stm-4': 'tag-EXO', 'stm-5': 'tag-VIA' };
    badge.className = `dep-tag ${info.network === 'REM' ? 'tag-REM' : tagMap[info.lineId] || 'tag-STM'}`;
    badge.textContent = info.network === 'REM' ? 'REM' : info.lineId.toUpperCase().replace('-', ' ');
    document.getElementById('cab-dest').textContent = `→ ${info.dest}`;
    const altStr = info.elevM > 2 ? `+${info.elevM}m viaduc` : info.elevM < -2 ? `${info.elevM}m tunnel` : 'surface';
    const stCounter = info.stationTotal ? ` (${info.stationIndex}/${info.stationTotal})` : '';
    document.getElementById('cab-next').textContent = `${info.nextStation}${stCounter} • ${altStr}`;
    document.getElementById('cab-speed').textContent = String(info.speedKmh);
  });
}

document.getElementById('btn-net-cab')?.addEventListener('click', launchFullNetworkCabView);

const chronoNetGame = createChronoNetworkGame({
  scene,
  camera,
  controls,
  getNetworkData: () => fullNetwork.getData(),
  onExit: () => {
    btnHeroPlay?.classList.remove('hidden');
  },
});

document.getElementById('btn-net-chrono')?.addEventListener('click', () => {
  exitCabMode(false);
  followSelected = false;
  camTween = null;
  netDrawer?.classList.add('hidden');
  ctrlDrawer.classList.add('hidden');
  layersDrawer.classList.add('hidden');
  depDrawer.classList.add('hidden');
  btnHeroPlay?.classList.add('hidden');
  chronoNetGame.openMenu();
});
document.getElementById('net-search')?.addEventListener('input', renderNetworkStationList);
document.querySelectorAll('.net-filter-chip').forEach((chip) => {
  chip.addEventListener('click', () => {
    netFilterLine = chip.dataset.line;
    document.querySelectorAll('.net-filter-chip').forEach((c) => c.classList.toggle('active', c === chip));
    renderNetworkStationList();
  });
});

fullNetwork.init();

// Quick Train Dispatch buttons (+REM, +STM 1, +STM 2, +EXO)
document.querySelectorAll('.dispatch-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    const type = btn.dataset.dispatch;
    if (type === 'rem') {
      spawnCurveTrain({
        code: `REM-X${10 + (nextTrainId % 89)}`,
        network: 'REM',
        dest: '→ Express Deux-Montagnes',
        trackKey: `remExtra-${nextTrainId}`,
        level: 'rail',
        curve: CURVES.remNorth,
        stops: [{ u: 0.45, name: 'REM Gare Centrale' }, { u: 0.81, name: 'REM Station McGill' }],
        cars: 4,
        maxSpeed: 14.5,
        dwellTime: 7,
      });
      updateEventBanner('🚆 Train REM supplémentaire lancé vers McGill !');
    } else if (type === 'stm1') {
      spawnCurveTrain({
        code: `AZUR-V${80 + (nextTrainId % 19)}`,
        network: 'STM',
        dest: '→ Honoré-Beaugrand (Express)',
        trackKey: 'stmGreenExtra',
        level: 'metro',
        curve: GREEN_CURVES.honore,
        stops: GREEN_STATIONS.map((s) => ({ u: s.tForward, name: s.name })),
        cars: 6,
        maxSpeed: 16,
        dwellTime: 6,
      });
      updateEventBanner('🟢 Rame AZUR supplémentaire lancée sur la Ligne 1 Verte !');
    } else if (type === 'stm2') {
      spawnCurveTrain({
        code: `AZUR-O${80 + (nextTrainId % 19)}`,
        network: 'STM',
        dest: '→ Montmorency (Renfort)',
        trackKey: 'stmOrangeExtra',
        level: 'metro',
        curve: METRO_CURVES.montmorency,
        stops: METRO_STATIONS.map((s) => ({ u: s.tForward, name: s.name })),
        cars: 6,
        maxSpeed: 16,
        dwellTime: 6,
      });
      updateEventBanner('🟠 Rame AZUR de renfort lancée sur la Ligne 2 Orange !');
    } else if (type === 'exo') {
      spawnCurveTrain({
        code: `EXO-X${50 + (nextTrainId % 49)}`,
        network: 'EXO',
        dest: 'Renfort Centre Bell / Banlieue',
        trackKey: `exoExtra-${nextTrainId}`,
        level: 'rail',
        curve: CURVES.lucien1,
        isTerminus: true,
        stops: [{ u: 0.90, name: "Lucien-L'Allier • Renfort" }],
        cars: 5,
        maxSpeed: 10,
        dwellTime: 14,
      });
      updateEventBanner("🔵 Train EXO de renfort envoyé à Lucien-L'Allier !");
    }
    crowdLevel = Math.max(18, crowdLevel - 9);
    soundscape.playDepartureChime(
      type.startsWith('stm') ? 'STM' : type === 'rem' ? 'REM' : 'EXO',
      type === 'stm1'
    );
  });
});

// Scenario toggles: Match Night, Incident, Snow
const btnMatch = document.getElementById('btn-match');
btnMatch.addEventListener('click', () => {
  matchNight = !matchNight;
  btnMatch.classList.toggle('active', matchNight);
  btnMatch.textContent = matchNight ? '🏒 Soir de match ACTIF (Arrêter)' : '🏒 Soir de match • Centre Bell';
  updateEventBanner();
});

const btnIncident = document.getElementById('btn-incident');
btnIncident.addEventListener('click', () => {
  incidentActive = !incidentActive;
  btnIncident.classList.toggle('active-alert', incidentActive);
  btnIncident.textContent = incidentActive ? '✓ Rétablir le service Ligne Orange' : '⚠️ Simuler ralentissement / panne';
  updateEventBanner();
});

const btnSnow = document.getElementById('btn-snow');
btnSnow.addEventListener('click', () => {
  snowActive = !snowActive;
  snowPoints.visible = snowActive;
  btnSnow.classList.toggle('active', snowActive);
  btnSnow.textContent = snowActive ? '❄️ Neige active (Arrêter)' : '❄️ Neige montréalaise';
  updateEventBanner();
});
document.querySelectorAll('.drawer-close').forEach((btn) => {
  btn.addEventListener('click', () => document.getElementById(btn.dataset.close).classList.add('hidden'));
});

const btnStopFollow = document.getElementById('btn-stop-follow');
btnStopFollow.addEventListener('click', () => selectTrain(null));

function selectTrain(trainId) {
  selectedTrainId = trainId;
  followSelected = Boolean(trainId);
  btnStopFollow.classList.toggle('hidden', !followSelected);
  trains.forEach((t) => {
    const halo = t.mesh.getObjectByName('selectionHalo');
    if (halo) halo.visible = t.id === trainId;
  });
}

// Click any train directly in 3D to follow it
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
renderer.domElement.addEventListener('pointerdown', (e) => {
  if (e.button !== 0 || chronoGame.isActive()) return;
  pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
  pointer.y = -(e.clientY / window.innerHeight) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects(trains.map((t) => t.mesh), true);
  if (hits.length > 0 && hits[0].object.userData.trainId) {
    selectTrain(hits[0].object.userData.trainId);
  }
});

// ============================================================================
// 8. MAIN LOOP
// ============================================================================
const clock = new THREE.Clock();
const elClock = document.getElementById('live-clock');
const elDepList = document.getElementById('departure-list');
let spawnTimers = { remN: 4, remS: 7, exo: 11, lucien: 9, via: 15, stmM: 8, stmC: 10, greenE: 7, greenW: 9 };
let uiTimer = 0;

function updateTrains(simDt) {
  spawnTimers.remN -= simDt;
  spawnTimers.remS -= simDt;
  spawnTimers.exo -= simDt;
  spawnTimers.lucien -= simDt;
  spawnTimers.via -= simDt;
  spawnTimers.stmM -= simDt;
  spawnTimers.stmC -= simDt;
  spawnTimers.greenE -= simDt;
  spawnTimers.greenW -= simDt;

  if (spawnTimers.remN <= 0)   { trySpawnREMNorth();       spawnTimers.remN = 14 + Math.random() * 6; }
  if (spawnTimers.remS <= 0)   { trySpawnREMSouth();       spawnTimers.remS = 14 + Math.random() * 6; }
  if (spawnTimers.exo <= 0)    { trySpawnEXO();            spawnTimers.exo = 22 + Math.random() * 10; }
  if (spawnTimers.lucien <= 0) { trySpawnLucienEXO();      spawnTimers.lucien = 18 + Math.random() * 10; }
  if (spawnTimers.via <= 0)    { trySpawnVIA();            spawnTimers.via = 28 + Math.random() * 12; }
  if (spawnTimers.stmM <= 0)   { trySpawnSTMMontmorency(); spawnTimers.stmM = 12 + Math.random() * 5; }
  if (spawnTimers.stmC <= 0)   { trySpawnSTMCoteVertu();   spawnTimers.stmC = 12 + Math.random() * 5; }
  if (spawnTimers.greenE <= 0) { trySpawnSTMGreenEast();   spawnTimers.greenE = 11 + Math.random() * 5; }
  if (spawnTimers.greenW <= 0) { trySpawnSTMGreenWest();   spawnTimers.greenW = 11 + Math.random() * 5; }

  let remWestDocked = false;
  let remEastDocked = false;

  for (let i = trains.length - 1; i >= 0; i--) {
    const t = trains[i];
    const isOrangeAffected = incidentActive && t.network === 'STM' && !t.trackKey.startsWith('stmGreen');
    const effDt = isOrangeAffected ? simDt * 0.22 : simDt;

    if (t.state === 'APPROCHE') {
      const stop = t.stops[t.stopIdx];
      t.trackLabel = isOrangeAffected ? `${stop.name} (Ralent.)` : stop.name;
      const distUnits = (stop.u - t.u) * t.curveLen;
      if (Math.abs(distUnits) < 0.6) {
        t.u = stop.u;
        t.speed = 0;
        t.state = 'A_QUAI';
        t.dwellRemaining = t.dwellTime;
        t.chimePlayed = false;
      } else {
        const dir = Math.sign(distUnits);
        const targetSpd = Math.min(t.maxSpeed, Math.max(1.8, Math.abs(distUnits) * 0.55));
        t.speed += (dir * targetSpd - t.speed) * Math.min(1, effDt * 3.2);
        t.u += (t.speed * effDt) / t.curveLen;
      }
    } else if (t.state === 'A_QUAI') {
      t.dwellRemaining -= effDt;
      if (t.network === 'REM') {
        if (t.trackKey === 'remNorth') remWestDocked = true;
        if (t.trackKey === 'remSouth') remEastDocked = true;
      }
      if (t.dwellRemaining <= 1.8 && !t.chimePlayed) {
        t.chimePlayed = true;
        soundscape.playDepartureChime(t.network, t.trackKey.startsWith('stmGreen'));
      }
      if (t.dwellRemaining <= 0) {
        if (t.stopIdx + 1 < t.stops.length) {
          t.stopIdx += 1;
          t.state = 'APPROCHE';
        } else {
          t.state = 'DEPART';
        }
      }
    } else if (t.state === 'DEPART') {
      const targetU = t.isTerminus ? 0.01 : 0.99;
      const dir = Math.sign(targetU - t.u);
      t.speed += (dir * t.maxSpeed - t.speed) * Math.min(1, effDt * 1.4);
      t.u += (t.speed * effDt) / t.curveLen;
      if ((dir > 0 && t.u >= 0.99) || (dir < 0 && t.u <= 0.01)) {
        t.state = 'DONE';
        t.mesh.parent.remove(t.mesh);
        if (selectedTrainId === t.id) selectTrain(null);
        trains.splice(i, 1);
        continue;
      }
    }
    positionTrainOnCurve(t);
  }

  remPsdDoors.forEach((d) => {
    const open = (d.side === 'west' && remWestDocked) || (d.side === 'east' && remEastDocked);
    const targetZ = d.baseZ + (open ? 1.4 : 0);
    d.mesh.position.z += (targetZ - d.mesh.position.z) * Math.min(1, simDt * 5);
  });
}

function updatePassengers(dt, elapsed) {
  const resoY = levels.reso.group.position.y + 0.6;
  const visible = levels.reso.visible;
  for (let i = 0; i < PAX_COUNT; i++) {
    const p = paxData[i];
    p.u += p.speed * dt;
    if (p.u > 0.98 || p.u < 0.02) p.speed *= -1;
    p.u = Math.max(0.01, Math.min(0.99, p.u));
    const pt = p.curve.getPointAt(p.u);
    const bob = Math.abs(Math.sin(elapsed * 5 + p.phase)) * 0.12;
    dummy.position.set(pt.x + p.lateral * 0.5, resoY + bob, pt.z + p.lateral * 0.5);
    dummy.scale.setScalar(visible ? 1 : 0.0001);
    dummy.updateMatrix();
    paxMesh.setMatrixAt(i, dummy.matrix);
  }
  paxMesh.instanceMatrix.needsUpdate = true;

  // Update vertical commuters walking/riding escalators between levels
  for (let i = 0; i < VERT_PAX_COUNT; i++) {
    const vp = vertPaxData[i];
    vp.t += vp.speed * dt;
    if (vp.t > 1) vp.t -= 1;
    if (vp.t < 0) vp.t += 1;
    const vis = vp.conn.mesh.visible;
    dummy.position.lerpVectors(vp.conn.startVec, vp.conn.endVec, vp.t);
    if (vp.conn.sideAxis) {
      dummy.position.addScaledVector(vp.conn.sideAxis, vp.lane);
    } else {
      dummy.position.x += vp.lane;
    }
    dummy.scale.setScalar(vis ? 1 : 0.0001);
    dummy.updateMatrix();
    vertPaxMesh.setMatrixAt(i, dummy.matrix);
  }
  vertPaxMesh.instanceMatrix.needsUpdate = true;
}

function updateSteam(dt, elapsed) {
  steamPuffs.forEach((p) => {
    p.life = (p.life + dt * p.speed) % 1;
    p.sprite.position.set(
      p.src.x + p.drift * p.life * 3.5 + Math.sin(elapsed + p.life * 5) * 0.4,
      p.src.y + p.life * p.src.maxH,
      p.src.z
    );
    const sc = 2.0 + p.life * 5.5;
    p.sprite.scale.set(sc, sc, 1);
    p.sprite.material.opacity = Math.sin(p.life * Math.PI) * 0.42;
  });
}

function updateStreetTraffic(dt) {
  if (!streetCars.length) return;
  for (let i = 0; i < streetCars.length; i++) {
    const c = streetCars[i];
    c.u += (c.speed * dt) / c.len;
    if (c.u > 1) c.u -= 1;
    if (c.u < 0) c.u += 1;
    const u = Math.max(0.001, Math.min(0.999, c.u));
    const pt = c.curve.getPointAt(u);
    const tan = c.curve.getTangentAt(u);
    dummy.position.copy(pt);
    dummy.rotation.set(0, Math.atan2(tan.x, tan.z), 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    streetCarMesh.setMatrixAt(i, dummy.matrix);
  }
  dummy.rotation.set(0, 0, 0);
  streetCarMesh.instanceMatrix.needsUpdate = true;
}

function animate() {
  requestAnimationFrame(animate);
  const rawDt = Math.min(clock.getDelta(), 0.05);
  const elapsed = clock.elapsedTime;
  const simDt = isPaused ? 0 : rawDt * simSpeed;

  if (!isPaused) {
    simSeconds = (simSeconds + simDt) % 86400;
    const paxMult = matchNight ? 1.85 : 1.0;
    updateTrains(simDt);
    updatePassengers(rawDt * Math.min(simSpeed, 4) * paxMult, elapsed);
    updateStreetTraffic(rawDt * Math.min(simSpeed, 3) * (snowActive ? 0.55 : 1.0));
    updateSteam(rawDt, elapsed);
    pvmBeacon.rotation.y += rawDt * 1.6;

    // Pulse Centre Bell roof halo on Match Night!
    if (cbHalo) {
      const pulse = matchNight ? 1.0 + Math.sin(elapsed * 5.5) * 0.1 : 1.0;
      cbHalo.scale.set(pulse, 1, pulse);
    }

    // Drift 3D Montreal snowfall particles
    if (snowActive) {
      const arr = snowGeo.attributes.position.array;
      for (let i = 0; i < SNOW_COUNT; i++) {
        arr[i * 3] += Math.sin(elapsed + i) * rawDt * 2.2 + rawDt * 2.5;
        arr[i * 3 + 1] -= snowVel[i] * rawDt;
        if (arr[i * 3 + 1] < -20) {
          arr[i * 3 + 1] = 115;
          arr[i * 3] = (Math.random() - 0.5) * 360;
        }
      }
      snowGeo.attributes.position.needsUpdate = true;
    }

    // Dynamic crowd load target
    const targetCrowd = Math.min(98, 38 + (matchNight ? 44 : 0) + (incidentActive ? 24 : 0) - Math.max(0, trains.length - 8) * 3);
    crowdLevel += (targetCrowd - crowdLevel) * rawDt * 0.45;
  }

  cityDetails.update(rawDt, elapsed, isDayMode);
  stationInteriors.update(rawDt, elapsed);
  fullNetwork.update(simSeconds, rawDt, simSpeed, isPaused);
  chronoNetGame.update(rawDt, elapsed);

  const gameActive = chronoGame.isActive();
  if (btnHeroPlay && (cabMode || gameActive) && !btnHeroPlay.classList.contains('hidden')) {
    btnHeroPlay.classList.add('hidden');
  } else if (btnHeroPlay && !cabMode && !gameActive && !btnChronoMode.classList.contains('active') && btnHeroPlay.classList.contains('hidden')) {
    btnHeroPlay.classList.remove('hidden');
  }
  if (gameActive) {
    chronoGame.update(rawDt, elapsed);
  } else {
    if (camTween) {
      camTween.t = Math.min(1, camTween.t + rawDt * 2.1);
      const ease = 1 - Math.pow(1 - camTween.t, 3);
      camera.position.lerpVectors(camTween.sPos, camTween.ePos, ease);
      controls.target.lerpVectors(camTween.sTgt, camTween.eTgt, ease);
      if (camTween.t >= 1) camTween = null;
    }

    // First-person Driver Cab Camera (positioned right at the train's front windshield!)
    if (cabMode) {
      let t = trains.find((tr) => tr.id === cabTrainId);
      if (!t && trains.length) {
        t = trains[0];
        cabTrainId = t.id;
        t.mesh.visible = false;
      }
      if (t) {
        const u = Math.max(0.01, Math.min(0.98, t.u));
        const dirSign = t.state === 'DEPART' && t.isTerminus ? -1 : 1;
        const aheadU = Math.max(0.005, Math.min(0.995, u + dirSign * 0.05));
        const worldOffsetY = t.mesh.parent.position.y;
        const pt = t.curve.getPointAt(u);
        const ahead = t.curve.getPointAt(aheadU);
        const tan = new THREE.Vector3().subVectors(ahead, pt).normalize();

        // Unobstructed front windshield view looking forward along the tunnel/track!
        const cabPos = new THREE.Vector3(pt.x, pt.y + worldOffsetY + 2.6, pt.z).addScaledVector(tan, 4.0);
        const lookAtPos = new THREE.Vector3(ahead.x, ahead.y + worldOffsetY + 2.1, ahead.z).addScaledVector(tan, 14);
        camera.position.lerp(cabPos, 0.25);
        camera.lookAt(lookAtPos);
        controls.target.copy(lookAtPos);
        updateCabHud(t);
      }
    } else if (followSelected && selectedTrainId) {
      const t = trains.find((tr) => tr.id === selectedTrainId);
      if (t) {
        const worldPos = new THREE.Vector3();
        t.mesh.getWorldPosition(worldPos);
        controls.target.lerp(worldPos, 0.08);
        camera.position.lerp(worldPos.clone().add(new THREE.Vector3(24, 16, 28)), 0.04);
      }
    }

    if (!cabMode && !fullNetwork.isNetworkCabActive()) controls.update();
  }
  composer.render();

  uiTimer += rawDt;
  if (uiTimer >= 0.35) {
    uiTimer = 0;
    const s = Math.floor(simSeconds) % 86400;
    elClock.textContent = `${String(Math.floor(s / 3600)).padStart(2, '0')}:${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}`;
    const pct = Math.round(crowdLevel);
    document.getElementById('crowd-pct').textContent = `${pct}%`;
    document.getElementById('crowd-bar-fill').style.width = `${pct}%`;
    document.getElementById('ctrl-trains').textContent = String(trains.length);
    document.getElementById('ctrl-pax').textContent = String(Math.round(PAX_COUNT + VERT_PAX_COUNT + pct * 38));
    if (!depDrawer.classList.contains('hidden')) {
      elDepList.innerHTML = trains
        .map((t) => {
          const st = t.state === 'A_QUAI' ? `À QUAI ${Math.ceil(t.dwellRemaining)}s` : t.state === 'APPROCHE' ? 'APPROCHE' : 'DÉPART';
          const sel = t.id === selectedTrainId ? 'selected' : '';
          const isGreen = t.trackKey.startsWith('stmGreen');
          const tagClass = isGreen ? 'tag-STM1' : `tag-${t.network}`;
          const tagLabel = isGreen ? 'STM 1' : t.network === 'STM' ? 'STM 2' : t.network;
          return `
            <div class="dep-item ${sel}" data-id="${t.id}">
              <span class="dep-tag ${tagClass}">${tagLabel}</span>
              <div class="dep-main">
                <div class="dep-dest">${t.dest}</div>
                <div class="dep-sub">${t.code} • ${t.trackLabel}</div>
              </div>
              <span class="dep-stat">${st}</span>
            </div>`;
        })
        .join('');
      elDepList.querySelectorAll('.dep-item').forEach((row) => {
        row.addEventListener('click', () => selectTrain(row.dataset.id));
      });
    }
  }
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  composer.setSize(window.innerWidth, window.innerHeight);
});

animate();
