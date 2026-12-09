import { defineTool, ToolError } from "@lovable.dev/mcp-js";
import { z } from "zod";

import type { TablesUpdate } from "@/integrations/supabase/types";
import { harvestWindowError, resolveForestFieldLink } from "@/lib/forest-relations";
import { supabaseForUser, json, cleanFields } from "../supabase";
import { optional, parcelFields, toolErrors, writeAnnotations } from "./forest-shared";

export default defineTool({
  name: "update_forest_parcel",
  title: "Ret skovparcel",
  description:
    "Ret valgfrie felter på en skovparcel og returnér den opdaterede parcel. Udeladte felter bevares; null fjerner en valgfri oplysning. field_id kobler parcellen til en mark med use_type skov (parcellen overtager markens omrids og areal), og null fjerner koblingen.",
  inputSchema: {
    id: z.string().uuid().describe("Skovparcellens UUID."),
    name: z.string().trim().min(1).max(120).optional(),
    ...optional(parcelFields),
  },
  annotations: { ...writeAnnotations, idempotentHint: true },
  handler: async ({ id, ...fields }, ctx) =>
    toolErrors(async () => {
      const sb = supabaseForUser(ctx);
      const payload: TablesUpdate<"forest_parcels"> = cleanFields(fields);
      if (!Object.keys(payload).length)
        throw new ToolError("Angiv mindst ét felt, der skal opdateres.");

      const existing = await sb.from("forest_parcels").select("*").eq("id", id).maybeSingle();
      if (existing.error) throw new ToolError(existing.error.message);
      if (!existing.data)
        throw new ToolError("Skovparcellen findes ikke eller er ikke tilgængelig.");

      const window = harvestWindowError(
        fields.estimated_harvest_year_from === undefined
          ? existing.data.estimated_harvest_year_from
          : fields.estimated_harvest_year_from,
        fields.estimated_harvest_year_to === undefined
          ? existing.data.estimated_harvest_year_to
          : fields.estimated_harvest_year_to,
      );
      if (window) throw new ToolError(window);

      if (fields.field_id && fields.field_id !== existing.data.field_id) {
        const link = await resolveForestFieldLink(sb, fields.field_id, id);
        payload.geometry = link.geometry;
        if (fields.area_ha === undefined && link.area_ha != null) payload.area_ha = link.area_ha;
      }

      const { data, error } = await sb
        .from("forest_parcels")
        .update(payload)
        .eq("id", id)
        .select()
        .single();
      if (error) throw new ToolError(error.message);
      return json({ updated: data });
    }),
});
