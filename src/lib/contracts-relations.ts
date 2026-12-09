import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { contractBuildingIds, type ContractInput } from "./contracts";

export async function validateContractBuildings(
  sb: SupabaseClient<Database>,
  values: ContractInput,
) {
  const ids = contractBuildingIds(values);
  if (ids.length) {
    const { data, error } = await sb.from("buildings").select("id").in("id", ids).limit(100);
    if (error) throw new Error(error.message);
    if (data?.length !== ids.length)
      throw new Error("En af de valgte bygninger findes ikke eller er ikke tilgængelig.");
  }
  if (!values.unit_id) return;
  const { data, error } = await sb
    .from("building_units")
    .select("building_id")
    .eq("id", values.unit_id)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data?.building_id || !ids.includes(data.building_id))
    throw new Error("Enheden skal høre til en af de valgte bygninger.");
}
