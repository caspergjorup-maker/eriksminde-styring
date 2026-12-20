CREATE TABLE public.firewood_stacks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL DEFAULT '',
  building_id uuid REFERENCES public.buildings(id) ON DELETE SET NULL,
  location_note text NOT NULL DEFAULT '',
  wood_type text NOT NULL DEFAULT 'blandet',
  volume_rm numeric,
  status text NOT NULL DEFAULT 'toerrer',
  split_year integer,
  note text NOT NULL DEFAULT '',
  file_path text,
  mime_type text,
  file_size bigint,
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT firewood_stacks_name_len CHECK (char_length(name) <= 120),
  CONSTRAINT firewood_stacks_location_len CHECK (char_length(location_note) <= 200),
  CONSTRAINT firewood_stacks_note_len CHECK (char_length(note) <= 2000),
  CONSTRAINT firewood_stacks_wood_type CHECK (wood_type IN ('boeg','eg','ask','birk','naal','blandet','andet')),
  CONSTRAINT firewood_stacks_status CHECK (status IN ('toerrer','klar','opbrugt')),
  CONSTRAINT firewood_stacks_volume CHECK (volume_rm IS NULL OR (volume_rm >= 0 AND volume_rm <= 10000)),
  CONSTRAINT firewood_stacks_split_year CHECK (split_year IS NULL OR (split_year BETWEEN 1990 AND 2100)),
  CONSTRAINT firewood_stacks_file CHECK ((file_path IS NULL) = (mime_type IS NULL) AND (file_path IS NULL) = (file_size IS NULL))
);

CREATE INDEX firewood_stacks_building_id_idx ON public.firewood_stacks (building_id);
CREATE INDEX firewood_stacks_created_at_idx ON public.firewood_stacks (created_at DESC, id);
CREATE UNIQUE INDEX firewood_stacks_file_path_idx ON public.firewood_stacks (file_path) WHERE file_path IS NOT NULL;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.firewood_stacks TO authenticated;
GRANT ALL ON public.firewood_stacks TO service_role;

ALTER TABLE public.firewood_stacks ENABLE ROW LEVEL SECURITY;

CREATE POLICY "members read firewood stacks" ON public.firewood_stacks FOR SELECT TO authenticated
  USING ((SELECT public.is_member((SELECT auth.uid()))));
CREATE POLICY "members add firewood stacks" ON public.firewood_stacks FOR INSERT TO authenticated
  WITH CHECK ((SELECT public.is_member((SELECT auth.uid()))) AND created_by = (SELECT auth.uid())
    AND (file_path IS NULL OR file_path LIKE ((SELECT auth.uid())::text || '/%')));
CREATE POLICY "members edit firewood stacks" ON public.firewood_stacks FOR UPDATE TO authenticated
  USING ((SELECT public.is_member((SELECT auth.uid()))))
  WITH CHECK ((SELECT public.is_member((SELECT auth.uid()))));
CREATE POLICY "owner or admin deletes firewood stacks" ON public.firewood_stacks FOR DELETE TO authenticated
  USING ((SELECT public.is_member((SELECT auth.uid()))) AND (created_by = (SELECT auth.uid()) OR (SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role))));

CREATE TRIGGER firewood_stacks_set_updated_at BEFORE UPDATE ON public.firewood_stacks
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER POLICY "members cleanup own guide uploads" ON storage.objects
  USING (
    bucket_id = 'farm-guides'
    AND (SELECT public.is_member((SELECT auth.uid())))
    AND ((storage.foldername(name))[1] = (SELECT auth.uid())::text OR (SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)))
    AND NOT EXISTS (SELECT 1 FROM public.farm_guides g WHERE g.file_path = objects.name)
    AND NOT EXISTS (SELECT 1 FROM public.asset_photos p WHERE p.file_path = objects.name)
    AND NOT EXISTS (SELECT 1 FROM public.firewood_stacks s WHERE s.file_path = objects.name)
  );