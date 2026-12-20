import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

/** Aggregate over the entire latest day with the caller's RLS, not list pagination. */
export async function latestStatementBalance(sb: SupabaseClient<Database>) {
  const { data, error } = await sb.rpc("latest_bank_statement_balance").maybeSingle();
  if (error) throw new Error(error.message);
  return data ? {
    asOf: data.booked_date,
    balance: data.balance === null ? null : Number(data.balance),
    orderUncertain: data.order_uncertain,
  } : null;
}
