import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database, Json } from "@/integrations/supabase/types";
import { geometryAreaHa } from "./geo-area";

export type ForestFieldLink = { geometry: Json | null; area_ha: number | null };

/**
 * Checks that a field can be linked to a forest parcel: it must exist, be a
 * forest field, and not already belong to another parcel. Returns the field's
 * geometry and area so the parcel can mirror them.
 */
export async function resolveForestFieldLink(
  sb: SupabaseClient<Database>,
  fieldId: string,
  excludeParcelId?: string,
): Promise<ForestFieldLink> {
  const field = await sb
    .from("fields")
    .select("id, name, use_type, geometry")
    .eq("id", fieldId)
    .maybeSingle();
  if (field.error) throw new Error(field.error.message);
  if (!field.data) throw new Error("Marken findes ikke eller er ikke tilgængelig.");
  if (field.data.use_type !== "skov")
    throw new Error(
      `Marken "${field.data.name}" har ikke typen Skov. Kun skovmarker kan kobles til en skovparcel.`,
    );

  const linked = await sb
    .from("forest_parcels")
    .select("id, name")
    .eq("field_id", fieldId)
    .limit(5);
  if (linked.error) throw new Error(linked.error.message);
  const other = (linked.data ?? []).find((parcel) => parcel.id !== excludeParcelId);
  if (other)
    throw new Error(
      `Marken "${field.data.name}" er allerede koblet til skovparcellen "${other.name}" (${other.id}). Ret den parcel i stedet, eller fjern først dens kobling.`,
    );

  return { geometry: field.data.geometry, area_ha: geometryAreaHa(field.data.geometry) };
}

/** A parcel's expected harvest window must not end before it starts. */
export function harvestWindowError(from: number | null | undefined, to: number | null | undefined) {
  return from != null && to != null && to < from
    ? "Forventet hugst til kan ikke ligge før forventet hugst fra."
    : null;
}
