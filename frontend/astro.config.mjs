// @ts-check
import { defineConfig } from 'astro/config';
import { tileApiMiddleware } from '../backend/local.mjs';

// https://docs.astro.build/en/reference/configuration-reference/
export default defineConfig({
  // TODO: set `site` once the domain is known (needed for canonical URLs and the sitemap).
  output: 'static',
  trailingSlash: 'never',
  build: {
    format: 'file',
  },
  vite: {
    plugins: [tileApiMiddleware()],
    build: {
      // The 3D visualizer's script bundles three.js (about 645 kB minified, 135 kB over the
      // wire). Every other page stays far below this, so a warning still means something.
      chunkSizeWarningLimit: 700,
    },
  },
});
