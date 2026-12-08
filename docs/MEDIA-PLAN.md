# Media plan

Where the client's real photos and videos go on the site. Written 2026-12-05 from a review of every file in the source folder. Nothing has been added to the site yet; each placement becomes its own task.

## Source

All files live **outside the repo**, in `D:\DreamLand\Projects\Sri Skanda Traders\Files\`:

| Folder | What | Size |
|---|---|---|
| `Skanda Photos and Videos\Showroom 18-11-2026\` | Shoot 1, 18 Nov 2026: 46 video clips (`C3314`–`C3364`) in 7 subfolders, one per topic (`01 Evening walkthrough 16-9` to `07 Pooja corner`, matching the video groups below) | 6.4 GB |
| `Skanda Photos and Videos\Showroom 18-11-2026\Photos\` | Shoot 1: 52 photos (`V_C04235`–`V_C04330`) in `Shopfront\` (20) and `Bathroom display bays\` (32) | 420 MB |
| `Skanda Photos and Videos\Projects & Testimonials 24-11-2026\` | Shoot 3, 24 Nov 2026: 121 video clips (`C3419`–`C3558`) in 7 subfolders, one per place: 3 testimonials, 5 projects and the showroom | 12.5 GB |
| `Skanda Photos and Videos\Projects & Testimonials 03-12-2026 & 04-12-2026\` | Shoot 2, 3–4 Dec 2026: 75 video clips (`C3785`–`C3876`), 25 photos (`V_C05715`–`V_C05747`) in 10 subfolders: one per place A–I (`01 Aero Engineers builder office` to `09 Man in cream shirt`), plus `10 Showroom family choosing (photos)` | 11.4 GB |

Each clip's `M01.XML` sits beside it, and file names are the camera's own, so a clip number below is enough to find it.
| `Logo\` | 9 logo PNGs (same files as `docs/Files/Logo/`) | 3.4 MB |
| `Photos and Videos Zips\` | The Google Drive zips both shoots came in; everything in them is already extracted | 18 GB |

Camera: Sony A7 IV, FE 24–105 mm F4 (shoot 3: E 17–28 mm F2.8). Photos 7008 × 4672 JPEG (7–12 MB). Video 1920 × 1080, 50 fps, H.264, about 100 Mbps, with camera sound (testimonial speakers wear clip-on mics; levels are healthy, about −14 to −18 dB average).

**Most videos are vertical (9:16).** The camera stores them as 1920 × 1080 with a 90° rotation flag, so they play upright as 1080 × 1920. Only these are landscape (16:9): C3360, C3361, C3362, C3363, C3364 and C3796. Any export must keep the rotation (ffmpeg does by default).

Gaps in the numbering, not in the Drive zips either (probably deleted by the photographer): videos C3331, C3332, C3341, C3343, C3345, C3431–C3433, C3436, C3437, C3444, C3445, C3464–C3466, C3471, C3495, C3496, C3503, C3527, C3535, C3544, C3548, C3557, C3830, C3869; photos V_C04237, 04239, 04241, 04258–04298, 05724.

Removed by the user on 2026-12-05 (trashed on Drive, local copies in the Recycle Bin), all from shoot 2: videos C3814–C3816, C3818, C3819, C3821, C3823, C3824, C3855, C3857, C3860, C3861, C3863, C3864, C3874; photos V_C05717–V_C05723.

## Permissions

The user confirmed on 2026-12-05 that the site may show everything in these files, including:

- people who can be recognised (staff, workers, customers, testimonial speakers),
- third-party brand signage and banners (Dali Ceramico, Oragress, KAG Tiles, JSW),
- the KAG banners with a celebrity, "30% Offer" and "25 Years",
- the showroom notices ("Photos and video not allowed", "No credit · No return · No exchange").

These are allowed, not required: pick the cleanest frames anyway. Offers and prices still stay off the site (enquiry-only, see `DECISIONS.md`).

## Before anything goes in the repo

- **Photos:** export a web master at 2400 px on the long side (about 0.5–1 MB) into `src/assets/`, and let Astro make the sizes. Never commit the 7008 px originals.
- **Videos:** re-encode each one: H.264 (plus an optional WebM), 1080 px on the long side or 720 px, about 2–4 Mbps, sound removed except for testimonials. Add a poster frame for each. A 60–90 s clip at 3 Mbps is about 25–35 MB.
- **Hosting videos:** the repo and Vercel can serve a few short loops, but the testimonials (up to 3.5 minutes each) are better on YouTube (unlisted) or a video host. To decide before the Gallery task.
- **Testimonial captions:** the site's copy is English. If the speakers talk in Tamil (not yet checked by ear), add English subtitles and use a short translated quote on the review cards.
- Exterior photos lean (wide-angle): correct the verticals when exporting.

---

## Shoot 1: showroom, 18 Nov 2026

### Photos (52, landscape exteriors and portrait bays)

| Group | Files | What it shows | Use |
|---|---|---|---|
| Shopfront, straight-on | 04238, 04240, **04242**, **04243** | Full facade, wood-look cladding, logo with "People's Trust", "TILES · BATHWARE · ADHESIVES & EPOXY" | Best exteriors. Hazy sky, overhead wires |
| Shopfront, angled | 04235, 04236, 04244, 04248–04253 | Corner views; 04253 low dramatic angle | Good; some have a gym board or parked car |
| Shopfront, blocked | 04245, 04246, 04247 | Ambulance, auto, gym board in front | Skip |
| Entrance close-up | 04254, 04255 | Tamil logo and glass entrance | "Find us" shot |
| Godown and delivery | **04256**, 04257 | Container truck in the yard; unloading boxes | Free delivery |
| Bathroom display bays (portrait) | 04299–04330 | 9 bays, listed below; a "Dali Ceramico · Where Wisdom Shapes Spaces" strip at the bottom | Clean, well lit |

The 9 bays (best shot first):

1. Grey marble, ivory centre panel, WC: **04299**, 04300, 04301
2. Black-and-gold marble, cream centre: **04302**, 04303–04305
3. White marble, black cloud-marble feature, wooden X vanity with vessel basin: **04306**, 04307, 04308
4. Dark glossy wood-grain, white centre: **04310**, 04309, 04311
5. Blue-grey onyx, pedestal basin and chrome tap (close-ups): **04312**, 04313
6. Ivory onyx with a pastel leaf decor strip: **04314**, 04315–04318
7. Grey marble with a lotus decor strip: **04319**, 04320–04323
8. Ivory with a black-marble centre strip: **04325**, 04324, 04326
9. Charcoal and beige textured linear tiles: **04329**, 04327, 04328, 04330

### Videos (46; vertical unless marked 16:9)

| Group | Clips | What's in them |
|---|---|---|
| **Evening walkthrough (16:9)** | **C3362** (32 s), **C3363**, **C3364**, **C3360**, **C3361** | Through the glass doors with warm lights, the lobby with the Murugan painting, the bathware aisle with staff helping customers, the main tile aisle, the wood-look floor area. C3363 and C3364 are smooth wide aisle shots |
| Delivery | **C3315**, **C3316**, C3317, C3318, C3319, **C3320**, **C3328** | Workers lifting tile boxes off a lorry and out of a container; container lorry in the yard; a small truck loaded at the shopfront (C3328) |
| Arrival and lobby | **C3321**, **C3322**, **C3323**, C3353 | Walk-in from the road under the logo emblem; the lobby with the patterned floor, Skanda logo and reception; staff at the glass door (C3353) |
| Staff at work | **C3324**, **C3354** | Staff and customers round the lounge tables by the front glass |
| Aisles | **C3325**, C3327, **C3330**, C3333, **C3334**, **C3335**, C3355 | Long aisles of wall bays and floor displays; customers walking through (C3334, C3335) |
| Staff with customers | C3336, **C3337**, **C3338**, C3339 | A staff member and a woman colleague showing wall tiles to two customers |
| Displays | C3314 (lotus decor bay), C3326 (wall-tile bays), C3340 (lit large-slab panels), C3342 (bathroom bay), C3356, C3357 (bays) | Detail and B-roll |
| Slab racks | C3344, C3346–C3352 | Large-slab sliding racks ("Where Technology Transforms Your Space"); C3352 pulls out a slab |
| Shopfront | C3329 | Facade with the lorry passing |
| Pooja corner | C3358, C3359 | Murugan and Tanjore paintings in the bathware area |

---

## Shoot 3: projects, testimonials and the showroom, 24 Nov 2026

121 vertical clips (`C3419`–`C3558`), one day, seven places, sorted into one subfolder each under `Skanda Photos and Videos\Projects & Testimonials 24-11-2026\`. Each clip keeps its `M01.XML` beside it. Times are IST. Names come from signboards in the footage; confirm each with the client before publishing.

| # | Place (subfolder) | Clips | Testimonial | B-roll and what's tiled |
|---|---|---|---|---|
| J | **C.S. Engineering office** (`01 CS Engineering office`), 12:31–13:05. Signboard: "C.S. Engineering (Spares Exports) · Surya Civil UP (Civil & Road Contractors) · S.R.S. Trust Office" | C3419–C3449 (24) | **C3420** (2 min 3 s), **C3423** (63 s), C3419 (23 s), man in a white shirt at a dark office desk; C3421, C3422 are under 2 s. Quiet (about −26 dB average): raise it 8–10 dB when exporting | Signboard against pink-brown cladding (C3424–C3427); red brick-look cladding on a low outside wall (**C3429**, C3428, C3430); large L-shaped kitchen, ivory glossy wall tiles, black granite counter, grey cabinets (**C3434**, **C3435**, C3438–C3441); bare rooms and corridor, glossy beige floor (C3442, C3443, C3446–C3449) |
| K | **Royal Meadows layout, KNR Property Developers** (`02 Royal Meadows KNR layout`), 13:06–13:12 | C3450–C3459 (10) | — | A house porch with tiles stacked against the wall, not yet laid (C3450–C3452); white modern house with a blue glass band (C3453, C3454); the layout street (C3455); entrance arch and KNR sign (C3456–C3459) |
| L | **Kannampalayam Special Grade Town Panchayat, new office** (`03 Kannampalayam Panchayat office`), 13:22–13:50. The plaque (C3487, 2.4 s) says it was built under the 2025–26 capital grant scheme and opened 04.03.2026 | C3460–C3488 (25) | **C3474** (71 s), C3476 (23 s), C3473, C3475 (7–8 s): woman in a purple saree at her desk. Her desk board reads "Pushpalatha R…", probably the chairperson. Sound −17 to −20 dB, fine | Columned white front with a red-and-grey paved forecourt (**C3467**, **C3468**, C3460–C3463, C3469, C3470); terracotta-pattern porch floor tiles (**C3472**); office rooms (C3477); **black granite stairs** (**C3478**, C3479); large halls with a glossy beige floor (C3480–C3482); wood-look floor storeroom (C3483, C3484); office doorway (C3485, C3486). C3488: a building seen over a compound wall, maybe not the same place |
| M | **VKS Homes, Vedha layout** (`04 VKS Homes Vedha`), 15:40–16:09 | C3491–C3516 (23) | **C3513** (59 s), C3512 (8 s): man in a purple shirt at the VKS Homes office. Sound about −16 dB, fine | L-shaped kitchen with onyx-look wall tiles and grey cabinets (**C3494**, C3491–C3493); white marble-look wall with a black diamond feature, still being finished (C3497–C3499); bedrooms with a marble-look floor and wardrobes (C3500–C3507); black granite stairs with a glass rail (**C3508**, C3509); house fronts (C3510, C3511); the Vedha entrance wall (**C3515**) and street (C3514, C3516) |
| N | **Commercial building, name not known** (`05 Commercial building (name TBC)`), 16:49–16:54 | C3517–C3520 (4) | — | Large empty hall with granite-clad pillars (C3517, **C3518**); beige wall-tile dado (C3519); 3-storey shell (C3520) |
| O | **Madhuram Veg Restaurant, Dhivyam Hall** (`06 Madhuram Veg Restaurant`), 17:37–18:03 | C3521–C3543 (21) | — | Day front and road sign (C3521–C3523); entrance and dining hall (C3524, C3525); grey wall tiles with lettering (C3526); pink-tiled pillar (C3528); **patterned blue encaustic-look floor** (**C3529**, **C3530**); stone-look wall tiles with a decorative border strip (C3531–C3533, C3537); **brown wood-look wall tiles behind the wash basins, black granite counter** (**C3534**, C3536); **evening front with the lights on** (**C3538**–C3543); evening road sign (C3540) |
| P | **Sri Skanda showroom** (`07 Skanda showroom`), 14:32 and 18:19–18:28 | C3489, C3490, C3545–C3558 (14) | — | A customer in an orange saree walking the bathware aisle (C3489, C3490, 18 s); aisle walkthroughs past the Dali banners (**C3545**, 18 s; C3546, 23 s, swings round); Johnson bathware bay, WCs and shower panels (**C3547**, C3549, C3553, C3554); basin wall on green tiles (**C3550**–C3552); lit large-slab panels (C3555, C3558); tile bays with floor samples (**C3556**) |

---

## Shoot 2: testimonials and projects, 3–4 Dec 2026

Grouped by place and time; each place A–I has its own subfolder, numbered 01–09 in the same order. Names come from signboards in the footage; confirm each with the client before publishing.

### Places and testimonials

| # | Place | Clips | Photos | Testimonial | B-roll and what's tiled |
|---|---|---|---|---|---|
| A | **Aero Engineers and Builders** (builder's office), 3 Dec | C3785–C3788 | — | **C3785** (2 min 24 s), builder seated at his desk | Awards shelf (C3786); a Sri Skanda staff member in a teal uniform hands him a framed gift (C3788) |
| B | **Memorial hall and home** (yellow "Guru Pooja Vizha" banner; gate banner names a Swami Sachidananda memorial), 3 Dec | C3789–C3809 | 05715, 05716 | **C3791** (72 s, man in white shirt, black trousers), **C3797** (3 min 23 s, man in white shirt, cream trousers), both in front of the stage | Large hall floor from the balcony (C3793–C3796, 05715, 05716; C3796 is 16:9); granite staircase (C3792); terrazzo-look bathrooms (C3798, C3799); dining hall with patterned floor (C3805–C3809); building and courtyard pavers (C3803, C3804); donor name boards on doors (C3800–C3802). |
| C | **Sulur Town Panchayat commercial complex**, 3 Dec | C3810–C3813 | — | — | Corridor and stair tiles, shopfronts |
| D | Office with deity pictures, 4 Dec | C3817 | — | **C3817** (73 s), older man in white shirt at a desk | — |
| E | Two men standing, 4 Dec | C3820 | — | **C3820** (58 s), older man in a striped shirt with a bearded man in a cream shirt (the bearded man also appears with staff in shoot 1, C3337–C3339) | — |
| F | **NR Mahal A/C** (wedding hall), 4 Dec | C3822–C3837 | — | **C3822** (72 s), man at a table; more answers in C3825–C3828 (10–17 s each) | Building front with paved forecourt (C3829–C3834), stone steps (C3835), empty hall with marble-look floor (C3836, C3837) |
| G | Home 1, 4 Dec | C3838–C3854 | 05733–05739 | **C3838–C3840** (12–16 s each), man in a yellow shirt on a sofa | House exterior (05733, 05734); bedroom, onyx-look floor (C3841–C3844, 05737); bathroom, blue-grey onyx walls and dark floor (C3845, C3846, 05735, 05736); kitchen, black granite counter and beige marble walls (C3847–C3849, 05738, 05739); staircase, granite treads and grey floor (C3850–C3852); textured wall tiles (C3853); stone-look cladding on an outside wall (C3854) |
| H | Home 2, 4 Dec | C3856–C3873 | 05740–05746 | **C3856** (31 s) plus C3858, C3859, C3862 (18–21 s), woman in a purple churidar on her sofa | Living room with a large glossy marble-look floor and marble TV wall (C3867–C3873, 05740–05742); kitchen with statuario walls and black granite (C3865, 05744–05746); black granite staircase (C3866, 05743) |
| I | Man in a cream shirt, 4 Dec, evening | C3875, C3876 | 05747 | **C3875** (52 s), standing by a road with new houses | Photo 05747: a house under construction |

### Other photos from shoot 2

| Files | What it shows |
|---|---|
| **05725–05732** | A family choosing tiles in the showroom with a staff member, by the floor display tables (3 Dec evening) |

---

## Logo

`Files\Logo\` holds 9 PNG versions (2420–2836 px, transparent), the same files as `docs/Files/Logo/`. No SVG yet, so `DECISIONS.md` → Logo still applies.

| File | Look | Use on |
|---|---|---|
| `Group 108.png` | Boxed; gold mark, ivory SKANDA, gold TRADERS, "People's Trust", "Tiles · Granite · Bathware" | Green backgrounds (header, footer, bands) |
| `Group 108 no border.png` | No box; white SKANDA, gold lines either side of "People's Trust" | Green backgrounds where the box is too heavy |
| `Group 111.png` / `Group 112.png` | No box; 112 adds "Tiles · Granite · Bathware" | Green backgrounds, compact spots (header) |
| `Group 108 white.png` | Boxed; pure white SKANDA and lines (108 uses ivory) | Green or dark photo backgrounds |
| `Group 108-1.png` | Boxed, green SKANDA, gold elsewhere | **Ivory / light backgrounds** (print view, My Selection print) |
| `All gold.png` | Boxed, all gold | Green only (gold text is allowed only on green) |
| `Group 108-2.png` | Boxed, one colour ivory | Over photos, watermark |
| `Group 108-3.png` | Boxed, one colour charcoal | Light backgrounds, print, single-colour uses |

---

## Placement by page

"S1" is shoot 1 (showroom), "S2" is shoot 2 (testimonials and projects), "S3" is shoot 3 (places J–P: projects, testimonials and the showroom on 24 Nov).

### Home

Placed photos are compressed web masters in `src/assets/photos/`, named after their slot (2400 px long side, or the native 1080 × 1920 for video stills; no camera or GPS data). A real file there replaces the `_temp` stand-in of the same name (`src/lib/photos.ts`).

Sharpness (checked 2026-12-08 on the live site, see `changelogs/2026-12-08.md`): export a photo in the card's own shape (3:4 for space cards). A landscape photo in a portrait card is cropped, shown about 2× wider and comes out soft. Living room (05741) needs a 3:4 re-crop. The kitchen is a video still (1080 px), so it is a little soft at full size but fine at card size; swap it for a camera photo (05739) if it looks soft on a phone.

| Section | Use | Notes |
|---|---|---|
| 01 Hero | Keep the "Try a floor" images | That feature needs the same room with 3 floors, which real photos can't give. Alternative: S2 living room 05740 or an S1 aisle still, and drop the floor swap. The user's choice |
| 02 Shop by category | **Placed 2026-12-08:** Tiles = S2 05740 (Home 2 living room); Granite = S2 05743 (black granite stairs). Still stand-ins: Bathware (option: S1 04306 cropped to the vanity) and Adhesives (no real adhesive shot) | Real files in `src/assets/photos/category-*.jpg` |
| 03 Shop by space | **Placed 2026-12-08:** Living room = S2 05741; Kitchen = S3 C3494 still (VKS onyx-look kitchen, cropped below a loose ceiling wire); Bathroom = S2 05735; Parking = S2 C3829 still (NR Mahal forecourt); Elevation = S2 05733 (cropped to the house front's cladding). Still stand-ins: Bedroom (options: S2 05737, S3 C3500 still) and Outdoor (options: S2 C3803 still, S3 C3429 still) | Real files in `src/assets/photos/space-*.jpg` |
| 04 3D Visualizer band | No change | Before/after slider still needs the AI images |
| 06 Why Sri Skanda ("People's Trust" frame) | S2 05727 or 05729 (family choosing with staff), or S1 C3337 still | Fits "Choose with people you can trust" |
| 07 Brands | Real brands seen: Dali Ceramico, Oragress, KAG Tiles, JSW | Confirm the list and get logo files |
| 08 Real homes | **Placed 2026-12-08:** large photo = S2 05744 (Home 2 kitchen, cropped 4:3 to leave out the pots and boxes). Review cards: still placeholders; short quotes from the testimonials (A, B, F, G, H, I, J, L, M) | `src/assets/photos/real-homes-featured.jpg`. Caption and "Shop this look" need the project name, area and collection |
| 09 Visit our showroom | Optional: S1 04243 (shopfront) beside the map | Not in the brief |

### Gallery

| Tab | Use |
|---|---|
| Projects | One project per place: **Home 2** (05740–05746: living, kitchen, stairs), **Home 1** (05733–05739: exterior, bedroom, bathroom, kitchen), **NR Mahal** (C3829–C3837 stills: front, forecourt, hall), **Memorial hall** (05715, C3805 dining hall, C3792 stairs), **Sulur commercial complex** (C3810, C3811 stills), **C.S. Engineering building** (S3 J: kitchen C3434/C3435, rooms C3442/C3449, brick-look wall C3429), **Kannampalayam Town Panchayat office** (S3 L: front C3467/C3468, porch tiles C3472, granite stairs C3478, hall C3480), **VKS Homes, Vedha** (S3 M: kitchen C3494, feature wall C3498, bedroom C3500, granite stairs C3508, house front C3510), **Madhuram Veg Restaurant** (S3 O: evening front C3538, patterned floor C3529/C3530, wash area C3534, bordered walls C3532), **commercial building** (S3 N: granite pillars C3518; name to confirm). Royal Meadows (S3 K) shows tiles not yet laid, so skip it. Each needs an area name and the tiles used |
| Showroom | Front: S1 04242. Grid: S1 bays (04299, 04302, 04306, 04310, 04312, 04314, 04319, 04325, 04329), lobby (C3322 still), slab racks (C3344 still), lit panels (C3340 still); S3 Johnson bay (C3547 still), basin wall (C3550 still), tile bays (C3556 still). **Walkthrough video (16:9):** C3360/C3361 → C3362 → C3363/C3364, 60–90 s. A **vertical cut** for phones from C3321, C3322, C3325, C3330, C3334, C3337, C3352, plus S3 C3545 (aisle) and C3489 (customer in the bathware aisle) |
| Reviews | **Video testimonials** (vertical, open in the modal): A C3785, B C3791 and C3797, D C3817, E C3820, F C3822, G C3838–C3840, H C3856 (+C3858, C3859, C3862), I C3875, J (S3) C3420 and C3423, L (S3) C3474 (+C3476), M (S3) C3513. Each needs the speaker's name and area. Trim the long ones (B C3797 is 3 min 23 s, J C3420 is 2 min 3 s) to 30–60 s highlights |

### About

| Section | Use | Notes |
|---|---|---|
| 01 Hero (founder/team, "People's Trust") | Interim: S1 C3324 or C3354 still (staff and customers at the lounge tables) | No posed founder or team photo yet |
| 04 How we help | Product selection: S2 05729 (family choosing). Free delivery: S1 C3316 / C3320 stills or 04256. Laying support: S2 C3850 (finished staircase) | |
| 06 The people | Hidden until portraits arrive | Uniformed staff appear in S1 C3353, C3337 and S2 C3788, but there are no portraits |
| 07 Our showroom (1 tall + 2 stacked) | Tall: S1 bay 04314. Stacked: S1 04243 (shopfront) and C3322 still (lobby) | |

### Collection, product and other pages

| Page | Use |
|---|---|
| Collection · "See it laid" | Real rooms from S2 once the client names the collection in each (e.g. the Home 2 living floor, the Home 1 bathroom onyx); S3 likewise (the Madhuram patterned floor C3529, the VKS onyx-look kitchen wall C3494, the Madhuram wood-look wash wall C3534); the S1 bays likewise |
| Bathware product pages | S1 04312, 04313 (pedestal basin and tap), 04306 (vessel basin). In-room shots, not plain product shots |
| Granite product pages | S2 05743, C3866 (black granite stairs), 05738 (kitchen counter), C3850 (granite treads); S3 C3435 (long black granite counter), C3478/C3479 and C3508 (granite stairs), C3518 (granite-clad pillar), C3534 (granite wash counter) |
| Contact | Optional: S1 04254 (entrance) as a "find us" photo; not in the brief |
| Site-wide | Logo files above |

---

## Still missing

- Who the people are: the teal-uniform staff member (S2 C3788), the bearded man (S1 C3337–C3339, S2 C3820), the founder, and each testimonial speaker's name and area (including S3: the C.S. Engineering speaker, the Kannampalayam speaker, probably chairperson Pushpalatha R…, and the VKS Homes speaker).
- The name of the S3 commercial building (C3517–C3520), and whether S3 C3488 belongs to the Kannampalayam office.
- A posed team photo and staff portraits (About → The people).
- The tile collections and codes used in each project and display bay.
- A JSW adhesive product shot.
- Brand logo files (Dali Ceramico, Oragress, KAG, JSW, Johnson).
- A logo SVG.
- The before/after slider images (AI, see `IMAGE-PROMPTS.md`).
