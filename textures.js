import * as THREE from 'three';

/**
 * Generates realistic architectural PBR maps (color, roughness, subtle emissive)
 * for Montreal skyscrapers and heritage buildings (glass curtain-wall, greystone
 * limestone, Romanesque sandstone, and ribbed brutalist concrete).
 */
export function createBuildingMaps(style = 'limestone', cols = 6, rows = 8) {
  const w = 512;
  const h = 512;

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = w;
  colorCanvas.height = h;
  const c = colorCanvas.getContext('2d');

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = w;
  roughCanvas.height = h;
  const r = roughCanvas.getContext('2d');

  const emCanvas = document.createElement('canvas');
  emCanvas.width = w;
  emCanvas.height = h;
  const e = emCanvas.getContext('2d');
  e.fillStyle = '#000000';
  e.fillRect(0, 0, w, h);

  // Deterministic pseudo-random helper so facades look cohesive and architectural
  let seed = style === 'glass' ? 101 : style === 'limestone' ? 202 : style === 'sandstone' ? 303 : 404;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  if (style === 'glass') {
    // Sleek dark reflective Montreal curtain-wall skyscraper (PVM, 1000 DLG, 1250 RL, Bourse)
    c.fillStyle = '#18222f';
    c.fillRect(0, 0, w, h);
    // Satin aluminum spandrel/frame base roughness
    r.fillStyle = '#8c8c8c';
    r.fillRect(0, 0, w, h);

    const floorH = h / rows;
    const bayW = w / cols;
    const spandrelH = Math.max(8, floorH * 0.28);
    const glassH = floorH - spandrelH;

    for (let row = 0; row < rows; row++) {
      const fy = row * floorH;

      // Subtle architectural spandrel band between floors
      const spandrelGrad = c.createLinearGradient(0, fy, 0, fy + spandrelH);
      spandrelGrad.addColorStop(0, '#141c27');
      spandrelGrad.addColorStop(0.5, '#1d2836');
      spandrelGrad.addColorStop(1, '#101720');
      c.fillStyle = spandrelGrad;
      c.fillRect(0, fy, w, spandrelH);

      // Subtle horizontal transom shadow line
      c.fillStyle = '#0c1118';
      c.fillRect(0, fy + spandrelH - 2, w, 2);

      // Continuous glass curtain-wall bays
      const gy = fy + spandrelH;
      for (let col = 0; col < cols; col++) {
        const gx = col * bayW + 2;
        const gw = bayW - 4;

        // Smooth sky-reflecting dark blue-grey architectural glass
        const tintShift = (rand() - 0.5) * 8;
        const gGrad = c.createLinearGradient(gx, gy, gx, gy + glassH);
        gGrad.addColorStop(0, `rgb(${Math.round(42 + tintShift)}, ${Math.round(58 + tintShift)}, ${Math.round(78 + tintShift)})`);
        gGrad.addColorStop(0.55, `rgb(${Math.round(28 + tintShift)}, ${Math.round(41 + tintShift)}, ${Math.round(57 + tintShift)})`);
        gGrad.addColorStop(1, `rgb(${Math.round(20 + tintShift)}, ${Math.round(30 + tintShift)}, ${Math.round(43 + tintShift)})`);
        c.fillStyle = gGrad;
        c.fillRect(gx, gy, gw, glassH - 2);

        // Highly reflective glass roughness (low roughness = crisp sky/env reflections)
        r.fillStyle = '#242424';
        r.fillRect(gx, gy, gw, glassH - 2);

        // Very sparse, understated interior office light (no bright yellow checkerboard!)
        const roll = rand();
        if (roll > 0.90) {
          const softTint = roll > 0.96 ? '#8f8a7e' : '#6c7c8e';
          c.fillStyle = 'rgba(180, 195, 210, 0.14)';
          c.fillRect(gx + 2, gy + 2, gw - 4, glassH - 6);
          e.fillStyle = softTint;
          e.fillRect(gx + 3, gy + 4, gw - 6, glassH - 10);
        }

        // Slender dark anodized vertical mullion
        c.fillStyle = '#0e141d';
        c.fillRect(col * bayW, fy, 3, floorH);
        r.fillStyle = '#787878';
        r.fillRect(col * bayW, fy, 3, floorH);
      }
    }
  } else {
    // Muted realistic Montreal masonry / stone / concrete palettes
    const basePalettes = {
      sandstone: ['#6e5648', '#5c463a', '#7e6556', '#8d7566'], // Gare Windsor / heritage brownstone
      limestone: ['#8b877e', '#7a766d', '#9b968c', '#a8a399'], // Montreal greystone / Art Deco limestone
      brutalist: ['#6c727c', '#5d636d', '#7b828c', '#888f99'], // Place Bonaventure / Centre Bell concrete
    };
    const pal = basePalettes[style] || basePalettes.limestone;

    c.fillStyle = pal[0];
    c.fillRect(0, 0, w, h);

    // Matte masonry/concrete roughness
    r.fillStyle = style === 'brutalist' ? '#dbdbdb' : '#cecece';
    r.fillRect(0, 0, w, h);

    // Subtle horizontal stone coursing or architectural floor slabs
    const courseStep = style === 'brutalist' ? 32 : 16;
    for (let y = 0; y < h; y += courseStep) {
      c.fillStyle = y % (courseStep * 2) === 0 ? pal[1] : pal[2];
      c.globalAlpha = 0.24;
      c.fillRect(0, y, w, 2);
    }

    // Subtle vertical masonry piers / brutalist concrete ribs
    const cellW = w / cols;
    const cellH = h / rows;
    if (style === 'brutalist') {
      for (let x = 0; x < w; x += 12) {
        c.fillStyle = x % 24 === 0 ? pal[1] : pal[2];
        c.globalAlpha = 0.22;
        c.fillRect(x, 0, 4, h);
      }
    } else if (style === 'limestone') {
      for (let col = 0; col < cols; col++) {
        c.fillStyle = pal[3];
        c.globalAlpha = 0.16;
        c.fillRect(col * cellW, 0, 8, h);
      }
    }
    c.globalAlpha = 1;

    // Subtle mineral grain variation (breaks up flatness without noise artifacts)
    for (let i = 0; i < 220; i++) {
      const gx = rand() * w;
      const gy = rand() * h;
      const gw = 10 + rand() * 36;
      const gh = 4 + rand() * 14;
      c.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(15,20,28,0.045)';
      c.fillRect(gx, gy, gw, gh);
    }

    // Recessed architectural dark-glass windows
    const winW = cellW * (style === 'brutalist' ? 0.64 : 0.48);
    const winH = cellH * (style === 'brutalist' ? 0.36 : 0.54);

    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const wx = col * cellW + (cellW - winW) / 2;
        const wy = row * cellH + (cellH - winH) / 2;

        // Subtle stone sill & recessed shadow lintel
        c.fillStyle = pal[3];
        c.fillRect(wx - 3, wy + winH + 1, winW + 6, 4);
        c.fillStyle = 'rgba(15, 18, 24, 0.55)';
        c.fillRect(wx - 2, wy - 4, winW + 4, 4);

        // Dark metal window frame
        c.fillStyle = '#181f29';
        c.fillRect(wx - 2, wy - 2, winW + 4, winH + 4);

        // Dark reflective architectural glazing (cool slate/charcoal, never bright yellow)
        const gGrad = c.createLinearGradient(wx, wy, wx, wy + winH);
        gGrad.addColorStop(0, '#2a3748');
        gGrad.addColorStop(0.55, '#1b2431');
        gGrad.addColorStop(1, '#121822');
        c.fillStyle = gGrad;
        c.fillRect(wx, wy, winW, winH);

        // Smooth glass in roughnessMap
        r.fillStyle = '#2e2e2e';
        r.fillRect(wx, wy, winW, winH);

        // Very rare, subtle dim interior illumination (~5-7% of windows)
        const litRoll = rand();
        const threshold = style === 'brutalist' ? 0.96 : 0.93;
        if (litRoll > threshold) {
          c.fillStyle = 'rgba(195, 188, 172, 0.18)';
          c.fillRect(wx + 2, wy + 2, winW - 4, winH - 4);
          e.fillStyle = '#756e61';
          e.fillRect(wx + 2, wy + 2, winW - 4, winH - 4);
        }

        // Crisp window mullions
        c.fillStyle = 'rgba(14, 19, 27, 0.78)';
        c.fillRect(wx + winW / 2 - 1, wy, 2, winH);
        c.fillRect(wx, wy + winH * 0.52, winW, 2);
        e.fillStyle = '#000000';
        e.fillRect(wx + winW / 2 - 1, wy, 2, winH);
        e.fillRect(wx, wy + winH * 0.52, winW, 2);
      }
    }
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.anisotropy = 4;

  const emissiveMap = new THREE.CanvasTexture(emCanvas);
  emissiveMap.colorSpace = THREE.SRGBColorSpace;

  return { map, roughnessMap, emissiveMap };
}

