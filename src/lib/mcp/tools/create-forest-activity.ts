import { defineTool, ToolError } from "@lovable.dev/mcp-js";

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
  name: "create_forest_activity",
  title: "Opret skovaktivitet",
  description:
    "Registrér en skovaktivitet (hugst, udtynding, plantning m.m.) med dato, volumen, omkostning og indtægt, normalt på en skovparcel via parcel_id.",
  inputSchema: {
    activity_type: activityType,
    ...optional(activityFields),
  },
  annotations: writeAnnotations,
  handler: async ({ activity_type, ...fields }, ctx) =>
    toolErrors(async () => {
      const sb = supabaseForUser(ctx);
      await assertActivityLinks(sb, fields);
      const { data, error } = await sb
        .from("forest_activities")
        .insert({ ...cleanFields(fields), activity_type })
        .select()
        .single();
      if (error) throw new ToolError(error.message);
      return json({ created: data });
    }),
});
