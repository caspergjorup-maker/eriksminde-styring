import { defineTool, ToolError } from "@lovable.dev/mcp-js";
import { z } from "zod";

import { harvestWindowError, resolveForestFieldLink } from "@/lib/forest-relations";
import { supabaseForUser, json, cleanFields } from "../supabase";
import { optional, parcelFields, toolErrors, writeAnnotations } from "./forest-shared";

export default defineTool({
  name: "create_forest_parcel",
  title: "Opret skovparcel",
  description:
    "Opret en skovparcel. Marker med use_type skov får automatisk en parcel, så tjek forest_parcels først. Med field_id kobles parcellen til en skovmark og overtager dens omrids og areal.",
  inputSchema: {
    name: z.string().trim().min(1).max(120).describe("Parcellens navn."),
    ...optional(parcelFields),
  },
  annotations: writeAnnotations,
  handler: async ({ name, ...fields }, ctx) =>
    toolErrors(async () => {
      const sb = supabaseForUser(ctx);
      const window = harvestWindowError(
        fields.estimated_harvest_year_from,
        fields.estimated_harvest_year_to,
      );
      if (window) throw new ToolError(window);
      const link = fields.field_id ? await resolveForestFieldLink(sb, fields.field_id) : null;
      const { data, error } = await sb
        .from("forest_parcels")
        .insert({
          status: "aktiv",
          area_ha: link?.area_ha ?? null,
          ...cleanFields(fields),
          name,
          ...(link ? { geometry: link.geometry } : {}),
        })
        .select()
        .single();
      if (error) throw new ToolError(error.message);
      return json({ created: data });
    }),
});
