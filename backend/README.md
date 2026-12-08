# Tile backend

1. Copy the repository's `.env.example` to `.env`. Set `DATABASE_URL` to a Neon PostgreSQL connection string.
2. Generate a session secret with `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"` and set `TILE_SESSION_SECRET`.
3. Generate a separate long random passcode for each staff user. Store only SHA-256 hashes in `TILE_STAFF_ACCOUNTS`, a JSON object mapping usernames to lowercase hashes. To generate a passcode and its hash locally:

   ```sh
   node -e "const c=require('node:crypto'); const passcode=c.randomBytes(24).toString('base64url'); console.log({passcode,hash:c.createHash('sha256').update(passcode).digest('hex')});"
   ```

   Give each user their own passcode. Removing an account or rotating its passcode invalidates its active sessions.
4. From the repository root run `npm run db:init`, then `npm run dev`. Open `/staff/tiles` and sign in. On Vercel, set the same environment variable names in the intended environment. Use a separate Neon branch and staff credentials for previews that need write access.

Enter an SKU ID, area and category. Add up to 12 JPEG, PNG or WebP photos at once, pick the main photo, and crop individual photos as needed. Size-and-finish pairs and their photo overrides are optional. **Save draft** keeps changes private. **Publish** makes the complete update visible to new page loads at `/tiles/catalogue`, in relevant tile listings and in header search. Staff can archive and restore a published SKU. Publishing locks its ID.

Each photo is uploaded after browser compression. Neon stores a compressed uncropped master for recropping and a smaller display JPEG. The current catalogue and its images use Neon so this version needs no separate storage service. Abandoned uploads and previous photo versions consume database storage until cleaned up. Published pages refer to new photo IDs after replacements, and drafts cannot replace the live photo set until published.
