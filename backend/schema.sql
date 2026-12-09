CREATE TABLE IF NOT EXISTS admin_users (
  id uuid PRIMARY KEY,
  username text NOT NULL UNIQUE CHECK (username ~ '^[a-z0-9][a-z0-9._-]{1,31}$'),
  name text NOT NULL,
  password_hash text NOT NULL,
  session_version integer NOT NULL DEFAULT 1,
  disabled boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS admin_sign_in_failures (
  key text PRIMARY KEY,
  failures integer NOT NULL,
  first_failure timestamptz NOT NULL
);

-- Photos live in S3-compatible storage; this table only records where. A recrop is a new row
-- that shares its original's master file, so published SKUs keep their photos until republished.
CREATE TABLE IF NOT EXISTS media (
  id uuid PRIMARY KEY,
  master_key text NOT NULL,
  display_key text NOT NULL UNIQUE,
  width integer CHECK (width BETWEEN 1 AND 10000),
  height integer CHECK (height BETWEEN 1 AND 10000),
  ready boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS tile_uploads (
  id uuid PRIMARY KEY,
  sku text NOT NULL UNIQUE CHECK (sku ~ '^[A-Z0-9][A-Z0-9._/-]{0,63}$'),
  draft jsonb NOT NULL,
  published jsonb,
  archived boolean NOT NULL DEFAULT false,
  version integer NOT NULL DEFAULT 1,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Only served photos from the database; photos now load straight from storage.
DROP INDEX IF EXISTS tile_uploads_published_photos
