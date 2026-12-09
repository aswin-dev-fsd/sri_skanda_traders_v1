# Decisions

Pre-build decisions for the Sri Skanda Traders website, agreed on 2026-11-02.
The design brief lives in [`Files/Website prompts/Full website Prompt..txt`](Files/Website%20prompts/Full%20website%20Prompt..txt).
When a decision changes, edit it here and note the change in that day's changelog.

## Stack

| Area | Decision | Why |
|---|---|---|
| Site type | Astro frontend in `frontend/` and catalogue service in `backend/`. | Public pages are built statically and read uploaded tiles from the API. Customers browse and enquire. Staff sign in to manage SKUs. Changed 2026-12-09: staff will manage the whole catalogue from an admin panel (see Admin panel below). |
| Framework | Astro, TypeScript strict mode | SEO pages with clean URLs, minimal JavaScript for the showroom tablet. |
| Runtime / package manager | Node 24 LTS, npm | |
| Interactivity | Plain TypeScript in Astro components, plus `nanostores` for shared state | The site is mostly toggles and animations. Shared state is only My Selection (header count, drawer, cards, page). |
| Animation | No library. CSS, Web Animations API, IntersectionObserver | Every brief animation is opacity/transform. Start from the reference mockup's CSS (see below) and add the brief's extras. |
| Styling | Plain CSS with design tokens (CSS custom properties) | The brief already defines every colour, radius and spacing value. |
| Fonts | Poppins, self-hosted via `@fontsource/poppins` | Faster, no third-party request. |
| 3D library | `three`, pinned to 0.170.0 (the version the demo visualizer was built on), bundled into the visualizer page by Vite. Added 2026-11-29 with the user's approval. | Before, the visualizer loaded it from a CDN as 19 separate files; now it is one cached file from our own site and no third-party request. |
| Icons | Our own thin-line inline SVG set in `src/components/ui/Icon.astro` (24px grid, round ends, `currentColor`), used by the website and the 3D visualizer. No emoji or Unicode symbols as icons, no icon font, no icon package. Added 2026-11-30. | Emoji and symbols look different on every phone and computer (some phones draw ☀ ☁ as colour emoji); inline SVG matches everywhere, needs no extra request, and takes each button's colour. Lucide is the fallback if a large ready-made set is ever needed. |
| Search | Small JSON index of collections, categories and codes, searched with Fuse.js | Suggestions come from catalogue data, not page text. |
| Map | Static styled map image + "Get directions" link to Google Maps | On-brand, ₹0, no API key or third-party script. |
| Analytics | None | |
| Hosting | AWS for production: the whole site, its API and its file storage. Vercel stays as the test deployment until the AWS move (task 22), which also chooses the AWS services. Code stays host-neutral meanwhile: no Vercel-only APIs. Changed 2026-12-09: was Vercel. | The user's choice. Domain details are still unknown. |

## Content and data

