CREATE TABLE public.farm_guides (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 title text NOT NULL,
 category text NOT NULL DEFAULT 'generelt' CHECK (category IN ('generelt','maskine','bygning','forsyning','mark')),
 notes text NOT NULL DEFAULT '',
 tags text[] NOT NULL DEFAULT '{}',
 building_id uuid REFERENCES public.buildings(id),
 machine_id uuid REFERENCES public.machines(id),
 file_path text NOT NULL,
 media_type text NOT NULL CHECK (media_type IN ('video','image')),
 mime_type text NOT NULL,
 file_size bigint NOT NULL,
 created_by uuid NOT NULL DEFAULT auth.uid(),
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.farm_guides TO authenticated;
GRANT ALL ON public.farm_guides TO service_role;
ALTER TABLE public.farm_guides ENABLE ROW LEVEL SECURITY;
CREATE POLICY "members read guides" ON public.farm_guides FOR SELECT TO authenticated USING ((select public.is_member((select auth.uid()))));
CREATE POLICY "members create guides" ON public.farm_guides FOR INSERT TO authenticated WITH CHECK ((select public.is_member((select auth.uid()))) AND created_by = (select auth.uid()) AND file_path LIKE (select auth.uid())::text || '/%');
CREATE POLICY "members edit guides" ON public.farm_guides FOR UPDATE TO authenticated USING ((select public.is_member((select auth.uid())))) WITH CHECK ((select public.is_member((select auth.uid()))));
CREATE INDEX farm_guides_building_idx ON public.farm_guides(building_id);
CREATE INDEX farm_guides_machine_idx ON public.farm_guides(machine_id);
CREATE INDEX farm_guides_creator_idx ON public.farm_guides(created_by);
CREATE INDEX farm_guides_date_idx ON public.farm_guides(created_at DESC);
CREATE TRIGGER farm_guides_updated BEFORE UPDATE ON public.farm_guides FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE POLICY "members read guide media" ON storage.objects FOR SELECT TO authenticated USING (bucket_id = 'farm-guides' AND (select public.is_member((select auth.uid()))));
CREATE POLICY "members upload guide media" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'farm-guides' AND (select public.is_member((select auth.uid()))) AND (storage.foldername(name))[1] = (select auth.uid())::text);
CREATE POLICY "members cleanup own guide uploads" ON storage.objects FOR DELETE TO authenticated USING (bucket_id = 'farm-guides' AND (select public.is_member((select auth.uid()))) AND (storage.foldername(name))[1] = (select auth.uid())::text AND NOT EXISTS (SELECT 1 FROM public.farm_guides g WHERE g.file_path = name));