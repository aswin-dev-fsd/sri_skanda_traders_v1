// Sri Skanda 3D Visualizer: the room (three.js scene, surfaces, tiles, controls and site actions).
// Moved out of public/embed/visualizer.html on 2026-11-29 so Vite bundles three.js from npm
// (three@0.170.0) into the page's script instead of loading it from a CDN. Loaded by
// src/pages/embed/visualizer.astro. See docs/DECISIONS.md → 3D Visualizer page.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { GROUT_PALETTE, MaterialPixels, computePBRPixels } from './textures.js';

/* ============================================================================
 * 2. HERO PROCEDURAL MATERIALS (8), GROUT (6) & WALL PAINTS (6)
 * ============================================================================ */
const HERO_TILES = [
  {
    id: 'calacatta_viola',
    sku: 'TS-MBL-01',
    name: 'Calacatta Viola Breccia',
    subtitle: 'Purple marble with gold veins',
    sizes: ['600x1200', '1200x1200', '600x600', '300x600'],
    defaultSize: '600x1200',
    defaultFinish: 'polished',
    defaultBump: 1.15,
    defaultClearcoat: 95
  },
  {
    id: 'statuario_extra',
    sku: 'TS-MBL-02',
    name: 'Statuario Venato Extra',
    subtitle: 'White marble with grey veins',
    sizes: ['600x1200', '1200x1200', '600x600', '300x600'],
    defaultSize: '600x1200',
    defaultFinish: 'polished',
    defaultBump: 1.0,
    defaultClearcoat: 90
  },
  {
    id: 'nero_dorado',
    sku: 'TS-MBL-03',
    name: 'Nero Marquina Dorado',
    subtitle: 'Black marble with gold veins',
    sizes: ['600x1200', '1200x1200', '600x600', '300x600'],
    defaultSize: '600x1200',
    defaultFinish: 'polished',
    defaultBump: 1.15,
    defaultClearcoat: 95
  },
  {
    id: 'emerald_zellige',
    sku: 'TS-ZEL-04',
    name: 'Artisanal Emerald Zellige',
    subtitle: 'Handmade green glazed tile',
    sizes: ['100x100', '75x300', '300x600'],
    defaultSize: '100x100',
    defaultFinish: 'polished',
    defaultBump: 2.15,
    defaultClearcoat: 100
  },
  {
    id: 'travertino_silver',
    sku: 'TS-STN-05',
    name: 'Travertino Romano Silver',
    subtitle: 'Silver-grey natural stone',
    sizes: ['600x1200', '1200x1200', '600x600', '300x600', '75x300'],
    defaultSize: '600x1200',
    defaultFinish: 'honed',
    defaultBump: 1.65,
    defaultClearcoat: 20
  },
  {
    id: 'ceppo_terrazzo',
    sku: 'TS-TRZ-06',
    name: 'Ceppo di Gré Terrazzo',
    subtitle: 'Stone chips set in cement',
    sizes: ['600x600', '600x1200', '1200x1200', '300x600'],
    defaultSize: '600x600',
    defaultFinish: 'honed',
    defaultBump: 1.35,
    defaultClearcoat: 35
  },
  {
    id: 'smoked_oak',
    sku: 'TS-WOD-07',
    name: 'Nordic Smoked Oak Plank',
    subtitle: 'Wood-look plank',
    sizes: ['200x1200', '75x300', '300x600'],
    defaultSize: '200x1200',
    defaultFinish: 'honed',
    defaultBump: 1.5,
    defaultClearcoat: 25
  },
  {
    id: 'basaltina_fluted',
    sku: 'TS-FLT-08',
    name: 'Basaltina 3D Fluted Stone',
    subtitle: 'Stone with raised ribs',
    sizes: ['600x1200', '600x600', '300x600'],
    defaultSize: '600x1200',
    defaultFinish: 'relief',
    defaultBump: 2.45,
    defaultClearcoat: 10
  }
];

// Plain labels for what the code stores as ids, e.g. '600x1200' → '600 × 1200'.
const FINISH_LABELS = { polished: 'Glossy', honed: 'Satin', matte: 'Matt', relief: 'Textured' };
const PATTERN_LABELS = { grid: 'Straight', brick: 'Half offset', third: 'Third offset', herringbone: 'Herringbone' };
const sizeLabel = (size) => size.replace('x', ' × ');

const ALL_FORMATS = [
  '600x1200', '1200x1200', '600x600', '300x600',
  '200x1200', '100x100', '75x300'
];

const PLASTER_PALETTE = [
  { id: 'plaster_travertine', sku: 'MP-01', name: 'Chalk white', hex: '#ece7df' },
  { id: 'plaster_oat', sku: 'MP-02', name: 'Oat', hex: '#d7cbb8' },
  { id: 'plaster_sage', sku: 'MP-03', name: 'Sage green', hex: '#aeb8ad' },
  { id: 'plaster_greige', sku: 'MP-04', name: 'Greige', hex: '#948d84' },
  { id: 'plaster_clay', sku: 'MP-05', name: 'Clay', hex: '#b67d67' },
  { id: 'plaster_obsidian', sku: 'MP-06', name: 'Charcoal', hex: '#2b2e33' }
];

/* ============================================================================
 * 3. HIGH-RES PROCEDURAL PBR & SOBEL NORMAL SYNTHESIZER
 * ============================================================================ */
// Surface textures. The page draws a quarter-size preview straight away, and background workers
// build the full 768 px texture (the same maths, so the same result) and swap it in. Before this,
// all seven surfaces were built on the main thread before the room appeared (about 4 s on a fast
// laptop, longer on phones), and every tile change froze the page for a moment.
const PREVIEW_SCALE = 0.25;

class PhotorealPBRSynthesizer extends MaterialPixels {
  constructor() {
    super();
    this.pbrCache = new Map(); // full textures, by key
    this.previewCache = new Map(); // quarter-size stand-ins, until the full texture arrives
    this.thumbCache = new Map();
    this.pool = createTexturePool(
      (key) => Object.values(studioState.zones).some(z => z.mode === 'tile' && this.textureKey(z) === key),
      (zoneConfig) => computePBRPixels(zoneConfig, this, 1),
      (key, pixels, anisotropy) => this.useFullTexture(key, pixels, anisotropy)
    );
  }

  textureKey(z) {
    return `${z.tileId}_${z.size}_${z.pattern}_${z.groutWidth}_${z.groutColor}`;
  }

