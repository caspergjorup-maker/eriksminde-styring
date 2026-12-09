import { defineTool, ToolError } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { supabaseForUser, json, cleanFields } from "../supabase";
import { writeAnnotations } from "./budget-shared";

export default defineTool({
  name: "update_budget_scenario",
  title: "Opdatér budget",
  description:
    "Opdatér navn, år, noter eller primær-markering på et budget og returnér det opdaterede budget.",
  inputSchema: {
    id: z.string().uuid().describe("Budgettets UUID."),
    name: z.string().trim().min(1).max(200).optional(),
    year: z.number().int().min(2000).max(2100).optional(),
    notes: z.string().trim().max(4000).nullable().optional(),
    is_primary: z
      .boolean()
      .optional()
      .describe("true gør dette budget til det primære og fjerner markeringen fra alle andre."),
  },
  annotations: { ...writeAnnotations, idempotentHint: true },
  handler: async ({ id, ...fields }, ctx) => {
    const payload = cleanFields(fields);
    if (!Object.keys(payload).length)
      throw new ToolError("Angiv mindst ét felt, der skal opdateres.");
    const supabase = supabaseForUser(ctx);
    const { data, error } = await supabase
      .from("budget_scenarios")
      .update(payload)
      .eq("id", id)
      .select()
      .maybeSingle();
    if (error)
      throw new ToolError(
        error.code === "23505"
          ? `Der findes allerede et budget for ${fields.year}.`
          : error.message,
      );
    if (!data) throw new ToolError("Budgettet blev ikke fundet.");
    if (fields.is_primary === true) {
      const others = await supabase
        .from("budget_scenarios")
        .update({ is_primary: false })
        .neq("id", id)
        .eq("is_primary", true);
      if (others.error) throw new ToolError(others.error.message);
    }
    return json({ updated: data });
  },
});
