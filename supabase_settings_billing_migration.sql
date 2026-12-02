-- Store Settings: billing defaults, stock alarm switches and changeable passcodes.
-- Safe to run more than once.

-- 1. Billing defaults (every new bill starts with these; staff can still change one bill)
ALTER TABLE public.store_settings ADD COLUMN IF NOT EXISTS bill_type  TEXT NOT NULL DEFAULT 'gst'
  CHECK (bill_type IN ('gst', 'non_gst'));
ALTER TABLE public.store_settings ADD COLUMN IF NOT EXISTS tax_mode   TEXT NOT NULL DEFAULT 'inclusive'
  CHECK (tax_mode IN ('inclusive', 'exclusive'));
ALTER TABLE public.store_settings ADD COLUMN IF NOT EXISTS gst_rate   NUMERIC(5,2) NOT NULL DEFAULT 5
  CHECK (gst_rate >= 0 AND gst_rate <= 28);

-- 2. Inventory stock alarm
ALTER TABLE public.store_settings ADD COLUMN IF NOT EXISTS low_stock_alarm BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE public.store_settings ADD COLUMN IF NOT EXISTS alarm_sound     BOOLEAN NOT NULL DEFAULT true;

-- 3. Passcodes, stored as bcrypt hashes. The table has row-level security on and NO policies,
--    so the app's public key can never read it; the app only calls the two functions below.
CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

CREATE TABLE IF NOT EXISTS public.app_passcodes (
  role       TEXT PRIMARY KEY CHECK (role IN ('admin', 'staff')),
  hash       TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE public.app_passcodes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.app_passcodes FROM anon, authenticated;

-- Returns 'admin', 'staff' or NULL.
CREATE OR REPLACE FUNCTION public.verify_passcode(p_passcode TEXT)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_role TEXT;
BEGIN
  SELECT role INTO v_role
  FROM public.app_passcodes
  WHERE hash = extensions.crypt(p_passcode, hash)
  ORDER BY CASE role WHEN 'admin' THEN 0 ELSE 1 END
  LIMIT 1;
  RETURN v_role;
END;
$$;

-- Changes the admin or staff passcode after checking the current admin passcode.
CREATE OR REPLACE FUNCTION public.set_passcode(p_admin_passcode TEXT, p_role TEXT, p_new TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
BEGIN
  IF p_role NOT IN ('admin', 'staff') THEN
    RAISE EXCEPTION 'Unknown role';
  END IF;
  IF p_new IS NULL OR length(p_new) < 4 OR p_new ~ '\s' THEN
    RAISE EXCEPTION 'Passcode must be at least 4 characters with no spaces';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.app_passcodes
    WHERE role = 'admin' AND hash = extensions.crypt(p_admin_passcode, hash)
  ) THEN
    RETURN FALSE;
  END IF;
  INSERT INTO public.app_passcodes (role, hash, updated_at)
  VALUES (p_role, extensions.crypt(p_new, extensions.gen_salt('bf')), NOW())
  ON CONFLICT (role) DO UPDATE SET hash = EXCLUDED.hash, updated_at = NOW();
  RETURN TRUE;
END;
$$;

REVOKE ALL ON FUNCTION public.verify_passcode(TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.set_passcode(TEXT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.verify_passcode(TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.set_passcode(TEXT, TEXT, TEXT) TO anon, authenticated;

-- Starting passcodes (the app's current ones). Change them in Store Settings > Passcodes.
INSERT INTO public.app_passcodes (role, hash)
VALUES ('admin', extensions.crypt('admin123', extensions.gen_salt('bf'))),
       ('staff', extensions.crypt('staff123', extensions.gen_salt('bf')))
ON CONFLICT (role) DO NOTHING;