  getThumbnailDataURL(tileId) {
    if (this.thumbCache.has(tileId)) return this.thumbCache.get(tileId);
    const size = 108;
    const c = document.createElement('canvas');
    c.width = size; c.height = size;
    const ctx = c.getContext('2d', { willReadFrequently: true }); // read back as an image: keep it off the GPU
    const img = ctx.createImageData(size, size);
    const d = img.data;

    for (let py = 0; py < size; py++) {
      for (let px = 0; px < size; px++) {
        const p = this.evaluateMaterialPixel(tileId, px / size, py / size, 0.5, 1.7);
        const idx = (py * size + px) * 4;
        d[idx] = Math.max(0, Math.min(255, p.r));
        d[idx + 1] = Math.max(0, Math.min(255, p.g));
        d[idx + 2] = Math.max(0, Math.min(255, p.b));
        d[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    const url = c.toDataURL();
    this.thumbCache.set(tileId, url);
    return url;
  }

  // The full texture when it is ready; otherwise the preview now, with the full one on its way.
  getPBRMaps(zoneConfig, maxAnisotropy = 8) {
    const key = this.textureKey(zoneConfig);
    if (this.pbrCache.has(key)) return this.pbrCache.get(key);
    if (!this.pool) {
      const full = toTextureBundle(computePBRPixels(zoneConfig, this, 1), maxAnisotropy);
      this.pbrCache.set(key, full);
      return full;
    }
    let preview = this.previewCache.get(key);
    if (!preview) {
      preview = toTextureBundle(computePBRPixels(zoneConfig, this, PREVIEW_SCALE), maxAnisotropy);
      this.previewCache.set(key, preview);
    }
    const { tileId, size, pattern, groutWidth, groutColor } = zoneConfig;
    this.pool.request(key, { tileId, size, pattern, groutWidth, groutColor }, maxAnisotropy);
    return preview;
  }

  // A worker finished: keep the full texture and put it on every surface still using that look.
  useFullTexture(key, pixels, anisotropy) {
    this.pbrCache.set(key, toTextureBundle(pixels, anisotropy));
    this.previewCache.delete(key);
    let changed = false;
    Object.entries(studioState.zones).forEach(([zKey, z]) => {
      if (z.mode === 'tile' && this.textureKey(z) === key) {
        updateZoneMaterial(zKey);
        changed = true;
      }
    });
    if (changed) scheduleProbeBake();
  }
}

// Pixel buffers → three.js textures, with the same settings the original built them with.
function toTextureBundle(pixels, anisotropy) {
  const { mapW, mapH } = pixels;
  const toTexture = (data, colorSpace) => {
    const c = document.createElement('canvas');
    c.width = mapW; c.height = mapH;
    c.getContext('2d').putImageData(new ImageData(data, mapW, mapH), 0, 0);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = colorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = anisotropy;
    return tex;
  };
  return {
    albedoTex: toTexture(pixels.albedo, THREE.SRGBColorSpace),
    normalTex: toTexture(pixels.normal, THREE.LinearSRGBColorSpace),
    roughTex: toTexture(pixels.rough, THREE.LinearSRGBColorSpace),
    atlasWidthM: pixels.atlasWidthM,
    atlasHeightM: pixels.atlasHeightM
  };
}

/**
 * Background workers that build full-size surface textures, a few at a time. They start only
 * once the room has drawn its first frame (start()), so the preview room appears first, and use
 * at most half the device's cores so the page itself stays smooth.
 * Jobs for a look no surface uses any more (say, while dragging the gap slider) are skipped.
 * @param {(key: string) => boolean} isWanted Whether any surface still uses this look.
 * @param {(zoneConfig: object) => object} buildHere Fallback: build on the page if a worker fails.
 * @param {(key: string, pixels: object, anisotropy: number) => void} onDone Called with the result.
 * @returns {{ request: Function, start: Function } | null} Null where workers are not available.
 */
function createTexturePool(isWanted, buildHere, onDone) {
  if (typeof Worker === 'undefined') return null;
  const count = Math.max(1, Math.min(3, Math.floor((navigator.hardwareConcurrency || 2) / 2)));
  const idle = [];
  const queue = [];
  const known = new Set(); // keys waiting or being built
  let started = false;
  let buildOnPage = false; // workers failed to start: build here, one texture per task
  let draining = false;

  const next = () => {
    if (!started) return;
    if (buildOnPage) {
      if (draining || !queue.length) return;
      draining = true;
      setTimeout(() => {
        draining = false;
        const job = queue.shift();
        known.delete(job.key);
        if (isWanted(job.key)) onDone(job.key, buildHere(job.zoneConfig), job.anisotropy);
        next();
      }, 0);
      return;
    }
    while (idle.length && queue.length) {
      const job = queue.shift();
      if (!isWanted(job.key)) {
        known.delete(job.key);
        continue;
      }
      const worker = idle.pop();
      const finish = (pixels) => {
        idle.push(worker);
        onDone(job.key, pixels, job.anisotropy);
        next();
      };
      worker.onmessage = (e) => finish(e.data);
      worker.onerror = (e) => {
        e.preventDefault();
        finish(buildHere(job.zoneConfig));
      };
      worker.postMessage({ zoneConfig: job.zoneConfig });
    }
  };

  return {
    request(key, zoneConfig, anisotropy) {
      if (known.has(key)) return;
      known.add(key);
      queue.push({ key, zoneConfig, anisotropy });
      next();
    },
    start() {
      if (started) return;
      started = true;
      try {
        for (let i = 0; i < count; i++) {
          idle.push(new Worker(new URL('./texture-worker.js', import.meta.url), { type: 'module' }));
        }
      } catch {
        buildOnPage = true;
      }
      next();
    }
  };
}

const pbrSynth = new PhotorealPBRSynthesizer();

/* ============================================================================
 * 4. 7 SELECTABLE SURFACE ZONES ACROSS THE ENCLOSED 4-WALL 360° SANCTUARY
 * ============================================================================ */
function createInitialZones() {
  return {
    MAIN_FLOOR: {
      name: 'Main floor',
      type: 'floor',
      area: 21.8,
      mode: 'tile',
      tileId: 'travertino_silver',
      size: '600x1200',
      pattern: 'grid',
      rotation: 0,
      finish: 'honed',
      groutWidth: 2.0,
      groutColor: 'limestone',
      bumpScale: 1.35,
      clearcoat: 25,
      plasterId: 'plaster_travertine'
    },
    SHOWER_FLOOR: {
      name: 'Shower floor',
      type: 'floor',
      area: 3.9,
      mode: 'tile',
      tileId: 'ceppo_terrazzo',
      size: '600x600',
      pattern: 'grid',
      rotation: 0,
      finish: 'honed',
      groutWidth: 2.5,
      groutColor: 'silver',
      bumpScale: 1.45,
      clearcoat: 20,
      plasterId: 'plaster_travertine'
    },
    WALL_NORTH: {
      name: 'Shower and bath wall',
      type: 'wall',
      area: 16.8,
      mode: 'tile',
      tileId: 'emerald_zellige',
      size: '100x100',
      pattern: 'grid',
      rotation: 0,
      finish: 'polished',
      groutWidth: 2.0,
      groutColor: 'limestone',
      bumpScale: 2.2,
      clearcoat: 100,
      plasterId: 'plaster_obsidian'
    },
    WALL_WEST: {
      name: 'Basin wall',
      type: 'wall',
      area: 13.8,
      mode: 'tile',
      tileId: 'calacatta_viola',
      size: '600x1200',
      pattern: 'grid',
      rotation: 0,
      finish: 'polished',
      groutWidth: 1.5,
      groutColor: 'alabaster',
      bumpScale: 1.15,
      clearcoat: 95,
      plasterId: 'plaster_travertine'
    },
    WALL_EAST: {
      name: 'Window wall',
      type: 'wall',
      area: 11.2,
      mode: 'tile',
      tileId: 'travertino_silver',
      size: '600x1200',
      pattern: 'brick',
      rotation: 0,
      finish: 'honed',
      groutWidth: 2.0,
      groutColor: 'limestone',
      bumpScale: 1.5,
      clearcoat: 20,
      plasterId: 'plaster_oat'
    },
    WALL_SOUTH: {
      name: 'Door wall',
      type: 'wall',
      area: 14.5,
      mode: 'tile',
      tileId: 'statuario_extra',
      size: '600x1200',
      pattern: 'grid',
      rotation: 0,
      finish: 'polished',
      groutWidth: 1.5,
      groutColor: 'alabaster',
      bumpScale: 1.05,
      clearcoat: 90,
      plasterId: 'plaster_travertine'
    },
    NICHE_INSET: {
      name: 'Shower shelf',
      type: 'wall',
      area: 1.5,
      mode: 'tile',
      tileId: 'calacatta_viola',
      size: '600x1200',
      pattern: 'grid',
      rotation: 0,
      finish: 'polished',
      groutWidth: 1.0,
      groutColor: 'alabaster',
      bumpScale: 1.1,
      clearcoat: 95,
      plasterId: 'plaster_travertine'
    }
  };
}

const studioState = {
  selectedZone: 'WALL_NORTH',
  activeSpot: 'center',
  mood: 'golden',
  hardware: 'brass',
  renderPass: 'pbr',
  ultraQuality: true,
  fov: 62,
  targetFov: 62,
  exposure: 1.10,
  autoPan: false,
  zones: createInitialZones(),
  defaultZones: createInitialZones(),
  undoStack: [],
  redoStack: []
};

function saveUndoSnapshot() {
  const snap = JSON.stringify({
    zones: studioState.zones,
    hardware: studioState.hardware
  });
  if (studioState.undoStack.length && studioState.undoStack[studioState.undoStack.length - 1] === snap) return;
  studioState.undoStack.push(snap);
  if (studioState.undoStack.length > 30) studioState.undoStack.shift();
  studioState.redoStack = [];
  updateUndoUI();
}

function updateUndoUI() {
  document.getElementById('btn-undo').disabled = studioState.undoStack.length === 0;
  document.getElementById('btn-redo').disabled = studioState.redoStack.length === 0;
}

/* ============================================================================
 * 5. THREE.JS RENDERER & STRICTLY-INSIDE 360° PANORAMIC CAMERA CONTROLLER
 * ============================================================================ */
const canvas = document.getElementById('archviz-canvas');
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  preserveDrawingBuffer: true,
  powerPreference: 'high-performance'
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = studioState.exposure;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const maxAniso = Math.min(16, renderer.capabilities.getMaxAnisotropy());

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0b0d12);

// Strictly Inside 360° Camera at Eye-Level (y = 1.52m)
const EYE_HEIGHT = 1.52;
const camera = new THREE.PerspectiveCamera(studioState.fov, window.innerWidth / window.innerHeight, 0.05, 45);

// OrbitControls configured as an Inside-Out 360° Panoramic Head Pivot:
// By locking minDistance = maxDistance = 0.01m around the standing point and disabling pan/zoom,
// the camera NEVER moves outside the walls or clips through furniture!
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.065;
controls.enablePan = false;
controls.enableZoom = false; // Wheel controls optical lens FOV instead of camera dolly!
controls.rotateSpeed = -0.45; // Natural drag-to-look-around feel inside a 360° room
controls.minDistance = 0.01;
controls.maxDistance = 0.01;
controls.minPolarAngle = 0.14;               // Look up at ceiling coves
controls.maxPolarAngle = Math.PI - 0.14;     // Look down at floor tiles

// Internal Standing Positions (All strictly inside the 5.6m x 4.6m room)
const STANDING_SPOTS = {
  center: { name: 'the middle of the room', x: 0.0,  z: 0.0,   lookYaw: 0 },
  vanity: { name: 'the basin',          x: -1.15, z: -0.15, lookYaw: Math.PI / 2 },
  shower: { name: 'the shower',         x: -1.15, z: -1.15, lookYaw: 0 },
  tub:    { name: 'the bath',           x: 0.72,  z: -0.35, lookYaw: -Math.PI / 3 },
  door:   { name: 'the door',           x: 0.0,   z: 1.25,  lookYaw: Math.PI }
};

const spotAnim = {
  active: false,
  startTarget: new THREE.Vector3(),
  endTarget: new THREE.Vector3(),
  startOffset: new THREE.Vector3(),
  endOffset: new THREE.Vector3(),
  t: 0
};

// Set initial camera at Room Center (0, 1.52, 0) looking North (0, 1.52, -0.01)
function setInitialInsideView() {
  controls.target.set(0, EYE_HEIGHT, 0);
  camera.position.set(0, EYE_HEIGHT, 0.01);
  controls.update();
}
setInitialInsideView();

// Smoothly transition between internal standing spots or rotate yaw angle
function moveToStandingSpot(spotKey, customLookYaw = null) {
  const spot = STANDING_SPOTS[spotKey] || STANDING_SPOTS.center;
  studioState.activeSpot = spotKey;

  const curOffset = camera.position.clone().sub(controls.target);
  if (curOffset.lengthSq() < 1e-6) curOffset.set(0, 0, 0.01);

  let nextOffset = curOffset.clone();
  if (customLookYaw !== null) {
    nextOffset.set(Math.sin(customLookYaw) * 0.01, 0, Math.cos(customLookYaw) * 0.01);
  }

  spotAnim.startTarget.copy(controls.target);
  spotAnim.endTarget.set(spot.x, EYE_HEIGHT, spot.z);
  spotAnim.startOffset.copy(curOffset);
  spotAnim.endOffset.copy(nextOffset);
  spotAnim.t = 0;
  spotAnim.active = true;

  document.querySelectorAll('[data-spot]').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.spot === spotKey);
  });
  updateHotspotVisibility();
  showToast(`Standing at ${spot.name}. Drag to look around.`);
}

function rotateLookByAngle(deltaRad) {
  const offset = camera.position.clone().sub(controls.target);
  const spherical = new THREE.Spherical().setFromVector3(offset);
  spherical.theta += deltaRad;
  const nextOffset = new THREE.Vector3().setFromSpherical(spherical);

  spotAnim.startTarget.copy(controls.target);
  spotAnim.endTarget.copy(controls.target);
  spotAnim.startOffset.copy(offset);
  spotAnim.endOffset.copy(nextOffset);
  spotAnim.t = 0;
  spotAnim.active = true;
}

// Mouse Wheel Optical Lens Zoom (FOV 32° to 85°) — Never moves camera outside room!
canvas.addEventListener('wheel', e => {
  e.preventDefault();
  const delta = Math.sign(e.deltaY) * 2.8;
  studioState.targetFov = Math.max(32, Math.min(85, studioState.targetFov + delta));
  document.getElementById('slider-fov').value = Math.round(studioState.targetFov);
  updateFovLabels(studioState.targetFov);
}, { passive: false });

function updateFovLabels(fovVal) {
  const rounded = Math.round(fovVal);
  let desc = 'Normal';
  if (rounded <= 42) desc = 'Close up';
  else if (rounded >= 70) desc = 'Very wide';
  else if (rounded >= 58) desc = 'Wide';
  document.getElementById('lbl-fov').textContent = desc;
  document.getElementById('hud-fov-label').textContent = desc;
}

// Live 360° Compass Readout
function updateCompassHUD() {
  const lookDir = new THREE.Vector3();
  camera.getWorldDirection(lookDir);
  // North is -Z (0°), East is +X (90°), South is +Z (180°), West is -X (270°)
  let deg = Math.atan2(lookDir.x, -lookDir.z) * (180 / Math.PI);
  if (deg < 0) deg += 360;
  const rounded = Math.round(deg) % 360;

  const dirs = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
  const idx = Math.round(rounded / 45) % 8;
  document.getElementById('compass-readout').textContent = `Facing ${dirs[idx]}`;
}

// PMREM Environment + Live Room 512x512 CubeCamera Probe at Room Center
const pmremGen = new THREE.PMREMGenerator(renderer);
pmremGen.compileEquirectangularShader();
const fallbackEnv = pmremGen.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environment = fallbackEnv;
scene.environmentIntensity = 0.75;

const cubeRT = new THREE.WebGLCubeRenderTarget(512, {
  generateMipmaps: true,
  minFilter: THREE.LinearMipmapLinearFilter
});
const roomProbeCam = new THREE.CubeCamera(0.1, 20, cubeRT);
let bakedEnvRT = null;
let probeTimer = null;
let planarMirrorMesh = null;

// Post-Processing: RenderPass -> GTAOPass -> UnrealBloomPass -> OutputPass
const composer = new EffectComposer(renderer);
const renderPass = new RenderPass(scene, camera);
composer.addPass(renderPass);

let gtaoPass = null;
try {
  gtaoPass = new GTAOPass(scene, camera, window.innerWidth, window.innerHeight);
  gtaoPass.output = GTAOPass.OUTPUT.Default;
  gtaoPass.blendIntensity = 0.72;
  composer.addPass(gtaoPass);
} catch (e) {
  console.warn('GTAO fallback:', e);
}

const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight),
  0.22,
  0.45,
  0.88
);
composer.addPass(bloomPass);

const outputPass = new OutputPass();
composer.addPass(outputPass);

/* Sharp when still (2026-11-29): the room is drawn at full sharpness (up to 2× on dense
   screens) whenever the view is still, and at 1× only while it moves: dragging, zooming,
   turning, walking to a spot or Slow spin. It returns to full sharpness a quarter of a second
   after the view stops, so the picture people look at and save is always full sharpness, and
   moving around stays smooth on phones. Best quality effects are on either way. */
const FULL_RATIO = Math.min(window.devicePixelRatio, 2);
const MOVING_RATIO = Math.min(FULL_RATIO, 1);
const SETTLE_MS = 250;
let drawRatio = FULL_RATIO;
let lastMoveAt = -Infinity;
let lastView = null;

function setDrawRatio(ratio) {
  if (ratio === drawRatio) return;
  drawRatio = ratio;
  renderer.setPixelRatio(ratio);
  composer.setPixelRatio(ratio);
}

// Once per frame, after the camera has been updated. Measured as speed per second, so it
// behaves the same at any frame rate: turning faster than about 4° a second, walking faster
// than 1 cm a second, or zooming faster than 1° a second counts as moving. The last slow
// coasting after a drag counts as still, so full sharpness comes back promptly.
function updateDrawRatio(now) {
  if (MOVING_RATIO === FULL_RATIO) return;
  if (lastView) {
    const secs = Math.max(0.001, (now - lastView.time) / 1000);
    const turn = 2 * Math.acos(Math.min(1, Math.abs(camera.quaternion.dot(lastView.quat))));
    const moved =
      turn / secs > 0.07 ||
      camera.position.distanceTo(lastView.pos) / secs > 0.01 ||
      Math.abs(camera.fov - lastView.fov) / secs > 1;
    if (moved) lastMoveAt = now;
  } else {
    lastView = { pos: new THREE.Vector3(), quat: new THREE.Quaternion(), fov: 0, time: now };
  }
  lastView.pos.copy(camera.position);
  lastView.quat.copy(camera.quaternion);
  lastView.fov = camera.fov;
  lastView.time = now;
  setDrawRatio(now - lastMoveAt < SETTLE_MS ? MOVING_RATIO : FULL_RATIO);
}

/* ============================================================================
 * 6. MULTI-LIGHT 360° ARCHITECTURAL LIGHTING RIG
 * ============================================================================ */
const lightRig = new THREE.Group();
scene.add(lightRig);

const hemiLight = new THREE.HemisphereLight(0xfff5e8, 0x383e4c, 0.6);
lightRig.add(hemiLight);

