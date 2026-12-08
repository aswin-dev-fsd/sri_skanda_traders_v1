// Tile texture maths for the 3D visualizer, shared by the page (src/visualizer/room.js) and the
// background texture workers (src/visualizer/texture-worker.js), so both produce identical pixels.
// No three.js and no DOM here: plain numbers in, pixel buffers out. Moved from room.js on
// 2026-11-29 without changing the maths (docs/DECISIONS.md → 3D Visualizer page).

/* ============================================================================
 * 1. SEEDED 2D PERLIN / SIMPLEX FBM NOISE WITH DOMAIN WARPING
 * ============================================================================ */
export class ArchVizNoise {
  constructor(seed = 90210) {
    this.p = new Uint8Array(512);
    let s = seed >>> 0;
    const perm = new Uint8Array(256);
    for (let i = 0; i < 256; i++) perm[i] = i;
    for (let i = 255; i > 0; i--) {
      s = (s * 1664525 + 1013904223) >>> 0;
      const j = s % (i + 1);
      const tmp = perm[i];
      perm[i] = perm[j];
      perm[j] = tmp;
    }
    for (let i = 0; i < 512; i++) this.p[i] = perm[i & 255];
  }

  fade(t) { return t * t * t * (t * (t * 6 - 15) + 10); }
  lerp(a, b, t) { return a + t * (b - a); }

  grad(hash, x, y) {
    const h = hash & 7;
    const u = h < 4 ? x : y;
    const v = h < 4 ? y : x;
    return ((h & 1) ? -u : u) + ((h & 2) ? -2.0 * v : 2.0 * v);
  }

  noise2D(x, y) {
    const X = Math.floor(x) & 255;
    const Y = Math.floor(y) & 255;
    x -= Math.floor(x);
    y -= Math.floor(y);
    const u = this.fade(x);
    const v = this.fade(y);
    const A = this.p[X] + Y;
    const B = this.p[X + 1] + Y;
    const res = this.lerp(
      this.lerp(this.grad(this.p[A], x, y), this.grad(this.p[B], x - 1, y), u),
      this.lerp(this.grad(this.p[A + 1], x, y - 1), this.grad(this.p[B + 1], x - 1, y - 1), u),
      v
    );
    return Math.max(0, Math.min(1, 0.5 + 0.36 * res));
  }

  fbm(x, y, octaves = 5, persistence = 0.52, lacunarity = 2.05) {
    let total = 0, freq = 1, amp = 1, norm = 0;
    for (let i = 0; i < octaves; i++) {
      total += this.noise2D(x * freq, y * freq) * amp;
      norm += amp;
      amp *= persistence;
      freq *= lacunarity;
    }
    return total / norm;
  }

  domainWarp(x, y, octaves = 4) {
    const qx = this.fbm(x + 1.7, y + 9.2, octaves);
    const qy = this.fbm(x + 8.3, y + 2.8, octaves);
    const rx = this.fbm(x + 3.2 * qx + 1.7, y + 3.2 * qy + 9.2, octaves);
    const ry = this.fbm(x + 3.2 * qx + 8.3, y + 3.2 * qy + 2.8, octaves);
    return {
      val: this.fbm(x + 2.8 * rx, y + 2.8 * ry, octaves),
      qx, qy, rx, ry
    };
  }
}

/** Gap (grout) colours. */
export const GROUT_PALETTE = [
  { id: 'alabaster', name: 'White', hex: '#f1efe9' },
  { id: 'limestone', name: 'Beige', hex: '#d8cfc0' },
  { id: 'silver', name: 'Light grey', hex: '#a6acb3' },
  { id: 'anthracite', name: 'Dark grey', hex: '#383c42' },
  { id: 'espresso', name: 'Dark brown', hex: '#241d19' },
  { id: 'terracotta', name: 'Terracotta', hex: '#9e5b43' }
];

