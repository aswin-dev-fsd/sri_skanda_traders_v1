CREATE TABLE IF NOT EXISTS tile_upload_photos (
  id uuid PRIMARY KEY,
  master bytea NOT NULL CHECK (octet_length(master) <= 1200000),
  display bytea NOT NULL CHECK (octet_length(display) <= 650000),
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

CREATE INDEX IF NOT EXISTS tile_uploads_published_photos
  ON tile_uploads USING gin ((published -> 'photos'))
  WHERE published IS NOT NULL AND NOT archived;
