import * as THREE from 'three/webgpu';
import type { BiomeDef } from './types';

export interface PbrTextureSet {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  dispose: () => void;
}

export interface FxTexturePack {
  soft: THREE.CanvasTexture;
  fire: THREE.CanvasTexture;
  flame: THREE.CanvasTexture;
  smoke: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  magicRing: THREE.CanvasTexture;
  dispose: () => void;
}

// Fast deterministic 2D tileable value noise
function hash2(x: number, y: number, seed: number): number {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function tileableNoise(u: number, v: number, period: number, seed: number): number {
  const x = u * period;
  const y = v * period;
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const ix0 = ((x0 % period) + period) % period;
  const iy0 = ((y0 % period) + period) % period;
  const ix1 = (ix0 + 1) % period;
  const iy1 = (iy0 + 1) % period;
  const a = hash2(ix0, iy0, seed);
  const b = hash2(ix1, iy0, seed);
  const c = hash2(ix0, iy1, seed);
  const d = hash2(ix1, iy1, seed);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}

function tileableFbm(u: number, v: number, basePeriod: number, octaves: number, seed: number): number {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let p = basePeriod;
  for (let i = 0; i < octaves; i++) {
    sum += tileableNoise(u, v, p, seed + i * 31) * amp;
    norm += amp;
    amp *= 0.5;
    p *= 2;
  }
  return sum / norm;
}

function heightToNormalCanvas(heights: Float32Array, size: number, strength: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const data = img.data;
  for (let y = 0; y < size; y++) {
    const ym = (y - 1 + size) % size;
    const yp = (y + 1) % size;
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;
      const tl = heights[ym * size + xm];
      const t = heights[ym * size + x];
      const tr = heights[ym * size + xp];
      const l = heights[y * size + xm];
      const r = heights[y * size + xp];
      const bl = heights[yp * size + xm];
      const b = heights[yp * size + x];
      const br = heights[yp * size + xp];
      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      let nx = -dx;
      let ny = -dy;
      let nz = 1;
      const len = Math.hypot(nx, ny, nz) || 1;
      nx /= len;
      ny /= len;
      nz /= len;
      const idx = (y * size + x) * 4;
      data[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      data[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      data[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

function parseHexRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const num = parseInt(clean, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function configureTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = Math.max(1, Math.min(16, anisotropy));
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createBiomeFloorPbr(biome: BiomeDef, anisotropy: number, size = 512): PbrTextureSet {
  const baseRgb = parseHexRgb(biome.floorBase);
  const midRgb = parseHexRgb(biome.floorMid);
  const speckRgb = parseHexRgb(biome.floorSpeck);
  const seed = biome.id === 'magma' ? 101 : biome.id === 'glacial' ? 202 : biome.id === 'radioactive' ? 303 : 404;

  // Voronoi cell centers for fractured rock plates / Eternium stone slabs
  const cellCount = 26;
  const cells: Array<{ x: number; y: number; tint: number }> = [];
  for (let i = 0; i < cellCount; i++) {
    cells.push({
      x: hash2(i, 3, seed),
      y: hash2(7, i, seed + 5),
      tint: 0.94 + hash2(i, i, seed + 13) * 0.12,
    });
  }

  const heights = new Float32Array(size * size);
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d')!;
  const cImg = cCtx.createImageData(size, size);

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;
  const rImg = rCtx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const nLow = tileableFbm(u, v, 4, 4, seed);
      const nMid = tileableFbm(u, v, 8, 3, seed + 31);
      const nFine = tileableFbm(u, v, 16, 3, seed + 99);
      const nMicro = tileableFbm(u, v, 24, 2, seed + 173);

      let edge = 1;
      if (biome.id === 'magma') {
        const wu = u + (nLow - 0.5) * 0.085 + (nMid - 0.5) * 0.03;
        const wv = v + (tileableFbm(u, v, 4, 2, seed + 57) - 0.5) * 0.085 + (nMid - 0.5) * 0.03;
        let d1 = 99;
        let d2 = 99;
        for (let i = 0; i < cellCount; i++) {
          let dx = Math.abs(wu - cells[i].x);
          let dy = Math.abs(wv - cells[i].y);
          if (dx > 0.5) dx = 1 - dx;
          if (dy > 0.5) dy = 1 - dy;
          const d = Math.hypot(dx, dy);
          if (d < d1) {
            d2 = d1;
            d1 = d;
          } else if (d < d2) {
            d2 = d;
          }
        }
        edge = d2 - d1;
      }

      const soilPatch = Math.max(0, Math.min(1, (nLow - 0.36) * 1.9));
      const grit = (nFine - 0.5) * 0.22 + (nMid - 0.5) * 0.16 + (nMicro - 0.5) * 0.12;
      const h = Math.max(0.05, Math.min(0.98, 0.45 + nLow * 0.18 + nMid * 0.16 + nFine * 0.13 + nMicro * 0.08));
      heights[y * size + x] = h;

      const mix = Math.min(1, Math.max(0, soilPatch * 0.68 + nMid * 0.36 - 0.06));
      const speck = nFine > 0.64 ? (nFine - 0.64) * 1.65 : 0;

      let r = baseRgb[0] * (1 - mix) + midRgb[0] * mix + grit * 26;
      let g = baseRgb[1] * (1 - mix) + midRgb[1] * mix + grit * 24;
      let b = baseRgb[2] * (1 - mix) + midRgb[2] * mix + grit * 18;

      r = r * (1 - speck * 0.42) + speckRgb[0] * speck * 0.52;
      g = g * (1 - speck * 0.42) + speckRgb[1] * speck * 0.52;
      b = b * (1 - speck * 0.42) + speckRgb[2] * speck * 0.52;

      const microAO = 0.86 + (h - 0.42) * 0.28;
      if (biome.id === 'crystalline') {
        const grassTint = Math.max(0, Math.min(1, (0.58 - nLow) * 2.1));
        r = r * (1 - grassTint * 0.12) + grassTint * 10;
        g = g * (1 - grassTint * 0.03) + grassTint * 22;
        b = b * (1 - grassTint * 0.10);
      } else if (biome.id === 'magma' && edge < 0.01 && nLow > 0.48) {
        const glow = (1 - edge / 0.01) * (0.72 + nFine * 0.4);
        r += 240 * glow * 0.85;
        g += 95 * glow * 0.7;
        b += 15 * glow * 0.3;
      } else if (biome.id === 'glacial') {
        const drift = Math.max(0, nLow - 0.42) * 1.4;
        r += 22 * drift;
        g += 28 * drift;
        b += 34 * drift;
      }

      const idx = (y * size + x) * 4;
      cImg.data[idx] = Math.max(0, Math.min(255, Math.round(r * microAO)));
      cImg.data[idx + 1] = Math.max(0, Math.min(255, Math.round(g * microAO)));
      cImg.data[idx + 2] = Math.max(0, Math.min(255, Math.round(b * microAO)));
      cImg.data[idx + 3] = 255;

      const baseRough = biome.id === 'glacial' ? 0.72 : 0.94;
      const roughVal = Math.max(0.55, Math.min(0.99, baseRough + (0.5 - h) * 0.08 + (nFine - 0.5) * 0.06));
      const rb = Math.round(roughVal * 255);
      rImg.data[idx] = rb;
      rImg.data[idx + 1] = rb;
      rImg.data[idx + 2] = rb;
      rImg.data[idx + 3] = 255;
    }
  }
  cCtx.putImageData(cImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);
  const nCanvas = heightToNormalCanvas(heights, size, biome.id === 'glacial' ? 1.4 : 1.8);

  const map = configureTexture(colorCanvas, true, anisotropy, 16, 16);
  const normalMap = configureTexture(nCanvas, false, anisotropy, 16, 16);
  const roughnessMap = configureTexture(roughCanvas, false, anisotropy, 16, 16);

  return {
    map,
    normalMap,
    roughnessMap,
    dispose: () => {
      map.dispose();
      normalMap.dispose();
      roughnessMap.dispose();
    },
  };
}

export function createRockPbr(biome: BiomeDef, anisotropy: number, size = 256): PbrTextureSet {
  const cHex = '#' + biome.rockHex.toString(16).padStart(6, '0');
  const aHex = '#' + biome.rockAccentHex.toString(16).padStart(6, '0');
  const baseRgb = parseHexRgb(cHex);
  const accentRgb = parseHexRgb(aHex);
  const seed = 701 + biome.name.length * 13;

  const heights = new Float32Array(size * size);
  const cCanvas = document.createElement('canvas');
  cCanvas.width = size;
  cCanvas.height = size;
  const cCtx = cCanvas.getContext('2d')!;
  const cImg = cCtx.createImageData(size, size);

  const rCanvas = document.createElement('canvas');
  rCanvas.width = size;
  rCanvas.height = size;
  const rCtx = rCanvas.getContext('2d')!;
  const rImg = rCtx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      // Subtle geological strata heavily blended with organic FBM grain
      const warp = tileableFbm(u, v, 3, 3, seed) * 0.35;
      const strata = Math.sin((v + warp) * Math.PI * 5) * 0.5 + 0.5;
      const grain = tileableFbm(u, v, 7, 4, seed + 29);
      const ridge = 1 - Math.abs(tileableFbm(u, v, 5, 3, seed + 61) * 2 - 1);
      const h = strata * 0.14 + grain * 0.56 + ridge * 0.30;
      heights[y * size + x] = h;

      const ao = 0.62 + h * 0.44;
      const blend = Math.min(1, strata * 0.18 + grain * 0.62);
      const idx = (y * size + x) * 4;
      cImg.data[idx] = Math.min(255, Math.round((baseRgb[0] * (1 - blend) + accentRgb[0] * blend) * ao));
      cImg.data[idx + 1] = Math.min(255, Math.round((baseRgb[1] * (1 - blend) + accentRgb[1] * blend) * ao));
      cImg.data[idx + 2] = Math.min(255, Math.round((baseRgb[2] * (1 - blend) + accentRgb[2] * blend) * ao));
      cImg.data[idx + 3] = 255;

      const rough = Math.round(Math.max(0.5, Math.min(0.98, 0.92 - h * 0.24)) * 255);
      rImg.data[idx] = rough;
      rImg.data[idx + 1] = rough;
      rImg.data[idx + 2] = rough;
      rImg.data[idx + 3] = 255;
    }
  }
  cCtx.putImageData(cImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);
  const nCanvas = heightToNormalCanvas(heights, size, 2.8);

  const map = configureTexture(cCanvas, true, anisotropy, 2, 2);
  const normalMap = configureTexture(nCanvas, false, anisotropy, 2, 2);
  const roughnessMap = configureTexture(rCanvas, false, anisotropy, 2, 2);
  return {
    map,
    normalMap,
    roughnessMap,
    dispose: () => {
      map.dispose();
      normalMap.dispose();
      roughnessMap.dispose();
    },
  };
}

export function createBrushedArmorMaps(anisotropy: number, size = 256): { normalMap: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture; dispose: () => void } {
  const heights = new Float32Array(size * size);
  const rCanvas = document.createElement('canvas');
  rCanvas.width = size;
  rCanvas.height = size;
  const rCtx = rCanvas.getContext('2d')!;
  const rImg = rCtx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      // Fine horizontal brushed machining lines + subtle wear patches
      const brush = tileableNoise(u, v * 0.15, 64, 911);
      const smudge = tileableFbm(u, v, 5, 3, 947);
      // Recessed panel seam grid
      const seamX = Math.min(u % 0.5, 0.5 - (u % 0.5));
      const seamY = Math.min(v % 0.5, 0.5 - (v % 0.5));
      const isSeam = seamX < 0.012 || seamY < 0.012;
      const h = (isSeam ? 0.18 : 0.65) + brush * 0.18 + smudge * 0.14;
      heights[y * size + x] = h;

      // Worn edges are shinier (lower roughness), brushed recesses rougher
      const roughVal = isSeam ? 0.85 : Math.max(0.18, Math.min(0.68, 0.34 + smudge * 0.24 + (brush - 0.5) * 0.12));
      const rb = Math.round(roughVal * 255);
      const idx = (y * size + x) * 4;
      rImg.data[idx] = rb;
      rImg.data[idx + 1] = rb;
      rImg.data[idx + 2] = rb;
      rImg.data[idx + 3] = 255;
    }
  }
  rCtx.putImageData(rImg, 0, 0);
  const nCanvas = heightToNormalCanvas(heights, size, 2.2);
  const normalMap = configureTexture(nCanvas, false, anisotropy, 2, 2);
  const roughnessMap = configureTexture(rCanvas, false, anisotropy, 2, 2);
  return {
    normalMap,
    roughnessMap,
    dispose: () => {
      normalMap.dispose();
      roughnessMap.dispose();
    },
  };
}

export function createChitinMaps(anisotropy: number, size = 256): PbrTextureSet {
  const heights = new Float32Array(size * size);
  const cCanvas = document.createElement('canvas');
  cCanvas.width = size;
  cCanvas.height = size;
  const cCtx = cCanvas.getContext('2d')!;
  const cImg = cCtx.createImageData(size, size);

  const rCanvas = document.createElement('canvas');
  rCanvas.width = size;
  rCanvas.height = size;
  const rCtx = rCanvas.getContext('2d')!;
  const rImg = rCtx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      // Organic chitin mottling + subtle plate relief (no stark mirror stripes)
      const warp = tileableFbm(u, v, 4, 2, 505) * 0.14;
      const rib = Math.sin((v + warp) * Math.PI * 4) * 0.5 + 0.5;
      const pores = tileableFbm(u, v, 12, 3, 521);
      const speck = tileableNoise(u, v, 24, 577);
      const h = rib * 0.18 + pores * 0.58 + speck * 0.24;
      heights[y * size + x] = h;

      // Subtle organic mottled chitin albedo
      const lum = Math.max(0.76, Math.min(0.96, 0.85 + (pores - 0.5) * 0.14 + (speck - 0.5) * 0.08));
      const cr = Math.round(Math.min(255, lum * 255));
      const cg = Math.round(Math.min(255, lum * 246));
      const cb = Math.round(Math.min(255, lum * 236));

      // Matte-satin organic carapace roughness
      const roughVal = Math.max(0.46, Math.min(0.88, 0.62 + (1 - rib) * 0.14 + (pores - 0.5) * 0.14));
      const rb = Math.round(roughVal * 255);

      const idx = (y * size + x) * 4;
      cImg.data[idx] = cr;
      cImg.data[idx + 1] = cg;
      cImg.data[idx + 2] = cb;
      cImg.data[idx + 3] = 255;

      rImg.data[idx] = rb;
      rImg.data[idx + 1] = rb;
      rImg.data[idx + 2] = rb;
      rImg.data[idx + 3] = 255;
    }
  }
  cCtx.putImageData(cImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);
  const nCanvas = heightToNormalCanvas(heights, size, 1.15);
  const map = configureTexture(cCanvas, true, anisotropy, 2, 2);
  const normalMap = configureTexture(nCanvas, false, anisotropy, 2, 2);
  const roughnessMap = configureTexture(rCanvas, false, anisotropy, 2, 2);
  return {
    map,
    normalMap,
    roughnessMap,
    dispose: () => {
      map.dispose();
      normalMap.dispose();
      roughnessMap.dispose();
    },
  };
}

