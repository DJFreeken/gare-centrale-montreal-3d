import * as THREE from 'three';
import {
  createBuildingMaps,
  createWetAsphaltMaps,
  createBedrockTexture,
  createStationSignTexture,
} from './textures.js';

export const DIORAMA = {
  W: 76, // X: -38 .. +38
  D: 24, // Z: -12 .. +12
  Y_STREET: 0,
  Y_RESO: -5.4,
  Y_RAIL: -12.2,
  Y_METRO: -19.5,
};

/**
 * Builds a stylized-realistic 3D tree in a sidewalk tree pit
 */
function createTree() {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.22, 1.8, 7),
    new THREE.MeshStandardMaterial({ color: 0x3b2a1e, roughness: 0.9 })
  );
  trunk.position.y = 0.9;
  trunk.castShadow = true;
  g.add(trunk);

  const leafMat = new THREE.MeshStandardMaterial({ color: 0x2f4d2e, roughness: 0.85 });
  const clusters = [
    [0, 2.5, 0, 1.15],
    [-0.65, 2.2, 0.3, 0.85],
    [0.65, 2.3, -0.2, 0.85],
    [0.15, 3.2, 0.15, 0.78],
  ];
  clusters.forEach(([x, y, z, r]) => {
    const c = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 1), leafMat);
    c.position.set(x, y, z);
    c.castShadow = true;
    g.add(c);
  });
  return g;
}

/**
 * Builds a warm dusk Montreal streetlamp with glowing globe + real point light
 */
function createStreetlamp(withPointLight = false) {
  const g = new THREE.Group();
  const metal = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.8, roughness: 0.35 });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 4.6, 8), metal);
  pole.position.y = 2.3;
  g.add(pole);

  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 1.1), metal);
  arm.position.set(0, 4.5, 0.5);
  g.add(arm);

  const bulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.22, 10, 10),
    new THREE.MeshBasicMaterial({ color: 0xffd28a })
  );
  bulb.position.set(0, 4.38, 0.95);
  g.add(bulb);

  if (withPointLight) {
    const pt = new THREE.PointLight(0xffb454, 14, 15, 1.8);
    pt.position.set(0, 4.1, 0.95);
    g.add(pt);
  }
  return g;
}

/**
 * Builds a wooden/steel platform bench
 */
function createBench() {
  const g = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: 0x8c552b, roughness: 0.75 });
  const iron = new THREE.MeshStandardMaterial({ color: 0x1f2937, metalness: 0.8, roughness: 0.4 });
  const seat = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.1, 0.52), wood);
  seat.position.y = 0.48;
  const back = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.42, 0.08), wood);
  back.position.set(0, 0.76, -0.22);
  g.add(seat, back);
  [-0.8, 0.8].forEach((lx) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.48, 0.46), iron);
    leg.position.set(lx, 0.24, 0);
    g.add(leg);
  });
  return g;
}

/**
 * Builds the entire stacked 4-level photorealistic Montreal architectural cutaway diorama
 */
