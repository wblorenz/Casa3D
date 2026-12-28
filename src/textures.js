import * as THREE from 'three';

function makeCanvas(w, h) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return { canvas, ctx: canvas.getContext('2d') };
}

function finalizeTexture(canvas, repeatX = 1, repeatY = 1, isColor = true) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

// Deterministic pseudo-random for reproducible textures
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
 * Traditional Brazilian terracotta clay roof tiles (telha cerâmica / colonial)
 * U runs along the eave (across columns of barrel tiles),
 * V runs up the roof slope (overlapping horizontal courses).
 */
export function createClayTileTextures() {
  const w = 512;
  const h = 512;
  const { canvas: cColor, ctx: ctxC } = makeCanvas(w, h);
  const { canvas: cBump, ctx: ctxB } = makeCanvas(w, h);
  const rand = mulberry32(4217);

  const cols = 10; // ~2.2m per tile repeat -> ~22cm wide barrel tiles
  const rows = 8;  // ~2.8m per tile repeat -> ~35cm long tile courses
  const colW = w / cols;
  const rowH = h / rows;

  // Base fill
  ctxC.fillStyle = '#8b3a22';
  ctxC.fillRect(0, 0, w, h);
  ctxB.fillStyle = '#404040';
  ctxB.fillRect(0, 0, w, h);

  for (let r = 0; r < rows; r++) {
    const y0 = r * rowH;
    for (let c = 0; c < cols; c++) {
      const x0 = c * colW;

      // Natural kiln-fired terracotta color variation per tile
      const hueShift = (rand() - 0.5) * 10;
      const litShift = (rand() - 0.5) * 10;
      const satShift = (rand() - 0.5) * 8;
      const baseH = 16 + hueShift * 0.45;
      const baseS = 62 + satShift;
      const baseL = 43 + litShift * 0.55;

      // Curved barrel profile across X (horizontal wave)
      const gradC = ctxC.createLinearGradient(x0, y0, x0 + colW, y0);
      gradC.addColorStop(0.0, `hsl(${baseH}, ${baseS}%, ${baseL - 15}%)`);
      gradC.addColorStop(0.18, `hsl(${baseH + 2}, ${baseS + 4}%, ${baseL + 4}%)`);
      gradC.addColorStop(0.42, `hsl(${baseH + 4}, ${baseS + 6}%, ${baseL + 11}%)`);
      gradC.addColorStop(0.68, `hsl(${baseH + 1}, ${baseS + 2}%, ${baseL + 2}%)`);
      gradC.addColorStop(0.88, `hsl(${baseH - 2}, ${baseS - 4}%, ${baseL - 12}%)`);
      gradC.addColorStop(1.0, `hsl(${baseH - 4}, ${baseS - 8}%, ${baseL - 20}%)`);

      ctxC.fillStyle = gradC;
      ctxC.fillRect(x0, y0, colW + 0.5, rowH + 0.5);

      // Subtle weathering / darkening near overlap top & bottom lip
      const gradV = ctxC.createLinearGradient(x0, y0, x0, y0 + rowH);
      gradV.addColorStop(0.0, 'rgba(30, 10, 5, 0.34)');
      gradV.addColorStop(0.12, 'rgba(0, 0, 0, 0.04)');
      gradV.addColorStop(0.82, 'rgba(255, 220, 185, 0.06)');
      gradV.addColorStop(0.95, 'rgba(20, 6, 2, 0.42)');
      gradV.addColorStop(1.0, 'rgba(15, 4, 2, 0.55)');
      ctxC.fillStyle = gradV;
      ctxC.fillRect(x0, y0, colW + 0.5, rowH + 0.5);

      // Subtle clay speckles
      for (let s = 0; s < 14; s++) {
        ctxC.fillStyle = rand() > 0.5 ? 'rgba(55, 22, 10, 0.14)' : 'rgba(245, 195, 150, 0.1)';
        ctxC.fillRect(x0 + rand() * colW, y0 + rand() * rowH, 2 + rand() * 3, 2 + rand() * 2);
      }

      // Bump map: bright ridge on barrel crest, dark in trough and course overlap shadow
      const gradB = ctxB.createLinearGradient(x0, y0, x0 + colW, y0);
      gradB.addColorStop(0.0, '#282828');
      gradB.addColorStop(0.22, '#a8a8a8');
      gradB.addColorStop(0.45, '#f2f2f2');
      gradB.addColorStop(0.70, '#a0a0a0');
      gradB.addColorStop(0.92, '#303030');
      gradB.addColorStop(1.0, '#181818');
      ctxB.fillStyle = gradB;
      ctxB.fillRect(x0, y0, colW + 0.5, rowH + 0.5);

      // Overlap step line in bump map
      ctxB.fillStyle = 'rgba(0,0,0,0.65)';
      ctxB.fillRect(x0, y0 + rowH - 4, colW + 0.5, 4);
      ctxB.fillStyle = 'rgba(255,255,255,0.22)';
      ctxB.fillRect(x0, y0 + rowH - 8, colW + 0.5, 3);
    }
  }

  return {
    map: finalizeTexture(cColor, 1, 1, true),
    bumpMap: finalizeTexture(cBump, 1, 1, false),
  };
}

