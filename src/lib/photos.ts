import type { ImageMetadata } from 'astro';
import { tempImage } from '@/lib/temp-images';

// The client's real photos (see docs/MEDIA-PLAN.md), exported as compressed web masters.
const realFiles = import.meta.glob<{ default: ImageMetadata }>('/src/assets/photos/**/*.{jpg,jpeg,png,webp,avif}', {
  eager: true,
});

/**
 * Finds the photo for a slot: the real one at src/assets/<name> when it exists, otherwise the
 * temporary stand-in of the same name (see temp-images.ts).
 * @param name Path inside src/assets/ without extension, e.g. "photos/space-kitchen".
 * @returns The image, or undefined if neither exists yet.
 */
export function sitePhoto(name: string): ImageMetadata | undefined {
  const real = Object.entries(realFiles).find(([path]) => path.replace(/\.[a-z]+$/, '') === `/src/assets/${name}`);
  return real?.[1].default ?? tempImage(name);
}
