ALTER TABLE public.farm_guides
  ALTER COLUMN file_path DROP NOT NULL,
  ALTER COLUMN file_size DROP NOT NULL,
  ALTER COLUMN media_type DROP NOT NULL,
  ALTER COLUMN mime_type DROP NOT NULL;

ALTER TABLE public.farm_guides
  ADD CONSTRAINT farm_guides_media_complete CHECK (
    (file_path IS NULL AND file_size IS NULL AND media_type IS NULL AND mime_type IS NULL)
    OR
    (file_path IS NOT NULL AND file_size IS NOT NULL AND media_type IS NOT NULL AND mime_type IS NOT NULL)
  );

DROP POLICY "members create guides" ON public.farm_guides;
CREATE POLICY "members create guides" ON public.farm_guides
  FOR INSERT TO authenticated
  WITH CHECK (
    (select public.is_member((select auth.uid())))
    AND created_by = (select auth.uid())
    AND (file_path IS NULL OR file_path LIKE (select auth.uid())::text || '/%')
  );