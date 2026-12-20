ALTER TABLE public.bank_transactions ADD COLUMN statement_import_id uuid, ADD COLUMN statement_imported_at timestamptz, ADD COLUMN statement_order integer CHECK (statement_order > 0);
CREATE INDEX bank_transactions_statement_order_idx ON public.bank_transactions (booked_date DESC, statement_imported_at DESC NULLS LAST, statement_order DESC NULLS LAST, id DESC);
CREATE UNIQUE INDEX bank_transactions_import_position_idx ON public.bank_transactions(statement_import_id, statement_order);
CREATE FUNCTION public.import_bank_statement(p_rows jsonb)
RETURNS TABLE(total integer, added integer, unknown integer)
LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE batch uuid := gen_random_uuid(); imported_at timestamptz := statement_timestamp();
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign-in required'; END IF;
  IF jsonb_typeof(p_rows) <> 'array' OR jsonb_array_length(p_rows) = 0 OR octet_length(p_rows::text) > 4000000 THEN RAISE EXCEPTION 'Invalid statement'; END IF;
  RETURN QUERY
  WITH input AS (
    SELECT * FROM jsonb_to_recordset(p_rows) AS r(booked_date date, text text, amount numeric, balance numeric, dedupe_key text, kind text, category text, statement_order integer)
  ), saved AS (
    INSERT INTO public.bank_transactions AS t(booked_date,text,amount,balance,dedupe_key,kind,category,statement_import_id,statement_imported_at,statement_order)
    SELECT booked_date,text,amount,balance,dedupe_key,kind,category,batch,imported_at,statement_order FROM input
    ON CONFLICT (dedupe_key) DO UPDATE SET statement_import_id=EXCLUDED.statement_import_id,statement_imported_at=EXCLUDED.statement_imported_at,statement_order=EXCLUDED.statement_order
    RETURNING (xmax = 0) AS inserted, t.kind
  ) SELECT count(*)::integer, count(*) FILTER (WHERE inserted)::integer, count(*) FILTER (WHERE inserted AND kind IS NULL)::integer FROM saved;
END $$;
REVOKE ALL ON FUNCTION public.import_bank_statement(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.import_bank_statement(jsonb) TO authenticated;
CREATE FUNCTION public.latest_bank_statement_balance()
RETURNS TABLE(booked_date date, balance numeric, order_uncertain boolean)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public AS $$
  WITH latest AS (SELECT max(t.booked_date) AS day FROM public.bank_transactions t),
  day_rows AS (SELECT t.* FROM public.bank_transactions t JOIN latest l ON t.booked_date=l.day),
  state AS (SELECT count(*) AS n, count(statement_import_id) AS known, count(statement_order) AS ordered, count(DISTINCT statement_import_id) AS batches FROM day_rows),
  chosen AS (SELECT d.booked_date,d.balance FROM day_rows d ORDER BY d.statement_order DESC NULLS LAST LIMIT 1)
  SELECT c.booked_date, CASE WHEN s.n=1 OR (s.known=s.n AND s.ordered=s.n AND s.batches=1) THEN c.balance ELSE NULL END,
    NOT (s.n=1 OR (s.known=s.n AND s.ordered=s.n AND s.batches=1))
  FROM chosen c CROSS JOIN state s;
$$;
REVOKE ALL ON FUNCTION public.latest_bank_statement_balance() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.latest_bank_statement_balance() TO authenticated;