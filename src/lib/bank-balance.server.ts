import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

/** Read only the newest statement row, independent of list/report pagination. */
export async function latestStatementBalance(sb: SupabaseClient<Database>) {
  const { data, error } = await sb.from("bank_transactions")
    .select("booked_date, balance")
    .order("booked_date", { ascending: false })
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data ? {
    asOf: data.booked_date,
    balance: data.balance === null ? null : Number(data.balance),
  } : null;
}