/** Per-pixel colour, height and roughness for each sample tile. Seeded, so every copy agrees. */
export class MaterialPixels {
  constructor() {
    this.noise = new ArchVizNoise(77419);
  }

  hexToRgb(hex) {
    const v = parseInt(hex.replace('#', ''), 16);
    return { r: (v >> 16) & 255, g: (v >> 8) & 255, b: v & 255 };
  }

  mix(c1, c2, t) {
    const cl = Math.max(0, Math.min(1, t));
    return {
      r: c1.r + (c2.r - c1.r) * cl,
      g: c1.g + (c2.g - c1.g) * cl,
      b: c1.b + (c2.b - c1.b) * cl
    };
  }

  evaluateMaterialPixel(id, u, v, cellHash, cellSeed) {
    const nx = u * 3.2 + cellSeed * 4.7;
    const ny = v * 3.2 + cellSeed * 2.9;

    let r = 240, g = 240, b = 240;
    let height = 0.85;
    let rough = 0.2;

    if (id === 'calacatta_viola') {
      const w = this.noise.domainWarp(nx * 0.95, ny * 0.95, 4);
      const clastMask = Math.pow(Math.max(0, Math.sin(w.val * Math.PI * 2.3)), 1.6);
      const veinSharp = Math.pow(Math.max(0, 1.0 - Math.abs(w.rx - 0.5) * 4.8), 3.5);
      const goldVein = Math.pow(Math.max(0, 1.0 - Math.abs(w.qy - 0.48) * 6.5), 4.0);

      const cream = { r: 247, g: 243, b: 236 };
      const warmCloud = { r: 234, g: 225, b: 215 };
      const viola = { r: 84, g: 32, b: 52 };
      const gold = { r: 184, g: 138, b: 72 };

      let col = this.mix(viola, cream, Math.min(1, clastMask * 1.45));
      col = this.mix(col, warmCloud, w.qx * 0.35);
      col = this.mix(col, viola, veinSharp * 0.85);
      col = this.mix(col, gold, goldVein * 0.78);

      r = col.r; g = col.g; b = col.b;
      height = 0.88 - (1.0 - clastMask) * 0.04 - veinSharp * 0.03;
      rough = 0.08 + (1.0 - clastMask) * 0.14;

    } else if (id === 'statuario_extra') {
      const w = this.noise.domainWarp(nx * 1.1, ny * 0.9, 4);
      const primaryVein = Math.pow(Math.max(0, 1.0 - Math.abs(w.val - 0.5) * 3.8), 3.2);
      const secVein = Math.pow(Math.max(0, 1.0 - Math.abs(w.rx - 0.52) * 5.2), 4.2);

      const white = { r: 249, g: 251, b: 253 };
      const dove = { r: 198, g: 205, b: 214 };
      const charcoal = { r: 74, g: 82, b: 94 };

      let col = this.mix(white, dove, w.qx * 0.42);
      col = this.mix(col, charcoal, primaryVein * 0.82 + secVein * 0.45);
      r = col.r; g = col.g; b = col.b;
      height = 0.89 - primaryVein * 0.03;
      rough = 0.07 + primaryVein * 0.12;

    } else if (id === 'nero_dorado') {
      const w = this.noise.domainWarp(nx * 1.2, ny * 1.2, 4);
      const whiteLightning = Math.pow(Math.max(0, 1.0 - Math.abs(w.val - 0.49) * 6.0), 4.5);
      const goldStreak = Math.pow(Math.max(0, 1.0 - Math.abs(w.ry - 0.51) * 5.5), 4.0);

      const obsidian = { r: 20, g: 22, b: 26 };
      const deepGrey = { r: 36, g: 40, b: 47 };
      const calcite = { r: 244, g: 246, b: 250 };
      const dorado = { r: 198, g: 148, b: 76 };

      let col = this.mix(obsidian, deepGrey, w.qx * 0.5);
      col = this.mix(col, dorado, goldStreak * 0.85);
      col = this.mix(col, calcite, whiteLightning * 0.92);
      r = col.r; g = col.g; b = col.b;
      height = 0.88 - whiteLightning * 0.025;
      rough = 0.06 + (1.0 - w.qx) * 0.08;

    } else if (id === 'emerald_zellige') {
      const edgeDist = Math.min(u, 1 - u, v, 1 - v) * 2.8;
      const ripple = this.noise.fbm(u * 5.5 + cellSeed, v * 5.5, 3);
      const toneShift = (cellHash - 0.5) * 44;

      const deepTeal = { r: 14, g: 58, b: 52 };
      const emerald = { r: 32, g: 102, b: 88 };
      const seafoam = { r: 68, g: 138, b: 118 };

      let col = this.mix(deepTeal, emerald, Math.min(1, edgeDist * 0.85 + ripple * 0.35));
      col = this.mix(col, seafoam, Math.pow(ripple, 2) * 0.45);
      r = col.r + toneShift;
      g = col.g + toneShift * 1.1;
      b = col.b + toneShift * 0.9;

      height = 0.78 + Math.sin(u * Math.PI) * Math.sin(v * Math.PI) * 0.08 + (ripple - 0.5) * 0.11;
      rough = 0.08 + (ripple - 0.5) * 0.06;

    } else if (id === 'travertino_silver') {
      const waveY = v * 12.0 + this.noise.fbm(u * 2.5 + cellSeed, v * 2.5, 3) * 1.8;
      const strata = this.noise.fbm(u * 1.5 + cellSeed, waveY, 4);
      const poreNoise = this.noise.noise2D(u * 38 + cellSeed * 11, v * 14 + cellSeed * 7);
      const cavity = poreNoise < 0.24 ? (0.24 - poreNoise) / 0.24 : 0;

      const silverLight = { r: 218, g: 210, b: 198 };
      const taupeMid = { r: 174, g: 162, b: 146 };
      const darkPore = { r: 108, g: 98, b: 86 };

      let col = this.mix(silverLight, taupeMid, strata * 0.88);
      col = this.mix(col, darkPore, cavity * 0.85);
      r = col.r; g = col.g; b = col.b;
      height = 0.86 - cavity * 0.32 - strata * 0.05;
      rough = 0.32 + cavity * 0.55 + strata * 0.12;

    } else if (id === 'ceppo_terrazzo') {
      const fine = this.noise.noise2D(u * 45 + cellSeed, v * 45);
      const matrix = { r: 142 + (fine - 0.5) * 18, g: 140 + (fine - 0.5) * 18, b: 135 + (fine - 0.5) * 18 };
      let col = matrix;
      height = 0.85 + (fine - 0.5) * 0.03;
      rough = 0.38;

      const gridScale = 8.0;
      const gx = u * gridScale + cellSeed * 3.1;
      const gy = v * gridScale + cellSeed * 1.7;
      const ix = Math.floor(gx);
      const iy = Math.floor(gy);
      const fx = gx - ix;
      const fy = gy - iy;
      const h = ((ix * 73856093) ^ (iy * 19349663)) >>> 0;
      const cx = 0.22 + ((h & 0xff) / 255) * 0.56;
      const cy = 0.22 + (((h >> 8) & 0xff) / 255) * 0.56;
      const rad = 0.16 + (((h >> 16) & 0xff) / 255) * 0.26;
      const warp = this.noise.noise2D(gx * 2.2, gy * 2.2) * 0.12;
      const dist = Math.hypot(fx - cx, fy - cy) + warp;

      if (dist < rad) {
        const palette = [
          { r: 225, g: 220, b: 212 },
          { r: 88, g: 92, b: 96 },
          { r: 182, g: 174, b: 162 },
          { r: 54, g: 56, b: 60 }
        ];
        col = palette[h % palette.length];
        height = 0.89;
        rough = 0.18;
      }
      r = col.r; g = col.g; b = col.b;

    } else if (id === 'smoked_oak') {
      const along = u;
      const across = v;
      const knotU = 0.3 + (cellHash * 0.4);
      const knotV = 0.35 + ((cellSeed % 1) * 0.3);
      const dx = (along - knotU) * 2.2;
      const dy = (across - knotV) * 7.5;
      const dKnot = Math.hypot(dx, dy);
      const deflect = Math.exp(-dKnot * 3.2) * 0.38;

      const ring = Math.sin((across * 20 + deflect * 12 + this.noise.fbm(along * 2.5 + cellSeed, across * 9, 3) * 4.2) * Math.PI);
      const fiber = this.noise.noise2D(along * 60 + cellSeed, across * 140);
      const t = (ring * 0.5 + 0.5) * 0.58 + fiber * 0.24 + Math.exp(-dKnot * 5.0) * 0.42;

      const lightOak = { r: 158, g: 118, b: 82 };
      const smokedBark = { r: 78, g: 52, b: 32 };
      const col = this.mix(lightOak, smokedBark, t);
      const plankShift = (cellHash - 0.5) * 18;
      r = col.r + plankShift; g = col.g + plankShift; b = col.b + plankShift;
      height = 0.86 - t * 0.09 + (fiber - 0.5) * 0.04;
      rough = 0.34 + t * 0.22;

    } else if (id === 'basaltina_fluted') {
      const fluteCount = 12.0;
      const flutePhase = (u * fluteCount) * Math.PI * 2;
      const fluteWave = Math.cos(flutePhase) * 0.5 + 0.5;
      const micro = this.noise.fbm(u * 24 + cellSeed, v * 24, 3);
      const sparkle = this.noise.noise2D(u * 85, v * 85);

      const basaltDark = { r: 42, g: 45, b: 49 };
      const basaltCrest = { r: 76, g: 80, b: 86 };
      const col = this.mix(basaltDark, basaltCrest, fluteWave * 0.65 + micro * 0.35);
      r = col.r + (sparkle - 0.5) * 14;
      g = col.g + (sparkle - 0.5) * 14;
      b = col.b + (sparkle - 0.5) * 14;
      height = 0.62 + fluteWave * 0.32 + (micro - 0.5) * 0.04;
      rough = 0.52 - fluteWave * 0.14;
    }

    return { r, g, b, height, rough };
  }
}