// 1. Primary Directional Sun angling through East Wall Timber Louvers
const sunLight = new THREE.DirectionalLight(0xffdfb0, 4.2);
sunLight.position.set(8.8, 3.8, 0.4);
sunLight.target.position.set(-1.2, 0.3, -0.3);
sunLight.castShadow = true;
sunLight.shadow.mapSize.width = 2048;
sunLight.shadow.mapSize.height = 2048;
sunLight.shadow.camera.near = 0.5;
sunLight.shadow.camera.far = 20;
const sd = 4.8;
sunLight.shadow.camera.left = -sd;
sunLight.shadow.camera.right = sd;
sunLight.shadow.camera.top = sd;
sunLight.shadow.camera.bottom = -sd;
sunLight.shadow.bias = -0.0004;
sunLight.shadow.normalBias = 0.018;
lightRig.add(sunLight, sunLight.target);

// 2. 360° Ceiling Perimeter Grazing SpotLights washing all 4 walls
const grazingLights = [];
// North Wall grazing
[-1.5, 0.0, 1.5].forEach(gx => {
  const spot = new THREE.SpotLight(0xffd699, 3.0, 5.5, Math.PI * 0.38, 0.65, 1.4);
  spot.position.set(gx, 2.92, -2.05);
  spot.target.position.set(gx, 0.2, -2.28);
  spot.castShadow = true;
  spot.shadow.bias = -0.0005;
  lightRig.add(spot, spot.target);
  grazingLights.push(spot);
});

// West Vanity Wall grazing
const vanityGrazing = new THREE.SpotLight(0xffd8a3, 2.8, 5.2, Math.PI * 0.40, 0.65, 1.4);
vanityGrazing.position.set(-2.55, 2.92, -0.15);
vanityGrazing.target.position.set(-2.78, 0.3, -0.15);
lightRig.add(vanityGrazing, vanityGrazing.target);
grazingLights.push(vanityGrazing);

// South Entrance Wall grazing (illuminates the 4th wall door, towel ladder & display niche)
const southGrazing1 = new THREE.SpotLight(0xffd8a3, 2.6, 5.2, Math.PI * 0.42, 0.65, 1.4);
southGrazing1.position.set(-1.1, 2.92, 2.02);
southGrazing1.target.position.set(-1.1, 0.3, 2.28);
const southGrazing2 = new THREE.SpotLight(0xffd8a3, 2.6, 5.2, Math.PI * 0.42, 0.65, 1.4);
southGrazing2.position.set(1.1, 2.92, 2.02);
southGrazing2.target.position.set(1.1, 0.3, 2.28);
lightRig.add(southGrazing1, southGrazing1.target, southGrazing2, southGrazing2.target);
grazingLights.push(southGrazing1, southGrazing2);

// 3. Accent & Cove PointLights
const underVanityLight = new THREE.PointLight(0xffb454, 1.8, 3.2, 1.8);
underVanityLight.position.set(-2.35, 0.30, -0.15);
const nicheLight = new THREE.PointLight(0xffc270, 1.9, 2.4, 1.8);
nicheLight.position.set(-1.15, 1.54, -2.36);
const mirrorHaloLight = new THREE.PointLight(0xffcfa0, 1.5, 2.8, 1.6);
mirrorHaloLight.position.set(-2.65, 1.65, -0.15);
const southNicheLight = new THREE.PointLight(0xffbe6b, 1.6, 2.6, 1.8);
southNicheLight.position.set(-0.95, 1.55, 2.22);
const candleLight = new THREE.PointLight(0xff9d3b, 0.85, 1.8, 2.0);
candleLight.position.set(-2.42, 0.98, 0.45);
lightRig.add(underVanityLight, nicheLight, mirrorHaloLight, southNicheLight, candleLight);

/* ============================================================================
 * 7. ENCLOSED 4-WALL 360° SANCTUARY GEOMETRY (5.6m x 4.6m x 3.0m)
 * ============================================================================ */
const roomGroup = new THREE.Group();
scene.add(roomGroup);

const zoneMeshes = new Map();
const zoneTrueMaterials = new Map();
const hardwareMeshes = [];
const raycastTargets = [];
const hotspotMeshes = [];

const hardwareMaterials = {
  brass: new THREE.MeshPhysicalMaterial({
    color: 0xd8a95c,
    metalness: 0.94,
    roughness: 0.16,
    clearcoat: 0.3,
    envMapIntensity: 1.45
  }),
  black: new THREE.MeshPhysicalMaterial({
    color: 0x181a1e,
    metalness: 0.55,
    roughness: 0.32,
    clearcoat: 0.1,
    envMapIntensity: 1.0
  }),
  chrome: new THREE.MeshPhysicalMaterial({
    color: 0xf4f7fa,
    metalness: 1.0,
    roughness: 0.03,
    clearcoat: 0.5,
    envMapIntensity: 1.65
  })
};

function registerHardwareMesh(mesh) {
  mesh.material = hardwareMaterials[studioState.hardware];
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  hardwareMeshes.push(mesh);
  return mesh;
}

function applyMetricUVs(geometry, planeMode = 'auto') {
  geometry.computeVertexNormals();
  const pos = geometry.attributes.position;
  const norm = geometry.attributes.normal;
  const uvs = new Float32Array(pos.count * 2);

  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);

    const nx = Math.abs(norm.getX(i));
    const ny = Math.abs(norm.getY(i));
    const nz = Math.abs(norm.getZ(i));

    if (planeMode === 'floor' || (planeMode === 'auto' && ny > nx && ny > nz)) {
      uvs[i * 2] = vx + 2.8;
      uvs[i * 2 + 1] = vz + 2.3;
    } else if (planeMode === 'side' || (planeMode === 'auto' && nx > ny && nx > nz)) {
      uvs[i * 2] = vz + 2.3;
      uvs[i * 2 + 1] = vy;
    } else {
      uvs[i * 2] = vx + 2.8;
      uvs[i * 2 + 1] = vy;
    }
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  return geometry;
}

function buildWallWithCutouts(width, height, thickness, holes = []) {
  const shape = new THREE.Shape();
  shape.moveTo(-width / 2, 0);
  shape.lineTo(width / 2, 0);
  shape.lineTo(width / 2, height);
  shape.lineTo(-width / 2, height);
  shape.closePath();

  holes.forEach(h => {
    const path = new THREE.Path();
    path.moveTo(h.x - h.w / 2, h.y);
    path.lineTo(h.x + h.w / 2, h.y);
    path.lineTo(h.x + h.w / 2, h.y + h.h);
    path.lineTo(h.x - h.w / 2, h.y + h.h);
    path.closePath();
    shape.holes.push(path);
  });

  const geo = new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false });
  const pos = geo.attributes.position;
  const norm = geo.attributes.normal;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i) + width / 2;
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    if (Math.abs(norm.getZ(i)) > 0.5) {
      uv.setXY(i, vx, vy);
    } else {
      uv.setXY(i, vx + vz, vy);
    }
  }
  uv.needsUpdate = true;
  return geo;
}

function registerZoneSurface(mesh, zoneKey) {
  mesh.userData.zoneKey = zoneKey;
  mesh.receiveShadow = true;
  if (!zoneMeshes.has(zoneKey)) zoneMeshes.set(zoneKey, []);
  zoneMeshes.get(zoneKey).push(mesh);
  raycastTargets.push(mesh);
  return mesh;
}

