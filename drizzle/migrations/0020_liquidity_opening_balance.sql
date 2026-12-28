ALTER TABLE public.site_settings
  ADD COLUMN IF NOT EXISTS liquidity_opening_balance numeric NOT NULL DEFAULT 0;