/**
 * Builds the colour, roughness and bump (normal) maps for one surface, pixel by pixel.
 * @param {object} zoneConfig The surface: tileId, size ('600x1200'), pattern, groutWidth, groutColor.
 * @param {MaterialPixels} mat Shared tile maths.
 * @param {number} scale 1 for the full 768 px texture; smaller for a quick preview.
 * @returns {{ mapW: number, mapH: number, albedo: Uint8ClampedArray, rough: Uint8ClampedArray,
 *   normal: Uint8ClampedArray, atlasWidthM: number, atlasHeightM: number }}
 */
export function computePBRPixels(zoneConfig, mat, scale = 1) {
  const groutObj = GROUT_PALETTE.find(g => g.id === zoneConfig.groutColor) || GROUT_PALETTE[1];
  const groutRgb = mat.hexToRgb(groutObj.hex);

  const [wMm, hMm] = zoneConfig.size.split('x').map(Number);
  const aspect = wMm / hMm;

  const cols = zoneConfig.size === '100x100' ? 5 : 3;
  const rows = zoneConfig.pattern === 'brick' ? 4 : (zoneConfig.size === '100x100' ? 5 : 3);

  // Full size is 768 px wide; previews use a smaller scale.
  const mapW = Math.round(768 * scale);
  const mapH = Math.round(scale * Math.max(384, Math.min(768, Math.round(768 / Math.max(0.35, Math.min(2.5, aspect))))));

  const aData = new Uint8ClampedArray(mapW * mapH * 4);
  const rData = new Uint8ClampedArray(mapW * mapH * 4);

  const heightBuf = new Float32Array(mapW * mapH);
  const tiltXBuf = new Float32Array(mapW * mapH);
  const tiltYBuf = new Float32Array(mapW * mapH);

  const isHerringbone = zoneConfig.pattern === 'herringbone';
  const isZellige = zoneConfig.tileId === 'emerald_zellige';
  const lippageStrength = isZellige ? 0.16 : 0.035;

  const groutFracX = Math.min(0.14, (zoneConfig.groutWidth / wMm));
  const groutFracY = Math.min(0.14, (zoneConfig.groutWidth / hMm));

  for (let py = 0; py < mapH; py++) {
    const vNorm = py / mapH;
    for (let px = 0; px < mapW; px++) {
      const uNorm = px / mapW;
      const pIdx = py * mapW + px;
      const cIdx = pIdx * 4;

      let localU = 0, localV = 0;
      let edgeDistX = 1, edgeDistY = 1;
      let cellHash = 0.5, cellSeed = 1.0;
      let inGrout = false;

      if (isHerringbone) {
        const ratio = 4;
        const scale = 4.0;
        const u = (uNorm + vNorm) * scale;
        const v = (uNorm - vNorm + 1.0) * scale;
        const iu = Math.floor(u);
        const iv = Math.floor(v);
        const fu = u - iu;
        const fv = v - iv;
        const step = ((iu + iv) % ratio + ratio) % ratio;

        let plankId;
        if (fu + fv < 1.0) {
          plankId = ((iu - step) * 131 + iv * 17) & 0xff;
          localU = (step + fu) / ratio;
          localV = fv;
        } else {
          plankId = ((iu + 1 - step) * 131 + (iv + 1) * 17) & 0xff;
          localU = (step + (1 - fv)) / ratio;
          localV = 1 - fu;
        }
        cellHash = (plankId & 0xff) / 255;
        cellSeed = plankId * 0.73;
        const edge = Math.min(localV, 1 - localV, localU * ratio, (1 - localU) * ratio);
        inGrout = zoneConfig.groutWidth > 0 && edge < (zoneConfig.groutWidth / 100);
        edgeDistX = edge;
        edgeDistY = edge;
      } else {
        const rowFloat = vNorm * rows;
        const rIdx = Math.floor(rowFloat);
        localV = rowFloat - rIdx;

        let rowOffset = 0;
        if (zoneConfig.pattern === 'brick') rowOffset = (rIdx % 2) * 0.5;
        else if (zoneConfig.pattern === 'third') rowOffset = (rIdx % 3) / 3.0;

        const colFloat = ((uNorm * cols) + rowOffset * cols) % cols;
        const cIdxTile = Math.floor(colFloat);
        localU = colFloat - cIdxTile;

        const hBits = (((cIdxTile + 11) * 73856093) ^ ((rIdx + 7) * 19349663)) >>> 0;
        cellHash = (hBits & 0xff) / 255.0;
        cellSeed = ((hBits >> 8) & 0xff) * 0.19;

        edgeDistX = Math.min(localU, 1.0 - localU);
        edgeDistY = Math.min(localV, 1.0 - localV);

        const edgeWobble = isZellige ? (mat.noise.noise2D(uNorm * 28, vNorm * 28) - 0.5) * 0.012 : 0;
        if (zoneConfig.groutWidth > 0 && (edgeDistX + edgeWobble < groutFracX * 0.5 || edgeDistY + edgeWobble < groutFracY * 0.5)) {
          inGrout = true;
        }
      }

      if (inGrout) {
        const sand = (mat.noise.noise2D(px * 0.45, py * 0.45) - 0.5) * 20;
        aData[cIdx] = Math.max(0, Math.min(255, groutRgb.r + sand - 8));
        aData[cIdx + 1] = Math.max(0, Math.min(255, groutRgb.g + sand - 8));
        aData[cIdx + 2] = Math.max(0, Math.min(255, groutRgb.b + sand - 8));
        aData[cIdx + 3] = 255;

        heightBuf[pIdx] = 0.12 + (sand / 255) * 0.05;
        rData[cIdx] = rData[cIdx + 1] = rData[cIdx + 2] = 238;
        rData[cIdx + 3] = 255;
        tiltXBuf[pIdx] = 0;
        tiltYBuf[pIdx] = 0;
      } else {
        const matPx = mat.evaluateMaterialPixel(zoneConfig.tileId, localU, localV, cellHash, cellSeed);
        const clearX = Math.max(0.001, edgeDistX - groutFracX * 0.5);
        const clearY = Math.max(0.001, edgeDistY - groutFracY * 0.5);
        const bevelZone = isZellige ? 0.08 : 0.032;
        const bx = Math.min(1.0, clearX / bevelZone);
        const by = Math.min(1.0, clearY / bevelZone);
        const bevelFactor = Math.sin(Math.min(bx, by) * Math.PI * 0.5);

        const edgeShade = 0.90 + 0.10 * bevelFactor;
        aData[cIdx] = Math.max(0, Math.min(255, matPx.r * edgeShade));
        aData[cIdx + 1] = Math.max(0, Math.min(255, matPx.g * edgeShade));
        aData[cIdx + 2] = Math.max(0, Math.min(255, matPx.b * edgeShade));
        aData[cIdx + 3] = 255;

        heightBuf[pIdx] = 0.25 + (matPx.height - 0.25) * bevelFactor;

        const rByte = Math.max(8, Math.min(250, Math.round(matPx.rough * 255)));
        rData[cIdx] = rData[cIdx + 1] = rData[cIdx + 2] = rByte;
        rData[cIdx + 3] = 255;

        tiltXBuf[pIdx] = (cellHash - 0.5) * lippageStrength;
        tiltYBuf[pIdx] = (((cellSeed * 10) % 1) - 0.5) * lippageStrength;
      }
    }
  }

  const nData = new Uint8ClampedArray(mapW * mapH * 4);

  const hSample = (x, y) => {
    const wx = (x + mapW) % mapW;
    const wy = (y + mapH) % mapH;
    return heightBuf[wy * mapW + wx];
  };

  // Height steps are larger between bigger pixels, so previews scale the bump strength down.
  const sobelScale = 5.2 * scale;
  for (let y = 0; y < mapH; y++) {
    for (let x = 0; x < mapW; x++) {
      const pIdx = y * mapW + x;
      const tl = hSample(x - 1, y - 1);
      const t  = hSample(x,     y - 1);
      const tr = hSample(x + 1, y - 1);
      const l  = hSample(x - 1, y);
      const r  = hSample(x + 1, y);
      const bl = hSample(x - 1, y + 1);
      const b  = hSample(x,     y + 1);
      const br = hSample(x + 1, y + 1);

      const dX = ((tr + 2 * r + br) - (tl + 2 * l + bl));
      const dY = ((bl + 2 * b + br) - (tl + 2 * t + tr));

      let nx = -dX * sobelScale + tiltXBuf[pIdx];
      let ny = -dY * sobelScale + tiltYBuf[pIdx];
      let nz = 1.0;
      const invLen = 1.0 / Math.sqrt(nx * nx + ny * ny + nz * nz);
      nx *= invLen; ny *= invLen; nz *= invLen;

      const cIdx = pIdx * 4;
      nData[cIdx]     = Math.round((nx * 0.5 + 0.5) * 255);
      nData[cIdx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      nData[cIdx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      nData[cIdx + 3] = 255;
    }
  }

  const atlasWidthM = (wMm / 1000) * (isHerringbone ? 1.5 : cols);
  const atlasHeightM = (hMm / 1000) * (isHerringbone ? 1.5 : rows);

  return { mapW, mapH, albedo: aData, rough: rData, normal: nData, atlasWidthM, atlasHeightM };
}
