import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { contractSchema, type ContractInput } from "./contracts";
import type { Database } from "@/integrations/supabase/types";

export type Contract = Database["public"]["Tables"]["contracts"]["Row"] & {
  contact: { name: string } | null;
  building: { name: string } | null;
  unit: { name: string } | null;
  parcel: { matrikel_id: string; ejerlav: string } | null;
  document: { name: string; file_url: string | null } | null;
};
export const listContracts = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<Contract[]> => {
    const result: Contract[] = [];
    for (let offset = 0; ; offset += 500) {
      const { data, error } = await context.supabase
        .from("contracts")
        .select(
          "*, contact:contacts!contracts_contact_id_fkey(name), building:buildings!contracts_building_id_fkey(name), unit:building_units!contracts_unit_id_fkey(name), parcel:parcels!contracts_parcel_id_fkey(matrikel_id,ejerlav), document:documents!contracts_document_id_fkey(name,file_url)",
        )
        .order("name")
        .order("id")
        .range(offset, offset + 499);
      if (error) throw new Error(error.message);
      result.push(...(data ?? []));
      if ((data?.length ?? 0) < 500) return result;
    }
  });

export const contractOptions = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const sb = context.supabase;
    const [contacts, buildings, units, parcels, documents, role] = await Promise.all([
      sb.from("contacts").select("id,name").order("name").limit(1000),
      sb.from("buildings").select("id,name").order("name").limit(1000),
      sb.from("building_units").select("id,name,building_id").order("name").limit(1000),
      sb.from("parcels").select("id,matrikel_id,ejerlav").order("matrikel_id").limit(1000),
      sb.from("documents").select("id,name").order("name").limit(1000),
      sb.rpc("has_role", { _user_id: context.userId, _role: "admin" }),
    ]);
    for (const response of [contacts, buildings, units, parcels, documents, role]) {
      if (response.error) throw new Error(response.error.message);
    }
    return {
      contacts: contacts.data ?? [],
      buildings: buildings.data ?? [],
      units: units.data ?? [],
      parcels: parcels.data ?? [],
      documents: documents.data ?? [],
      canDelete: role.data === true,
    };
  });

export const createContract = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => contractSchema.parse(data))
  .handler(async ({ data, context }) => {
    if (data.unit_id) {
      const { data: unit, error } = await context.supabase
        .from("building_units")
        .select("building_id")
        .eq("id", data.unit_id)
        .single();
      if (error || !unit || unit.building_id !== data.building_id)
        throw new Error("Enheden skal høre til den valgte bygning.");
    }
    const { data: row, error } = await context.supabase
      .from("contracts")
      .insert({ ...data, created_by: context.userId })
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    return row;
  });
export const updateContract = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => z.object({ id: z.uuid(), values: contractSchema }).parse(data))
  .handler(async ({ data, context }) => {
    if (data.values.unit_id) {
      const { data: unit, error } = await context.supabase
        .from("building_units")
        .select("building_id")
        .eq("id", data.values.unit_id)
        .single();
      if (error || !unit || unit.building_id !== data.values.building_id)
        throw new Error("Enheden skal høre til den valgte bygning.");
    }
    const { data: row, error } = await context.supabase
      .from("contracts")
      .update(data.values)
      .eq("id", data.id)
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    return row;
  });
export const deleteContract = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => z.object({ id: z.uuid() }).parse(data))
  .handler(async ({ data, context }) => {
    const { data: row, error } = await context.supabase
      .from("contracts")
      .delete()
      .eq("id", data.id)
      .select("id")
      .single();
    if (error)
      throw new Error("Aftalen kunne ikke slettes. Kun administratorer kan slette aftaler.");
    return row;
  });
export type ContractOptions = Awaited<ReturnType<typeof contractOptions>>;
export type { ContractInput };
