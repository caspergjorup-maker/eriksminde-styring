CREATE POLICY "members read document files" ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'documents' AND public.is_member((select auth.uid())));
CREATE POLICY "members upload document files" ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'documents' AND public.is_member((select auth.uid())));