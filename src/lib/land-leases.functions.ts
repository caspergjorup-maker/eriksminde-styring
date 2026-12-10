import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { resolveCreatorNames } from "./creators.server";
import { ACTIVE_CONTRACT_STATUSES, fixedAnnualAmount } from "./contracts";

export type LandLease = {
  id: string;
  leaseholder_id: string | null;
  leaseholder_name: string | null;
  area_ha: number;
  price_per_ha: number;
  annual_fee: number | null;
  contract_start: string | null;
  contract_end: string | null;
  notes: string | null;
  field_names: string[];
  created_by_name: string | null;
};

const input = z.object({
  leaseholder_id: z.string().uuid().nullable(),
  area_ha: z.number().min(0).max(100000),
  price_per_ha: z.number().min(0).max(1_000_000),
  contract_start: z.string().nullable(),
  contract_end: z.string().nullable(),
  notes: z.string().trim().max(2000).nullable(),
});

export const listLandLeases = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<LandLease[]> => {
    const { data, error } = await context.supabase
      .from("contracts")
      .select(
        "id, created_by, contact_id, area_ha, price_per_ha, annual_amount, billing_form, contract_start, contract_end, notes, contacts:contact_id(name), parcels:parcels!parcels_contract_id_fkey(field_parcels(fields(name))), parcel:parcels!contracts_parcel_id_fkey(field_parcels(fields(name)))",
      )
      .eq("kind", "land")
      .in("status", ACTIVE_CONTRACT_STATUSES)
      .order("contract_end", { ascending: true, nullsFirst: false })
      .limit(1000);
    if (error) throw new Error(error.message);
    const creators = await resolveCreatorNames(
      context.supabase,
      (data ?? []).map((r) => (r as { created_by?: string | null }).created_by),
    );
    return (data ?? []).map((r) => {
      const parcels = [...(r.parcels ?? []), ...(r.parcel ? [r.parcel] : [])] as Array<{
        field_parcels: Array<{ fields: { name: string } | null }> | null;
      }>;
      const names = Array.from(
        new Set(
          parcels.flatMap((p) =>
            (p.field_parcels ?? []).map((fp) => fp.fields?.name).filter((n): n is string => !!n),
          ),
        ),
      ).sort((a, b) => a.localeCompare(b, "da"));
      return {
        id: r.id,
        leaseholder_id: r.contact_id,
        leaseholder_name: (r.contacts as { name?: string } | null)?.name ?? null,
        area_ha: Number(r.area_ha ?? 0),
        price_per_ha: Number(r.price_per_ha ?? 0),
        annual_fee: r.billing_form === "usage" ? null : fixedAnnualAmount(r),
        contract_start: r.contract_start,
        contract_end: r.contract_end,
        notes: r.notes,
        field_names: names,
        created_by_name:
          creators.get((r as { created_by?: string | null }).created_by ?? "") ?? null,
      };
    });
  });

export const createLandLease = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => input.parse(d))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("contracts").insert({
      name: "Jordforpagtning",
      kind: "land",
      contact_id: data.leaseholder_id,
      annual_amount: data.area_ha * data.price_per_ha,
      area_ha: data.area_ha,
      price_per_ha: data.price_per_ha,
      contract_start: data.contract_start,
      contract_end: data.contract_end,
      notes: data.notes,
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const updateLandLease = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).and(input).parse(d))
  .handler(async ({ data, context }) => {
    const { id, ...rest } = data;
    const { error } = await context.supabase
      .from("contracts")
      .update({
        contact_id: rest.leaseholder_id,
        annual_amount: rest.area_ha * rest.price_per_ha,
        area_ha: rest.area_ha,
        price_per_ha: rest.price_per_ha,
        contract_start: rest.contract_start,
        contract_end: rest.contract_end,
        notes: rest.notes,
      })
      .eq("id", id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const deleteLandLease = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("contracts").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export type ContactOption = { id: string; name: string; type: string };

export const listLeaseholders = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<ContactOption[]> => {
    const { data, error } = await context.supabase
      .from("contacts")
      .select("id, name, type")
      .in("type", ["leaseholder", "customer", "tenant"])
      .order("name");
    if (error) throw new Error(error.message);
    return (data ?? []) as ContactOption[];
  });