/**
 * Generates realistic wet dusk asphalt texture + roughness map (puddles & specular sheen!)
 */
export function createWetAsphaltMaps() {
  const w = 1024;
  const h = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = w;
  colorCanvas.height = h;
  const c = colorCanvas.getContext('2d');

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = w;
  roughCanvas.height = h;
  const r = roughCanvas.getContext('2d');

  // Deep wet charcoal asphalt
  c.fillStyle = '#181d26';
  c.fillRect(0, 0, w, h);

  // Base medium-low roughness with glossy wet patches
  r.fillStyle = '#525252';
  r.fillRect(0, 0, w, h);

  for (let i = 0; i < 180; i++) {
    const px = Math.random() * w;
    const py = Math.random() * h;
    const rad = 18 + Math.random() * 70;
    const g = r.createRadialGradient(px, py, 2, px, py, rad);
    g.addColorStop(0, '#141414'); // mirror-like wet puddle
    g.addColorStop(1, 'rgba(82,82,82,0)');
    r.fillStyle = g;
    r.beginPath();
    r.arc(px, py, rad, 0, Math.PI * 2);
    r.fill();

    c.fillStyle = 'rgba(10, 14, 22, 0.22)';
    c.beginPath();
    c.arc(px, py, rad * 0.8, 0, Math.PI * 2);
    c.fill();
  }

  // Subtle double yellow center line along De La Gauchetière
  c.fillStyle = 'rgba(234, 179, 8, 0.72)';
  c.fillRect(0, h * 0.5 - 5, w * 0.76, 3);
  c.fillRect(0, h * 0.5 + 3, w * 0.76, 3);

  // Crisp white Montreal pedestrian crosswalk stripes near right intersection
  c.fillStyle = 'rgba(241, 245, 249, 0.85)';
  for (let y = 36; y < h - 36; y += 44) {
    c.fillRect(w * 0.77, y, 52, 22);
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  return { map, roughnessMap };
}

/**
 * Layered Montreal bedrock & earth cross-section texture for the diorama foundation slab
 */
export function createBedrockTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  // Soil -> Concrete -> Montreal Trenton Limestone strata
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#3a2e25');
  grad.addColorStop(0.28, '#2b2420');
  grad.addColorStop(0.55, '#252930');
  grad.addColorStop(1, '#15181e');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  for (let i = 0; i < 420; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 256;
    const rw = 8 + Math.random() * 44;
    const rh = 3 + Math.random() * 12;
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(90, 76, 65, 0.25)' : 'rgba(10, 12, 18, 0.35)';
    ctx.fillRect(x, y, rw, rh);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/**
 * Crisp illuminated hanging station sign (e.g., "Bonaventure", "Gare Centrale • REM")
 */
export function createStationSignTexture(title, subtitle = '', accent = '#f97316') {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#111827';
  ctx.fillRect(0, 0, 512, 128);

  // Colored left accent stripe
  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, 26, 128);

  // Subtle top/bottom border
  ctx.fillStyle = '#334155';
  ctx.fillRect(0, 0, 512, 4);
  ctx.fillRect(0, 124, 512, 4);

  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 48px Inter, system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 46, subtitle ? 48 : 64);

  if (subtitle) {
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '500 24px Inter, system-ui, sans-serif';
    ctx.fillText(subtitle, 46, 94);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Soft fluffy radial steam particle texture
 */
export function createSteamTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  g.addColorStop(0, 'rgba(235, 244, 255, 0.55)');
  g.addColorStop(0.5, 'rgba(210, 224, 240, 0.22)');
  g.addColorStop(1, 'rgba(200, 215, 235, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(canvas);
}
