CREATE TABLE public.asset_photos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  building_id uuid REFERENCES public.buildings(id) ON DELETE CASCADE,
  machine_id uuid REFERENCES public.machines(id) ON DELETE CASCADE,
  file_path text NOT NULL UNIQUE,
  mime_type text NOT NULL,
  file_size bigint NOT NULL,
  note text NOT NULL DEFAULT '',
  created_by uuid NOT NULL DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT asset_photos_one_target CHECK ((building_id IS NULL) <> (machine_id IS NULL)),
  CONSTRAINT asset_photos_note_length CHECK (char_length(note) <= 2000)
);

CREATE INDEX asset_photos_building_idx ON public.asset_photos (building_id, created_at DESC);
CREATE INDEX asset_photos_machine_idx ON public.asset_photos (machine_id, created_at DESC);
CREATE INDEX asset_photos_created_by_idx ON public.asset_photos (created_by);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.asset_photos TO authenticated;
GRANT ALL ON public.asset_photos TO service_role;

ALTER TABLE public.asset_photos ENABLE ROW LEVEL SECURITY;

CREATE POLICY "members read asset photos" ON public.asset_photos
  FOR SELECT TO authenticated
  USING ((select public.is_member((select auth.uid()))));

CREATE POLICY "members add asset photos" ON public.asset_photos
  FOR INSERT TO authenticated
  WITH CHECK (
    (select public.is_member((select auth.uid())))
    AND created_by = (select auth.uid())
    AND file_path LIKE ((select auth.uid())::text || '/%')
  );

CREATE POLICY "members edit asset photos" ON public.asset_photos
  FOR UPDATE TO authenticated
  USING ((select public.is_member((select auth.uid()))))
  WITH CHECK ((select public.is_member((select auth.uid()))));

CREATE POLICY "owner or admin deletes asset photos" ON public.asset_photos
  FOR DELETE TO authenticated
  USING (
    (select public.is_member((select auth.uid())))
    AND (
      created_by = (select auth.uid())
      OR (select public.has_role((select auth.uid()), 'admin'::public.app_role))
    )
  );

-- A stored file may be removed only when neither a guide nor a photo uses it.
DROP POLICY "members cleanup own guide uploads" ON storage.objects;
CREATE POLICY "members cleanup own guide uploads" ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'farm-guides'
    AND (select public.is_member((select auth.uid())))
    AND (
      (storage.foldername(name))[1] = (select auth.uid())::text
      OR (select public.has_role((select auth.uid()), 'admin'::public.app_role))
    )
    AND NOT EXISTS (SELECT 1 FROM public.farm_guides g WHERE g.file_path = objects.name)
    AND NOT EXISTS (SELECT 1 FROM public.asset_photos p WHERE p.file_path = objects.name)
  );