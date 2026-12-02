CREATE SEQUENCE IF NOT EXISTS user_public_ids START WITH 10000000;

ALTER TABLE users
  ADD COLUMN phone TEXT,
  ADD COLUMN phone_discoverability TEXT NOT NULL DEFAULT 'everyone',
  ADD COLUMN public_id TEXT;

UPDATE users
SET public_id = nextval('user_public_ids')::text
WHERE public_id IS NULL;

ALTER TABLE users ALTER COLUMN public_id SET NOT NULL;
ALTER TABLE users ALTER COLUMN public_id SET DEFAULT nextval('user_public_ids')::text;
ALTER TABLE users ADD CONSTRAINT users_phone_key UNIQUE (phone);
ALTER TABLE users ADD CONSTRAINT users_public_id_key UNIQUE (public_id);
ALTER TABLE users ADD CONSTRAINT users_phone_discoverability_check
  CHECK (phone_discoverability IN ('everyone', 'nobody'));