function createWalnutMaterial() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(512, 512);
  const d = img.data;
  for (let y = 0; y < 512; y++) {
    for (let x = 0; x < 512; x++) {
      const p = pbrSynth.evaluateMaterialPixel('smoked_oak', x / 512, y / 512, 0.3, 2.1);
      const i = (y * 512 + x) * 4;
      d[i] = p.r * 0.72;
      d[i + 1] = p.g * 0.68;
      d[i + 2] = p.b * 0.64;
      d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshPhysicalMaterial({
    map: tex,
    roughness: 0.40,
    clearcoat: 0.20,
    clearcoatRoughness: 0.32
  });
}

function createTowelMaterial(hex = '#ede8df') {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = hex;
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = 'rgba(0,0,0,0.08)';
  for (let y = 0; y < 128; y += 4) ctx.fillRect(0, y, 128, 1.5);
  for (let x = 0; x < 128; x += 4) ctx.fillRect(x, 0, 1.5, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(10, 10);
  return new THREE.MeshPhysicalMaterial({
    map: tex,
    roughness: 0.88,
    sheen: 0.9,
    sheenRoughness: 0.5,
    sheenColor: new THREE.Color(0xffffff)
  });
}

function buildSpaSanctuaryRoom() {
  const W = 5.6, D = 4.6, H = 3.0;
  const walnutMat = createWalnutMaterial();
  const darkBronzeMat = new THREE.MeshStandardMaterial({ color: 0x1a1c20, roughness: 0.35, metalness: 0.6 });
  const matteStoneMat = new THREE.MeshPhysicalMaterial({
    color: 0xf5f4f0,
    roughness: 0.30,
    clearcoat: 0.14
  });
  const ceilingMat = new THREE.MeshStandardMaterial({ color: 0xf4f2ec, roughness: 0.86 });
  const glowStripMat = new THREE.MeshBasicMaterial({ color: 0xffe4b5 });

  // 1. MAIN_FLOOR & SHOWER_FLOOR ZONES (y = 0)
  const mainFloorGeo = new THREE.PlaneGeometry(W, D);
  mainFloorGeo.rotateX(-Math.PI / 2);
  applyMetricUVs(mainFloorGeo, 'floor');
  const mainFloorMesh = new THREE.Mesh(mainFloorGeo);
  registerZoneSurface(mainFloorMesh, 'MAIN_FLOOR');
  roomGroup.add(mainFloorMesh);

  // Dedicated Walk-In Wet-Room Shower Pan (Back-Left North-West quadrant, elevated 3mm)
  const showerPanW = 2.15, showerPanD = 1.65;
  const showerFloorGeo = new THREE.PlaneGeometry(showerPanW, showerPanD);
  showerFloorGeo.rotateX(-Math.PI / 2);
  applyMetricUVs(showerFloorGeo, 'floor');
  const showerFloorMesh = new THREE.Mesh(showerFloorGeo);
  showerFloorMesh.position.set(-W / 2 + showerPanW / 2, 0.003, -D / 2 + showerPanD / 2);
  registerZoneSurface(showerFloorMesh, 'SHOWER_FLOOR');
  roomGroup.add(showerFloorMesh);

  // Subtle Brushed Metal Threshold Strip separating Wet-Room Shower Pan & Main Floor
  const showerCurb = registerHardwareMesh(new THREE.Mesh(new THREE.BoxGeometry(showerPanW, 0.008, 0.018)));
  showerCurb.position.set(-W / 2 + showerPanW / 2, 0.004, -D / 2 + showerPanD);
  roomGroup.add(showerCurb);

  // 2. ARCHITECTURAL CEILING WITH 360° PERIMETER LED COVE & RECESSED DOWNLIGHTS
  const mainCeil = new THREE.Mesh(new THREE.BoxGeometry(W - 0.32, 0.08, D - 0.32), ceilingMat);
  mainCeil.position.set(0, H - 0.04, 0);
  mainCeil.receiveShadow = true;
  roomGroup.add(mainCeil);

  const outerCeil = new THREE.Mesh(new THREE.PlaneGeometry(W + 0.4, D + 0.4), ceilingMat);
  outerCeil.rotation.x = Math.PI / 2;
  outerCeil.position.y = H + 0.06;
  roomGroup.add(outerCeil);

  // 4-Wall Perimeter LED Cove Strips
  const coveN = new THREE.Mesh(new THREE.BoxGeometry(W - 0.2, 0.015, 0.04), glowStripMat);
  coveN.position.set(0, H - 0.01, -D / 2 + 0.08);
  const coveS = new THREE.Mesh(new THREE.BoxGeometry(W - 0.2, 0.015, 0.04), glowStripMat);
  coveS.position.set(0, H - 0.01, D / 2 - 0.08);
  const coveW = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.015, D - 0.2), glowStripMat);
  coveW.position.set(-W / 2 + 0.08, H - 0.01, 0);
  const coveE = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.015, D - 0.2), glowStripMat);
  coveE.position.set(W / 2 - 0.08, H - 0.01, 0);
  roomGroup.add(coveN, coveS, coveW, coveE);

  // 6 Recessed Architectural Downlight Rings in Ceiling
  [[-1.3, -0.9], [1.3, -0.9], [-1.3, 0.9], [1.3, 0.9], [0, -0.9], [0, 0.9]].forEach(([dx, dz]) => {
    const trim = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.01, 24), darkBronzeMat);
    trim.position.set(dx, H - 0.082, dz);
    const bulb = new THREE.Mesh(new THREE.CircleGeometry(0.04, 20), glowStripMat);
    bulb.rotation.x = Math.PI / 2;
    bulb.position.set(dx, H - 0.088, dz);
    roomGroup.add(trim, bulb);
  });

  // 3. NORTH WALL (`WALL_NORTH` - Back Feature Wall at z = -D/2) with Recessed Shower Niche
  const nicheHole = [{ x: -1.15, y: 1.18, w: 1.25, h: 0.44 }];
  const northWallGeo = buildWallWithCutouts(W, H, 0.24, nicheHole);
  const northWallMesh = new THREE.Mesh(northWallGeo);
  northWallMesh.position.set(0, 0, -D / 2 - 0.24);
  northWallMesh.castShadow = true;
  registerZoneSurface(northWallMesh, 'WALL_NORTH');
  roomGroup.add(northWallMesh);

  // Illuminated Recessed Shower Niche (`NICHE_INSET`)
  const nicheBackGeo = new THREE.PlaneGeometry(1.25, 0.44);
  applyMetricUVs(nicheBackGeo, 'front');
  const nicheBack = new THREE.Mesh(nicheBackGeo);
  nicheBack.position.set(-1.15, 1.18 + 0.22, -D / 2 - 0.20);
  registerZoneSurface(nicheBack, 'NICHE_INSET');
  roomGroup.add(nicheBack);

  const nicheShelf = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.022, 0.22), matteStoneMat);
  nicheShelf.position.set(-1.15, 1.19, -D / 2 - 0.11);
  const nicheLed = new THREE.Mesh(new THREE.BoxGeometry(1.20, 0.008, 0.03), glowStripMat);
  nicheLed.position.set(-1.15, 1.615, -D / 2 - 0.08);
  roomGroup.add(nicheShelf, nicheLed);

  // 4. WEST WALL (`WALL_WEST` - Left Fluted Vanity Wall at x = -W/2)
  const westWallGeo = buildWallWithCutouts(D, H, 0.24, []);
  const westWallMesh = new THREE.Mesh(westWallGeo);
  westWallMesh.rotation.y = Math.PI / 2;
  westWallMesh.position.set(-W / 2 - 0.24, 0, 0);
  westWallMesh.castShadow = true;
  registerZoneSurface(westWallMesh, 'WALL_WEST');
  roomGroup.add(westWallMesh);

  // 5. EAST WALL (`WALL_EAST` - Right Window Wall at x = +W/2)
  const winHoles = [{ x: 0.10, y: 0.34, w: 2.50, h: 2.30 }];
  const eastWallGeo = buildWallWithCutouts(D, H, 0.28, winHoles);
  const eastWallMesh = new THREE.Mesh(eastWallGeo);
  eastWallMesh.rotation.y = -Math.PI / 2;
  eastWallMesh.position.set(W / 2 + 0.28, 0, 0);
  eastWallMesh.castShadow = true;
  registerZoneSurface(eastWallMesh, 'WALL_EAST');
  roomGroup.add(eastWallMesh);

  // 6. SOUTH WALL (`WALL_SOUTH` - Enclosed 4th Front Entrance Wall at z = +D/2)
  const southWallGeo = buildWallWithCutouts(W, H, 0.24, []);
  const southWallMesh = new THREE.Mesh(southWallGeo);
  southWallMesh.rotation.y = Math.PI;
  southWallMesh.position.set(0, 0, D / 2 + 0.24);
  southWallMesh.castShadow = true;
  registerZoneSurface(southWallMesh, 'WALL_SOUTH');
  roomGroup.add(southWallMesh);

  // =========================================================================
  // BESPOKE SOUTH WALL ARCHITECTURAL FEATURES (Door, Display Niche, Towel Ladder)
  // =========================================================================
  // a) Floor-to-Ceiling Flush Walnut Pivot Entrance Door (South-East side, x = +1.15)
  const doorGroup = new THREE.Group();
  doorGroup.position.set(1.15, 0, D / 2 - 0.01);

  const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(1.12, 2.68, 0.06), darkBronzeMat);
  doorFrame.position.y = 1.34;
  doorGroup.add(doorFrame);

  const doorLeaf = new THREE.Mesh(new RoundedBoxGeometry(1.02, 2.62, 0.045, 3, 0.005), walnutMat);
  doorLeaf.position.set(0, 1.31, -0.008);
  doorLeaf.castShadow = true;
  doorLeaf.receiveShadow = true;
  doorGroup.add(doorLeaf);

  // Vertical shadow-groove lines on bespoke walnut door
  [-0.32, 0, 0.32].forEach(gx => {
    const groove = new THREE.Mesh(new THREE.BoxGeometry(0.006, 2.60, 0.048), darkBronzeMat);
    groove.position.set(gx, 1.31, -0.008);
    doorGroup.add(groove);
  });

  // Architectural Lever Handle & Rose Escutcheon
  const handleRose = registerHardwareMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.012, 24)));
  handleRose.rotation.x = Math.PI / 2;
  handleRose.position.set(-0.40, 1.02, -0.032);
  const handleNeck = registerHardwareMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.045, 16)));
  handleNeck.rotation.x = Math.PI / 2;
  handleNeck.position.set(-0.40, 1.02, -0.052);
  const handleLever = registerHardwareMesh(new THREE.Mesh(new RoundedBoxGeometry(0.13, 0.018, 0.014, 2, 0.004)));
  handleLever.position.set(-0.345, 1.02, -0.072);
  doorGroup.add(handleRose, handleNeck, handleLever);
  roomGroup.add(doorGroup);

  // b) Illuminated Architectural Linen & Art Display Shelving Unit (South Center-West, x = -0.75)
  const displayGroup = new THREE.Group();
  displayGroup.position.set(-0.75, 0.35, D / 2 - 0.14);

  const cabinetFrame = new THREE.Mesh(new RoundedBoxGeometry(0.92, 2.15, 0.26, 3, 0.008), walnutMat);
  cabinetFrame.position.y = 1.075;
  cabinetFrame.castShadow = true;
  displayGroup.add(cabinetFrame);

  const cabinetInner = new THREE.Mesh(new THREE.BoxGeometry(0.84, 2.05, 0.24), darkBronzeMat);
  cabinetInner.position.set(0, 1.075, -0.015);
  displayGroup.add(cabinetInner);

  const ledBackBar = new THREE.Mesh(new THREE.BoxGeometry(0.80, 0.012, 0.02), glowStripMat);
  ledBackBar.position.set(0, 2.06, -0.06);
  displayGroup.add(ledBackBar);

  const towelMatWhite = createTowelMaterial('#f3efe6');
  const towelMatSand = createTowelMaterial('#cbbba4');

  // 4 Lit Floating Shelves inside Display Unit with Rolled Towels & Sculptural Ceramics
  [0.45, 0.92, 1.38, 1.82].forEach((sy, idx) => {
    const shelf = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.022, 0.25), walnutMat);
    shelf.position.set(0, sy, -0.01);
    displayGroup.add(shelf);

    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.80, 0.006, 0.016), glowStripMat);
    strip.position.set(0, sy - 0.014, 0.06);
    displayGroup.add(strip);

    if (idx === 0 || idx === 1) {
      // Stacked spa towels
      const stack1 = new THREE.Mesh(new RoundedBoxGeometry(0.32, 0.07, 0.20, 3, 0.015), towelMatWhite);
      stack1.position.set(-0.18, sy + 0.045, -0.01);
      const stack2 = new THREE.Mesh(new RoundedBoxGeometry(0.30, 0.065, 0.19, 3, 0.015), towelMatSand);
      stack2.position.set(-0.18, sy + 0.11, -0.01);
      displayGroup.add(stack1, stack2);
    }
    if (idx === 1 || idx === 2) {
      // Minimalist ceramic vessel
      const vessel = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.22, 24), matteStoneMat);
      vessel.position.set(0.18, sy + 0.12, -0.01);
      vessel.castShadow = true;
      displayGroup.add(vessel);
    }
  });
  roomGroup.add(displayGroup);

  // c) Wall-Mounted Heated Towel Ladder Rail (South-West corner, x = -1.95)
  const warmerGroup = new THREE.Group();
  warmerGroup.position.set(-1.95, 1.38, D / 2 - 0.06);
  [-0.26, 0.26].forEach(wx => {
    const rail = registerHardwareMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 1.22, 16)));
    rail.position.x = wx;
    warmerGroup.add(rail);
  });
  for (let i = -3; i <= 3; i++) {
    const bar = registerHardwareMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.52, 16)));
    bar.rotation.z = Math.PI / 2;
    bar.position.y = i * 0.16;
    warmerGroup.add(bar);
  }
  const drapedTowel = new THREE.Mesh(new RoundedBoxGeometry(0.36, 0.64, 0.04, 4, 0.015), towelMatWhite);
  drapedTowel.position.set(0, -0.12, -0.015);
  drapedTowel.castShadow = true;
  warmerGroup.add(drapedTowel);
  roomGroup.add(warmerGroup);

  // =========================================================================
  // EAST WALL: TIMBER LOUVER WINDOW & EXTERIOR COURTYARD BACKDROP
  // =========================================================================
  const winGroup = new THREE.Group();
  winGroup.position.set(W / 2, 0.34, 0.10);

  const fTop = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.045, 2.50), darkBronzeMat);
  fTop.position.y = 2.30 - 0.022;
  const fBot = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.045, 2.50), darkBronzeMat);
  fBot.position.y = 0.022;
  winGroup.add(fTop, fBot);

  // 26 Horizontal Timber Louver Slats casting rhythmic sunbeams across the room
  const slatCount = 26;
  for (let i = 0; i < slatCount; i++) {
    const sy = 0.10 + (i / slatCount) * 2.12;
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.014, 2.44), walnutMat);
    slat.position.set(0.05, sy, 0);
    slat.rotation.z = 0.22;
    slat.castShadow = true;
    slat.receiveShadow = true;
    winGroup.add(slat);
  }
  roomGroup.add(winGroup);

  // Exterior Sky Dome outside window so looking East looks realistic
  const skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(28, 32, 16),
    new THREE.MeshBasicMaterial({ color: 0xffecd2, side: THREE.BackSide })
  );
  skyDome.name = 'SkyDome';
  roomGroup.add(skyDome);

  // =========================================================================
  // WEST WALL: FLOATING FLUTED WALNUT VANITY, PLANAR MIRROR & PENDANT
  // =========================================================================
  const vanityGroup = new THREE.Group();
  vanityGroup.position.set(-W / 2 + 0.30, 0.62, 0.25);

  const vWidth = 1.82, vHeight = 0.42, vDepth = 0.56;
  const carcass = new THREE.Mesh(new RoundedBoxGeometry(vDepth, vHeight, vWidth, 3, 0.015), walnutMat);
  carcass.castShadow = true;
  carcass.receiveShadow = true;
  vanityGroup.add(carcass);

  // 38 Individual Vertical Half-Round Fluted Walnut Ribs
  const ribCount = 38;
  const ribGeo = new THREE.CylinderGeometry(0.014, 0.014, vHeight - 0.03, 12);
  for (let i = 0; i < ribCount; i++) {
    const rz = -vWidth / 2 + 0.035 + (i / (ribCount - 1)) * (vWidth - 0.07);
    const rib = new THREE.Mesh(ribGeo, walnutMat);
    rib.position.set(vDepth / 2 + 0.004, 0, rz);
    rib.castShadow = true;
    rib.receiveShadow = true;
    vanityGroup.add(rib);
  }

  const counterSlab = new THREE.Mesh(new RoundedBoxGeometry(vDepth + 0.03, 0.07, vWidth + 0.03, 3, 0.008), matteStoneMat);
  counterSlab.position.set(0.01, vHeight / 2 + 0.035, 0);
  counterSlab.castShadow = true;
  counterSlab.receiveShadow = true;
  vanityGroup.add(counterSlab);

  const vesselBowl = new THREE.Mesh(new RoundedBoxGeometry(0.38, 0.12, 0.58, 5, 0.04), matteStoneMat);
  vesselBowl.position.set(0.02, vHeight / 2 + 0.12, -0.22);
  vesselBowl.castShadow = true;
  const vesselInner = new THREE.Mesh(
    new THREE.BoxGeometry(0.30, 0.02, 0.50),
    new THREE.MeshStandardMaterial({ color: 0xd8d5ce, roughness: 0.4 })
  );
  vesselInner.position.set(0.02, vHeight / 2 + 0.172, -0.22);
  const basinDrain = registerHardwareMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.025, 20)));
  basinDrain.position.set(0.02, vHeight / 2 + 0.175, -0.22);
  vanityGroup.add(vesselBowl, vesselInner, basinDrain);

  const wallSpout = registerHardwareMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.24, 20)));
  wallSpout.rotation.z = Math.PI / 2;
  wallSpout.position.set(-vDepth / 2 + 0.12, vHeight / 2 + 0.30, -0.22);
  const spoutTip = registerHardwareMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.012, 0.05, 20)));
  spoutTip.position.set(-vDepth / 2 + 0.23, vHeight / 2 + 0.28, -0.22);

  [-0.34, -0.10].forEach(mz => {
    const knob = registerHardwareMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.06, 24)));
    knob.rotation.z = Math.PI / 2;
    knob.position.set(-vDepth / 2 + 0.03, vHeight / 2 + 0.30, mz);
    vanityGroup.add(knob);
  });
  vanityGroup.add(wallSpout, spoutTip);

  const underLed = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.01, vWidth - 0.1), glowStripMat);
  underLed.position.set(0.12, -vHeight / 2 - 0.005, 0);
  vanityGroup.add(underLed);
  roomGroup.add(vanityGroup);

  // Real-Time Planar Mirror (`Reflector`) with Backlit Halo on West Wall
  const mirrorGroup = new THREE.Group();
  mirrorGroup.position.set(-W / 2 + 0.035, 1.68, 0.05);
  mirrorGroup.rotation.y = Math.PI / 2;

  const mirrorRadius = 0.58;
  const haloRing = new THREE.Mesh(new THREE.RingGeometry(mirrorRadius - 0.01, mirrorRadius + 0.035, 64), glowStripMat);
  haloRing.position.z = -0.012;
  mirrorGroup.add(haloRing);

  const mirrorFrame = registerHardwareMesh(new THREE.Mesh(new THREE.TorusGeometry(mirrorRadius, 0.012, 16, 64)));
  mirrorFrame.position.z = 0.005;
  mirrorGroup.add(mirrorFrame);

  const mirrorGeo = new THREE.CircleGeometry(mirrorRadius - 0.005, 64);
  planarMirrorMesh = new Reflector(mirrorGeo, {
    clipBias: 0.003,
    textureWidth: Math.floor(window.innerWidth * window.devicePixelRatio * 0.75),
    textureHeight: Math.floor(window.innerHeight * window.devicePixelRatio * 0.75),
    color: 0xdcdcdc
  });
  planarMirrorMesh.position.z = 0.004;
  mirrorGroup.add(planarMirrorMesh);
  roomGroup.add(mirrorGroup);

  // Architectural Drop Pendant Light beside Vanity Mirror
  const pendantRod = registerHardwareMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 1.18, 12)));
  pendantRod.position.set(-W / 2 + 0.34, H - 0.59, 0.85);
  const pendantGlobe = new THREE.Mesh(new THREE.SphereGeometry(0.075, 24, 24), glowStripMat);
  pendantGlobe.position.set(-W / 2 + 0.34, H - 1.22, 0.85);
  roomGroup.add(pendantRod, pendantGlobe);

  // =========================================================================
  // NORTH-WEST WALK-IN WET-ROOM SHOWER & NORTH-EAST SCULPTURAL BATHTUB
  // =========================================================================
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xf2fbf9,
    transparent: true,
    opacity: 0.24,
    roughness: 0.03,
    metalness: 0.05,
    reflectivity: 0.95,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02
  });
  const showerGlass = new THREE.Mesh(new THREE.BoxGeometry(1.62, 2.42, 0.016), glassMat);
  showerGlass.position.set(-W / 2 + showerPanW, 1.21, -D / 2 + 0.82);
  showerGlass.rotation.y = Math.PI / 2;
  roomGroup.add(showerGlass);

  const supportBar = registerHardwareMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, showerPanW, 16)));
  supportBar.rotation.z = Math.PI / 2;
  supportBar.position.set(-W / 2 + showerPanW / 2, 2.36, -D / 2 + 1.55);
  roomGroup.add(supportBar);

  const rainDropRod = registerHardwareMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.32, 16)));
  rainDropRod.position.set(-1.15, H - 0.16, -D / 2 + 0.58);
  const rainPlate = registerHardwareMesh(new THREE.Mesh(new RoundedBoxGeometry(0.38, 0.016, 0.38, 3, 0.005)));
  rainPlate.position.set(-1.15, H - 0.32, -D / 2 + 0.58);
  roomGroup.add(rainDropRod, rainPlate);

  const mixerPlate = registerHardwareMesh(new THREE.Mesh(new RoundedBoxGeometry(0.12, 0.24, 0.012, 2, 0.004)));
  mixerPlate.position.set(-0.35, 1.15, -D / 2 + 0.008);
  const wandRail = registerHardwareMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.75, 16)));
  wandRail.position.set(-0.58, 1.35, -D / 2 + 0.035);
  const wandHead = registerHardwareMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.014, 0.22, 16)));
  wandHead.position.set(-0.58, 1.42, -D / 2 + 0.065);
  roomGroup.add(mixerPlate, wandRail, wandHead);

  const linearDrain = registerHardwareMesh(new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.006, 0.065)));
  linearDrain.position.set(-1.15, 0.006, -D / 2 + 0.20);
  roomGroup.add(linearDrain);

  // Sculptural Freestanding Organic Bathtub (East Side near Louver Window)
  const tubGroup = new THREE.Group();
  tubGroup.position.set(1.52, 0, -0.58);
  tubGroup.rotation.y = -0.24;

  const tubPts = [];
  const segments = 32;
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const y = t * 0.58;
    const rOuter = 0.38 + Math.sin(t * Math.PI * 0.65) * 0.09;
    tubPts.push(new THREE.Vector2(rOuter, y));
  }
  for (let i = segments; i >= 0; i--) {
    const t = i / segments;
    const y = 0.06 + t * 0.52;
    const rInner = 0.34 + Math.sin(t * Math.PI * 0.65) * 0.085;
    tubPts.push(new THREE.Vector2(rInner, y));
  }
  tubPts.push(tubPts[0].clone());

  const tubGeo = new THREE.LatheGeometry(tubPts, 64);
  tubGeo.scale(1.0, 1.0, 1.88);
  tubGeo.computeVertexNormals();
  const tubMesh = new THREE.Mesh(tubGeo, matteStoneMat);
  tubMesh.castShadow = true;
  tubMesh.receiveShadow = true;
  tubGroup.add(tubMesh);

  const waterMat = new THREE.MeshPhysicalMaterial({
    color: 0xc2e9e4,
    transparent: true,
    opacity: 0.72,
    roughness: 0.04,
    metalness: 0.05,
    ior: 1.333,
    clearcoat: 1.0
  });
  const waterDisc = new THREE.Mesh(new THREE.CircleGeometry(0.41, 48), waterMat);
  waterDisc.rotation.x = -Math.PI / 2;
  waterDisc.scale.set(1.0, 1.86, 1.0);
  waterDisc.position.y = 0.44;
  tubGroup.add(waterDisc);

  const fillerStand = registerHardwareMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.88, 24)));
  fillerStand.position.set(0.54, 0.44, -0.35);
  const fillerArm = registerHardwareMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.24, 20)));
  fillerArm.rotation.z = Math.PI / 2;
  fillerArm.position.set(0.44, 0.86, -0.35);
  tubGroup.add(fillerStand, fillerArm);
  roomGroup.add(tubGroup);

  // =========================================================================
  // STYLING PROPS & MATTERPORT-STYLE 360° FLOOR WAYPOINT RINGS
  // =========================================================================
  const amberGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x6e320c,
    roughness: 0.08,
    metalness: 0.05,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.90
  });
  const labelMat = new THREE.MeshStandardMaterial({ color: 0xf4efe6, roughness: 0.7 });

  function createApothecaryBottle(scale = 1.0) {
    const bGroup = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.032 * scale, 0.032 * scale, 0.13 * scale, 24), amberGlassMat);
    body.position.y = 0.065 * scale;
    body.castShadow = true;
    const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.032 * scale, 20, 12), amberGlassMat);
    shoulder.position.y = 0.13 * scale;
    shoulder.scale.y = 0.45;
    const label = new THREE.Mesh(new THREE.CylinderGeometry(0.0326 * scale, 0.0326 * scale, 0.065 * scale, 24, 1, true), labelMat);
    label.position.y = 0.065 * scale;
    const pumpNeck = registerHardwareMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.009 * scale, 0.011 * scale, 0.035 * scale, 16)));
    pumpNeck.position.y = 0.155 * scale;
    bGroup.add(body, shoulder, label, pumpNeck);
    return bGroup;
  }

  const nb1 = createApothecaryBottle(1.0);
  nb1.position.set(-1.32, 1.20, -D / 2 - 0.10);
  const nb2 = createApothecaryBottle(0.92);
  nb2.position.set(-1.20, 1.20, -D / 2 - 0.11);
  const vb1 = createApothecaryBottle(0.95);
  vb1.position.set(-W / 2 + 0.28, 0.90, 0.55);
  const vb2 = createApothecaryBottle(0.85);
  vb2.position.set(-W / 2 + 0.36, 0.90, 0.63);
  roomGroup.add(nb1, nb2, vb1, vb2);

  // Glowing Scented Candle on Vanity Counter
  const candleJar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.042, 0.04, 0.09, 24),
    new THREE.MeshPhysicalMaterial({ color: 0x2a2420, transparent: true, opacity: 0.78, roughness: 0.15 })
  );
  candleJar.position.set(-W / 2 + 0.32, 0.945, 0.78);
  const candleFlame = new THREE.Mesh(
    new THREE.SphereGeometry(0.012, 12, 12),
    new THREE.MeshBasicMaterial({ color: 0xffb84d })
  );
  candleFlame.scale.set(0.6, 1.6, 0.6);
  candleFlame.position.set(-W / 2 + 0.32, 0.98, 0.78);
  roomGroup.add(candleJar, candleFlame);

  // Teak Stool beside Freestanding Tub with Rolled Waffle Towels
  const stoolGroup = new THREE.Group();
  stoolGroup.position.set(1.92, 0, 0.68);
  const stoolTop = new THREE.Mesh(new RoundedBoxGeometry(0.46, 0.035, 0.34, 3, 0.008), walnutMat);
  stoolTop.position.y = 0.44;
  stoolTop.castShadow = true;
  stoolGroup.add(stoolTop);
  [[-0.18, -0.12], [0.18, -0.12], [-0.18, 0.12], [0.18, 0.12]].forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.014, 0.44, 12), walnutMat);
    leg.position.set(lx, 0.22, lz);
    leg.castShadow = true;
    stoolGroup.add(leg);
  });

  const roll1 = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.28, 24), towelMatWhite);
  roll1.rotation.x = Math.PI / 2;
  roll1.position.set(-0.07, 0.52, 0);
  roll1.castShadow = true;
  const roll2 = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.28, 24), towelMatSand);
  roll2.rotation.x = Math.PI / 2;
  roll2.position.set(0.07, 0.515, 0);
  roll2.castShadow = true;
  stoolGroup.add(roll1, roll2);
  roomGroup.add(stoolGroup);

  // Sculptural Ceramic Floor Vessel with Organic Botanical Branches
  const plantGroup = new THREE.Group();
  plantGroup.position.set(2.05, 0, -1.65);
  const vase = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.12, 0.44, 28), matteStoneMat);
  vase.position.y = 0.22;
  vase.castShadow = true;
  plantGroup.add(vase);

  const leafMat = new THREE.MeshPhysicalMaterial({
    color: 0x354f39,
    roughness: 0.38,
    clearcoat: 0.25,
    side: THREE.DoubleSide
  });
  for (let i = 0; i < 12; i++) {
    const ang = (i / 12) * Math.PI * 2;
    const branch = new THREE.Group();
    branch.position.y = 0.42;
    branch.rotation.y = ang;
    branch.rotation.z = 0.28 + (i % 3) * 0.16;

    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.009, 0.42, 8), leafMat);
    stem.position.y = 0.21;
    branch.add(stem);

    const leafGeo = new THREE.PlaneGeometry(0.16, 0.28, 4, 8);
    const lPos = leafGeo.attributes.position;
    for (let k = 0; k < lPos.count; k++) {
      const ly = (lPos.getY(k) / 0.28) + 0.5;
      lPos.setX(k, lPos.getX(k) * Math.sin(ly * Math.PI));
      lPos.setZ(k, -ly * ly * 0.07);
    }
    leafGeo.computeVertexNormals();
    const leaf = new THREE.Mesh(leafGeo, leafMat);
    leaf.position.y = 0.46;
    leaf.castShadow = true;
    branch.add(leaf);
    plantGroup.add(branch);
  }
  roomGroup.add(plantGroup);

  // Matterport-Style 3D Floor Standing Hotspot Rings (Click on Floor to Step Between Internal Spots)
  Object.entries(STANDING_SPOTS).forEach(([spotKey, spot]) => {
    const hsGroup = new THREE.Group();
    hsGroup.position.set(spot.x, 0.008, spot.z);

    const outerRing = new THREE.Mesh(
      new THREE.RingGeometry(0.15, 0.195, 36),
      new THREE.MeshBasicMaterial({
        color: 0xd8a960,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.78
      })
    );
    outerRing.rotation.x = -Math.PI / 2;

    const innerDisc = new THREE.Mesh(
      new THREE.CircleGeometry(0.14, 32),
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.20
      })
    );
    innerDisc.rotation.x = -Math.PI / 2;
    innerDisc.userData.spotKey = spotKey;

    hsGroup.add(outerRing, innerDisc);
    hsGroup.userData.spotKey = spotKey;
    roomGroup.add(hsGroup);
    hotspotMeshes.push(innerDisc);
  });
  updateHotspotVisibility();
}

