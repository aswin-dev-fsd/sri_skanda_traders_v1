# Catalogue backend

The admin panel (`/admin`) and the catalogue API (`/api/admin`, `/api/tiles`). Code is plain Node.js 24 with no npm packages: Neon Postgres holds the data, and S3-compatible storage holds the photos (Cloudflare R2 while testing, Amazon S3 in production).

| File | What it does |
|---|---|
| `admin.mjs` | `/api/admin`: session, sign in, sign out |
| `tiles.mjs` | `/api/tiles`: public tile catalogue and the admin's tile actions |
| `auth.mjs` | Users, scrypt password hashes, signed session cookie, sign-in lockout |
| `storage.mjs` | Signed upload and download links for S3-compatible storage (AWS Signature V4) |
| `neon.mjs` | Neon SQL over HTTPS |
| `users.mjs` | `npm run admin:user`, the developer's command for admin users |
| `migrate-photos.mjs` | One-time move of photos out of Neon into storage |
| `schema.sql`, `init-db.mjs` | Tables; `npm run db:init` creates or updates them |
| `local.mjs` | Runs the API inside `npm run dev` and `npm run preview` |

Vercel runs the API from `api/admin.mjs` and `api/tiles.mjs` at the repository root.

## Settings

Copy `.env.example` to `.env` at the repository root, and set the same names in the host's environment settings.

| Name | Value |
|---|---|
| `DATABASE_URL` | Neon connection string |
| `ADMIN_SESSION_SECRET` | Random text, at least 32 characters. Make one with `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"`. Changing it signs everyone out. |
| `STORAGE_ENDPOINT` | R2: `https://<ACCOUNT_ID>.r2.cloudflarestorage.com` · S3: `https://s3.<region>.amazonaws.com` |
| `STORAGE_REGION` | R2: `auto` · S3: the bucket's region, e.g. `ap-south-1` |
| `STORAGE_BUCKET` | Bucket name |
| `STORAGE_ACCESS_KEY_ID`, `STORAGE_SECRET_ACCESS_KEY` | An access key that can read and write that bucket only |
| `MEDIA_PUBLIC_URL` | Where customers load photos from: the bucket's public URL, or a CDN in front of it |

## Set up Cloudflare R2 (testing)

1. In the Cloudflare dashboard, open **R2 Object Storage** and **Create bucket** (e.g. `sri-skanda-media-test`).
2. In the bucket's **Settings → Public access**, allow the **R2.dev subdomain** and copy its URL (`https://pub-….r2.dev`) into `MEDIA_PUBLIC_URL`. Cloudflare rate-limits r2.dev addresses, so they are for testing only; production uses a domain or CDN.
3. In **Settings → CORS policy**, add the following, listing every site address that uploads photos:

   ```json
   [
     {
       "AllowedOrigins": ["http://localhost:4321", "http://localhost:4322", "https://sriskandatradersv1.vercel.app"],
       "AllowedMethods": ["GET", "PUT"],
       "AllowedHeaders": ["content-type"],
       "MaxAgeSeconds": 3600
     }
   ]
   ```

4. In **R2 → Manage API tokens → Create API token**, choose **Object Read & Write** for that bucket only. Copy the Access Key ID, Secret Access Key and the S3 endpoint into `.env`.

## Set up the database and users

From the repository root:

```sh
npm run db:init                                   # create or update the tables
npm run admin:user -- add aswin "Aswin"           # prints a password once
npm run admin:user -- add showroom "Showroom Staff"
npm run dev                                       # then open http://localhost:4321/admin
```

Only the developer manages users, from this command:

| Command | Does |
|---|---|
| `npm run admin:user -- list` | Show every user |
| `npm run admin:user -- add <username> <full name>` | Create a user and print their password |
| `npm run admin:user -- reset <username>` | New password; signs them out everywhere |
| `npm run admin:user -- disable <username>` / `enable <username>` | Block or allow sign-in |
| `npm run admin:user -- signout <username>` | Sign them out on every device |

