ALTER TABLE public.forest_parcels
  ADD COLUMN field_id uuid REFERENCES public.fields(id) ON DELETE SET NULL,
  ADD COLUMN geometry jsonb,
  ADD COLUMN planting_year integer CHECK (planting_year IS NULL OR (planting_year BETWEEN 1700 AND 2200));

COMMENT ON COLUMN public.forest_parcels.tree_species IS 'Main tree species (hovedtræart) of the parcel';

CREATE UNIQUE INDEX forest_parcels_field_id_key ON public.forest_parcels (field_id) WHERE field_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS forest_activities_parcel_id_idx ON public.forest_activities (parcel_id);

CREATE OR REPLACE FUNCTION public.geojson_area_ha(geom jsonb)
RETURNS numeric
LANGUAGE plpgsql
IMMUTABLE
SET search_path = public
AS $$
DECLARE
  polys jsonb;
  poly jsonb;
  ring jsonb;
  m2 double precision := 0;
  ring_m2 double precision;
  poly_m2 double precision;
  n integer;
  i integer;
  ri integer;
  lon1 double precision;
  lat1 double precision;
  lon2 double precision;
  lat2 double precision;
BEGIN
  IF geom IS NULL OR jsonb_typeof(geom) <> 'object' THEN
    RETURN NULL;
  END IF;
  IF geom->>'type' = 'Polygon' THEN
    polys := jsonb_build_array(geom->'coordinates');
  ELSIF geom->>'type' = 'MultiPolygon' THEN
    polys := geom->'coordinates';
  ELSE
    RETURN NULL;
  END IF;
  FOR poly IN SELECT value FROM jsonb_array_elements(polys) LOOP
    poly_m2 := 0;
    ri := 0;
    FOR ring IN SELECT value FROM jsonb_array_elements(poly) LOOP
      n := jsonb_array_length(ring);
      ring_m2 := 0;
      IF n >= 3 THEN
        FOR i IN 0..n - 1 LOOP
          lon1 := (ring->i->>0)::double precision;
          lat1 := (ring->i->>1)::double precision;
          lon2 := (ring->((i + 1) % n)->>0)::double precision;
          lat2 := (ring->((i + 1) % n)->>1)::double precision;
          ring_m2 := ring_m2 + radians(lon2 - lon1) * (2 + sin(radians(lat1)) + sin(radians(lat2)));
        END LOOP;
        ring_m2 := abs(ring_m2 * 6378137.0 * 6378137.0 / 2);
      END IF;
      IF ri = 0 THEN
        poly_m2 := ring_m2;
      ELSE
        poly_m2 := poly_m2 - ring_m2;
      END IF;
      ri := ri + 1;
    END LOOP;
    m2 := m2 + greatest(poly_m2, 0);
  END LOOP;
  IF m2 <= 0 THEN
    RETURN NULL;
  END IF;
  RETURN round((m2 / 10000)::numeric, 2);
EXCEPTION WHEN others THEN
  RETURN NULL;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.geojson_area_ha(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.geojson_area_ha(jsonb) TO authenticated, service_role;

-- Duplicate "Skov ved gården": keep the field with geometry, move the duplicate's parcel links first.
INSERT INTO public.field_parcels (field_id, parcel_id)
SELECT 'd8679143-c8a3-42ca-9036-c5fc312b4060', fp.parcel_id
FROM public.field_parcels fp
WHERE fp.field_id = 'f1000000-0000-0000-0000-000000000007'
  AND EXISTS (SELECT 1 FROM public.fields WHERE id = 'd8679143-c8a3-42ca-9036-c5fc312b4060')
ON CONFLICT DO NOTHING;

DELETE FROM public.fields
WHERE id = 'f1000000-0000-0000-0000-000000000007'
  AND geometry IS NULL
  AND EXISTS (SELECT 1 FROM public.fields WHERE id = 'd8679143-c8a3-42ca-9036-c5fc312b4060');

-- One forest parcel per forest field.
INSERT INTO public.forest_parcels (name, field_id, geometry, area_ha, status)
SELECT f.name, f.id, f.geometry, public.geojson_area_ha(f.geometry), 'aktiv'
FROM public.fields f
WHERE f.use_type = 'skov'
  AND NOT EXISTS (SELECT 1 FROM public.forest_parcels p WHERE p.field_id = f.id);

CREATE OR REPLACE FUNCTION public.sync_forest_parcel_from_field()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  existing_id uuid;
BEGIN
  IF NEW.use_type = 'skov' THEN
    SELECT id INTO existing_id FROM public.forest_parcels WHERE field_id = NEW.id LIMIT 1;
    IF existing_id IS NULL THEN
      SELECT id INTO existing_id
      FROM public.forest_parcels
      WHERE field_id IS NULL AND lower(btrim(name)) = lower(btrim(NEW.name))
      ORDER BY created_at
      LIMIT 1;
      IF existing_id IS NOT NULL THEN
        UPDATE public.forest_parcels
        SET field_id = NEW.id,
            geometry = COALESCE(NEW.geometry, geometry),
            area_ha = COALESCE(public.geojson_area_ha(NEW.geometry), area_ha)
        WHERE id = existing_id;
      ELSE
        INSERT INTO public.forest_parcels (name, field_id, geometry, area_ha, status)
        VALUES (NEW.name, NEW.id, NEW.geometry, public.geojson_area_ha(NEW.geometry), 'aktiv');
      END IF;
    ELSIF TG_OP = 'UPDATE' THEN
      UPDATE public.forest_parcels
      SET name = CASE WHEN name = OLD.name THEN NEW.name ELSE name END,
          geometry = CASE WHEN NEW.geometry IS DISTINCT FROM OLD.geometry THEN NEW.geometry ELSE geometry END,
          area_ha = CASE
            WHEN NEW.geometry IS DISTINCT FROM OLD.geometry AND NEW.geometry IS NOT NULL
              THEN public.geojson_area_ha(NEW.geometry)
            ELSE area_ha
          END
      WHERE id = existing_id;
    END IF;
  ELSIF TG_OP = 'UPDATE' AND OLD.use_type = 'skov' THEN
    UPDATE public.forest_parcels SET field_id = NULL WHERE field_id = NEW.id;
  END IF;
  RETURN NULL;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.sync_forest_parcel_from_field() FROM PUBLIC, anon;

CREATE TRIGGER fields_sync_forest_parcel
AFTER INSERT OR UPDATE OF use_type, name, geometry ON public.fields
FOR EACH ROW EXECUTE FUNCTION public.sync_forest_parcel_from_field();