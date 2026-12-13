CREATE TABLE public.receipts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  file_path text NOT NULL UNIQUE,
  mime_type text NOT NULL,
  file_size bigint NOT NULL,
  receipt_date date NOT NULL DEFAULT ((now() AT TIME ZONE 'Europe/Copenhagen')::date),
  amount numeric,
  merchant text NOT NULL DEFAULT '',
  note text NOT NULL DEFAULT '',
  in_dinero boolean NOT NULL DEFAULT false,
  dinero_marked_at timestamptz,
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT receipts_amount_not_negative CHECK (amount IS NULL OR amount >= 0)
);

CREATE INDEX receipts_status_date_idx ON public.receipts (in_dinero, receipt_date DESC);
CREATE INDEX receipts_created_by_idx ON public.receipts (created_by, created_at DESC);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.receipts TO authenticated;
GRANT ALL ON public.receipts TO service_role;

ALTER TABLE public.receipts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "members read receipts" ON public.receipts FOR SELECT TO authenticated
  USING ((select public.is_member((select auth.uid()))));

CREATE POLICY "members add receipts" ON public.receipts FOR INSERT TO authenticated
  WITH CHECK (
    (select public.is_member((select auth.uid())))
    AND created_by = (select auth.uid())
    AND file_path LIKE ((select auth.uid())::text || '/%')
  );

CREATE POLICY "members edit receipts" ON public.receipts FOR UPDATE TO authenticated
  USING ((select public.is_member((select auth.uid()))))
  WITH CHECK ((select public.is_member((select auth.uid()))));

CREATE POLICY "owner or admin deletes receipts" ON public.receipts FOR DELETE TO authenticated
  USING (
    (select public.is_member((select auth.uid())))
    AND (created_by = (select auth.uid()) OR (select public.has_role((select auth.uid()), 'admin'::public.app_role)))
  );

CREATE TRIGGER receipts_set_updated_at BEFORE UPDATE ON public.receipts
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE POLICY "members read receipt files" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'receipts' AND (select public.is_member((select auth.uid()))));

CREATE POLICY "members upload receipt files" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'receipts'
    AND (select public.is_member((select auth.uid())))
    AND (storage.foldername(name))[1] = (select auth.uid())::text
  );

CREATE POLICY "members cleanup receipt files" ON storage.objects FOR DELETE TO authenticated
  USING (
    bucket_id = 'receipts'
    AND (select public.is_member((select auth.uid())))
    AND ((storage.foldername(name))[1] = (select auth.uid())::text OR (select public.has_role((select auth.uid()), 'admin'::public.app_role)))
    AND NOT EXISTS (SELECT 1 FROM public.receipts r WHERE r.file_path = objects.name)
  );