Give each password to its person privately. Passwords are stored only as scrypt hashes. After 5 wrong passwords for one username from one address (or 20 from one address), that address waits 15 minutes.

## Test checklist

Run through this locally (`npm run dev`, http://localhost:4321) and again on the deployed site.

| # | Do | Expect |
|---|---|---|
| 1 | Open `/admin` | Sign-in form; nothing else shows |
| 2 | Sign in with a wrong password | "Check your username and password." |
| 3 | Sign in with the right one | Your name in the green bar; the overview card **Tile SKUs** |
| 4 | Open **Tile SKUs**, enter a test SKU ID (e.g. `TEST-001`), area and category | |
| 5 | **Add photos**: pick 2–3 JPEG, PNG or WebP photos | "Uploading photo 1 of 3…", then the photos in the tray. In the R2 bucket's **Objects**, `tiles/<id>/master.jpg` and `display.jpg` for each |
| 6 | **Crop** one photo, move a slider, **Apply crop** | "Crop applied…"; a new `tiles/<id>/display.jpg` in the bucket, but no new master |
| 7 | Choose a **Main photo**, then **Save draft** | "Draft saved."; the SKU is listed as Draft; `/tiles/catalogue` does not show it |
| 8 | **Publish** | "Published. This SKU is live."; the SKU ID locks |
| 9 | Open `/tiles/catalogue`, the area's tile page (e.g. `/tiles/living-room`) and the header search for `TEST-001` | The SKU with its main photo; its page shows every photo |
| 10 | Right-click a photo on the site → open image in new tab | The address starts with `MEDIA_PUBLIC_URL` (the r2.dev address), not `/api/` |
| 11 | Back in the admin: **Archive SKU** | It leaves the public pages; **Restore SKU** brings it back |
| 12 | **Sign out**, then open `/admin/tiles` | Sign-in form |
| 13 | Run `npm run admin:user -- disable <username>`, then try to sign in | Refused; `enable` lets them in again |
| 14 | Open `/staff/tiles` | Redirects to `/admin/tiles` |

If photos fail at step 5 with "could not be uploaded", the bucket's CORS policy is missing the site's address (see Set up Cloudflare R2, step 3). If the browser console shows a 403 from the storage address, check the API token's bucket and the `STORAGE_*` settings.

## Moving from the old setup (before task 18)

The old setup kept photos inside Neon and staff passcodes in `TILE_STAFF_ACCOUNTS`.

1. Set the new settings above, then run `npm run db:init`.
2. Add users with `npm run admin:user -- add`.
3. Run `npm run db:migrate-photos`. It copies every photo into storage and can be run again safely.
4. Check a few SKUs in `/admin/tiles`, then run `npm run db:migrate-photos -- --drop-old` to delete the old photo table and free the database space.
5. Remove `TILE_SESSION_SECRET` and `TILE_STAFF_ACCOUNTS` from the host's settings.

## How photos are stored

1. The browser compresses each photo into an uncropped master (up to 2400 px, under 1.2 MB) and a display copy (up to 1600 px, under 650 KB).
2. `photo-start` records the photo and returns signed upload links that work for 10 minutes. The browser uploads both files straight to storage, so the API never carries file bytes.
3. `photo-finish` checks that each file arrived, is a JPEG and is within its size limit. It deletes a file that fails; a file that passes can be used in an SKU.
4. A recrop uploads only a new display copy, which reuses the original master. Draft and published SKUs keep their own photo lists, so a live SKU changes only when it is published again.
5. Customers load photos from `MEDIA_PUBLIC_URL`. Neither the API nor the database is involved.

Photo files are named `tiles/<random id>/master.jpg` and `display.jpg`. The bucket is public, but the names cannot be guessed, and masters are never listed publicly. Photos that are removed, replaced or never finished stay in storage until the Bin and clean-up arrive (task 20).
