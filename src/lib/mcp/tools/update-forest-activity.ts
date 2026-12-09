import { defineTool, ToolError } from "@lovable.dev/mcp-js";
import { z } from "zod";

import { supabaseForUser, json, cleanFields } from "../supabase";
import {
  activityFields,
  activityType,
  assertActivityLinks,
  optional,
  toolErrors,
  writeAnnotations,
} from "./forest-shared";

export default defineTool({
  name: "update_forest_activity",
  title: "Ret skovaktivitet",
  description:
    "Ret valgfrie felter på en skovaktivitet og returnér den opdaterede aktivitet. Udeladte felter bevares; null fjerner en valgfri oplysning. parcel_id flytter aktiviteten til en anden skovparcel.",
  inputSchema: {
    id: z.string().uuid().describe("Skovaktivitetens UUID."),
    activity_type: activityType.optional(),
    ...optional(activityFields),
  },
  annotations: { ...writeAnnotations, idempotentHint: true },
  handler: async ({ id, ...fields }, ctx) =>
    toolErrors(async () => {
      const payload = cleanFields(fields);
      if (!Object.keys(payload).length)
        throw new ToolError("Angiv mindst ét felt, der skal opdateres.");
      const sb = supabaseForUser(ctx);
      await assertActivityLinks(sb, fields);
      const { data, error } = await sb
        .from("forest_activities")
        .update(payload)
        .eq("id", id)
        .select()
        .maybeSingle();
      if (error) throw new ToolError(error.message);
      if (!data) throw new ToolError("Skovaktiviteten findes ikke eller er ikke tilgængelig.");
      return json({ updated: data });
    }),
});
