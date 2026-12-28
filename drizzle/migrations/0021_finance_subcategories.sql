CREATE TABLE public.finance_subcategories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category_key text NOT NULL,
  name text NOT NULL,
  sort_order integer NOT NULL DEFAULT 0,
  archived boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX finance_subcategories_cat_name_uidx
  ON public.finance_subcategories (category_key, lower(name));

CREATE INDEX finance_subcategories_category_key_idx
  ON public.finance_subcategories (category_key, sort_order, name);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.finance_subcategories TO authenticated;
GRANT ALL ON public.finance_subcategories TO service_role;

ALTER TABLE public.finance_subcategories ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Members can manage finance subcategories"
  ON public.finance_subcategories
  FOR ALL
  TO authenticated
  USING ((select public.is_member((select auth.uid()))))
  WITH CHECK ((select public.is_member((select auth.uid()))));

CREATE TRIGGER finance_subcategories_set_updated_at
  BEFORE UPDATE ON public.finance_subcategories
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.budget_lines
  ADD COLUMN subcategory_id uuid REFERENCES public.finance_subcategories(id) ON DELETE SET NULL;

ALTER TABLE public.budget_loans
  ADD COLUMN subcategory_id uuid REFERENCES public.finance_subcategories(id) ON DELETE SET NULL;

ALTER TABLE public.bank_transactions
  ADD COLUMN subcategory_id uuid REFERENCES public.finance_subcategories(id) ON DELETE SET NULL;

ALTER TABLE public.bank_rules
  ADD COLUMN subcategory_id uuid REFERENCES public.finance_subcategories(id) ON DELETE SET NULL;

CREATE INDEX budget_lines_subcategory_id_idx ON public.budget_lines (subcategory_id);
CREATE INDEX budget_loans_subcategory_id_idx ON public.budget_loans (subcategory_id);
CREATE INDEX bank_transactions_subcategory_id_idx ON public.bank_transactions (subcategory_id);
CREATE INDEX bank_rules_subcategory_id_idx ON public.bank_rules (subcategory_id);

CREATE OR REPLACE FUNCTION public.import_bank_statement(p_rows jsonb)
 RETURNS TABLE(total integer, added integer, unknown integer)
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
DECLARE batch uuid := gen_random_uuid(); imported_at timestamptz := statement_timestamp();
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign-in required'; END IF;
  IF jsonb_typeof(p_rows) <> 'array' OR jsonb_array_length(p_rows) = 0 OR octet_length(p_rows::text) > 4000000 THEN RAISE EXCEPTION 'Invalid statement'; END IF;
  RETURN QUERY
  WITH input AS (
    SELECT * FROM jsonb_to_recordset(p_rows) AS r(
      booked_date date,
      text text,
      amount numeric,
      balance numeric,
      dedupe_key text,
      kind text,
      category text,
      subcategory_id uuid,
      statement_order integer
    )
  ), saved AS (
    INSERT INTO public.bank_transactions AS t(
      booked_date,text,amount,balance,dedupe_key,kind,category,subcategory_id,statement_import_id,statement_imported_at,statement_order
    )
    SELECT booked_date,text,amount,balance,dedupe_key,kind,category,subcategory_id,batch,imported_at,statement_order FROM input
    ON CONFLICT (dedupe_key) DO UPDATE SET
      statement_import_id=EXCLUDED.statement_import_id,
      statement_imported_at=EXCLUDED.statement_imported_at,
      statement_order=EXCLUDED.statement_order
    RETURNING (xmax = 0) AS inserted, t.kind
  ) SELECT count(*)::integer, count(*) FILTER (WHERE inserted)::integer, count(*) FILTER (WHERE inserted AND kind IS NULL)::integer FROM saved;
END $function$;

INSERT INTO public.finance_subcategories (category_key, name, sort_order) VALUES
  ('forpagtning', 'Agerjord', 10),
  ('bygningsudlejning', 'Stuehus husleje', 10),
  ('bygningsudlejning', 'Stuehus forbrugsrefusion', 20),
  ('bygningsudlejning', 'Stald og lade', 30),
  ('halm', 'Halmsalg', 10),
  ('jagtleje', 'Jagtudlejning', 10),
  ('skov', 'Skovdyrkerne', 10),
  ('forsikring', 'Landbrug', 10),
  ('ejendomsskat', 'Ejendomsskat', 10),
  ('energi', 'El og diesel', 10),
  ('energi', 'Vand', 20),
  ('vedligehold', 'Generelt vedligehold', 10),
  ('maskinstation', 'Maskinstation', 10),
  ('administration', 'Regnskab og rådgivning', 10),
  ('administration', 'Bank og kort', 20),
  ('finansiering', 'Renter og gebyrer', 10),
  ('finansiering', 'DLR', 20),
  ('finansiering', 'Sælgerpantebrev', 30),
  ('andet', 'Køb af halm', 10),
  ('andet', 'Diverse', 20),
  ('etablering', 'Tinglysning', 10),
  ('indskud', 'Privat indbetaling', 10);