/**
 * Warm honey oak wood plank flooring (Sala, Corredor, Suíte, Quarto, Escritório)
 */
export function createWoodFloorTexture() {
  const w = 512;
  const h = 512;
  const { canvas, ctx } = makeCanvas(w, h);
  const rand = mulberry32(991);

  ctx.fillStyle = '#b98956';
  ctx.fillRect(0, 0, w, h);

  const planks = 8;
  const plankW = w / planks;

  for (let i = 0; i < planks; i++) {
    const x = i * plankW;
    const tone = (rand() - 0.5) * 16;
    const r = Math.min(255, Math.max(0, 186 + tone));
    const g = Math.min(255, Math.max(0, 141 + tone * 0.8));
    const b = Math.min(255, Math.max(0, 95 + tone * 0.6));
    ctx.fillStyle = `rgb(${r | 0}, ${g | 0}, ${b | 0})`;
    ctx.fillRect(x, 0, plankW, h);

    // Fine wood grain lines
    for (let k = 0; k < 28; k++) {
      ctx.strokeStyle = rand() > 0.5 ? 'rgba(95, 58, 28, 0.14)' : 'rgba(235, 200, 155, 0.12)';
      ctx.lineWidth = 1 + rand() * 1.4;
      const gx = x + rand() * plankW;
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.bezierCurveTo(gx + (rand() - 0.5) * 5, h * 0.33, gx + (rand() - 0.5) * 5, h * 0.66, gx, h);
      ctx.stroke();
    }

    // Staggered horizontal end seam
    const seamY = ((i * 173 + 80) % h);
    ctx.fillStyle = 'rgba(72, 42, 18, 0.45)';
    ctx.fillRect(x, seamY, plankW, 2);

    // Vertical plank seam
    ctx.fillStyle = 'rgba(72, 42, 18, 0.38)';
    ctx.fillRect(x, 0, 1.5, h);
  }

  return finalizeTexture(canvas, 1, 1, true);
}

/**
 * Light cream/grey ceramic tile (Cozinha & Bathrooms)
 */
export function createCeramicTileTexture(baseHex = '#e6e2da', groutHex = '#c5bfb5', tilesPerSide = 4) {
  const size = 512;
  const { canvas, ctx } = makeCanvas(size, size);
  const rand = mulberry32(3104);

  ctx.fillStyle = groutHex;
  ctx.fillRect(0, 0, size, size);

  const step = size / tilesPerSide;
  const gap = 4;

  for (let y = 0; y < tilesPerSide; y++) {
    for (let x = 0; x < tilesPerSide; x++) {
      ctx.fillStyle = baseHex;
      ctx.fillRect(x * step + gap * 0.5, y * step + gap * 0.5, step - gap, step - gap);

      // Subtle marble/porcelain clouding
      for (let i = 0; i < 8; i++) {
        const cx = x * step + rand() * step;
        const cy = y * step + rand() * step;
        const rad = 18 + rand() * 35;
        const grad = ctx.createRadialGradient(cx, cy, 2, cx, cy, rad);
        grad.addColorStop(0, rand() > 0.5 ? 'rgba(255,255,255,0.14)' : 'rgba(150,142,130,0.09)');
        grad.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = grad;
        ctx.fillRect(x * step + gap * 0.5, y * step + gap * 0.5, step - gap, step - gap);
      }
    }
  }

  return finalizeTexture(canvas, 1, 1, true);
}

