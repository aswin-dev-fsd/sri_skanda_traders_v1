# Review later

Issues found but parked on purpose. Nothing here is changed on the site yet. When one is decided, do it as a task, log it in the day's changelog and delete its entry here.

## Home hero: "Our showroom" label on a living-room photo

*Noted 2026-12-08.*

- **Issue:** the hero's Trust Frame label reads "Our showroom · Sulur, Coimbatore", but the photo above it is the stand-in living room used for "Try a floor", not the showroom.
- **Why:** the brief asks for both, and they don't fit together. It says the photo is "a living room with a calm, light floor" and gives the frame that label. "Try a floor" needs the same room with 3 floors, which only made-up images can give.
- **Options:**
  - (a) Change the label to fit the room, e.g. "Try a floor · Living room". The floor swap stays.
  - (b) Use a real showroom photo (shoot 1 aisles or shopfront, see `MEDIA-PLAN.md` → Home → 01 Hero) and drop the floor swap. The "Try 3D Visualizer" button and "See more in 3D" still lead to the visualizer.
- **Where:** `src/components/home/Hero.astro` (`<TrustFrame label=…>`).

## Soft (blurry) photos

*Noted 2026-12-08. Full figures in `changelogs/2026-12-08.md` → "Image check".* No broken images were found on any page.

- **Home → Shop by space → Living room (real photo):** a landscape photo in a portrait card, so it is shown about 2× wider than the card and looks soft. Fix: export a 3:4 portrait crop of S2 05741 as `src/assets/photos/space-living-room.jpg`.
- **Home → Shop by space → Kitchen:** a video still (1080 px). It is fine at card size but a little soft at full size. If it looks soft on a phone, swap it for camera photo S2 05739.
- **Card image sizes (code):** these widths and `sizes` stop short, which affects stand-ins now and real photos later.
  - Shop by space cards: widths stop at 640, and `sizes` ignores the cover crop.
  - Tile and collection cards: the hover room photo and the tile face. Seen on Products, Tiles, tile pages and the related rows.
  - Home hero on phones: `sizes` is smaller than the cropped hero.
  - Gallery project cards: `sizes` is too small on desktop.

## Type checking does not run under TypeScript 7

*Noted 2026-12-09.*

- **Issue:** `npx astro check` stops with "does not currently support TypeScript 7.0", and plain `tsc` rejects `frontend/tsconfig.json` because TypeScript 7 removed `baseUrl` (and `paths` must start with `./`). The build is unaffected: Vite strips types without checking them.
- **Options:**
  - (a) Pin `typescript` to 6 in `package.json` so `astro check` works again.
  - (b) Stay on 7: drop `baseUrl`, change `paths` to `"@/*": ["./src/*"]`, and add `@astrojs/ts-content-mapper` (a new package, needs approval) for `.astro` files.
- **Where:** `package.json` (`typescript ^7.0.2`), `frontend/tsconfig.json`.