function updateHotspotVisibility() {
  hotspotMeshes.forEach(disc => {
    const isCurrent = disc.userData.spotKey === studioState.activeSpot;
    disc.parent.visible = !isCurrent;
  });
}

/* ============================================================================
 * 8. ZONE MATERIAL APPLICATION & DIAGNOSTIC RENDER PASSES
 * ============================================================================ */
function updateZoneMaterial(zoneKey) {
  const zCfg = studioState.zones[zoneKey];
  if (!zCfg) return;

  let pbrMat;
  if (zCfg.mode === 'paint') {
    const pl = PLASTER_PALETTE.find(p => p.id === zCfg.plasterId) || PLASTER_PALETTE[0];
    pbrMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(pl.hex),
      roughness: 0.78,
      metalness: 0.0,
      clearcoat: 0.04
    });
  } else {
    const maps = pbrSynth.getPBRMaps(zCfg, maxAniso);
    const rotRad = (zCfg.rotation * Math.PI) / 180;

    const albedo = maps.albedoTex.clone();
    const normal = maps.normalTex.clone();
    const rough = maps.roughTex.clone();
    albedo.needsUpdate = true;
    normal.needsUpdate = true;
    rough.needsUpdate = true;

    const repX = 1.0 / maps.atlasWidthM;
    const repY = 1.0 / maps.atlasHeightM;

    [albedo, normal, rough].forEach(tex => {
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.center.set(0.5, 0.5);
      tex.rotation = rotRad;
      tex.repeat.set(repX, repY);
    });

    let baseRough = 0.12;
    let ccRough = 0.05;
    let envInt = 1.35;

    if (zCfg.finish === 'polished') {
      baseRough = 0.07;
      ccRough = 0.03;
      envInt = 1.50;
    } else if (zCfg.finish === 'honed') {
      baseRough = 0.34;
      ccRough = 0.22;
      envInt = 0.90;
    } else if (zCfg.finish === 'matte') {
      baseRough = 0.54;
      ccRough = 0.38;
      envInt = 0.65;
    } else if (zCfg.finish === 'relief') {
      baseRough = 0.68;
      ccRough = 0.45;
      envInt = 0.55;
    }

    const nScale = 0.55 * zCfg.bumpScale;
    pbrMat = new THREE.MeshPhysicalMaterial({
      map: albedo,
      normalMap: normal,
      normalScale: new THREE.Vector2(nScale, nScale),
      roughnessMap: rough,
      roughness: baseRough,
      metalness: 0.02,
      clearcoat: zCfg.clearcoat / 100,
      clearcoatRoughness: ccRough,
      envMapIntensity: envInt
    });
  }

  zoneTrueMaterials.set(zoneKey, pbrMat);
  applyCurrentRenderPassToZone(zoneKey);
}

