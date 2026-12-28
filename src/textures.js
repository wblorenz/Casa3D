import * as THREE from 'three';

function makeCanvas(w, h) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return { canvas, ctx: canvas.getContext('2d', { willReadFrequently: true }) };
}

function finalizeTexture(canvas, repeatX = 1, repeatY = 1, isColor = true) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.anisotropy = 4; // Crisp angles while staying light on mobile GPUs
  tex.needsUpdate = true;
  return tex;
}

// Deterministic PRNG for reproducible textures
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Converts a greyscale height canvas into a seamless tileable Tangent-Space Normal Map
 * using a fast 3x3 Sobel filter (~2-4ms at 512x512).
 */
function heightCanvasToNormal(heightCanvas, strength = 2.0, repeatX = 1, repeatY = 1) {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const hCtx = heightCanvas.getContext('2d', { willReadFrequently: true });
  const src = hCtx.getImageData(0, 0, w, h).data;

  const { canvas: nCanvas, ctx: nCtx } = makeCanvas(w, h);
  const dstImg = nCtx.createImageData(w, h);
  const dst = dstImg.data;

  const sample = (x, y) => {
    const wx = ((x % w) + w) % w;
    const wy = ((y % h) + h) % h;
    return src[(wy * w + wx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const tl = sample(x - 1, y - 1);
      const t  = sample(x,     y - 1);
      const tr = sample(x + 1, y - 1);
      const l  = sample(x - 1, y);
      const r  = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b  = sample(x,     y + 1);
      const br = sample(x + 1, y + 1);

      const dX = (tr + 2 * r + br) - (tl + 2 * l + bl);
      const dY = (bl + 2 * b + br) - (tl + 2 * t + tr);

      let nx = -dX * strength;
      let ny = -dY * strength;
      let nz = 1.0;
      const invLen = 1.0 / Math.sqrt(nx * nx + ny * ny + nz * nz);
      nx *= invLen;
      ny *= invLen;
      nz *= invLen;

      const idx = (y * w + x) * 4;
      dst[idx]     = Math.round((nx * 0.5 + 0.5) * 255);
      dst[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      dst[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      dst[idx + 3] = 255;
    }
  }

  nCtx.putImageData(dstImg, 0, 0);
  return finalizeTexture(nCanvas, repeatX, repeatY, false);
}

/**
 * Lightweight procedural Sky/Studio PMREM Environment Map so glass, chrome,
 * stainless steel, mirrors, and car paint get realistic architectural reflections
 * with zero external HDRI download.
 */
export function createArchitecturalEnvMap(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const { canvas, ctx } = makeCanvas(256, 128);
  const grad = ctx.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0.0,  '#3d78cc'); // Sky zenith
  grad.addColorStop(0.36, '#9fc9f0'); // Mid sky
  grad.addColorStop(0.49, '#f3eee4'); // Warm bright horizon
  grad.addColorStop(0.52, '#8b8373'); // Ground horizon bounce
  grad.addColorStop(0.75, '#5b664b'); // Garden bounce
  grad.addColorStop(1.0,  '#3b4034'); // Deep ground
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 128);

  // Soft warm sun highlight lobe in sky
  const sunGlow = ctx.createRadialGradient(180, 38, 2, 180, 38, 28);
  sunGlow.addColorStop(0.0, 'rgba(255, 250, 232, 0.95)');
  sunGlow.addColorStop(0.4, 'rgba(255, 235, 190, 0.35)');
  sunGlow.addColorStop(1.0, 'rgba(255, 235, 190, 0.0)');
  ctx.fillStyle = sunGlow;
  ctx.fillRect(0, 0, 256, 128);

  const equirect = new THREE.CanvasTexture(canvas);
  equirect.mapping = THREE.EquirectangularReflectionMapping;
  equirect.colorSpace = THREE.SRGBColorSpace;

  const envRT = pmrem.fromEquirectangular(equirect);
  equirect.dispose();
  pmrem.dispose();
  return envRT.texture;
}

/**
 * 1. Traditional Brazilian Terracotta Clay Roof Tiles (Telha Cerâmica Colonial)
 * Returns PBR bundle: { map, normalMap, roughnessMap }
 */
export function createClayTileTextures() {
  const w = 512;
  const h = 512;
  const { canvas: cColor, ctx: ctxC } = makeCanvas(w, h);
  const { canvas: cHeight, ctx: ctxH } = makeCanvas(w, h);
  const { canvas: cRough, ctx: ctxR } = makeCanvas(w, h);
  const rand = mulberry32(4217);

  const cols = 10;
  const rows = 8;
  const colW = w / cols;
  const rowH = h / rows;

  ctxC.fillStyle = '#8b3a22';
  ctxC.fillRect(0, 0, w, h);
  ctxH.fillStyle = '#303030';
  ctxH.fillRect(0, 0, w, h);
  ctxR.fillStyle = '#c8c8c8';
  ctxR.fillRect(0, 0, w, h);

  for (let r = 0; r < rows; r++) {
    const y0 = r * rowH;
    for (let c = 0; c < cols; c++) {
      const x0 = c * colW;

      // Rich kiln-fired terracotta natural tonal variation
      const hueShift = (rand() - 0.5) * 9;
      const litShift = (rand() - 0.5) * 11;
      const satShift = (rand() - 0.5) * 10;
      const baseH = 16 + hueShift * 0.45;
      const baseS = 60 + satShift;
      const baseL = 42 + litShift * 0.55;

      // Barrel curvature albedo
      const gradC = ctxC.createLinearGradient(x0, y0, x0 + colW, y0);
      gradC.addColorStop(0.0,  `hsl(${baseH - 2}, ${baseS - 6}%, ${baseL - 16}%)`);
      gradC.addColorStop(0.18, `hsl(${baseH + 2}, ${baseS + 4}%, ${baseL + 4}%)`);
      gradC.addColorStop(0.42, `hsl(${baseH + 4}, ${baseS + 7}%, ${baseL + 12}%)`);
      gradC.addColorStop(0.68, `hsl(${baseH + 1}, ${baseS + 2}%, ${baseL + 1}%)`);
      gradC.addColorStop(0.88, `hsl(${baseH - 2}, ${baseS - 5}%, ${baseL - 13}%)`);
      gradC.addColorStop(1.0,  `hsl(${baseH - 4}, ${baseS - 8}%, ${baseL - 21}%)`);
      ctxC.fillStyle = gradC;
      ctxC.fillRect(x0, y0, colW + 0.6, rowH + 0.6);

      // Course overlap shadow + subtle weathered patina near upper shadow edge
      const gradV = ctxC.createLinearGradient(x0, y0, x0, y0 + rowH);
      gradV.addColorStop(0.0,  'rgba(28, 12, 6, 0.42)');
      gradV.addColorStop(0.14, 'rgba(42, 32, 20, 0.08)');
      gradV.addColorStop(0.80, 'rgba(255, 224, 190, 0.07)');
      gradV.addColorStop(0.93, 'rgba(24, 8, 3, 0.46)');
      gradV.addColorStop(1.0,  'rgba(14, 4, 1, 0.62)');
      ctxC.fillStyle = gradV;
      ctxC.fillRect(x0, y0, colW + 0.6, rowH + 0.6);

      // Fine terracotta mineral grain
      for (let s = 0; s < 22; s++) {
        ctxC.fillStyle = rand() > 0.5 ? 'rgba(48, 18, 8, 0.16)' : 'rgba(245, 200, 160, 0.12)';
        ctxC.fillRect(x0 + rand() * colW, y0 + rand() * rowH, 1.5 + rand() * 3, 1.5 + rand() * 2);
      }

      // Height map for realistic 3D barrel normals & course step
      const gradH = ctxH.createLinearGradient(x0, y0, x0 + colW, y0);
      gradH.addColorStop(0.0,  '#181818');
      gradH.addColorStop(0.20, '#9c9c9c');
      gradH.addColorStop(0.45, '#f6f6f6');
      gradH.addColorStop(0.72, '#969696');
      gradH.addColorStop(0.92, '#242424');
      gradH.addColorStop(1.0,  '#101010');
      ctxH.fillStyle = gradH;
      ctxH.fillRect(x0, y0, colW + 0.6, rowH + 0.6);

      // Slight vertical wedge ramp per tile course + crisp bottom overlap lip
      const rampH = ctxH.createLinearGradient(x0, y0, x0, y0 + rowH);
      rampH.addColorStop(0.0,  'rgba(0,0,0,0.32)');
      rampH.addColorStop(0.88, 'rgba(255,255,255,0.16)');
      rampH.addColorStop(0.94, 'rgba(0,0,0,0.75)');
      rampH.addColorStop(1.0,  'rgba(0,0,0,0.88)');
      ctxH.fillStyle = rampH;
      ctxH.fillRect(x0, y0, colW + 0.6, rowH + 0.6);

      // Roughness map: slightly satin terracotta crest, matte troughs & overlaps
      const rVal = 172 + ((rand() - 0.5) * 26) | 0;
      const gradR = ctxR.createLinearGradient(x0, y0, x0 + colW, y0);
      gradR.addColorStop(0.0,  '#e6e6e6');
      gradR.addColorStop(0.45, `rgb(${rVal},${rVal},${rVal})`);
      gradR.addColorStop(1.0,  '#ececec');
      ctxR.fillStyle = gradR;
      ctxR.fillRect(x0, y0, colW + 0.6, rowH + 0.6);
    }
  }

  return {
    map: finalizeTexture(cColor, 1, 1, true),
    normalMap: heightCanvasToNormal(cHeight, 3.2, 1, 1),
    roughnessMap: finalizeTexture(cRough, 1, 1, false),
  };
}

/**
 * 2. Warm Honey Oak / Cumaru Engineered Wood Flooring (PBR: map + normalMap + roughnessMap)
 */
export function createWoodFloorTextures() {
  const w = 512;
  const h = 512;
  const { canvas: cColor, ctx: ctxC } = makeCanvas(w, h);
  const { canvas: cHeight, ctx: ctxH } = makeCanvas(w, h);
  const { canvas: cRough, ctx: ctxR } = makeCanvas(w, h);
  const rand = mulberry32(991);

  ctxH.fillStyle = '#c8c8c8';
  ctxH.fillRect(0, 0, w, h);
  ctxR.fillStyle = '#7c7c7c';
  ctxR.fillRect(0, 0, w, h);

  const planks = 8;
  const plankW = w / planks;

  for (let i = 0; i < planks; i++) {
    const x = i * plankW;
    const tone = (rand() - 0.5) * 20;
    const r = Math.min(255, Math.max(0, 188 + tone));
    const g = Math.min(255, Math.max(0, 142 + tone * 0.8));
    const b = Math.min(255, Math.max(0, 94 + tone * 0.6));
    ctxC.fillStyle = `rgb(${r | 0}, ${g | 0}, ${b | 0})`;
    ctxC.fillRect(x, 0, plankW, h);

    // Subtle per-plank gloss variation (satin wood varnish)
    const plankRough = 105 + ((rand() - 0.5) * 28) | 0;
    ctxR.fillStyle = `rgb(${plankRough},${plankRough},${plankRough})`;
    ctxR.fillRect(x, 0, plankW, h);

    // Subtle bevel brightness across plank width
    const hPlank = 195 + ((rand() - 0.5) * 18) | 0;
    ctxH.fillStyle = `rgb(${hPlank},${hPlank},${hPlank})`;
    ctxH.fillRect(x, 0, plankW, h);

    // Cathedral wood grain lines + micro height ridges
    for (let k = 0; k < 38; k++) {
      const dark = rand() > 0.45;
      ctxC.strokeStyle = dark ? 'rgba(84, 48, 20, 0.16)' : 'rgba(238, 202, 154, 0.13)';
      ctxC.lineWidth = 0.8 + rand() * 1.6;
      const gx = x + 2 + rand() * (plankW - 4);
      const bend1 = (rand() - 0.5) * 8;
      const bend2 = (rand() - 0.5) * 8;
      ctxC.beginPath();
      ctxC.moveTo(gx, 0);
      ctxC.bezierCurveTo(gx + bend1, h * 0.33, gx + bend2, h * 0.66, gx, h);
      ctxC.stroke();

      ctxH.strokeStyle = dark ? 'rgba(90,90,90,0.22)' : 'rgba(245,245,245,0.16)';
      ctxH.lineWidth = 1;
      ctxH.beginPath();
      ctxH.moveTo(gx, 0);
      ctxH.bezierCurveTo(gx + bend1, h * 0.33, gx + bend2, h * 0.66, gx, h);
      ctxH.stroke();
    }

    // Occasional subtle natural wood knot
    if (rand() > 0.55) {
      const kx = x + plankW * (0.25 + rand() * 0.5);
      const ky = rand() * h;
      const kg = ctxC.createRadialGradient(kx, ky, 1, kx, ky, 7);
      kg.addColorStop(0, 'rgba(65, 34, 14, 0.45)');
      kg.addColorStop(0.6, 'rgba(102, 60, 28, 0.18)');
      kg.addColorStop(1, 'rgba(102, 60, 28, 0)');
      ctxC.fillStyle = kg;
      ctxC.fillRect(kx - 8, ky - 14, 16, 28);
    }

    // Staggered horizontal butt-joint bevel
    const seamY = (i * 173 + 80) % h;
    ctxC.fillStyle = 'rgba(58, 32, 12, 0.52)';
    ctxC.fillRect(x, seamY, plankW, 2.2);
    ctxH.fillStyle = '#303030';
    ctxH.fillRect(x, seamY, plankW, 3);
    ctxR.fillStyle = '#e5e5e5';
    ctxR.fillRect(x, seamY, plankW, 3);

    // Vertical micro-bevel seam between planks
    ctxC.fillStyle = 'rgba(58, 32, 12, 0.45)';
    ctxC.fillRect(x, 0, 2, h);
    ctxH.fillStyle = '#2c2c2c';
    ctxH.fillRect(x, 0, 2.5, h);
    ctxR.fillStyle = '#e8e8e8';
    ctxR.fillRect(x, 0, 2.5, h);
  }

  return {
    map: finalizeTexture(cColor, 1, 1, true),
    normalMap: heightCanvasToNormal(cHeight, 1.5, 1, 1),
    roughnessMap: finalizeTexture(cRough, 1, 1, false),
  };
}

/**
 * 3. Architectural Porcelain Tile with Subtle Marble Veining & Recessed Grout (PBR)
 */
export function createCeramicTileTextures(baseHex = '#ebe7df', groutHex = '#bfb8ac', tilesPerSide = 4, satinRough = 78) {
  const size = 512;
  const { canvas: cColor, ctx: ctxC } = makeCanvas(size, size);
  const { canvas: cHeight, ctx: ctxH } = makeCanvas(size, size);
  const { canvas: cRough, ctx: ctxR } = makeCanvas(size, size);
  const rand = mulberry32(3104 + tilesPerSide * 97 + satinRough);

  // Recessed matte grout background
  ctxC.fillStyle = groutHex;
  ctxC.fillRect(0, 0, size, size);
  ctxH.fillStyle = '#282828';
  ctxH.fillRect(0, 0, size, size);
  ctxR.fillStyle = '#f0f0f0';
  ctxR.fillRect(0, 0, size, size);

  const step = size / tilesPerSide;
  const gap = 4;

  for (let ty = 0; ty < tilesPerSide; ty++) {
    for (let tx = 0; tx < tilesPerSide; tx++) {
      const x0 = tx * step + gap * 0.5;
      const y0 = ty * step + gap * 0.5;
      const tw = step - gap;

      ctxC.save();
      ctxC.beginPath();
      ctxC.rect(x0, y0, tw, tw);
      ctxC.clip();

      ctxC.fillStyle = baseHex;
      ctxC.fillRect(x0, y0, tw, tw);

      // Soft porcelain clouding
      for (let i = 0; i < 10; i++) {
        const cx = x0 + rand() * tw;
        const cy = y0 + rand() * tw;
        const rad = 18 + rand() * 44;
        const grad = ctxC.createRadialGradient(cx, cy, 2, cx, cy, rad);
        grad.addColorStop(0, rand() > 0.5 ? 'rgba(255,255,255,0.16)' : 'rgba(138,130,118,0.10)');
        grad.addColorStop(1, 'rgba(255,255,255,0)');
        ctxC.fillStyle = grad;
        ctxC.fillRect(x0, y0, tw, tw);
      }

      // Delicate marble / travertine veins
      for (let v = 0; v < 2; v++) {
        ctxC.strokeStyle = 'rgba(148, 140, 128, 0.14)';
        ctxC.lineWidth = 0.8 + rand() * 1.4;
        ctxC.beginPath();
        const sy = y0 + rand() * tw;
        ctxC.moveTo(x0, sy);
        ctxC.bezierCurveTo(
          x0 + tw * 0.35, sy + (rand() - 0.5) * 32,
          x0 + tw * 0.68, sy + (rand() - 0.5) * 32,
          x0 + tw, sy + (rand() - 0.5) * 26
        );
        ctxC.stroke();
      }
      ctxC.restore();

      // Raised bevel tile face in height map
      ctxH.fillStyle = '#dcdcdc';
      ctxH.fillRect(x0 + 1, y0 + 1, tw - 2, tw - 2);
      ctxH.strokeStyle = '#9a9a9a';
      ctxH.lineWidth = 2;
      ctxH.strokeRect(x0 + 1, y0 + 1, tw - 2, tw - 2);

      // Satin/polished roughness inside tile vs fully matte grout
      const rV = Math.min(240, Math.max(35, satinRough + ((rand() - 0.5) * 14) | 0));
      ctxR.fillStyle = `rgb(${rV},${rV},${rV})`;
      ctxR.fillRect(x0, y0, tw, tw);
    }
  }

  return {
    map: finalizeTexture(cColor, 1, 1, true),
    normalMap: heightCanvasToNormal(cHeight, 1.8, 1, 1),
    roughnessMap: finalizeTexture(cRough, 1, 1, false),
  };
}

/**
 * 4. Beveled Grey Interlocking Concrete Pavers (Garagem & Driveway) — PBR
 */
export function createPaverTextures() {
  const size = 512;
  const { canvas: cColor, ctx: ctxC } = makeCanvas(size, size);
  const { canvas: cHeight, ctx: ctxH } = makeCanvas(size, size);
  const { canvas: cRough, ctx: ctxR } = makeCanvas(size, size);
  const rand = mulberry32(7731);

  ctxC.fillStyle = '#5e6166';
  ctxC.fillRect(0, 0, size, size);
  ctxH.fillStyle = '#181818';
  ctxH.fillRect(0, 0, size, size);
  ctxR.fillStyle = '#f2f2f2';
  ctxR.fillRect(0, 0, size, size);

  const rows = 8;
  const cols = 4;
  const rw = size / cols;
  const rh = size / rows;

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (rw * 0.5);
    for (let c = -1; c <= cols; c++) {
      const x = c * rw + offset;
      const y = r * rh;
      const v = 148 + ((rand() - 0.5) * 26) | 0;

      // Chamfered block body
      ctxC.fillStyle = `rgb(${v}, ${v + 1}, ${v + 3})`;
      ctxC.fillRect(x + 2.5, y + 2.5, rw - 5, rh - 5);

      // Subtle bevel edge highlight on top-left and shadow on bottom-right
      ctxC.strokeStyle = 'rgba(255,255,255,0.14)';
      ctxC.lineWidth = 1.5;
      ctxC.strokeRect(x + 3.5, y + 3.5, rw - 7, rh - 7);

      // Concrete aggregate speckles
      for (let s = 0; s < 24; s++) {
        ctxC.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.11)' : 'rgba(35,38,42,0.16)';
        ctxC.fillRect(x + 4 + rand() * (rw - 8), y + 4 + rand() * (rh - 8), 2, 2);
      }

      // Height map with distinct beveled edges + surface micro-grit
      ctxH.fillStyle = '#929292';
      ctxH.fillRect(x + 2, y + 2, rw - 4, rh - 4);
      ctxH.fillStyle = '#e2e2e2';
      ctxH.fillRect(x + 5, y + 5, rw - 10, rh - 10);
      for (let s = 0; s < 14; s++) {
        ctxH.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.22)' : 'rgba(60,60,60,0.22)';
        ctxH.fillRect(x + 5 + rand() * (rw - 10), y + 5 + rand() * (rh - 10), 2, 2);
      }

      const rv = 200 + ((rand() - 0.5) * 22) | 0;
      ctxR.fillStyle = `rgb(${rv},${rv},${rv})`;
      ctxR.fillRect(x + 3, y + 3, rw - 6, rh - 6);
    }
  }

  return {
    map: finalizeTexture(cColor, 1, 1, true),
    normalMap: heightCanvasToNormal(cHeight, 2.4, 1, 1),
    roughnessMap: finalizeTexture(cRough, 1, 1, false),
  };
}

