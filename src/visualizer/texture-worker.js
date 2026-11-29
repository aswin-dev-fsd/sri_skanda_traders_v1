// Background worker for the 3D visualizer: builds one surface's full-size texture (colour,
// roughness and bumps) off the main thread, so the page keeps responding while tiles are made.
// Started by the texture pool in src/visualizer/room.js; the maths is shared with the page.
import { MaterialPixels, computePBRPixels } from './textures.js';

const px = new MaterialPixels();

self.onmessage = (event) => {
  const result = computePBRPixels(event.data.zoneConfig, px, 1);
  // Hand the pixel buffers over without copying them.
  self.postMessage(result, [result.albedo.buffer, result.rough.buffer, result.normal.buffer]);
};
