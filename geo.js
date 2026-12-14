import * as THREE from 'three';

// Origin: Heart of expanded Downtown Montreal (Centre Bell ↔ Gare Centrale ↔ McGill)
export const ORIGIN_LAT = 45.5002;
export const ORIGIN_LON = -73.5680;
export const TILE_ZOOM = 17;
export const METERS_PER_UNIT = 4.0; // 1 Three.js unit = 4 real meters

const EARTH_CIRC = 40075016.686;
const N_TILES = Math.pow(2, TILE_ZOOM);
export const TILE_METERS = (EARTH_CIRC * Math.cos((ORIGIN_LAT * Math.PI) / 180)) / N_TILES;
export const TILE_UNITS = TILE_METERS / METERS_PER_UNIT;

export function latLonToTileFloat(lat, lon, z = TILE_ZOOM) {
  const n = Math.pow(2, z);
  const x = ((lon + 180) / 360) * n;
  const latRad = (lat * Math.PI) / 180;
  const y = ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n;
  return { x, y };
}

const originTile = latLonToTileFloat(ORIGIN_LAT, ORIGIN_LON);

/**
 * Exact Web Mercator GPS (lat, lon) -> Three.js (x, z)
 * +X = True East, -Z = True North, +Z = True South
 * Aligns 1:1 with Esri World Imagery satellite tiles!
 */
export function latLonToWorld(lat, lon) {
  const t = latLonToTileFloat(lat, lon);
  return {
    x: (t.x - originTile.x) * TILE_UNITS,
    z: (t.y - originTile.y) * TILE_UNITS,
  };
}

/**
 * Loads a crisp 5x5 Esri World Imagery (Google Earth-style) satellite mosaic
 * centered around Gare Centrale / Centre Bell / Beaver Hall (~1.07 km x 1.07 km)
 */
export function createSatelliteGroundMesh() {
  const centerTX = Math.floor(originTile.x);
  const centerTY = Math.floor(originTile.y);
  const gridRadius = 3; // 7x7 tiles (~1.5 km x 1.5 km: Centre Bell -> McGill -> Peel -> Sq-Victoria)
  const gridCount = gridRadius * 2 + 1;
  const tilePx = 256;

  const canvas = document.createElement('canvas');
  canvas.width = gridCount * tilePx;
  canvas.height = gridCount * tilePx;
  const ctx = canvas.getContext('2d');

  // Clean fallback dark-map base while satellite tiles stream in
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;

  for (let dy = -gridRadius; dy <= gridRadius; dy++) {
    for (let dx = -gridRadius; dx <= gridRadius; dx++) {
      const tx = centerTX + dx;
      const ty = centerTY + dy;
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        ctx.drawImage(img, (dx + gridRadius) * tilePx, (dy + gridRadius) * tilePx, tilePx, tilePx);
        texture.needsUpdate = true;
      };
      // Esri World Imagery (high-res aerial orthophotos with CORS enabled)
      img.src = `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${TILE_ZOOM}/${ty}/${tx}`;
    }
  }

  const totalUnits = gridCount * TILE_UNITS;
  const mat = new THREE.MeshStandardMaterial({
    map: texture,
    roughness: 0.88,
    metalness: 0.05,
    transparent: true,
    opacity: 0.88,
    side: THREE.DoubleSide,
  });

  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(totalUnits, totalUnits), mat);
  mesh.rotation.x = -Math.PI / 2;

  // Exact world center of the 5x5 tile grid
  const gridCenterTileX = centerTX + 0.5;
  const gridCenterTileY = centerTY + 0.5;
  mesh.position.set(
    (gridCenterTileX - originTile.x) * TILE_UNITS,
    0,
    (gridCenterTileY - originTile.y) * TILE_UNITS
  );

  return { mesh, material: mat };
}

/**
 * Procedural photorealistic architectural facade textures (glass curtain wall, stone, brutalist, art deco)
 */
export function makeFacadeTexture(style = 'glass') {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  if (style === 'glass') {
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, 0, 256, 512);
    for (let y = 4; y < 512; y += 16) {
      for (let x = 4; x < 256; x += 16) {
        const lit = Math.random();
        ctx.fillStyle = lit > 0.72 ? '#fde68a' : lit > 0.3 ? '#38bdf8' : '#1e3a5f';
        ctx.globalAlpha = lit > 0.72 ? 0.75 : 0.45;
        ctx.fillRect(x, y, 11, 10);
      }
    }
    ctx.globalAlpha = 1;
  } else if (style === 'stone') {
    // Romanesque Gare Windsor / Sun Life warm sandstone
    ctx.fillStyle = '#8b7765';
    ctx.fillRect(0, 0, 256, 512);
    ctx.fillStyle = '#6b5a4b';
    for (let y = 0; y < 512; y += 24) ctx.fillRect(0, y, 256, 2);
    for (let y = 8; y < 512; y += 48) {
      for (let x = 10; x < 256; x += 32) {
        ctx.fillStyle = Math.random() > 0.45 ? '#fde68a' : '#292524';
        ctx.fillRect(x, y, 14, 24);
      }
    }
  } else if (style === 'artdeco') {
    // 1050 Beaver Hall (Bell) limestone vertical piers
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(0, 0, 256, 512);
    for (let x = 0; x < 256; x += 24) {
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(x, 0, 6, 512);
    }
    for (let y = 10; y < 512; y += 28) {
      for (let x = 9; x < 256; x += 24) {
        ctx.fillStyle = Math.random() > 0.55 ? '#fef08a' : '#334155';
        ctx.fillRect(x, y, 12, 16);
      }
    }
  } else {
    // Concrete / Brutalist (Place Bonaventure)
    ctx.fillStyle = '#64748b';
    ctx.fillRect(0, 0, 256, 512);
    for (let x = 0; x < 256; x += 12) {
      ctx.fillStyle = x % 24 === 0 ? '#475569' : '#78889b';
      ctx.fillRect(x, 0, 5, 512);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