/**
 * 5. Fine Architectural Stucco / Reboco Acrylic Plaster (PBR with subtle normal grain)
 */
export function createStuccoTextures(baseColor = '#f2ede4', seed = 552, normalStrength = 0.85) {
  const size = 256;
  const { canvas: cColor, ctx: ctxC } = makeCanvas(size, size);
  const { canvas: cHeight, ctx: ctxH } = makeCanvas(size, size);
  const rand = mulberry32(seed);

  ctxC.fillStyle = baseColor;
  ctxC.fillRect(0, 0, size, size);
  ctxH.fillStyle = '#808080';
  ctxH.fillRect(0, 0, size, size);

  // Broad trowel movement mottling
  for (let i = 0; i < 36; i++) {
    const cx = rand() * size;
    const cy = rand() * size;
    const rad = 18 + rand() * 38;
    const g = ctxC.createRadialGradient(cx, cy, 2, cx, cy, rad);
    g.addColorStop(0, rand() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(95,86,74,0.035)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctxC.fillStyle = g;
    ctxC.fillRect(0, 0, size, size);
  }

  // Fine sand/acrylic texture grain
  for (let i = 0; i < 5200; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const light = rand() > 0.5;
    const alpha = 0.02 + rand() * 0.04;
    ctxC.fillStyle = light ? `rgba(255,255,255,${alpha})` : `rgba(105,96,84,${alpha})`;
    ctxC.fillRect(x, y, 2, 2);

    const hv = light ? (155 + (rand() * 55) | 0) : (75 + (rand() * 50) | 0);
    ctxH.fillStyle = `rgb(${hv},${hv},${hv})`;
    ctxH.fillRect(x, y, 2, 2);
  }

  return {
    map: finalizeTexture(cColor, 2, 2, true),
    normalMap: heightCanvasToNormal(cHeight, normalStrength, 2, 2),
  };
}

/**
 * 6. Rich Brazilian Esmeralda Lawn Grass (PBR with organic normal variation)
 */
export function createGrassTextures() {
  const size = 512;
  const { canvas: cColor, ctx: ctxC } = makeCanvas(size, size);
  const { canvas: cHeight, ctx: ctxH } = makeCanvas(size, size);
  const rand = mulberry32(1802);

  ctxC.fillStyle = '#4c7b36';
  ctxC.fillRect(0, 0, size, size);
  ctxH.fillStyle = '#707070';
  ctxH.fillRect(0, 0, size, size);

  for (let i = 0; i < 80; i++) {
    const cx = rand() * size;
    const cy = rand() * size;
    const rad = 22 + rand() * 65;
    const g = ctxC.createRadialGradient(cx, cy, 4, cx, cy, rad);
    g.addColorStop(0, rand() > 0.48 ? 'rgba(116, 165, 68, 0.28)' : 'rgba(42, 78, 28, 0.25)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctxC.fillStyle = g;
    ctxC.fillRect(0, 0, size, size);
  }

  for (let i = 0; i < 9500; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const gVal = 88 + (rand() * 76) | 0;
    const len = 3 + rand() * 4;
    ctxC.fillStyle = `rgba(${(gVal * 0.56) | 0}, ${gVal}, ${(gVal * 0.32) | 0}, 0.62)`;
    ctxC.fillRect(x, y, 1.5, len);

    const hv = 85 + (rand() * 145) | 0;
    ctxH.fillStyle = `rgb(${hv},${hv},${hv})`;
    ctxH.fillRect(x, y, 2, len);
  }

  return {
    map: finalizeTexture(cColor, 8, 16, true),
    normalMap: heightCanvasToNormal(cHeight, 1.2, 8, 16),
  };
}

/**
 * 7. Rich Dark/Natural Wood Grain (Doors, Furniture, Cabinets, Eaves Soffit) — PBR
 */
export function createDarkWoodTextures(baseHex = '#7c4e2d', seed = 811) {
  const size = 256;
  const { canvas: cColor, ctx: ctxC } = makeCanvas(size, size);
  const { canvas: cHeight, ctx: ctxH } = makeCanvas(size, size);
  const rand = mulberry32(seed);

  ctxC.fillStyle = baseHex;
  ctxC.fillRect(0, 0, size, size);
  ctxH.fillStyle = '#909090';
  ctxH.fillRect(0, 0, size, size);

  for (let i = 0; i < 120; i++) {
    const dark = rand() > 0.45;
    ctxC.strokeStyle = dark ? 'rgba(38, 18, 6, 0.20)' : 'rgba(228, 182, 134, 0.12)';
    ctxC.lineWidth = 0.8 + rand() * 2.2;
    const y = rand() * size;
    const b1 = (rand() - 0.5) * 8;
    const b2 = (rand() - 0.5) * 8;
    ctxC.beginPath();
    ctxC.moveTo(0, y);
    ctxC.bezierCurveTo(size * 0.33, y + b1, size * 0.66, y + b2, size, y);
    ctxC.stroke();

    ctxH.strokeStyle = dark ? 'rgba(70,70,70,0.3)' : 'rgba(220,220,220,0.22)';
    ctxH.lineWidth = 1.2;
    ctxH.beginPath();
    ctxH.moveTo(0, y);
    ctxH.bezierCurveTo(size * 0.33, y + b1, size * 0.66, y + b2, size, y);
    ctxH.stroke();
  }

  return {
    map: finalizeTexture(cColor, 1, 1, true),
    normalMap: heightCanvasToNormal(cHeight, 1.1, 1, 1),
  };
}

/**
 * 8. Polished Granite Countertop (Branco Itaúnas / Cinza Claro)
 */
export function createGraniteTexture(baseHex = '#dbd7cf') {
  const size = 256;
  const { canvas, ctx } = makeCanvas(size, size);
  const rand = mulberry32(6401);

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 3800; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const pick = rand();
    if (pick < 0.35) ctx.fillStyle = 'rgba(72, 68, 64, 0.26)';
    else if (pick < 0.72) ctx.fillStyle = 'rgba(255, 255, 255, 0.30)';
    else ctx.fillStyle = 'rgba(138, 128, 118, 0.24)';
    const sz = 1 + rand() * 2.4;
    ctx.fillRect(x, y, sz, sz);
  }

  return finalizeTexture(canvas, 2, 2, true);
}

/**
 * 9. Woven Linen / Bouclé Upholstery Fabric (Sofa, Armchairs, Rugs, Bedding) — PBR
 */
export function createFabricTextures(baseHex = '#d9cfc1', seed = 2041) {
  const size = 256;
  const { canvas: cColor, ctx: ctxC } = makeCanvas(size, size);
  const { canvas: cHeight, ctx: ctxH } = makeCanvas(size, size);
  const rand = mulberry32(seed);

  ctxC.fillStyle = baseHex;
  ctxC.fillRect(0, 0, size, size);
  ctxH.fillStyle = '#808080';
  ctxH.fillRect(0, 0, size, size);

  const step = 4;
  for (let y = 0; y < size; y += step) {
    const shade = (rand() - 0.5) * 18;
    ctxC.fillStyle = shade > 0 ? 'rgba(255,255,255,0.06)' : 'rgba(60,50,40,0.06)';
    ctxC.fillRect(0, y, size, 2);
    ctxH.fillStyle = '#a8a8a8';
    ctxH.fillRect(0, y, size, 2);
  }
  for (let x = 0; x < size; x += step) {
    const shade = (rand() - 0.5) * 18;
    ctxC.fillStyle = shade > 0 ? 'rgba(255,255,255,0.05)' : 'rgba(60,50,40,0.06)';
    ctxC.fillRect(x, 0, 2, size);
    ctxH.fillStyle = '#606060';
    ctxH.fillRect(x, 0, 2, size);
  }

  return {
    map: finalizeTexture(cColor, 4, 4, true),
    normalMap: heightCanvasToNormal(cHeight, 0.9, 4, 4),
  };
}

/**
 * 10. Realistic Fine Asphalt Street Texture (PBR)
 */
export function createAsphaltTextures() {
  const size = 256;
  const { canvas: cColor, ctx: ctxC } = makeCanvas(size, size);
  const { canvas: cHeight, ctx: ctxH } = makeCanvas(size, size);
  const rand = mulberry32(9205);

  ctxC.fillStyle = '#3a3e44';
  ctxC.fillRect(0, 0, size, size);
  ctxH.fillStyle = '#808080';
  ctxH.fillRect(0, 0, size, size);

  for (let i = 0; i < 6500; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const v = 38 + (rand() * 68) | 0;
    ctxC.fillStyle = `rgb(${v},${v + 1},${v + 3})`;
    ctxC.fillRect(x, y, 2, 2);
    const hv = 60 + (rand() * 145) | 0;
    ctxH.fillStyle = `rgb(${hv},${hv},${hv})`;
    ctxH.fillRect(x, y, 2, 2);
  }

  return {
    map: finalizeTexture(cColor, 26, 4, true),
    normalMap: heightCanvasToNormal(cHeight, 1.3, 26, 4),
  };
}

// Backwards-compatible single-map aliases (in case anything still imports them)
export const createWoodFloorTexture = () => createWoodFloorTextures().map;
export const createCeramicTileTexture = (b, g, t) => createCeramicTileTextures(b, g, t).map;
export const createPaverTexture = () => createPaverTextures().map;
export const createStuccoTexture = (b) => createStuccoTextures(b).map;
export const createGrassTexture = () => createGrassTextures().map;
export const createDarkWoodTexture = (b) => createDarkWoodTextures(b).map;