UPDATE public.budget_lines bl
SET subcategory_id = sc.id
FROM public.finance_subcategories sc
WHERE bl.subcategory_id IS NULL AND (
  (bl.category = 'forpagtning' AND bl.label = 'Forpagterleje – agerjord' AND sc.category_key = 'forpagtning' AND sc.name = 'Agerjord') OR
  (bl.category = 'bygningsudlejning' AND bl.label = 'Stuehus husleje – forældre' AND sc.category_key = 'bygningsudlejning' AND sc.name = 'Stuehus husleje') OR
  (bl.category = 'bygningsudlejning' AND bl.label = 'Stuehus forbrugsrefusion (el+vand)' AND sc.category_key = 'bygningsudlejning' AND sc.name = 'Stuehus forbrugsrefusion') OR
  (bl.category = 'bygningsudlejning' AND bl.label = 'Bygningsudlejning (stald/lade)' AND sc.category_key = 'bygningsudlejning' AND sc.name = 'Stald og lade') OR
  (bl.category = 'halm' AND bl.label = 'Halmsalg netto' AND sc.category_key = 'halm' AND sc.name = 'Halmsalg') OR
  (bl.category = 'jagtleje' AND bl.label = 'Jagtudlejning' AND sc.category_key = 'jagtleje' AND sc.name = 'Jagtudlejning') OR
  (bl.category = 'skov' AND bl.label = 'Skovdyrkerne' AND sc.category_key = 'skov' AND sc.name = 'Skovdyrkerne') OR
  (bl.category = 'forsikring' AND bl.label = 'Forsikring landbrug' AND sc.category_key = 'forsikring' AND sc.name = 'Landbrug') OR
  (bl.category = 'ejendomsskat' AND bl.label = 'Ejendomsskat' AND sc.category_key = 'ejendomsskat' AND sc.name = 'Ejendomsskat') OR
  (bl.category = 'energi' AND bl.label = 'Energi (el + diesel)' AND sc.category_key = 'energi' AND sc.name = 'El og diesel') OR
  (bl.category = 'energi' AND bl.label = 'Vand' AND sc.category_key = 'energi' AND sc.name = 'Vand') OR
  (bl.category = 'vedligehold' AND bl.label = 'Vedligehold (budgetteret)' AND sc.category_key = 'vedligehold' AND sc.name = 'Generelt vedligehold') OR
  (bl.category = 'maskinstation' AND bl.label = 'Maskinstation' AND sc.category_key = 'maskinstation' AND sc.name = 'Maskinstation') OR
  (bl.category = 'administration' AND bl.label = 'Administration og regnskab' AND sc.category_key = 'administration' AND sc.name = 'Regnskab og rådgivning') OR
  (bl.category = 'andet' AND bl.label = 'Køb af halm' AND sc.category_key = 'andet' AND sc.name = 'Køb af halm') OR
  (bl.category = 'andet' AND bl.label = 'Diverse' AND sc.category_key = 'andet' AND sc.name = 'Diverse')
);

UPDATE public.budget_loans lo
SET subcategory_id = sc.id
FROM public.finance_subcategories sc
WHERE lo.subcategory_id IS NULL AND sc.category_key = 'finansiering' AND (
  (lo.name = 'DLR' AND sc.name = 'DLR') OR
  (lo.name = 'Sælgerpantebrev – forældre' AND sc.name = 'Sælgerpantebrev')
);

UPDATE public.bank_transactions bt
SET subcategory_id = sc.id
FROM public.finance_subcategories sc
WHERE bt.subcategory_id IS NULL AND (
  (bt.category = 'skov' AND bt.text ILIKE '%Skovdyrkerne%' AND sc.category_key = 'skov' AND sc.name = 'Skovdyrkerne') OR
  (bt.category = 'energi' AND bt.text ILIKE '%Skive Vand%' AND sc.category_key = 'energi' AND sc.name = 'Vand') OR
  (bt.category = 'administration' AND bt.text ILIKE '%Beierholm%' AND sc.category_key = 'administration' AND sc.name = 'Regnskab og rådgivning') OR
  (bt.category = 'administration' AND bt.text ILIKE '%MC Debit Business%' AND sc.category_key = 'administration' AND sc.name = 'Bank og kort') OR
  (bt.category = 'finansiering' AND bt.text ILIKE '%Rente%' AND sc.category_key = 'finansiering' AND sc.name = 'Renter og gebyrer') OR
  (bt.category = 'andet' AND bt.text ILIKE '%Halm%' AND sc.category_key = 'andet' AND sc.name = 'Køb af halm') OR
  (bt.category = 'etablering' AND bt.text ILIKE '%Tinglysningsafgift%' AND sc.category_key = 'etablering' AND sc.name = 'Tinglysning') OR
  (bt.category = 'indskud' AND bt.text ILIKE '%Privat indbet%' AND sc.category_key = 'indskud' AND sc.name = 'Privat indbetaling')
);

UPDATE public.bank_rules br
SET subcategory_id = sc.id
FROM public.finance_subcategories sc
WHERE br.subcategory_id IS NULL AND (
  (br.pattern = 'skovdyrkerne' AND sc.category_key = 'skov' AND sc.name = 'Skovdyrkerne') OR
  (br.pattern = 'skive vand' AND sc.category_key = 'energi' AND sc.name = 'Vand') OR
  (br.pattern = 'beierholm' AND sc.category_key = 'administration' AND sc.name = 'Regnskab og rådgivning') OR
  (br.pattern = 'løbende adgang mc debit business' AND sc.category_key = 'administration' AND sc.name = 'Bank og kort') OR
  (br.pattern = 'rente' AND sc.category_key = 'finansiering' AND sc.name = 'Renter og gebyrer') OR
  (br.pattern = 'halm' AND sc.category_key = 'andet' AND sc.name = 'Køb af halm') OR
  (br.pattern = 'tinglysningsafgift' AND sc.category_key = 'etablering' AND sc.name = 'Tinglysning') OR
  (br.pattern = 'privat indbet' AND sc.category_key = 'indskud' AND sc.name = 'Privat indbetaling')
);