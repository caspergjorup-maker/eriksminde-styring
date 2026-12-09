ALTER TABLE public.contracts ADD COLUMN building_ids uuid[] NOT NULL DEFAULT '{}';
UPDATE public.contracts SET building_ids = ARRAY[building_id] WHERE building_id IS NOT NULL;
CREATE INDEX contracts_building_ids_idx ON public.contracts USING gin (building_ids);