| Area | Decision |
|---|---|
| Catalogue owner | The developer and showroom staff can manage and publish uploaded tile SKUs in the admin panel (`/admin/tiles`; `/staff/tiles` until 2026-12-09). The developer maintains build-time catalogue content. Changed 2026-12-09: once tasks 18–21 are done, the developer and the client's staff manage the whole catalogue (tile SKUs and collections, bathware, granite, adhesives, brands) in the admin panel. |
| Catalogue format | Uploaded SKUs use Neon Postgres. The existing Astro collections, products, and brands use validated YAML under `frontend/src/content/`. See [catalogue backend setup](../backend/README.md) and [YAML catalogue](CATALOGUE.md). Changed 2026-12-09: from task 19 everything moves to Neon, with the same fields as today's YAML schema, imported once from the YAML. |
| Placeholder catalogue | 16 tile collections (4–6 colours each, spread across all spaces, looks and finishes), 8 bathware products (some Johnson, to show the "Authorised Dealer" tag), 4 granite, 2 JSW adhesives. All fictional names, marked `placeholder: true`; brands are `Brand A`–`Brand E` plus the real Johnson and JSW. The launch check lists every placeholder entry. |
| Images | Stored in the repo and optimised by Astro at build time. Real photos go in `src/assets/photos/` as compressed web masters (2400 px long side, JPEG q82, no camera or GPS data), named after the slot they fill; a real file there replaces the `_temp` stand-in of the same name (`src/lib/photos.ts`, `SitePhoto.astro`). Added 2026-12-08. |
| Temporary images | Prompts and file names: [`IMAGE-PROMPTS.md`](IMAGE-PROMPTS.md); a missing file shows a placeholder. AI-generated stand-ins for the Home hero "Try a floor" (one living room, 3 floor variants), the Home before/after slider, and 2–3 demo collections. Everything else uses grey labelled boxes, e.g. `[PHOTO: living room, light floor]`. The developer writes the prompts, the user generates the images. All temporary images live in `src/assets/_temp/`. Changed 2026-11-10: free Unsplash stock photos now fill the room, category, collection, project and bathware/adhesive slots, and tile faces, textures, decor tiles and granite are drawn in code from each colour's hex (`scripts/temp-images/`). People, the showroom, the map, videos and the before/after slider stay placeholders. Every slot's hint is kept as alt text and listed in `IMAGE-PROMPTS.md`. |
| Real photos and videos | The client's three shoots (showroom, 18 Nov 2026; projects, three testimonials and the showroom, 24 Nov 2026; testimonials and projects, 3–4 Dec 2026) are catalogued, with a placement for every page, in [`MEDIA-PLAN.md`](MEDIA-PLAN.md). The source files stay outside the repo; only resized exports go in. Added 2026-12-05: the user confirmed the site may show recognisable people, third-party brand signage (including the KAG celebrity and offer banners) and the showroom notices seen in the footage. Prices and offers still stay off the site. |
| Business details | Phone, WhatsApp number, email, address, hours and map link are placeholders in `src/config/site.ts`. |
| Launch guard | `scripts/check-launch.mjs` lists every `[PLACEHOLDER]` value in `src/config/site.ts` and every `_temp/` reference in `src/`. `npm run build` only warns. It fails with `npm run build:launch`, or when `LAUNCH_CHECK=strict` is set (add it to Vercel's Production environment at launch; see `DEPLOYMENT.md`). Changed 2026-11-02: it originally failed every Vercel production deploy, which blocked pre-launch deploys from `main`. |
| Feature flags | One place: `src/config/site.ts`. |

## Features

| Area | Decision |
|---|---|
| Enquiries | No backend. Forms build a pre-filled `wa.me` WhatsApp message (main button) or a `mailto:` link (secondary). Success text tells the customer to press send in WhatsApp. A real form backend may come later. |
| My Selection | Stored on the device in localStorage, as the brief says. |
| 3D Visualizer | Use the temporary file [`tessera_360_3d_home_interior_tile_visualizer_temporary.html`](tessera_360_3d_home_interior_tile_visualizer_temporary.html), shown in an iframe; since 2026-11-29 it is an Astro page (`src/pages/embed/visualizer.astro`) with its script in `src/visualizer/`. Rebranded to "Sri Skanda 3D Visualizer". Changed 2026-11-23: plain-word labels and a bottom action bar with Save to My Selection, WhatsApp and Enquire. Changed 2026-11-24: restyled in the site's look, technical controls tucked into Advanced settings, phone tabs, and the "Demo" chip removed (see 3D Visualizer page below). The 3D room and tiles are unchanged. To be replaced later. |
| Visualizer limits | It has one bathroom scene and 8 made-up tiles drawn in code. It cannot open with a chosen tile. Since 2026-11-23 it can save the tile in view to My Selection and send it as an enquiry. |
| "Try in 3D" buttons | Keep the brief's exact labels. They open the Visualizer page without a tile selected. |
| Showroom mode | Built as the brief specifies (Prompt 00, section K). Off unless the URL has `?mode=showroom`. The tablet model is unknown, so test at 1024–1280 landscape in browser emulation. |
| Pages | All 8 pages are built before launch, Gallery included. Reviews and projects stay as labelled placeholders until the client supplies real ones (the brief forbids invented reviews). |

## URLs

All routes live in `routes` in `src/config/site.ts`.

| Page | URL |
|---|---|
| Products (all listings) | `/products` |
| Tiles | `/tiles`, `/tiles/floor`, `/tiles/wall`, `/tiles/vitrified` |
| Tiles by space | `/tiles/living-room`, `/tiles/bedroom`, `/tiles/kitchen`, `/tiles/bathroom`, `/tiles/parking`, `/tiles/elevation`, `/tiles/outdoor` |
| Bathware | `/bathware`, `/bathware/sanitary-ware`, `/bathware/faucets`, `/bathware/accessories` |
| Granite / Adhesives | `/granite`, `/adhesives` |
| Tile collection / product detail | `/collection/[slug]`, `/product/[slug]` |
| Uploaded tiles and admin panel | `/tiles/catalogue`, `/tiles/catalogue?sku=<code>`, `/admin`, `/admin/tiles` (`/staff/tiles` redirects there) |
| Other pages | `/visualizer`, `/my-selection`, `/gallery`, `/about`, `/contact`, `/privacy`, `/terms` |

## Home page

- The hero image sits inside the content width (as in the reference mockup) rather than bleeding to the right edge.
- The hero is side by side from 1024px so the showroom tablet in landscape sees the headline without scrolling.
- The hero's "See more in 3D →" link shows from the start, not only after a floor chip is tapped (the brief says it "appears"). The "Try a floor" card then keeps one height. Changed 2026-12-08.
- Brand links go to `/products?brand=<id>`; until logo files arrive, brands show as green wordmarks.
- The Visit section's "Request a call back" sends a WhatsApp message, like every other form.
- Shop by space: on desktop (1024px and wider, fine pointer, motion allowed) the section pins below the header and page scroll moves the cards sideways; prev/next scroll the page by one card. Phones, tablets and reduced motion keep a normal swipe scroller. Added 2026-11-09.
- Trending's "View all collections" sits beside the heading, on its last text baseline, rather than below the cards. Added 2026-11-09.

## Product listings

- One template (`src/components/listing/ListingPage.astro`) serves every listing in `src/config/listings.ts`. Filtering runs in the browser on cards built at build time; the logic is pure functions in `src/lib/filters.ts`.
- Filters are shared through the URL: `?look=marble,stone&colour=white&sort=az`. Values are AND across groups, OR within a group.
- A space page (`/tiles/bathroom`) or tile type page (`/tiles/floor`) fixes that filter; its group is not shown in the sidebar.
- `/products` shows all tiles, with a canonical link to `/tiles`. `/products?brand=<id>` sends a brand with no tiles (Johnson, JSW) to the listing where it has products.
- Sidebar filters apply instantly on desktop; below 1200px a bottom sheet applies them with "Show N results".
- Skipped from the brief: skeleton loading cards (the cards are already in the page, so nothing loads) and brand search (only needed above 8 brands).
- `vercel.json` turns on `cleanUrls`, so `/tiles` serves `tiles.html` on Vercel.
- Published uploads appear under “Browse by tile code” in the relevant all-tiles, category, and area listings. The uploaded SKU page uses the SKU ID as its public identifier. Drafts stay private. The existing YAML collection content is retained during the catalogue transition.

## Tile uploads

- Staff enter one SKU ID, area, and category at a time. They can add several photos, pick a main photo, and optionally enter exact size-and-finish pairs with photo overrides.
- The browser makes compressed display JPEGs and keeps an uncropped compressed master for recropping. Since task 18 both files go to S3-compatible storage, not Neon (see Admin panel → File storage). Publishing requires a main photo. Draft and published snapshots preserve the live photos while staff edit. A failed upload leaves that photo out of the tray until it is successfully retried.
- Either staff role can publish, archive and restore. The public sites and search read published uploads at request time. Publishing locks the normalized SKU ID. Archived SKU links show that the tile is no longer in the catalogue.
- Vercel serves the API from root entry points (`api/admin.mjs`, `api/tiles.mjs`), with application code and the schema in `backend/`. The database, session secret and storage are environment settings; admin users are in the database (task 18). See [backend setup](../backend/README.md).

## Admin panel

Agreed 2026-12-09. Built in tasks 18–23. Task 18 (done) added `/admin` with sign-in and moved the tile editor to `/admin/tiles`; `/staff/tiles` redirects there.

- **What it manages:** everything in the catalogue: tile SKUs and collections, bathware, granite, adhesives and brands. The current tile-SKU editor moves into it.
- **Logins:** a users table in Neon. Only the developer adds, disables or resets users, with a command (`npm run admin:user`), not from inside the panel. Passwords are hashed with Node's built-in crypto (scrypt). This replaces the passcode hashes in `TILE_STAFF_ACCOUNTS`. The command prints a generated password once; users cannot choose or change their own. Sessions last 8 hours; a reset, disable or `signout` ends a user's sessions at once. After 5 wrong passwords for one username from one address, or 20 from one address, that address waits 15 minutes.
- **Delete:** moves an item to a Bin and takes it off the site. It can be restored for 30 days; after that it and its photos are deleted for good.
- **Going live:** publishing triggers a site rebuild through a deploy-hook address (a host setting), so product pages stay static. The panel shows "Updating site…" until the change is live, about 2 minutes. Several publishes close together cause one rebuild.
- **File storage:** photos move out of Neon to S3-compatible storage: Cloudflare R2 (free tier) while testing, Amazon S3 in production. One storage module with endpoint, bucket and keys as settings; browsers upload straight to storage with short-lived signed links, so files over the host's request limit still upload. The API then checks each file (it arrived, is a JPEG, is within the size limit) before it can be used. Signing is written with `node:crypto` and checked against AWS's published example, so no AWS package is needed. The bucket is publicly readable and photo files have random, unguessable names; customers load them from the bucket's public address or a CDN, never through the API. A recrop uploads only a new display copy and reuses the original master. Unused photo files stay in storage until the Bin and clean-up (task 20).
- **Supplier PDF catalogues:** not stored for now. The client's supplier PDFs (18 files, 634 MB, kept outside the repo) carry dealer prices (Oragress) and the wholesaler's own contacts (Gujarat Ceramic), so they never go on the public site. A PDF import assistant (task 23, optional) would read a PDF in the browser, fill draft SKUs (name, size, finish, faces, photo) for staff to check and publish, and drop prices and contact pages. It needs the `pdfjs-dist` package and an AI vision API key, both to be approved before it starts.

## Collection and product pages

- `/collection/<id>` follows the brief's section order. Saving from the colour panel saves that colour (`<collection>:<code>`); the hero, sticky bar and Actions panel save the whole collection.
- Links to `/collection/<id>#colour-<code>` open with that colour picked (My Selection uses this).
- Until photos arrive, colours, textures and room slides use flat stand-ins built from each colour's hex; the room gallery shows one placeholder slide per colour (up to 4).
- The colour panel sits beside the swatches on desktop but is not sticky: on a 1280 × 800 tablet it would be taller than the screen.
- `/product/<id>` serves bathware, granite and adhesives with the brief's bathware layout. Spec values still set to a `[PLACEHOLDER]` (e.g. warranty) are left out of the table, as the brief says "[if supplied]".
- Below a product: "Pairs well with" (same category) and tiles for the matching room (bathroom for bathware, kitchen for granite).

## 3D Visualizer page

- The embedded visualizer's address is `/embed/visualizer`, kept apart from the `/visualizer` page so the two cannot clash. It is an internal page for the iframe, not one customers visit. `src/pages/embed/visualizer.astro` builds to `embed/visualizer.html` (`build.format: 'file'`), and Vercel's `cleanUrls` serves it without `.html` and redirects the old `/embed/visualizer.html` address there. Changed 2026-11-29 at the user's request: it was `/embed/visualizer.html`. The iframe (`src/pages/visualizer.astro`), the iPhone full-screen fallback (which opens the same address) and the tests use the new address. Since 2026-11-29 it is built from `src/pages/embed/visualizer.astro` (markup and inline styles) and `src/visualizer/` (`room.js`: the 3D room and controls; `textures.js`: tile texture maths; `texture-worker.js`); before that it was a static file, `public/embed/visualizer.html`. The page is `noindex`. Its title, brand line and the screenshot file name were changed from the original in `docs/`; since 2026-11-23 also its labels and a bottom action bar, and since 2026-11-24 its whole look and layout (below). It loads Poppins from `public/embed/fonts/` (copied from `@fontsource/poppins`) and a small logo, `public/embed/logo-mark.png` (made from `src/assets/brand/logo-on-green.png`), because a static file cannot use the site's bundled assets. Backups of the embed and `VisualizerEmbed.astro` from before the 2026-11-24 restyle are in `docs/Files/backups/` and on git tag `backup/visualizer-2026-11-24`.
- The visualizer page starts with the 3D view **Off** (no iframe) behind a "3D view" switch, and each browser remembers the visitor's choice (`localStorage` key `ss-viz-3d`). While the view is On, its render loop pauses when the frame is off-screen. The pause wraps the embed's `requestAnimationFrame` from the parent page; the embed file itself is not edited.
- The page shows "Setting up the room…" until the visualizer has drawn its 3D canvas, and the error state if that has not happened after 20 seconds or the device has no WebGL.
- Full screen uses the browser's Fullscreen API on the embed; where that is missing (iPhone Safari), the visualizer opens in a new tab instead.
- **Plain words (2026-11-23):** every label, toast and the tile list in the embed uses everyday words instead of 3D jargon, e.g. "Choose a surface", "Gap between tiles", "Gap colour", "Stand at", "Light: Day · Evening · Night". Surfaces are named by what they are ("Main floor", "Basin wall"), and sizes read "600 × 1200 mm".
- **Bottom action bar (2026-11-23):** Undo, Redo, Start again (whole room) and Save picture moved there from the top bar and right panel; "Reset this surface" stays in the right panel. Our actions sit on the right: Save to My Selection (star), WhatsApp and Enquire (green). All are 44px tall. On phones the room actions show icons only, Redo is hidden, and below 440px Save picture is hidden so our three actions fit.
- **How the bar reaches the site:** the embed cannot read `site.ts` or the My Selection store, so it sends the tile in view to the page with `postMessage` (same origin only, checked on both sides). `VisualizerEmbed.astro` saves it (`viz-<tile>-<size>`, kind `collection`, linking to `/visualizer`, with a small JPEG thumbnail), opens the enquiry drawer about it (leaving full screen first), and sends back the saved state and the WhatsApp link built from `site.ts`. The embed shows Save, WhatsApp and Enquire only after the page answers, so the embed opened on its own (iPhone full-screen fallback) hides them. WhatsApp is not offered in showroom mode. Save is disabled while the surface is painted rather than tiled.
- **Site look (2026-11-24):** ivory panels with beige borders, green for selected and primary controls, gold only as a small accent (toast dot, Enquire hover border), Poppins at 14px for controls and 12.5–13px for secondary lines, and our logo on a green square instead of the "360°" badge. Toasts are green with ivory text, like the site's. The "DEMO" chip is removed at the user's request; the brand line still says "Sample bathroom and sample tiles".
- **Technical controls are kept, not removed (2026-11-24, user's choice):** the room-wide ones (Show: Real look · Bumps · Shine · Plain, Picture quality, Zoom, Brightness, "Show direction and zoom on screen", Tile list and quantities) sit in an **Advanced settings** panel opened from the top bar. The direction and zoom readout is off until turned on there. The per-surface ones (Edge depth, Shine) are folded under **More settings** in "Adjust the look".
- **Layout (2026-11-24):** on desktop and tablet the two side panels stay; on tablet the group labels and top-bar button words drop to fit. Below 900px there is one bottom sheet with four tabs, Surface · Tile · Adjust · Room, closed by default so the room fills the screen; Light, Taps & fittings and Stand at move into the Room tab. While you drag to look around, the panels fade aside and come back when you let go (a plain tap does not hide them).
- **Floating WhatsApp (2026-11-24):** the site's floating WhatsApp button hides while the 3D view is on screen (`data-viz-live` on `<html>`, set by `VisualizerEmbed.astro`), because the visualizer has its own WhatsApp button and on phones the floating one covered Enquire.
- **Future plan: guided 3-step flow** (agreed as a future plan 2026-11-24, not started). One guide panel on the left instead of two side panels, with a step bar **1 Surface → 2 Tile → 3 Adjust**; the right panel goes, which roughly doubles the visible room on the 1024 tablet. Step 1: tap a surface in the room or the list, then it moves to Step 2 by itself. Step 2: tile cards headed "Changing: <surface>"; picking a tile applies it and offers "Looks good? Save · Enquire · Adjust more". Step 3: size, pattern, turn, finish, gap and gap colour, with More settings folded; "Back" and the step bar move between steps. On phones the same steps run in the bottom sheet, with the tabs as the step bar.
- **Faster visualizer (2026-11-29):**
  - **three.js from our site:** Vite bundles `three@0.170.0` into the page's script: one file, about 135 kB with brotli, cached long-term, instead of 19 CDN files (about 234 kB). Requests to open the visualizer went from 32 to 14.
  - **Textures in the background:** each surface first gets a quarter-size preview, built on the page (about 0.35 s for all seven on a fast laptop). Up to three background workers (half the device's cores) then build the full 768 px textures with the same maths and swap them in; they start after the room's first frame. Main-thread texture work on opening fell from about 4.1 s to about 0.35 s, and changing a tile no longer freezes the page. Without worker support the full textures are built on the page, one per task. Jobs for a look no surface uses any more (dragging the gap slider) are skipped.
  - **Thumbnails:** the Save/Enquire thumbnail is made only when Save or Enquire is pressed, and the panel thumbnails use CPU-side canvases (`willReadFrequently`), which removed a 2 s wait on the GPU in testing.
  - **Kept as is (user's choice):** Best quality (shadows, glow, mirror) stays on by default on every device.
  - **Sharp when still (user's choice):** the room is drawn at full sharpness (the screen's density, up to 2×) whenever the view is still, and at 1× only while it moves: dragging, zooming, the Turn buttons, walking to a spot, or Slow spin. Movement is measured as speed per second (turning faster than about 4° a second, moving faster than 1 cm a second, zooming faster than 1° a second), so it behaves the same at any frame rate and the slow coast after a drag counts as still. Full sharpness returns 0.25 s after the view stops. "Save picture" always switches to full sharpness first. Screens at 1× density are unaffected.
- "How it works" steps are the brief's DRAFT wording, with `[SCREENSHOT: step N]` placeholders, until they are matched to the final visualizer's controls.

## My Selection page

- `/my-selection` renders entirely in the browser from the saved list, and is `noindex` (it is personal).
- "Send as one enquiry" opens WhatsApp with name, phone and every item (with its room and approximate area). "Share on WhatsApp" sends just the list, grouped by room, with no form. Both match the WhatsApp-first enquiry decision.
- The success text is "Sent to WhatsApp, [Name]. Press send in WhatsApp, and we'll call you soon." because the site cannot know whether the customer pressed send.
- Drag to reorder works with a mouse on desktop only, by the handle (as the brief says, not required on touch).
- The "New customer" button is built here but only shows when `<html data-mode="showroom">`; turning showroom mode on is task 14.
- Print view: A4, logo on a green tile (the logo is made for green), date, items grouped by room in a table, showroom details, lined space for staff notes.

## Contact page

- "Send enquiry" opens WhatsApp, like every form. The brief's secondary "Or chat on WhatsApp" would repeat it, so the secondary option is "Or send it by email", shown once the email address is filled in (as in the enquiry drawer).
- Choosing Architect or Designer, Builder or Contractor slides in Company / Firm name and Project size; both go into the message only for those roles.
- New business details in `site.ts`: `hoursTable` (days and times), `parking` (set to `''` if there is none), `areasServed`. The launch check covers them.
- Quick-action tiles link to `tel:`, `wa.me`, `mailto:` and Google Maps; while a detail is a placeholder its tile links to `#`.

## About page

- Copy lives in `src/config/about.ts`. The story is the brief's DRAFT, waiting for the founder's approval and name.
- "Book a consultation" opens the enquiry drawer with "You're asking about: Design consultation" (a `service` item), rather than adding a consultation chip to the product interests.
- "The people" stays hidden while `team` in `about.ts` is empty, as the brief says. Adding portraits there shows the section.
- Brands show as wordmarks linking to `/products?brand=<id>` until logo files arrive.

## Gallery page

- Projects and reviews are content collections: one YAML per project in `src/content/projects/` (title, area, space, note, photos, tiles used), and `src/content/reviews.yaml`. All current entries are `placeholder: true`; the launch check lists them.
- Tabs Projects · Showroom · Reviews; `/gallery#showroom` and `/gallery#reviews` open their tab.
- The space filter only shows spaces that have a project, so no chip leads to an empty grid.
- Each project opens its own dialog: photo slider in the Trust Frame ("<Area>, Coimbatore"), note, and "Tiles used" collection cards with Shop this look.
- The Google rating shows only when `googleRating` in `site.ts` is set (it starts empty, as the brief says to show it only if supplied). `googleReviewsUrl` is a placeholder.
- Until a Google logo file is supplied, the reviews bar and cards say "Google review" in text. The showroom video's play button is disabled until a video exists.

## Search and showroom mode

- Search suggestions come from `/search-index.json`, built at build time from the catalogue and listings: collections, each colour code, products and categories. It is only downloaded when someone focuses a search box. A typed code ("IM-103", "JSN-FT-105") is shown first as an exact match.
- Enter opens the highlighted suggestion (or the first one); there is no separate search results page.
- Showroom mode turns on with `?mode=showroom` and is remembered on that tablet in localStorage, so it survives browser restarts; `?mode=off` ends it. The brief only says "turned on with a URL parameter", so the persistence is my choice. Staff instructions: [`SHOWROOM.md`](SHOWROOM.md).
- "Start fresh" (from "Still browsing?") clears the list and goes to the home page; "New customer" clears the list and stays on the page.
- The header's New customer button is hidden below 768px: showroom mode is for the tablet, and a phone header has no room.

## Testing

- Unit tests also use the Playwright runner (no browser), so only the two packages named under Quality are added: `@playwright/test` and `@axe-core/playwright`.
- The accessibility check fails on axe "serious" or "critical" WCAG 2.1 AA issues, and on any script error. Lighthouse is run by hand; results are in [`TESTING.md`](TESTING.md).
- `[PHOTO: …]` placeholder labels are drawn with CSS generated content, so they never become part of a button's accessible name (axe `label-content-name-mismatch`).

## Internal pages

`/styleguide` shows every token and shared component for review. It is `noindex` and not linked from the menus.

## Logo

Until the client sends SVGs, the header and footer use the approved ivory/gold logo PNG taken from the reference mockup (`src/assets/brand/logo-on-green.png`).

## Reference Home mockup

[`Files/Website prompts/Sri Skanda Home Mockup – Home page ( reference ).html`](Files/Website%20prompts/Sri%20Skanda%20Home%20Mockup%20–%20Home%20page%20(%20reference%20).html) is a visual reference only. Its code is a bundled design-tool export and is not reused. What it establishes:

- Easing `cubic-bezier(.22,1,.36,1)` everywhere.
- `rise`: fade + 16px rise, 0.8s, 80ms stagger, on page load.
- Brand marquee: CSS, 40s loop, pauses on hover.
- Cards lift 4px with a soft shadow; images zoom to 1.04 over 0.6s; arrows nudge 4px.
- Text links: underline grows from the left over 0.2s.
- Focus: gold ring on green, green ring on inputs. Reduced motion turns off `rise` and the marquee.
- Trust Frame: gold rounded border with a label in the bottom gap.

The brief also asks for things the mockup lacks: tile reveal, Trust Frame drawing animation, scroll-triggered reveals, flip cards, star fly-to-header, finish sheen, mega menu and drawers.

- **Trust Frame draw (changed from the brief, 2026-11-10):** the brief says the line starts at the bottom gap and meets at the top. Instead, the line now starts at the **top centre and draws down both sides to the label**, and the label fades in (300ms) as the lines reach it. The draw is chained after the entrance of the content around it: it starts about 60% into that content's `rise` (page load) or scroll reveal, so the content settles first and the line follows. A frame with no entrance around it (the Gallery dialog, the My Selection panel) draws when first seen. Reduced motion shows the finished frame at once.
- **Scroll lock without a sideways shift:** drawers, the My Selection sheet and the mobile menu lock page scrolling through `src/scripts/scroll-lock.ts`. It adds the scrollbar's width back as padding on `<html>` and on the fixed header (`--lock-pad`), so the page doesn't jump right when an overlay opens. (`scrollbar-gutter: stable` was tried and doesn't hold once `<html>` has `overflow: hidden`.)

## Design changes from the brief

- Eyebrows (the small uppercase labels above headings) have no gold hairline and no section numbers. Home shows "Shop by category", not "02 — Shop by category". Changed 2026-11-09 at the user's request; overrides the brief's Eyebrow typography note and signature touch 8 (Section numbering). The "·" separators, as in "Tiles · Granite · Bathware", stay.
- Where two plain ivory sections meet, the second gets a thin beige line across its top (`.section.divided` in `global.css`), so the 256px desktop gap reads as a break. Spacing is unchanged. Joins that already change colour or have a line are left alone. Home's Shop by category → Shop by space join has no line (the tile-grid background already marks it). Blocks that are not `.section` count too: Home hero → Shop by category, and the Visualizer embed → How it works, both with 96px either side of the line. Brands keeps its compact 96px padding, and Real homes below uses 96px on top to match, so that line sits evenly at every screen size. Added 2026-11-09.
- Every page has a back-to-top button, stacked above the floating WhatsApp button. It is smaller (44px), with an ivory surface, green border and green up arrow, so WhatsApp stays the main floating action. It appears only after 1.5 screens of scrolling, so short pages never show it, and it follows WhatsApp's hide rules (drawer or menu open, showroom mode). Added 2026-11-09 at the user's request; not in the brief.
- Breadcrumbs use a neutral grey `#6b6b6b` (5.1:1 on ivory) instead of the green-tinted muted colour; the one colour outside the brief's palette. Collection cards put Enquire (outlined) left and View (filled green, no arrow, changed 2026-11-10) right; the colour panel's "Try in 3D" is a filled button. On collection cards, Enquire and View each take half the row (44px tall). Where Enquire is a card's only button it is filled green: on product cards it spans the full width, on decor tiles it sits on the right (changed 2026-11-10). Added 2026-11-09 at the user's request.
- Desktop header (1200px and wider): the nav links (Products, 3D Visualizer, Gallery, About, Contact) sit on the right, just before search, My Selection and Enquire Now; the logo stands alone on the left. The brief and the mockup put the links beside the logo. Changed 2026-11-30 at the user's request; a centred-logo layout was previewed and not chosen.

## Quality

| Area | Decision |
|---|---|
| Tests | Playwright for key flows: save to My Selection, WhatsApp message content, filters updating the URL, Showroom mode reset. axe accessibility checks on every page. |
| Performance | Lighthouse run by hand before launch. Targets from the brief: Home under 2.5s on 4G, 60fps on a mid-range tablet. |
| CI | Run the tests on GitHub Actions once the repo is set up. |

## Workflow

| Area | Decision |
|---|---|
| Repo | https://github.com/aswin-dev-fsd/sri_skanda_traders_v1, branch `main` plus feature branches. |
| Commits | `<type>(<scope>): <short description>`, types `feat`, `fix`, `refactor`, `test`, `docs`, `chore`, `config`. |
| Process | One task at a time. The user reviews each task before the next one starts. |
| Changelog | One file per day in [`changelogs/`](changelogs/), named `YYYY-MM-DD.md`. |

## Task order

Status is updated in the same commit that finishes each task (the commit hash is added in the next one).

| # | Task | Status |
|---|---|---|
| 1 | Project setup: Astro, TypeScript, fonts, design tokens, `site.ts` | ✅ Done · `f98eb63` |
| 2 | Shared shell: header (with mega menu), footer, floating WhatsApp button | ✅ Done · `83f0927` |
| 3 | Shared components: buttons, chips, cards, toast, Trust Frame | ✅ Done · `c30673b` |
| 4 | Catalogue schema plus placeholder data | ✅ Done · `7ba9260` |
| 5 | My Selection store and drawer, enquiry drawer | ✅ Done · `13c56eb` |
| 6 | Home page, section by section | ✅ Done · `ac26f44` |
| 7 | Products listing with filters | ✅ Done · `0e7d8c6` |
| 8 | Collection page, plus the bathware variant | ✅ Done · `0874f77` |
| 9 | 3D Visualizer page | ✅ Done · `27075a8` |
| 10 | My Selection page, plus the print view | ✅ Done · `d7aabc9` |
| 11 | Contact page | ✅ Done · `656ae2f` |
| 12 | About page | ✅ Done · `7c3efa7` |
| 13 | Gallery page | ✅ Done · `d29f9ef` |
| 14 | Search, Showroom mode | ✅ Done · `d8d5089` |
| 15 | Tests, accessibility and Lighthouse pass | ✅ Done · `3e1a3b8` |
| 16 | Real photos on the Home page: first 8 slots (see `MEDIA-PLAN.md` → Home) | ✅ Done · `4966cf1` |
| 17 | Organize frontend and backend, and build staff tile uploads with Neon | ✅ Done · `f0dc01c` |
| 18 | Admin foundation: users table and `npm run admin:user`, `/admin` sign-in, S3-compatible storage with direct uploads (R2 for testing), tile photos moved out of Neon | ✅ Done |
| 19 | Catalogue in Neon: brands, tile collections and colours, products; one-time YAML import; the site build reads from Neon | ⏳ Next |
| 20 | Admin screens: lists with search and filters, edit forms, photos, draft and publish, Bin with 30-day restore | Planned |
| 21 | Rebuild on publish: deploy hook, "Updating site…" status, batched rebuilds | Planned |
| 22 | Move the site, API and storage to AWS | Planned |
| 23 | PDF import assistant (optional; needs `pdfjs-dist` and an AI API key approved) | Optional |

Unplanned: `5ded719` fix(deploy), launch check made opt-in for Vercel.
