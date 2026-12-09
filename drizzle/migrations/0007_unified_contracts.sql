CREATE TABLE public.contracts (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 name text NOT NULL,
 kind text NOT NULL DEFAULT 'other' CHECK (kind IN ('land','building','hunting','other')),
 contact_id uuid REFERENCES public.contacts(id) ON DELETE SET NULL,
 annual_amount numeric NOT NULL DEFAULT 0 CHECK (annual_amount >= 0),
 payment_frequency text NOT NULL DEFAULT 'yearly' CHECK (payment_frequency IN ('monthly','quarterly','half_yearly','yearly')),
 next_invoice_date date,
 contract_start date,
 contract_end date,
 notice_months integer CHECK (notice_months BETWEEN 0 AND 120),
 status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','pending_payment','expiring_soon','vacant','ended')),
 building_id uuid REFERENCES public.buildings(id) ON DELETE SET NULL,
 unit_id uuid REFERENCES public.building_units(id) ON DELETE SET NULL,
 parcel_id uuid REFERENCES public.parcels(id) ON DELETE SET NULL,
 document_id uuid REFERENCES public.documents(id) ON DELETE SET NULL,
 area_ha numeric,
 price_per_ha numeric,
 deposit numeric NOT NULL DEFAULT 0,
 notes text,
 created_by uuid DEFAULT auth.uid(),
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(),
 CHECK (contract_end IS NULL OR contract_start IS NULL OR contract_end >= contract_start)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.contracts TO authenticated;
GRANT ALL ON public.contracts TO service_role;
ALTER TABLE public.contracts ENABLE ROW LEVEL SECURITY;
CREATE POLICY contracts_read ON public.contracts FOR SELECT TO authenticated USING ((select public.is_member((select auth.uid()))));
CREATE POLICY contracts_insert ON public.contracts FOR INSERT TO authenticated WITH CHECK ((select public.is_member((select auth.uid()))));
CREATE POLICY contracts_update ON public.contracts FOR UPDATE TO authenticated USING ((select public.is_member((select auth.uid())))) WITH CHECK ((select public.is_member((select auth.uid()))));
CREATE POLICY contracts_delete ON public.contracts FOR DELETE TO authenticated USING ((select public.has_role((select auth.uid()), 'admin')));
CREATE INDEX contracts_contact_id_idx ON public.contracts(contact_id);
CREATE INDEX contracts_building_id_idx ON public.contracts(building_id);
CREATE INDEX contracts_unit_id_idx ON public.contracts(unit_id);
CREATE INDEX contracts_parcel_id_idx ON public.contracts(parcel_id);
CREATE INDEX contracts_document_id_idx ON public.contracts(document_id);
CREATE INDEX contracts_created_by_idx ON public.contracts(created_by);
CREATE INDEX contracts_next_invoice_date_idx ON public.contracts(next_invoice_date);
CREATE TRIGGER contracts_updated_at BEFORE UPDATE ON public.contracts FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
INSERT INTO public.contracts(id,name,kind,contact_id,annual_amount,contract_start,contract_end,notes,area_ha,price_per_ha,created_by,created_at)
SELECT l.id,coalesce(c.name,'Jordforpagtning'),'land',l.leaseholder_id,coalesce(l.annual_fee,0),l.contract_start,l.contract_end,l.notes,l.area_ha,l.price_per_ha,l.created_by,l.created_at FROM public.land_leases l LEFT JOIN public.contacts c ON c.id=l.leaseholder_id;
INSERT INTO public.contracts(id,name,kind,contact_id,annual_amount,payment_frequency,contract_start,contract_end,status,building_id,unit_id,deposit,notes,created_by,created_at)
SELECT l.id,coalesce(b.name,'Bygningsleje'),'building',l.tenant_id,l.monthly_rent*12,'monthly',l.contract_start,l.contract_end,coalesce(l.status,'active'),l.building_id,l.unit_id,coalesce(l.deposit,0),l.notes,l.created_by,l.created_at FROM public.building_leases l LEFT JOIN public.buildings b ON b.id=l.building_id;
INSERT INTO public.contracts(id,name,kind,contact_id,annual_amount,contract_start,contract_end,notes,area_ha,created_by,created_at)
SELECT id,name,'hunting',tenant_id,coalesce(annual_fee,0),contract_start,contract_end,notes,area_ha,created_by,created_at FROM public.hunting_leases;
ALTER TABLE public.parcels ADD COLUMN contract_id uuid REFERENCES public.contracts(id) ON DELETE SET NULL;
UPDATE public.parcels SET contract_id=land_lease_id WHERE land_lease_id IS NOT NULL;
CREATE INDEX parcels_contract_id_idx ON public.parcels(contract_id);
ALTER TABLE public.hunting_records ADD COLUMN contract_id uuid REFERENCES public.contracts(id) ON DELETE SET NULL;
UPDATE public.hunting_records SET contract_id=lease_id WHERE lease_id IS NOT NULL;
CREATE INDEX hunting_records_contract_id_idx ON public.hunting_records(contract_id);
COMMENT ON TABLE public.land_leases IS 'DEPRECATED: agreement administration moved to public.contracts; retained for old deployed clients';
COMMENT ON TABLE public.building_leases IS 'DEPRECATED: agreement administration moved to public.contracts; retained for old deployed clients';
COMMENT ON TABLE public.hunting_leases IS 'DEPRECATED: agreement administration moved to public.contracts; retained for old deployed clients';
COMMENT ON COLUMN public.parcels.land_lease_id IS 'DEPRECATED: use contract_id or contracts.parcel_id';
COMMENT ON COLUMN public.hunting_records.lease_id IS 'DEPRECATED: use contract_id';