/**
 * Grey interlocking concrete pavers (Garagem & Driveway)
 */
export function createPaverTexture() {
  const size = 512;
  const { canvas, ctx } = makeCanvas(size, size);
  const rand = mulberry32(7731);

  ctx.fillStyle = '#73767b';
  ctx.fillRect(0, 0, size, size);

  const rows = 8;
  const cols = 4;
  const rw = size / cols;
  const rh = size / rows;

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (rw * 0.5);
    for (let c = -1; c <= cols; c++) {
      const x = c * rw + offset;
      const y = r * rh;
      const v = 148 + ((rand() - 0.5) * 24) | 0;
      ctx.fillStyle = `rgb(${v}, ${v + 1}, ${v + 3})`;
      ctx.fillRect(x + 2, y + 2, rw - 4, rh - 4);

      // Concrete speckle
      for (let s = 0; s < 10; s++) {
        ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.09)' : 'rgba(40,42,46,0.12)';
        ctx.fillRect(x + 3 + rand() * (rw - 6), y + 3 + rand() * (rh - 6), 2.5, 2.5);
      }
    }
  }

  return finalizeTexture(canvas, 1, 1, true);
}

/**
 * Subtle stucco / plaster texture for walls
 */
export function createStuccoTexture(baseColor = '#f2ede4') {
  const size = 256;
  const { canvas, ctx } = makeCanvas(size, size);
  const rand = mulberry32(552);

  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 3200; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const alpha = 0.02 + rand() * 0.035;
    ctx.fillStyle = rand() > 0.5 ? `rgba(255,255,255,${alpha})` : `rgba(110,100,85,${alpha})`;
    ctx.fillRect(x, y, 2, 2);
  }

  return finalizeTexture(canvas, 2, 2, true);
}

/**
 * Rich varied Brazilian grass texture (grama esmeralda)
 */
export function createGrassTexture() {
  const size = 512;
  const { canvas, ctx } = makeCanvas(size, size);
  const rand = mulberry32(1802);

  ctx.fillStyle = '#4e7c38';
  ctx.fillRect(0, 0, size, size);

  // Soft organic lawn mottling
  for (let i = 0; i < 65; i++) {
    const cx = rand() * size;
    const cy = rand() * size;
    const rad = 25 + rand() * 65;
    const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, rad);
    g.addColorStop(0, rand() > 0.5 ? 'rgba(115, 162, 68, 0.25)' : 'rgba(48, 86, 32, 0.22)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  }

  // Fine grass blades
  for (let i = 0; i < 6000; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const gVal = 95 + (rand() * 65) | 0;
    ctx.fillStyle = `rgba(${(gVal * 0.58) | 0}, ${gVal}, ${(gVal * 0.34) | 0}, 0.55)`;
    ctx.fillRect(x, y, 1.5, 4 + rand() * 3);
  }

  return finalizeTexture(canvas, 8, 16, true);
}

/**
 * Wood grain for eaves soffit (forro de madeira), doors, and cabinetry
 */
export function createDarkWoodTexture(baseHex = '#7c4e2d') {
  const size = 256;
  const { canvas, ctx } = makeCanvas(size, size);
  const rand = mulberry32(811);

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 90; i++) {
    ctx.strokeStyle = rand() > 0.5 ? 'rgba(40, 20, 8, 0.18)' : 'rgba(220, 175, 130, 0.1)';
    ctx.lineWidth = 1 + rand() * 2;
    const y = rand() * size;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(size * 0.33, y + (rand() - 0.5) * 6, size * 0.66, y + (rand() - 0.5) * 6, size, y);
    ctx.stroke();
  }

  return finalizeTexture(canvas, 1, 1, true);
}
