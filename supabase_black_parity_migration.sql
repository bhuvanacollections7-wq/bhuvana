-- Columns used by the shared Store Settings (billing defaults + stock alert), ported from Mr.Black.
-- Safe to run more than once.
ALTER TABLE public.store_settings ADD COLUMN IF NOT EXISTS gst_default       BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE public.store_settings ADD COLUMN IF NOT EXISTS low_stock_default INTEGER NOT NULL DEFAULT 0;
-- Bhuvana starts bills as GST invoices (bill_type = 'gst' from the earlier settings migration).
UPDATE public.store_settings SET gst_default = (COALESCE(bill_type, 'gst') = 'gst') WHERE id = 1;