export function createFxTexturePack(): FxTexturePack {
  const makeRadial = (stops: Array<[number, string]>, size = 128) => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    const g = ctx.createRadialGradient(size / 2, size / 2, 1, size / 2, size / 2, size * 0.48);
    stops.forEach(([pos, col]) => g.addColorStop(pos, col));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };

  const soft = makeRadial([
    [0, 'rgba(255,255,255,0.98)'],
    [0.35, 'rgba(255,255,255,0.65)'],
    [1, 'rgba(255,255,255,0)'],
  ]);

  const fire = makeRadial([
    [0, 'rgba(255,252,224,1)'],
    [0.25, 'rgba(255,206,96,0.95)'],
    [0.6, 'rgba(255,88,16,0.65)'],
    [1, 'rgba(180,24,0,0)'],
  ]);

  const smoke = makeRadial([
    [0, 'rgba(190,185,180,0.75)'],
    [0.45, 'rgba(110,106,104,0.42)'],
    [1, 'rgba(40,38,38,0)'],
  ]);

  const contactShadow = makeRadial([
    [0, 'rgba(0,0,0,0.72)'],
    [0.52, 'rgba(0,0,0,0.34)'],
    [1, 'rgba(0,0,0,0)'],
  ]);

  // Flame tongue sprite
  const fc = document.createElement('canvas');
  fc.width = 96;
  fc.height = 128;
  const fctx = fc.getContext('2d')!;
  const fg = fctx.createLinearGradient(0, 126, 0, 4);
  fg.addColorStop(0, 'rgba(255,250,210,1)');
  fg.addColorStop(0.28, 'rgba(255,212,72,0.95)');
  fg.addColorStop(0.62, 'rgba(255,96,16,0.78)');
  fg.addColorStop(1, 'rgba(186,28,4,0)');
  fctx.fillStyle = fg;
  fctx.beginPath();
  fctx.moveTo(48, 124);
  fctx.bezierCurveTo(6, 102, 16, 62, 34, 34);
  fctx.bezierCurveTo(36, 52, 54, 48, 55, 6);
  fctx.bezierCurveTo(92, 52, 90, 98, 48, 124);
  fctx.fill();
  const flame = new THREE.CanvasTexture(fc);
  flame.colorSpace = THREE.SRGBColorSpace;

  // Eternium-inspired runic ground aura ring
  const rc = document.createElement('canvas');
  rc.width = rc.height = 256;
  const rctx = rc.getContext('2d')!;
  rctx.strokeStyle = 'rgba(255,255,255,0.9)';
  rctx.lineWidth = 5;
  rctx.beginPath();
  rctx.arc(128, 128, 108, 0, Math.PI * 2);
  rctx.stroke();
  rctx.lineWidth = 2;
  rctx.beginPath();
  rctx.arc(128, 128, 94, 0, Math.PI * 2);
  rctx.stroke();
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    rctx.beginPath();
    rctx.moveTo(128 + Math.cos(a) * 94, 128 + Math.sin(a) * 94);
    rctx.lineTo(128 + Math.cos(a) * 116, 128 + Math.sin(a) * 116);
    rctx.stroke();
  }
  const magicRing = new THREE.CanvasTexture(rc);
  magicRing.colorSpace = THREE.SRGBColorSpace;

  return {
    soft,
    fire,
    flame,
    smoke,
    contactShadow,
    magicRing,
    dispose: () => {
      soft.dispose();
      fire.dispose();
      flame.dispose();
      smoke.dispose();
      contactShadow.dispose();
      magicRing.dispose();
    },
  };
}
