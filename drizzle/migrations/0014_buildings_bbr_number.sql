ALTER TABLE public.buildings ADD COLUMN bbr_number text;
ALTER TABLE public.buildings ADD CONSTRAINT buildings_bbr_number_length CHECK (bbr_number IS NULL OR char_length(bbr_number) <= 60);
COMMENT ON COLUMN public.buildings.bbr_number IS 'Official BBR identifier for the building, typed in by the owner; building_nr stays the number used on the building plan.';