function applyCurrentRenderPassToZone(zoneKey) {
  const meshes = zoneMeshes.get(zoneKey) || [];
  const trueMat = zoneTrueMaterials.get(zoneKey);
  if (!trueMat) return;

  let activeMat = trueMat;
  if (studioState.renderPass === 'normal' && trueMat.normalMap) {
    activeMat = new THREE.MeshBasicMaterial({ map: trueMat.normalMap });
  } else if (studioState.renderPass === 'roughness' && trueMat.roughnessMap) {
    activeMat = new THREE.MeshBasicMaterial({ map: trueMat.roughnessMap });
  } else if (studioState.renderPass === 'clay') {
    activeMat = new THREE.MeshPhysicalMaterial({
      color: 0xdcd9d0,
      normalMap: trueMat.normalMap || null,
      normalScale: trueMat.normalScale ? trueMat.normalScale.clone() : new THREE.Vector2(1, 1),
      roughness: 0.48,
      clearcoat: 0.1
    });
  }

  meshes.forEach(m => { m.material = activeMat; });
}

function applyAllZones() {
  Object.keys(studioState.zones).forEach(zKey => updateZoneMaterial(zKey));
  scheduleProbeBake();
}

// Live 512x512 CubeCamera Reflection Probe Baker from Room Center
function scheduleProbeBake() {
  if (probeTimer) clearTimeout(probeTimer);
  probeTimer = setTimeout(() => {
    if (!studioState.ultraQuality) {
      scene.environment = fallbackEnv;
      return;
    }
    try {
      if (planarMirrorMesh) planarMirrorMesh.visible = false;
      hotspotMeshes.forEach(h => { h.parent.visible = false; });
      roomProbeCam.position.set(0, EYE_HEIGHT, 0);
      roomProbeCam.update(renderer, scene);
      if (planarMirrorMesh) planarMirrorMesh.visible = true;
      updateHotspotVisibility();

      const nextEnv = pmremGen.fromCubemap(cubeRT.texture);
      if (bakedEnvRT) bakedEnvRT.dispose();
      bakedEnvRT = nextEnv;
      scene.environment = bakedEnvRT.texture;
    } catch (e) {
      scene.environment = fallbackEnv;
    }
  }, 110);
}

/* ============================================================================
 * 9. LIGHTING PRESETS & RAYCAST INTERACTION (ZONES + FLOOR HOTSPOTS)
 * ============================================================================ */
function applyLightingMood(mood) {
  studioState.mood = mood;
  const sky = roomGroup.getObjectByName('SkyDome');

  if (mood === 'golden') {
    sunLight.color.setHex(0xffd89b);
    sunLight.intensity = 4.5;
    sunLight.position.set(8.8, 3.5, 0.6);
    hemiLight.color.setHex(0xfff2df);
    hemiLight.intensity = 0.60;
    if (sky) sky.material.color.setHex(0xffdfc2);
    grazingLights.forEach(s => { s.color.setHex(0xffcf8c); s.intensity = 3.0; });
    underVanityLight.intensity = 1.8;
    nicheLight.intensity = 1.9;
    southNicheLight.intensity = 1.7;
    mirrorHaloLight.intensity = 1.5;
    bloomPass.strength = 0.22;

  } else if (mood === 'daylight') {
    sunLight.color.setHex(0xffffff);
    sunLight.intensity = 3.8;
    sunLight.position.set(8.0, 5.4, 0.3);
    hemiLight.color.setHex(0xf4f9ff);
    hemiLight.intensity = 0.98;
    if (sky) sky.material.color.setHex(0xd8ecff);
    grazingLights.forEach(s => { s.color.setHex(0xfff4e4); s.intensity = 2.1; });
    underVanityLight.intensity = 1.0;
    nicheLight.intensity = 1.2;
    southNicheLight.intensity = 1.1;
    mirrorHaloLight.intensity = 1.0;
    bloomPass.strength = 0.15;

  } else if (mood === 'midnight') {
    sunLight.intensity = 0.08;
    sunLight.color.setHex(0x4b6cb7);
    hemiLight.color.setHex(0x1f293d);
    hemiLight.intensity = 0.26;
    if (sky) sky.material.color.setHex(0x090d18);
    grazingLights.forEach(s => { s.color.setHex(0xffbe6b); s.intensity = 4.0; });
    underVanityLight.intensity = 2.5;
    nicheLight.intensity = 2.8;
    southNicheLight.intensity = 2.4;
    mirrorHaloLight.intensity = 2.2;
    bloomPass.strength = 0.34;
  }

  scheduleProbeBake();
}

const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
let downPt = { x: 0, y: 0 };

canvas.addEventListener('pointerdown', e => {
  downPt = { x: e.clientX, y: e.clientY };
  if (studioState.autoPan) {
    studioState.autoPan = false;
    document.getElementById('btn-autopan').classList.remove('active');
  }
});

canvas.addEventListener('pointerup', e => {
  if (Math.hypot(e.clientX - downPt.x, e.clientY - downPt.y) > 6) return;
  const rect = canvas.getBoundingClientRect();
  pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

  raycaster.setFromCamera(pointer, camera);

  // 1. Check if user clicked an internal 3D floor standing hotspot ring first
  const spotHits = raycaster.intersectObjects(hotspotMeshes, false);
  if (spotHits.length > 0 && spotHits[0].object.userData.spotKey) {
    moveToStandingSpot(spotHits[0].object.userData.spotKey);
    return;
  }

  // 2. Otherwise check if user clicked one of the 7 architectural tileable zones
  const hits = raycaster.intersectObjects(raycastTargets, false);
  if (hits.length > 0 && hits[0].object.userData.zoneKey) {
    selectZone(hits[0].object.userData.zoneKey);
  }
});

function showToast(msg) {
  const pill = document.getElementById('toast-pill');
  document.getElementById('toast-text').textContent = msg;
  pill.classList.add('visible');
  clearTimeout(pill._timer);
  pill._timer = setTimeout(() => pill.classList.remove('visible'), 2200);
}

function pulseZoneHighlight(zoneKey) {
  const meshes = zoneMeshes.get(zoneKey) || [];
  meshes.forEach(m => {
    if (m.material && m.material.emissive) {
      m.material.emissive.setHex(0xd8a960);
      m.material.emissiveIntensity = 0.24;
      setTimeout(() => {
        if (m.material && m.material.emissive) m.material.emissiveIntensity = 0;
      }, 320);
    }
  });
}

function selectZone(zoneKey) {
  studioState.selectedZone = zoneKey;
  const z = studioState.zones[zoneKey];
  showToast(`Now changing: ${z.name}`);
  pulseZoneHighlight(zoneKey);
  syncStudioUI();
}

/* ============================================================================
 * 10. UI SYNCHRONIZATION & EVENT HANDLERS
 * ============================================================================ */
// Every change redraws the panels, then tells the website page which tile is in view.
function syncStudioUI() {
  renderStudioUI();
  reportLook();
}

