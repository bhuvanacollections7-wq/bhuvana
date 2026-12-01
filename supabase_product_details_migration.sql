-- Product details: Tamil name, size/colour variants, and "visible in billing".
-- Run once in the Supabase SQL editor.
-- Safe to run more than once.

ALTER TABLE public.products ADD COLUMN IF NOT EXISTS name_ta             TEXT;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS variants            JSONB   NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS show_in_billing     BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS barcode             TEXT;

-- Make the new columns visible to the API right away.
NOTIFY pgrst, 'reload schema';
