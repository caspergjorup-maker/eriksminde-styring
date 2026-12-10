/* eslint-disable @typescript-eslint/no-explicit-any */
import { defineTool, ToolError } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { looseId } from "@/lib/ids";
import { supabaseForUser, json } from "../supabase";
import { farmTableSchema } from "./read-data";
import { contractBuildingIds } from "@/lib/contracts";

export default defineTool({
  name: "get_record",
  title: "Hent én post med relationer",
  description:
    "Hent én række på id inklusive relaterede rækker, fx en bygning med enheder, lejeaftaler og vedligehold, en mark med matrikler og forpagtning eller en kontakt med fakturaer og halmbevægelser.",
  inputSchema: {
    table: farmTableSchema.describe("Tabellen posten findes i."),
    id: looseId().describe("Postens UUID."),
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async ({ table, id }, ctx) => {
    const sb = supabaseForUser(ctx);
    const { data: record, error } = await (sb.from as any)(table)
      .select("*")
      .eq("id", id)
      .maybeSingle();
    if (error) throw new ToolError(error.message);
    if (!record) throw new ToolError(`Ingen række med id ${id} i ${table}.`);

    const related: Record<string, unknown> = {};
    const add = async (key: string, relatedTable: string, column: string, value: string) => {
      const result = await (sb.from as any)(relatedTable).select("*").eq(column, value).limit(500);
      if (result.error) throw new ToolError(result.error.message);
      related[key] = result.data ?? [];
      return (result.data ?? []) as any[];
    };
    const addIn = async (key: string, relatedTable: string, column: string, values: string[]) => {
      if (!values.length) {
        related[key] = [];
        return [];
      }
      const result = await (sb.from as any)(relatedTable).select("*").in(column, values).limit(500);
      if (result.error) throw new ToolError(result.error.message);
      related[key] = result.data ?? [];
      return (result.data ?? []) as any[];
    };

    if (table === "buildings") {
      const contracts = await sb
        .from("contracts")
        .select("*")
        .or(`building_id.eq.${id},building_ids.cs.{${id}}`)
        .order("id")
        .limit(500);
      if (contracts.error) throw new ToolError(contracts.error.message);
      related["contracts"] = contracts.data ?? [];
      await Promise.all([
        add("units", "building_units", "building_id", id),
        add("maintenance_tasks", "maintenance_tasks", "building_id", id),
      ]);
    } else if (table === "fields") {
      const links = await add("field_parcels", "field_parcels", "field_id", id);
      const parcels = await addIn(
        "parcels",
        "parcels",
        "id",
        links.map((link) => link.parcel_id).filter(Boolean),
      );
      await addIn(
        "direct_contracts",
        "contracts",
        "parcel_id",
        parcels.map((parcel) => parcel.id),
      );
      await addIn("contracts", "contracts", "id", [
        ...new Set(parcels.map((parcel) => parcel.contract_id).filter(Boolean)),
      ]);
      await add("forest_parcels", "forest_parcels", "field_id", id);
    } else if (table === "contacts") {
      await Promise.all([
        add("invoices", "invoices", "contact_id", id),
        add("straw_movements", "straw_movements", "contact_id", id),
        add("contracts", "contracts", "contact_id", id),
      ]);
    } else if (table === "machines") {
      await Promise.all([
        add("maintenance_tasks", "maintenance_tasks", "machine_id", id),
        add("service_logs", "service_logs", "machine_id", id),
      ]);
    } else if (table === "parcels") {
      const links = await add("field_parcels", "field_parcels", "parcel_id", id);
      await Promise.all([
        addIn("fields", "fields", "id", links.map((link) => link.field_id).filter(Boolean)),
        add("buildings", "buildings", "parcel_id", id),
        add("contracts", "contracts", "parcel_id", id),
        record.contract_id
          ? add("inherited_contract", "contracts", "id", record.contract_id)
          : Promise.resolve(),
      ]);
    } else if (table === "budget_scenarios") {
      await Promise.all([
        add("budget_lines", "budget_lines", "scenario_id", id),
        add("budget_loans", "budget_loans", "scenario_id", id),
      ]);
    } else if (table === "building_units") {
      await add("contracts", "contracts", "unit_id", id);
    } else if (table === "contracts") {
      await Promise.all([
        addIn("buildings", "buildings", "id", contractBuildingIds(record)),
        add("parcels", "parcels", "contract_id", id),
        add("hunting_records", "hunting_records", "contract_id", id),
        record.contact_id ? add("contact", "contacts", "id", record.contact_id) : Promise.resolve(),
        record.document_id
          ? add("document", "documents", "id", record.document_id)
          : Promise.resolve(),
        record.building_id
          ? add("building", "buildings", "id", record.building_id)
          : Promise.resolve(),
        record.unit_id ? add("unit", "building_units", "id", record.unit_id) : Promise.resolve(),
        record.parcel_id ? add("parcel", "parcels", "id", record.parcel_id) : Promise.resolve(),
      ]);
    } else if (table === "forest_parcels") {
      await Promise.all([
        add("forest_activities", "forest_activities", "parcel_id", id),
        record.field_id ? add("field", "fields", "id", record.field_id) : Promise.resolve(),
      ]);
    } else if (table === "forest_activities") {
      await Promise.all([
        record.parcel_id
          ? add("forest_parcel", "forest_parcels", "id", record.parcel_id)
          : Promise.resolve(),
        record.contractor_id
          ? add("contractor", "contacts", "id", record.contractor_id)
          : Promise.resolve(),
      ]);
    } else if (table === "invoices") {
      await add("straw_movements", "straw_movements", "invoice_id", id);
    }

    return json({ table, record, related });
  },
});