function renderStudioUI() {
  const activeKey = studioState.selectedZone;
  const activeZ = studioState.zones[activeKey];
  document.getElementById('active-zone-badge').textContent = activeZ.name;

  // 1. Left Dock 7 Zone List
  const zList = document.getElementById('zone-list');
  zList.innerHTML = '';
  Object.entries(studioState.zones).forEach(([zKey, zCfg]) => {
    const row = document.createElement('div');
    row.className = `zone-row ${zKey === activeKey ? 'active' : ''}`;

    let thumbStyle = '';
    let desc = '';
    if (zCfg.mode === 'paint') {
      const pl = PLASTER_PALETTE.find(p => p.id === zCfg.plasterId) || PLASTER_PALETTE[0];
      thumbStyle = `background-color:${pl.hex};`;
      desc = `Paint · ${pl.name}`;
    } else {
      const t = HERO_TILES.find(x => x.id === zCfg.tileId) || HERO_TILES[0];
      const url = pbrSynth.getThumbnailDataURL(t.id);
      thumbStyle = `background-image:url('${url}');`;
      desc = `${t.name} · ${sizeLabel(zCfg.size)} mm`;
    }

    row.innerHTML = `
      <div class="zone-left">
        <div class="zone-thumb" style="${thumbStyle}"></div>
        <div>
          <div class="zone-title">${zCfg.name}</div>
          <div class="zone-desc">${desc}</div>
        </div>
      </div>
      <span style="font-size:9.5px; color:var(--text-muted); white-space:nowrap; flex-shrink:0;">${zCfg.area} m²</span>
    `;
    row.addEventListener('click', () => selectZone(zKey));
    zList.appendChild(row);
  });

  // 2. Left Dock 8 Hero Tile Swatches
  const sGrid = document.getElementById('swatch-grid');
  sGrid.innerHTML = '';
  HERO_TILES.forEach(tile => {
    const card = document.createElement('div');
    card.className = `swatch-card ${(activeZ.mode === 'tile' && activeZ.tileId === tile.id) ? 'active' : ''}`;
    const url = pbrSynth.getThumbnailDataURL(tile.id);

    card.innerHTML = `
      <div class="swatch-preview" style="background-image:url('${url}');">
        <span class="sku-pill">${tile.sku}</span>
        <span class="finish-pill">${FINISH_LABELS[tile.defaultFinish]}</span>
      </div>
      <div class="swatch-info">
        <div class="swatch-name">${tile.name}</div>
        <div class="swatch-sub">${tile.subtitle}</div>
      </div>
    `;
    card.addEventListener('click', () => {
      saveUndoSnapshot();
      activeZ.mode = 'tile';
      activeZ.tileId = tile.id;
      if (!tile.sizes.includes(activeZ.size)) activeZ.size = tile.defaultSize;
      activeZ.finish = tile.defaultFinish;
      activeZ.bumpScale = tile.defaultBump;
      activeZ.clearcoat = tile.defaultClearcoat;
      updateZoneMaterial(activeKey);
      scheduleProbeBake();
      showToast(`${tile.name} on the ${activeZ.name.toLowerCase()}`);
      syncStudioUI();
    });
    sGrid.appendChild(card);
  });

  // 3. Right Dock Wall Mode vs Tile Mode
  const wallModeWrap = document.getElementById('wall-mode-wrap');
  const plasterWrap = document.getElementById('plaster-wrap');
  const tileCtrlWrap = document.getElementById('tile-controls-wrap');

  if (activeZ.type === 'wall') {
    wallModeWrap.style.display = 'block';
    document.getElementById('tab-mode-tile').classList.toggle('active', activeZ.mode === 'tile');
    document.getElementById('tab-mode-paint').classList.toggle('active', activeZ.mode === 'paint');
  } else {
    wallModeWrap.style.display = 'none';
    activeZ.mode = 'tile';
  }

  if (activeZ.mode === 'paint') {
    plasterWrap.style.display = 'flex';
    tileCtrlWrap.style.display = 'none';

    const pDots = document.getElementById('plaster-dots');
    pDots.innerHTML = '';
    PLASTER_PALETTE.forEach(p => {
      const dot = document.createElement('div');
      dot.className = `color-dot ${activeZ.plasterId === p.id ? 'active' : ''}`;
      dot.style.backgroundColor = p.hex;
      dot.title = p.name;
      dot.addEventListener('click', () => {
        saveUndoSnapshot();
        activeZ.plasterId = p.id;
        updateZoneMaterial(activeKey);
        scheduleProbeBake();
        syncStudioUI();
      });
      pDots.appendChild(dot);
    });
    return;
  }

  plasterWrap.style.display = 'none';
  tileCtrlWrap.style.display = 'flex';

  const curTile = HERO_TILES.find(t => t.id === activeZ.tileId) || HERO_TILES[0];

  // Format Sizes
  document.getElementById('lbl-size').textContent = `${sizeLabel(activeZ.size)} mm`;
  const sizeGrid = document.getElementById('size-grid');
  sizeGrid.innerHTML = '';
  ALL_FORMATS.forEach(sz => {
    const btn = document.createElement('button');
    const allowed = curTile.sizes.includes(sz);
    btn.className = `opt-pill ${activeZ.size === sz ? 'active' : ''}`;
    btn.disabled = !allowed;
    btn.textContent = sizeLabel(sz);
    btn.addEventListener('click', () => {
      saveUndoSnapshot();
      activeZ.size = sz;
      updateZoneMaterial(activeKey);
      syncStudioUI();
    });
    sizeGrid.appendChild(btn);
  });

  // Bond Pattern
  document.getElementById('lbl-pattern').textContent = PATTERN_LABELS[activeZ.pattern];
  document.querySelectorAll('#pattern-grid .opt-pill').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.pattern === activeZ.pattern);
  });

  // Rotation & Finish
  document.querySelectorAll('#rot-grid .opt-pill').forEach(btn => {
    btn.classList.toggle('active', Number(btn.dataset.rot) === activeZ.rotation);
  });
  document.querySelectorAll('#finish-grid .opt-pill').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.finish === activeZ.finish);
  });

  // Grout Width & Pigment
  document.getElementById('slider-grout').value = activeZ.groutWidth;
  document.getElementById('lbl-grout-mm').textContent = `${activeZ.groutWidth.toFixed(1)} mm`;

  const gObj = GROUT_PALETTE.find(g => g.id === activeZ.groutColor) || GROUT_PALETTE[1];
  document.getElementById('lbl-grout-name').textContent = gObj.name;
  const gDots = document.getElementById('grout-dots');
  gDots.innerHTML = '';
  GROUT_PALETTE.forEach(g => {
    const dot = document.createElement('div');
    dot.className = `color-dot ${activeZ.groutColor === g.id ? 'active' : ''}`;
    dot.style.backgroundColor = g.hex;
    dot.title = g.name;
    dot.addEventListener('click', () => {
      saveUndoSnapshot();
      activeZ.groutColor = g.id;
      updateZoneMaterial(activeKey);
      syncStudioUI();
    });
    gDots.appendChild(dot);
  });

  // 3D Bevel / Lippage Bump & Clearcoat Sliders
  document.getElementById('slider-bump').value = activeZ.bumpScale;
  document.getElementById('lbl-bump').textContent = `${activeZ.bumpScale.toFixed(2)}×`;

  document.getElementById('slider-clearcoat').value = activeZ.clearcoat;
  document.getElementById('lbl-clearcoat').textContent = `${activeZ.clearcoat}%`;
}

// Lighting Mood Buttons
document.querySelectorAll('[data-mood]').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('[data-mood]').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    applyLightingMood(btn.dataset.mood);
    showToast(`Light: ${btn.textContent.replace(/^\W+/, '').trim()}`);
  });
});

// Global Metal Hardware Switcher
document.querySelectorAll('[data-metal]').forEach(btn => {
  btn.addEventListener('click', () => {
    saveUndoSnapshot();
    studioState.hardware = btn.dataset.metal;
    document.querySelectorAll('[data-metal]').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    const mat = hardwareMaterials[studioState.hardware];
    hardwareMeshes.forEach(m => { m.material = mat; });
    scheduleProbeBake();
    showToast(`Taps and fittings: ${btn.textContent.trim()}`);
  });
});

// Diagnostic Render Pass Switcher
document.querySelectorAll('[data-pass]').forEach(btn => {
  btn.addEventListener('click', () => {
    studioState.renderPass = btn.dataset.pass;
    document.querySelectorAll('[data-pass]').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    Object.keys(studioState.zones).forEach(zKey => applyCurrentRenderPassToZone(zKey));
    showToast(`Showing: ${btn.textContent.trim()}`);
  });
});

// Bottom Dock: Inside Standing Spot Buttons
document.querySelectorAll('[data-spot]').forEach(btn => {
  btn.addEventListener('click', () => {
    const key = btn.dataset.spot;
    const sp = STANDING_SPOTS[key];
    moveToStandingSpot(key, sp ? sp.lookYaw : null);
  });
});

// Bottom Dock: 360° Quick Rotation Buttons
document.getElementById('btn-turn-left').addEventListener('click', () => rotateLookByAngle(Math.PI / 4));
document.getElementById('btn-turn-right').addEventListener('click', () => rotateLookByAngle(-Math.PI / 4));
document.getElementById('btn-turn-180').addEventListener('click', () => rotateLookByAngle(Math.PI));

const btnAutoPan = document.getElementById('btn-autopan');
btnAutoPan.addEventListener('click', () => {
  studioState.autoPan = !studioState.autoPan;
  btnAutoPan.classList.toggle('active', studioState.autoPan);
  showToast(studioState.autoPan ? 'Turning slowly' : 'Stopped turning');
});

// Wall Tile vs Matte Paint Tabs
document.getElementById('tab-mode-tile').addEventListener('click', () => {
  const z = studioState.zones[studioState.selectedZone];
  if (z.mode !== 'tile') {
    saveUndoSnapshot();
    z.mode = 'tile';
    updateZoneMaterial(studioState.selectedZone);
    scheduleProbeBake();
    syncStudioUI();
  }
});

document.getElementById('tab-mode-paint').addEventListener('click', () => {
  const z = studioState.zones[studioState.selectedZone];
  if (z.mode !== 'paint') {
    saveUndoSnapshot();
    z.mode = 'paint';
    updateZoneMaterial(studioState.selectedZone);
    scheduleProbeBake();
    syncStudioUI();
  }
});

// Pattern, Rotation, Finish
document.querySelectorAll('#pattern-grid .opt-pill').forEach(btn => {
  btn.addEventListener('click', () => {
    saveUndoSnapshot();
    const z = studioState.zones[studioState.selectedZone];
    z.pattern = btn.dataset.pattern;
    updateZoneMaterial(studioState.selectedZone);
    syncStudioUI();
  });
});

document.querySelectorAll('#rot-grid .opt-pill').forEach(btn => {
  btn.addEventListener('click', () => {
    saveUndoSnapshot();
    const z = studioState.zones[studioState.selectedZone];
    z.rotation = Number(btn.dataset.rot);
    updateZoneMaterial(studioState.selectedZone);
    syncStudioUI();
  });
});

document.querySelectorAll('#finish-grid .opt-pill').forEach(btn => {
  btn.addEventListener('click', () => {
    saveUndoSnapshot();
    const z = studioState.zones[studioState.selectedZone];
    z.finish = btn.dataset.finish;
    if (z.finish === 'polished') z.clearcoat = 95;
    else if (z.finish === 'honed') z.clearcoat = 25;
    else if (z.finish === 'matte') z.clearcoat = 10;
    else z.clearcoat = 5;
    updateZoneMaterial(studioState.selectedZone);
    scheduleProbeBake();
    syncStudioUI();
  });
});

// Sliders
document.getElementById('slider-grout').addEventListener('input', e => {
  const val = parseFloat(e.target.value);
  document.getElementById('lbl-grout-mm').textContent = `${val.toFixed(1)} mm`;
  const z = studioState.zones[studioState.selectedZone];
  z.groutWidth = val;
  updateZoneMaterial(studioState.selectedZone);
});

document.getElementById('slider-bump').addEventListener('input', e => {
  const val = parseFloat(e.target.value);
  document.getElementById('lbl-bump').textContent = `${val.toFixed(2)}×`;
  const z = studioState.zones[studioState.selectedZone];
  z.bumpScale = val;
  const mat = zoneTrueMaterials.get(studioState.selectedZone);
  if (mat && mat.normalScale) {
    const s = 0.55 * val;
    mat.normalScale.set(s, s);
  }
});

document.getElementById('slider-clearcoat').addEventListener('input', e => {
  const val = parseInt(e.target.value, 10);
  document.getElementById('lbl-clearcoat').textContent = `${val}%`;
  const z = studioState.zones[studioState.selectedZone];
  z.clearcoat = val;
  const mat = zoneTrueMaterials.get(studioState.selectedZone);
  if (mat) mat.clearcoat = val / 100;
});

document.getElementById('slider-fov').addEventListener('input', e => {
  const val = parseFloat(e.target.value);
  studioState.targetFov = val;
  updateFovLabels(val);
});

document.getElementById('slider-exposure').addEventListener('input', e => {
  const val = parseFloat(e.target.value);
  studioState.exposure = val;
  renderer.toneMappingExposure = val;
  document.getElementById('lbl-exposure').textContent = `${Math.round(val * 100)}%`;
});

// Undo / Redo / Reset
document.getElementById('btn-undo').addEventListener('click', () => {
  if (!studioState.undoStack.length) return;
  studioState.redoStack.push(JSON.stringify({ zones: studioState.zones, hardware: studioState.hardware }));
  const prev = JSON.parse(studioState.undoStack.pop());
  studioState.zones = prev.zones;
  studioState.hardware = prev.hardware;
  const mat = hardwareMaterials[studioState.hardware];
  hardwareMeshes.forEach(m => { m.material = mat; });
  updateUndoUI();
  applyAllZones();
  syncStudioUI();
  showToast('Change undone');
});

document.getElementById('btn-redo').addEventListener('click', () => {
  if (!studioState.redoStack.length) return;
  studioState.undoStack.push(JSON.stringify({ zones: studioState.zones, hardware: studioState.hardware }));
  const next = JSON.parse(studioState.redoStack.pop());
  studioState.zones = next.zones;
  studioState.hardware = next.hardware;
  const mat = hardwareMaterials[studioState.hardware];
  hardwareMeshes.forEach(m => { m.material = mat; });
  updateUndoUI();
  applyAllZones();
  syncStudioUI();
  showToast('Change redone');
});

document.getElementById('btn-reset-zone').addEventListener('click', () => {
  saveUndoSnapshot();
  const k = studioState.selectedZone;
  studioState.zones[k] = JSON.parse(JSON.stringify(studioState.defaultZones[k]));
  updateZoneMaterial(k);
  scheduleProbeBake();
  syncStudioUI();
  showToast('This surface is back to how it started');
});

document.getElementById('btn-reset-all').addEventListener('click', () => {
  saveUndoSnapshot();
  studioState.zones = JSON.parse(JSON.stringify(studioState.defaultZones));
  applyAllZones();
  syncStudioUI();
  showToast('The room is back to how it started');
});

// GTAO Ultra Quality Toggle
const btnQuality = document.getElementById('btn-quality');
btnQuality.addEventListener('click', () => {
  studioState.ultraQuality = !studioState.ultraQuality;
  btnQuality.textContent = studioState.ultraQuality ? 'Best quality' : 'Faster';
  btnQuality.classList.toggle('active', studioState.ultraQuality);
  if (gtaoPass) gtaoPass.enabled = studioState.ultraQuality;
  bloomPass.enabled = studioState.ultraQuality;
  if (planarMirrorMesh) planarMirrorMesh.visible = studioState.ultraQuality;
  scheduleProbeBake();
  showToast(studioState.ultraQuality ? 'Best quality on' : 'Faster mode on: fewer shadows and reflections');
});

// Fullscreen Photo Mode
document.getElementById('btn-photo-mode').addEventListener('click', () => {
  document.body.classList.add('photo-mode');
});
document.getElementById('btn-exit-photo').addEventListener('click', () => {
  document.body.classList.remove('photo-mode');
});