export function buildMontrealDiorama(scene) {
  const root = new THREE.Group();
  scene.add(root);

  const { W, D, Y_STREET, Y_RESO, Y_RAIL, Y_METRO } = DIORAMA;

  // Shared materials
  const concreteMat = new THREE.MeshStandardMaterial({ color: 0x3b424d, roughness: 0.82 });
  const darkConcreteMat = new THREE.MeshStandardMaterial({ color: 0x262c35, roughness: 0.88 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x2a323e, metalness: 0.75, roughness: 0.35 });
  const copperMat = new THREE.MeshStandardMaterial({ color: 0x2e8b6f, metalness: 0.55, roughness: 0.42 });
  const bedrockTex = createBedrockTexture();
  const bedrockMat = new THREE.MeshStandardMaterial({ map: bedrockTex, roughness: 0.96 });

  const sandstoneMaps = createBuildingMaps('sandstone', 6, 6);
  const limestoneMaps = createBuildingMaps('limestone', 6, 8);
  const glassMaps = createBuildingMaps('glass', 8, 12);
  const brutalMaps = createBuildingMaps('brutalist', 7, 5);

  const makeBldgMat = (maps, emIntensity = 1.15) =>
    new THREE.MeshStandardMaterial({
      map: maps.map,
      emissiveMap: maps.emissiveMap,
      emissive: new THREE.Color(0xffbe6b),
      emissiveIntensity: emIntensity,
      roughness: 0.55,
      metalness: 0.15,
    });

  // =========================================================================
  // STRUCTURAL SHELL & GEOLOGICAL BEDROCK CUTAWAY BASE
  // =========================================================================
  // Thick Montreal bedrock & soil foundation slab under the Metro level
  const baseSlab = new THREE.Mesh(new THREE.BoxGeometry(W + 0.6, 2.8, D + 0.4), bedrockMat);
  baseSlab.position.set(0, Y_METRO - 1.5, 0);
  root.add(baseSlab);

  // Back structural retaining wall behind all 3 underground levels
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(W, Math.abs(Y_METRO) + 0.5, 0.8), darkConcreteMat);
  backWall.position.set(0, Y_METRO / 2, -D / 2 + 0.4);
  root.add(backWall);

  // Left & Right cutaway foundation earth/concrete walls (partially recessed so trains pass cleanly!)
  [-W / 2 - 0.15, W / 2 + 0.15].forEach((sideX) => {
    const sideBedrock = new THREE.Mesh(new THREE.BoxGeometry(0.6, 4.8, D * 0.48), bedrockMat);
    sideBedrock.position.set(sideX, Y_RESO + 2.2, -D * 0.25);
    root.add(sideBedrock);
  });

  // Structural floor slabs separating each underground level (clean architectural section cut!)
  const addFloorSlab = (y, thickness = 0.75) => {
    const slab = new THREE.Mesh(new THREE.BoxGeometry(W, thickness, D), concreteMat);
    slab.position.set(0, y - thickness / 2, 0);
    slab.receiveShadow = true;
    root.add(slab);

    // Subtle crisp architectural edge trim on front cutaway face
    const trim = new THREE.Mesh(
      new THREE.BoxGeometry(W + 0.1, thickness + 0.04, 0.22),
      new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.7 })
    );
    trim.position.set(0, y - thickness / 2, D / 2);
    root.add(trim);
  };

  addFloorSlab(Y_STREET, 0.72);
  addFloorSlab(Y_RESO, 0.68);
  addFloorSlab(Y_RAIL, 0.68);
  addFloorSlab(Y_METRO, 0.45);

  // =========================================================================
  // LEVEL 0: WET DUSK MONTREAL STREET, INTERSECTION & SKYLINE ROW
  // =========================================================================
  const wetMaps = createWetAsphaltMaps();
  const roadMat = new THREE.MeshPhysicalMaterial({
    map: wetMaps.map,
    roughnessMap: wetMaps.roughnessMap,
    roughness: 0.26,
    metalness: 0.12,
    clearcoat: 0.78,
    clearcoatRoughness: 0.18,
  });
  const road = new THREE.Mesh(new THREE.PlaneGeometry(W, 11.4), roadMat);
  road.rotation.x = -Math.PI / 2;
  road.position.set(0, Y_STREET + 0.03, 6.2);
  road.receiveShadow = true;
  root.add(road);

  // Side street intersection on the right (Côte du Beaver Hall crossing De La Gauchetière)
  const crossRoad = new THREE.Mesh(new THREE.PlaneGeometry(11.5, 13), roadMat);
  crossRoad.rotation.x = -Math.PI / 2;
  crossRoad.position.set(30.5, Y_STREET + 0.035, -5.5);
  crossRoad.receiveShadow = true;
  root.add(crossRoad);

  // Raised Montreal stone sidewalk
  const sidewalkMat = new THREE.MeshStandardMaterial({ color: 0x525864, roughness: 0.62 });
  const sidewalk = new THREE.Mesh(new THREE.BoxGeometry(62.5, 0.24, 5.4), sidewalkMat);
  sidewalk.position.set(-6.7, Y_STREET + 0.12, -1.8);
  sidewalk.receiveShadow = true;
  root.add(sidewalk);

  // Concrete Metro stairs on the far-right corner descending from the sidewalk!
  const stairsGroup = new THREE.Group();
  for (let s = 0; s < 8; s++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.25, 0.48), concreteMat);
    step.position.set(36.2, Y_STREET - s * 0.22, 3.2 + s * 0.42);
    stairsGroup.add(step);
  }
  // STM entrance railing + glowing green/orange beacon
  const railPost = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.4, 3.8), steelMat);
  railPost.position.set(34.9, Y_STREET + 0.7, 4.6);
  stairsGroup.add(railPost);
  const metroSign = new THREE.Mesh(
    new THREE.BoxGeometry(1.4, 0.65, 0.18),
    new THREE.MeshBasicMaterial({ color: 0xf97316 })
  );
  metroSign.position.set(36.2, Y_STREET + 2.1, 2.9);
  stairsGroup.add(metroSign);
  root.add(stairsGroup);

  // Traffic Light Pole at Beaver Hall & De La Gauchetière intersection
  const trafficGroup = new THREE.Group();
  const tPole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 5.0, 8), steelMat);
  tPole.position.y = 2.5;
  trafficGroup.add(tPole);
  const tArm = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.1, 0.1), steelMat);
  tArm.position.set(1.7, 4.75, 0);
  trafficGroup.add(tArm);

  // Traffic signal box (with glowing red & green lamps!)
  const tBox = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.3, 0.45), new THREE.MeshStandardMaterial({ color: 0xca8a04 }));
  tBox.position.set(2.8, 4.3, 0);
  trafficGroup.add(tBox);
  const redSignal = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), new THREE.MeshBasicMaterial({ color: 0xff2a2a }));
  redSignal.position.set(2.8, 4.68, 0.24);
  const greenSignal = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), new THREE.MeshBasicMaterial({ color: 0x22ff66 }));
  greenSignal.position.set(2.8, 3.92, 0.24);
  trafficGroup.add(redSignal, greenSignal);

  // Green Montreal street name sign ("De La Gauchetière O.")
  const streetSign = new THREE.Mesh(
    new THREE.BoxGeometry(2.4, 0.42, 0.08),
    new THREE.MeshBasicMaterial({ color: 0x15803d })
  );
  streetSign.position.set(1.1, 4.2, 0.1);
  trafficGroup.add(streetSign);
  trafficGroup.position.set(23.8, Y_STREET, 0.8);
  root.add(trafficGroup);

  // Streetlamps & Trees along De La Gauchetière sidewalk
  [-30, -18, -6, 6, 18].forEach((lx, i) => {
    const lamp = createStreetlamp(i % 2 === 0);
    lamp.position.set(lx, Y_STREET + 0.2, 0.55);
    root.add(lamp);
  });
  [-24, -12, 1, 14].forEach((tx) => {
    const tree = createTree();
    tree.position.set(tx, Y_STREET + 0.2, -0.35);
    root.add(tree);
  });

  // --- MONTREAL ICONIC SKYLINE ROW (West -> East along back of block Z=-7.8) ---
  // Helper for warm glowing ground-floor retail storefronts + awnings
  const addStorefront = (x, width, awningColor = null) => {
    // Dark metal frame
    const frame = new THREE.Mesh(
      new THREE.BoxGeometry(width - 0.5, 2.35, 0.16),
      new THREE.MeshStandardMaterial({ color: 0x161b24, roughness: 0.6, metalness: 0.5 })
    );
    frame.position.set(x, Y_STREET + 1.35, -3.76);
    root.add(frame);

    // Individual warm glowing boutique window panes with mullions
    const panes = Math.max(3, Math.floor((width - 1) / 2.1));
    const paneW = (width - 1.2) / panes - 0.18;
    for (let i = 0; i < panes; i++) {
      const px = x - (width - 1.2) / 2 + paneW / 2 + i * (paneW + 0.18) + 0.09;
      const pane = new THREE.Mesh(
        new THREE.BoxGeometry(paneW, 1.9, 0.18),
        new THREE.MeshStandardMaterial({
          color: 0xffd28a,
          emissive: 0xffb347,
          emissiveIntensity: 0.85,
          roughness: 0.2,
        })
      );
      pane.position.set(px, Y_STREET + 1.35, -3.72);
      root.add(pane);
    }

    if (awningColor) {
      const awning = new THREE.Mesh(
        new THREE.BoxGeometry(width - 0.5, 0.16, 1.4),
        new THREE.MeshStandardMaterial({ color: awningColor, roughness: 0.72 })
      );
      awning.rotation.x = 0.25;
      awning.position.set(x, Y_STREET + 2.68, -3.12);
      root.add(awning);
    }
  };

  // 1. CENTRE BELL (Left: X = -31.5) — Curved dark stone/glass stadium + CH tricolore glow!
  const cbGroup = new THREE.Group();
  const cbBody = new THREE.Mesh(
    new THREE.CylinderGeometry(6.4, 6.9, 10.5, 24),
    makeBldgMat(brutalMaps, 0.75)
  );
  cbBody.position.y = 5.25;
  cbBody.castShadow = true;
  cbGroup.add(cbBody);
  const chRed = new THREE.Mesh(new THREE.TorusGeometry(6.2, 0.22, 8, 32), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
  chRed.rotation.x = Math.PI / 2;
  chRed.position.y = 10.6;
  const chBlue = new THREE.Mesh(new THREE.TorusGeometry(5.1, 0.18, 8, 32), new THREE.MeshBasicMaterial({ color: 0x3b82f6 }));
  chBlue.rotation.x = Math.PI / 2;
  chBlue.position.y = 10.8;
  cbGroup.add(chRed, chBlue);
  cbGroup.position.set(-31.2, Y_STREET + 0.2, -7.8);
  root.add(cbGroup);
  addStorefront(-31.2, 9.5, 0x991b1b);

  // 2. GARE WINDSOR (X = -18.5) — Warm Romanesque sandstone chateau + corner clock tower!
  const wMat = makeBldgMat(sandstoneMaps, 1.25);
  const wBody = new THREE.Mesh(new THREE.BoxGeometry(12.2, 12.0, 8.2), wMat);
  wBody.position.set(-18.5, Y_STREET + 6.2, -7.9);
  wBody.castShadow = true;
  root.add(wBody);
  // Cornice
  const wCornice = new THREE.Mesh(new THREE.BoxGeometry(12.7, 0.45, 8.6), new THREE.MeshStandardMaterial({ color: 0x4a3426 }));
  wCornice.position.set(-18.5, Y_STREET + 12.3, -7.9);
  root.add(wCornice);
  // Iconic Windsor Clock Tower + Green Copper Spire
  const wTower = new THREE.Mesh(new THREE.BoxGeometry(3.4, 18.0, 3.4), wMat);
  wTower.position.set(-14.0, Y_STREET + 9.2, -5.6);
  root.add(wTower);
  const wClockFace = new THREE.Mesh(new THREE.CircleGeometry(0.75, 16), new THREE.MeshBasicMaterial({ color: 0xfff3c4 }));
  wClockFace.position.set(-14.0, Y_STREET + 16.0, -3.88);
  root.add(wClockFace);
  const wSpire = new THREE.Mesh(new THREE.ConeGeometry(2.5, 4.8, 4), copperMat);
  wSpire.rotation.y = Math.PI / 4;
  wSpire.position.set(-14.0, Y_STREET + 20.6, -5.6);
  root.add(wSpire);
  addStorefront(-18.5, 11.2, 0x7c2d12);

  // 3. 1000 DE LA GAUCHETIÈRE (X = -5.8) — Tall twilight glass tower + copper pyramid!
  const dlgMat = makeBldgMat(glassMaps, 1.1);
  const dlgBody = new THREE.Mesh(new THREE.BoxGeometry(10.8, 21.5, 8.2), dlgMat);
  dlgBody.position.set(-5.8, Y_STREET + 10.95, -7.9);
  dlgBody.castShadow = true;
  root.add(dlgBody);
  const dlgCrown = new THREE.Mesh(new THREE.ConeGeometry(7.2, 6.2, 4), copperMat);
  dlgCrown.rotation.y = Math.PI / 4;
  dlgCrown.position.set(-5.8, Y_STREET + 24.8, -7.9);
  root.add(dlgCrown);
  addStorefront(-5.8, 9.8, 0x0f766e);

  // 4. GARE CENTRALE & FAIRMONT REINE ELIZABETH (X = +6.5) — Montreal Art Deco limestone!
  const gcMat = makeBldgMat(limestoneMaps, 1.3);
  const gcBody = new THREE.Mesh(new THREE.BoxGeometry(12.2, 14.2, 8.2), gcMat);
  gcBody.position.set(6.5, Y_STREET + 7.3, -7.9);
  gcBody.castShadow = true;
  root.add(gcBody);
  const gcPent = new THREE.Mesh(new THREE.BoxGeometry(7.6, 2.8, 5.4), darkConcreteMat);
  gcPent.position.set(6.5, Y_STREET + 15.8, -8.2);
  root.add(gcPent);
  addStorefront(6.5, 11.2, 0xb91c1c);

  // 5. 1050 CÔTE DU BEAVER HALL — ÉDIFICE BELL (X = +18.2) — Stepped Art Deco tower!
  const bhMat = makeBldgMat(limestoneMaps, 1.2);
  const bhBase = new THREE.Mesh(new THREE.BoxGeometry(10.0, 11.5, 8.2), bhMat);
  bhBase.position.set(18.2, Y_STREET + 5.95, -7.9);
  root.add(bhBase);
  const bhMid = new THREE.Mesh(new THREE.BoxGeometry(7.6, 5.2, 6.2), bhMat);
  bhMid.position.set(18.2, Y_STREET + 14.3, -8.1);
  root.add(bhMid);
  const bhTop = new THREE.Mesh(new THREE.BoxGeometry(5.2, 3.2, 4.4), bhMat);
  bhTop.position.set(18.2, Y_STREET + 18.5, -8.2);
  root.add(bhTop);
  addStorefront(18.2, 9.2, 0x1e3a8a);

  // =========================================================================
  // LEVEL -1: HALL PRINCIPAL GARE CENTRALE & RÉSO (Sliced open in front!)
  // =========================================================================
  // Warm terrazzo concourse floor
  const resoFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(W - 1, D - 1.5),
    new THREE.MeshStandardMaterial({ color: 0x3b3834, roughness: 0.38, metalness: 0.15 })
  );
  resoFloor.rotation.x = -Math.PI / 2;
  resoFloor.position.set(0, Y_RESO + 0.03, 0.2);
  root.add(resoFloor);

  // Warm illuminated RÉSO boutiques & cafés along the back wall
  for (let x = -30; x <= 30; x += 10) {
    const shop = new THREE.Mesh(
      new THREE.BoxGeometry(7.8, 3.2, 0.3),
      new THREE.MeshBasicMaterial({ color: x % 20 === 0 ? 0xffd28e : 0xfde68a })
    );
    shop.position.set(x, Y_RESO + 1.8, -D / 2 + 1.0);
    root.add(shop);
  }

  // Art Deco limestone columns & warm tungsten ceiling light strips
  for (let x = -32; x <= 32; x += 8) {
    const col = new THREE.Mesh(
      new THREE.BoxGeometry(0.65, 4.7, 0.65),
      new THREE.MeshStandardMaterial({ color: 0x9c9284, roughness: 0.5 })
    );
    col.position.set(x, Y_RESO + 2.35, 3.5);
    root.add(col);
  }
  const resoCeilLight = new THREE.Mesh(
    new THREE.BoxGeometry(W - 6, 0.14, 0.45),
    new THREE.MeshBasicMaterial({ color: 0xffe4b5 })
  );
  resoCeilLight.position.set(0, Y_STREET - 0.85, 4.8);
  root.add(resoCeilLight);

  // Central Gare Centrale hanging sign & RÉSO benches
  const resoSign = new THREE.Mesh(
    new THREE.BoxGeometry(7.4, 1.35, 0.22),
    new THREE.MeshBasicMaterial({ map: createStationSignTexture('Gare Centrale • RÉSO', 'Hall Principal • Vers Centre Bell & Beaver Hall', '#a855f7') })
  );
  resoSign.position.set(0, Y_RESO + 3.6, 5.5);
  root.add(resoSign);

  [-20, -6, 10, 24].forEach((bx) => {
    const bench = createBench();
    bench.position.set(bx, Y_RESO + 0.04, 1.5);
    root.add(bench);
  });

  // =========================================================================
  // LEVEL -2: QUAIS REM • EXO3 • VIA RAIL (Cutaway with Ballast, Rails & I-Beams!)
  // =========================================================================
  // Gravel ballast bed along front cutaway
  const ballast = new THREE.Mesh(
    new THREE.BoxGeometry(W, 0.36, 9.4),
    new THREE.MeshStandardMaterial({ color: 0x2b2927, roughness: 0.96 })
  );
  ballast.position.set(0, Y_RAIL + 0.18, 7.1);
  root.add(ballast);

  // Raised concrete rail platform behind the tracks
  const railPlat = new THREE.Mesh(
    new THREE.BoxGeometry(W - 0.4, 1.05, 13.5),
    new THREE.MeshStandardMaterial({ color: 0x5c5b58, roughness: 0.72 })
  );
  railPlat.position.set(0, Y_RAIL + 0.52, -4.4);
  root.add(railPlat);

  // Bright yellow/lime tactile platform safety strip
  const railEdgeRem = new THREE.Mesh(
    new THREE.BoxGeometry(W / 2, 0.08, 0.36),
    new THREE.MeshBasicMaterial({ color: 0x84cc16 })
  );
  railEdgeRem.position.set(-W / 4, Y_RAIL + 1.06, 2.2);
  const railEdgeExo = new THREE.Mesh(
    new THREE.BoxGeometry(W / 2, 0.08, 0.36),
    new THREE.MeshBasicMaterial({ color: 0xfacc15 })
  );
  railEdgeExo.position.set(W / 4, Y_RAIL + 1.06, 2.2);
  root.add(railEdgeRem, railEdgeExo);

  // Two parallel cutaway rail tracks (Track 1: REM/EXO at Z=+5.0, Track 2: VIA/EXO at Z=+9.2)
  const railSteel = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.9, roughness: 0.22 });
  const tieMat = new THREE.MeshStandardMaterial({ color: 0x3f2e21, roughness: 0.92 });
  [5.0, 9.2].forEach((tz) => {
    [-0.78, 0.78].forEach((dz) => {
      const r = new THREE.Mesh(new THREE.BoxGeometry(W, 0.16, 0.12), railSteel);
      r.position.set(0, Y_RAIL + 0.46, tz + dz);
      root.add(r);
    });
    for (let x = -W / 2 + 1; x <= W / 2 - 1; x += 1.4) {
      const tie = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.1, 2.2), tieMat);
      tie.position.set(x, Y_RAIL + 0.36, tz);
      root.add(tie);
    }
  });

  // Exposed dark steel I-beam columns + green indicator lamps (just like Spring St!)
  for (let x = -33; x <= 33; x += 11) {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.55, 5.4, 0.55), steelMat);
    col.position.set(x, Y_RAIL + 3.4, 1.4);
    root.add(col);
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), new THREE.MeshBasicMaterial({ color: 0x4ade80 }));
    dot.position.set(x, Y_RAIL + 3.6, 1.72);
    root.add(dot);
  }

  // REM Glass Platform Screen Doors (Portes palières) on left half of Level -2
  const remPsdDoors = [];
  const psdGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0xd9f99d, transparent: true, opacity: 0.24, roughness: 0.1, metalness: 0.1,
  });
  const psdWall = new THREE.Mesh(new THREE.BoxGeometry(34, 2.3, 0.12), psdGlassMat);
  psdWall.position.set(-19, Y_RAIL + 2.2, 2.3);
  root.add(psdWall);
  const psdLintel = new THREE.Mesh(new THREE.BoxGeometry(34, 0.24, 0.2), new THREE.MeshBasicMaterial({ color: 0x76bc21 }));
  psdLintel.position.set(-19, Y_RAIL + 3.45, 2.3);
  root.add(psdLintel);

  for (let x = -32; x <= -6; x += 6.5) {
    const door = new THREE.Mesh(new THREE.BoxGeometry(2.1, 2.1, 0.16), steelMat);
    door.position.set(x, Y_RAIL + 2.1, 2.32);
    root.add(door);
    remPsdDoors.push({ mesh: door, baseX: x });
  }

  // Hanging station signs & ceiling fluorescent strips on Level -2
  const remSign = new THREE.Mesh(
    new THREE.BoxGeometry(7.2, 1.3, 0.2),
    new THREE.MeshBasicMaterial({ map: createStationSignTexture('REM • Gare Centrale', 'Deux-Montagnes • Brossard', '#76bc21') })
  );
  remSign.position.set(-18, Y_RAIL + 4.8, 1.6);
  const exoSign = new THREE.Mesh(
    new THREE.BoxGeometry(7.2, 1.3, 0.2),
    new THREE.MeshBasicMaterial({ map: createStationSignTexture('EXO3 • VIA Rail', 'Mont-Saint-Hilaire • Corridor', '#0ea5e9') })
  );
  exoSign.position.set(17, Y_RAIL + 4.8, 1.6);
  root.add(remSign, exoSign);

  const railFluor = new THREE.Mesh(
    new THREE.BoxGeometry(W - 4, 0.14, 0.42),
    new THREE.MeshBasicMaterial({ color: 0xf1f5f9 })
  );
  railFluor.position.set(0, Y_RESO - 0.85, 2.0);
  root.add(railFluor);

  [-26, -11, 5, 22].forEach((bx) => {
    const bench = createBench();
    bench.position.set(bx, Y_RAIL + 1.05, -0.8);
    root.add(bench);
  });

  // =========================================================================
  // LEVEL -3: STATION MÉTRO BONAVENTURE — STM LIGNE 2 ORANGE (Bottom Cutaway!)
  // =========================================================================
  // Metro platform behind the rubber-tire guideway
  const metroPlat = new THREE.Mesh(
    new THREE.BoxGeometry(W - 0.4, 1.05, 13.5),
    new THREE.MeshStandardMaterial({ color: 0x4f4e4d, roughness: 0.72 })
  );
  metroPlat.position.set(0, Y_METRO + 0.52, -4.4);
  root.add(metroPlat);

  // Yellow tactile edge + iconic STM Orange back wall tiled stripe
  const metroYellowEdge = new THREE.Mesh(
    new THREE.BoxGeometry(W - 0.4, 0.08, 0.36),
    new THREE.MeshBasicMaterial({ color: 0xfacc15 })
  );
  metroYellowEdge.position.set(0, Y_METRO + 1.06, 2.2);
  root.add(metroYellowEdge);

  const orangeBand = new THREE.Mesh(
    new THREE.BoxGeometry(W - 1, 1.15, 0.22),
    new THREE.MeshBasicMaterial({ color: 0xf97316 })
  );
  orangeBand.position.set(0, Y_METRO + 3.2, -D / 2 + 0.95);
  root.add(orangeBand);

  // Brutalist vaulted ribs along Bonaventure station ceiling
  for (let x = -34; x <= 34; x += 8.5) {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.65, 5.6, 0.65), darkConcreteMat);
    col.position.set(x, Y_METRO + 3.5, 1.4);
    root.add(col);

    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.65, D - 2), darkConcreteMat);
    beam.position.set(x, Y_RAIL - 1.1, 0);
    root.add(beam);
  }

  // Concrete rubber-tire rollways + steel guide rails (2 tracks at Z=+5.0 & Z=+9.2)
  [5.0, 9.2].forEach((tz) => {
    [-0.85, 0.85].forEach((dz) => {
      const roll = new THREE.Mesh(new THREE.BoxGeometry(W, 0.24, 0.36), concreteMat);
      roll.position.set(0, Y_METRO + 0.28, tz + dz);
      root.add(roll);
    });
    const orangeTrackGlow = new THREE.Mesh(
      new THREE.BoxGeometry(W, 0.06, 0.16),
      new THREE.MeshBasicMaterial({ color: 0xf97316 })
    );
    orangeTrackGlow.position.set(0, Y_METRO + 0.18, tz);
    root.add(orangeTrackGlow);
  });

  // Hanging Bonaventure Station signs & warm/cool lighting
  [-18, 18].forEach((sx) => {
    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(7.2, 1.3, 0.2),
      new THREE.MeshBasicMaterial({ map: createStationSignTexture('Bonaventure', 'Ligne 2 Orange • Montmorency ↔ Côte-Vertu', '#f97316') })
    );
    sign.position.set(sx, Y_METRO + 4.9, 1.6);
    root.add(sign);
  });

  const metroLightStrip = new THREE.Mesh(
    new THREE.BoxGeometry(W - 4, 0.14, 0.45),
    new THREE.MeshBasicMaterial({ color: 0xffedd5 })
  );
  metroLightStrip.position.set(0, Y_RAIL - 0.88, 2.0);
  root.add(metroLightStrip);

  [-28, -10, 8, 26].forEach((bx) => {
    const bench = createBench();
    bench.position.set(bx, Y_METRO + 1.05, -0.6);
    root.add(bench);
  });

  // Interior warm/cool accent point lights so each cutaway level feels richly illuminated!
  const addSubLight = (x, y, z, color, intensity, dist) => {
    const l = new THREE.PointLight(color, intensity, dist, 1.6);
    l.position.set(x, y, z);
    root.add(l);
  };
  addSubLight(-16, Y_RESO + 3.6, 4.0, 0xffd185, 16, 26);
  addSubLight(16,  Y_RESO + 3.6, 4.0, 0xffd185, 16, 26);
  addSubLight(-18, Y_RAIL + 4.2, 4.5, 0xe2f8d0, 18, 28);
  addSubLight(18,  Y_RAIL + 4.2, 4.5, 0xe0f2fe, 18, 28);
  addSubLight(-16, Y_METRO + 4.2, 4.5, 0xffb36b, 20, 28);
  addSubLight(16,  Y_METRO + 4.2, 4.5, 0xffb36b, 20, 28);

  return {
    root,
    remPsdDoors,
    trafficLights: { redSignal, greenSignal },
  };
}