// Capture Snapshot PNG
document.getElementById('btn-capture').addEventListener('click', () => {
  setDrawRatio(FULL_RATIO); // saved pictures are always full sharpness
  if (studioState.ultraQuality) composer.render();
  else renderer.render(scene, camera);
  const link = document.createElement('a');
  link.download = `SriSkanda_3D_View_${Date.now()}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
  showToast('Picture saved');
});

// Architectural Schedule Modal
const specModal = document.getElementById('spec-modal');
document.getElementById('btn-spec').addEventListener('click', () => {
  let rows = '';
  Object.values(studioState.zones).forEach(z => {
    if (z.mode === 'paint') {
      const pl = PLASTER_PALETTE.find(p => p.id === z.plasterId) || PLASTER_PALETTE[0];
      rows += `
        <tr>
          <td><strong>${z.name}</strong></td>
          <td>${pl.sku}</td>
          <td>${pl.name} (paint)</td>
          <td>Painted</td>
          <td>Matt</td>
          <td>${z.area.toFixed(1)} m²</td>
          <td>${(z.area / 8).toFixed(1)} litres</td>
        </tr>
      `;
    } else {
      const t = HERO_TILES.find(x => x.id === z.tileId) || HERO_TILES[0];
      const [wMm, hMm] = z.size.split('x').map(Number);
      const pcs = Math.ceil((z.area * 1.10) / ((wMm / 1000) * (hMm / 1000)));
      const g = GROUT_PALETTE.find(x => x.id === z.groutColor) || GROUT_PALETTE[1];
      rows += `
        <tr>
          <td><strong>${z.name}</strong></td>
          <td><span style="color:var(--accent); font-weight:700;">${t.sku}</span></td>
          <td>${t.name}</td>
          <td>${sizeLabel(z.size)} mm, ${PATTERN_LABELS[z.pattern].toLowerCase()}</td>
          <td>${FINISH_LABELS[z.finish]}, ${z.groutWidth} mm ${g.name.toLowerCase()} gap</td>
          <td>${z.area.toFixed(1)} m²</td>
          <td><strong>${pcs} tiles</strong></td>
        </tr>
      `;
    }
  });

  document.getElementById('spec-modal-body').innerHTML = `
    <table class="spec-table">
      <thead>
        <tr>
          <th>Surface</th>
          <th>Code</th>
          <th>Tile or paint</th>
          <th>Size and pattern</th>
          <th>Finish and gap</th>
          <th>Area</th>
          <th>To order (+10%)</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>
  `;
  specModal.classList.add('open');
});

document.getElementById('btn-close-spec').addEventListener('click', () => {
  specModal.classList.remove('open');
});

// Keyboard Shortcuts (Arrow keys rotate 360° inside room, Esc exits modals)
window.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    document.body.classList.remove('photo-mode');
    specModal.classList.remove('open');
  } else if (e.key === 'ArrowLeft') {
    rotateLookByAngle(Math.PI / 8);
  } else if (e.key === 'ArrowRight') {
    rotateLookByAngle(-Math.PI / 8);
  } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
    e.preventDefault();
    document.getElementById('btn-undo').click();
  } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
    e.preventDefault();
    document.getElementById('btn-redo').click();
  }
});

window.addEventListener('resize', () => {
  const w = window.innerWidth;
  const h = window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  composer.setSize(w, h);
});

/* ============================================================================
 * 11. MAIN ANIMATION & INSIDE-360° RENDER LOOP
 * ============================================================================ */
const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, clock.getDelta());
  const elapsed = clock.getElapsedTime();

  // Smoothly interpolate Optical Lens FOV (32° to 85°)
  if (Math.abs(camera.fov - studioState.targetFov) > 0.05) {
    camera.fov += (studioState.targetFov - camera.fov) * Math.min(1.0, dt * 10.0);
    camera.updateProjectionMatrix();
  }

  // Smoothly transition between internal standing points or quick-turn angles
  if (spotAnim.active) {
    spotAnim.t = Math.min(1.0, spotAnim.t + dt * 2.4);
    const ease = 1.0 - Math.pow(1.0 - spotAnim.t, 3);
    controls.target.lerpVectors(spotAnim.startTarget, spotAnim.endTarget, ease);

    const lerpedOffset = new THREE.Vector3().lerpVectors(spotAnim.startOffset, spotAnim.endOffset, ease);
    lerpedOffset.setLength(0.01);
    camera.position.copy(controls.target).add(lerpedOffset);

    if (spotAnim.t >= 1.0) spotAnim.active = false;
  } else if (studioState.autoPan) {
    // Gentle 360° panoramic rotation around the standing point
    const offset = camera.position.clone().sub(controls.target);
    offset.applyAxisAngle(new THREE.Vector3(0, 1, 0), -dt * 0.25);
    camera.position.copy(controls.target).add(offset);
  }

  // Pulse floor standing hotspot rings gently
  const pulse = 0.85 + Math.sin(elapsed * 3.2) * 0.15;
  hotspotMeshes.forEach(disc => {
    disc.parent.scale.set(pulse, 1, pulse);
  });

  // Subtle organic candle flicker on the vanity
  candleLight.intensity = 0.8 + Math.sin(elapsed * 11.0) * 0.08 + Math.cos(elapsed * 17.3) * 0.05;

  controls.update();
  updateCompassHUD();
  updateDrawRatio(performance.now());

  if (studioState.ultraQuality) {
    composer.render();
  } else {
    renderer.render(scene, camera);
  }
}

/* ============================================================================
 * 12. SRI SKANDA SITE ACTIONS (Save to My Selection, WhatsApp, Enquire)
 * The website page around this embed (same origin) owns My Selection, the enquiry
 * drawer and the WhatsApp number, so this file only sends it the tile in view.
 *   embed → page: { source: 'ss-viz', type: 'look' | 'save' | 'enquire', item }
 *   page → embed: { source: 'ss-site', type: 'look-state', id, saved, whatsapp?, notice? }
 * Opened on its own (no page around it), the three buttons stay hidden.
 * ============================================================================ */
const sitePage = window.parent !== window ? window.parent : null;
const siteActions = document.getElementById('site-actions');
const btnSave = document.getElementById('btn-save');
const btnSaveLabel = document.getElementById('btn-save-label');
const btnWhatsApp = document.getElementById('btn-whatsapp');
let currentLook = null;

// Small JPEG of the tile for My Selection and the enquiry (the panel thumbnails are larger PNGs).
const smallThumbCache = new Map();
function smallThumb(tileId) {
  if (smallThumbCache.has(tileId)) return smallThumbCache.get(tileId);
  const size = 48;
  const c = document.createElement('canvas');
  c.width = size; c.height = size;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  const img = ctx.createImageData(size, size);
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      const p = pbrSynth.evaluateMaterialPixel(tileId, px / size, py / size, 0.5, 1.7);
      const i = (py * size + px) * 4;
      img.data[i] = Math.max(0, Math.min(255, p.r));
      img.data[i + 1] = Math.max(0, Math.min(255, p.g));
      img.data[i + 2] = Math.max(0, Math.min(255, p.b));
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const url = c.toDataURL('image/jpeg', 0.8);
  smallThumbCache.set(tileId, url);
  return url;
}

// The tile on the surface being changed, or null when that surface is painted.
function lookItem() {
  const z = studioState.zones[studioState.selectedZone];
  if (!z || z.mode !== 'tile') return null;
  const t = HERO_TILES.find(x => x.id === z.tileId);
  if (!t) return null;
  return {
    id: `viz-${t.id}-${z.size}`,
    name: t.name,
    code: t.sku,
    size: `${sizeLabel(z.size)} mm`,
    finish: FINISH_LABELS[z.finish],
    tileId: t.id
  };
}

// The thumbnail is only needed when saving or enquiring, so it is made then, not on every change.
function tellSite(type) {
  if (!sitePage) return;
  let item = null;
  if (currentLook) {
    const { tileId, ...look } = currentLook;
    item = type === 'look' ? look : { ...look, thumb: smallThumb(tileId) };
  }
  sitePage.postMessage({ source: 'ss-viz', type, item }, location.origin);
}

function setSaved(saved) {
  const label = saved ? 'Saved to My Selection' : 'Save to My Selection';
  btnSave.setAttribute('aria-pressed', String(saved));
  btnSave.setAttribute('aria-label', label);
  btnSaveLabel.textContent = label;
}

function reportLook() {
  const next = lookItem();
  if (next?.id !== currentLook?.id) setSaved(false);
  currentLook = next;
  btnSave.disabled = !currentLook;
  btnSave.title = currentLook ? `Save ${currentLook.name}, ${currentLook.size}` : 'Choose a tile for this surface first';
  tellSite('look');
}

window.addEventListener('message', (e) => {
  if (!sitePage || e.source !== sitePage || e.origin !== location.origin) return;
  const msg = e.data;
  if (!msg || msg.source !== 'ss-site' || msg.type !== 'look-state') return;
  siteActions.hidden = false;
  if (msg.id === (currentLook?.id ?? null)) setSaved(!!msg.saved);
  const wa = typeof msg.whatsapp === 'string' && msg.whatsapp.startsWith('https://wa.me/') ? msg.whatsapp : '';
  btnWhatsApp.hidden = !wa;
  btnWhatsApp.href = wa || '#';
  if (typeof msg.notice === 'string' && msg.notice) showToast(msg.notice);
});

btnSave.addEventListener('click', () => currentLook && tellSite('save'));
document.getElementById('btn-enquire').addEventListener('click', () => tellSite('enquire'));

/* ============================================================================
 * 13. SRI SKANDA LAYOUT: Advanced settings, phone tabs, panels that step aside
 * ============================================================================ */
const uiBody = document.body;
const advancedPanel = document.getElementById('advanced-panel');
const btnAdvanced = document.getElementById('btn-advanced');
const compassHud = document.getElementById('compass-hud');
const sheetTabs = [...document.querySelectorAll('.sheet-tab')];
const roomSlot = document.getElementById('room-slot');
const topbarGroups = document.getElementById('topbar-groups');
const groupLight = document.getElementById('group-light');
const groupFittings = document.getElementById('group-fittings');
const cameraDock = document.querySelector('.camera-dock');
const actionBar = document.getElementById('action-bar');
const phoneLayout = window.matchMedia('(max-width: 899px)');

// Advanced settings: the technical controls, closed until asked for.
function setAdvanced(open) {
  advancedPanel.hidden = !open;
  btnAdvanced.setAttribute('aria-expanded', String(open));
  btnAdvanced.classList.toggle('active', open);
  if (open) setSheet('closed');
}
btnAdvanced.addEventListener('click', () => setAdvanced(advancedPanel.hidden));
document.getElementById('btn-close-advanced').addEventListener('click', () => {
  setAdvanced(false);
  btnAdvanced.focus();
});
document.getElementById('toggle-compass').addEventListener('change', (e) => {
  compassHud.hidden = !e.target.checked;
});

// Phone: one panel at a time in a sheet above the tabs. Tapping the open tab closes it.
function setSheet(tab) {
  uiBody.dataset.sheet = tab;
  sheetTabs.forEach(t => {
    const on = t.dataset.tab === tab;
    t.classList.toggle('active', on);
    t.setAttribute('aria-expanded', String(on));
  });
  if (tab !== 'closed') setAdvanced(false);
}
sheetTabs.forEach(t => t.addEventListener('click', () => {
  setSheet(uiBody.dataset.sheet === t.dataset.tab ? 'closed' : t.dataset.tab);
}));

// On phones, light, fittings and "Stand at" live in the Room tab; on larger screens they
// go back to the top bar and above the action bar.
function placeForScreen() {
  if (phoneLayout.matches) {
    roomSlot.append(groupLight, groupFittings, cameraDock);
  } else {
    topbarGroups.append(groupLight, groupFittings);
    uiBody.insertBefore(cameraDock, actionBar);
    setSheet('closed');
  }
}
phoneLayout.addEventListener('change', placeForScreen);
placeForScreen();

// While you drag to look around, the panels fade aside, and come back when you let go.
const viewCanvas = document.getElementById('archviz-canvas');
let lookFrom = null;
let lookTimer = 0;
viewCanvas.addEventListener('pointerdown', (e) => {
  lookFrom = { x: e.clientX, y: e.clientY };
});
window.addEventListener('pointermove', (e) => {
  if (!lookFrom || uiBody.classList.contains('looking')) return;
  if (Math.hypot(e.clientX - lookFrom.x, e.clientY - lookFrom.y) > 8) {
    clearTimeout(lookTimer);
    uiBody.classList.add('looking');
  }
});
const stopLooking = () => {
  lookFrom = null;
  clearTimeout(lookTimer);
  lookTimer = setTimeout(() => uiBody.classList.remove('looking'), 300);
};
window.addEventListener('pointerup', stopLooking);
window.addEventListener('pointercancel', stopLooking);

// Hiding the controls also closes Advanced settings and the phone sheet.
document.getElementById('btn-photo-mode').addEventListener('click', () => {
  setAdvanced(false);
  setSheet('closed');
});
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !advancedPanel.hidden) setAdvanced(false);
});

window.onload = function () {
  buildSpaSanctuaryRoom();
  applyAllZones();
  applyLightingMood('golden');
  setInitialInsideView();
  syncStudioUI();
  showToast('You are in the middle of the room. Drag to look around.');
  animate();
  // Full-size textures start once the preview room is on screen.
  requestAnimationFrame(() => requestAnimationFrame(() => pbrSynth.pool?.start()));
};
