import { defineTool, ToolError } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { splitMismatch } from "@/lib/budget-math";
import { supabaseForUser, json, cleanFields } from "../supabase";
import { assertMcpSubcategory, lineFields, lineKind, writeAnnotations } from "./budget-shared";

export default defineTool({
  name: "update_budget_line",
  title: "Opdatér budgetlinje",
  description:
    "Opdatér en budgetlinje (beløb, kategori, tekst, månedsfordeling eller note) og returnér den opdaterede linje.",
  inputSchema: {
    id: z.string().uuid().describe("Budgetlinjens UUID."),
    kind: lineKind.optional(),
    category: lineFields.category.optional(),
    subcategory_id: lineFields.subcategory_id.optional(),
    label: lineFields.label.optional(),
    annual_amount: lineFields.annual_amount.optional(),
    monthly_override: lineFields.monthly_override.optional(),
    source_note: lineFields.source_note.optional(),
    sort_order: lineFields.sort_order.optional(),
  },
  annotations: { ...writeAnnotations, idempotentHint: true },
  handler: async ({ id, ...fields }, ctx) => {
    const payload = cleanFields(fields);
    if (!Object.keys(payload).length)
      throw new ToolError("Angiv mindst ét felt, der skal opdateres.");
    const supabase = supabaseForUser(ctx);
    const current = await supabase
      .from("budget_lines")
      .select("category, annual_amount, monthly_override")
      .eq("id", id)
      .maybeSingle();
    if (current.error) throw new ToolError(current.error.message);
    if (!current.data) throw new ToolError("Budgetlinjen blev ikke fundet.");

    const targetCategory = fields.category ?? current.data.category;
    if (fields.subcategory_id) {
      await assertMcpSubcategory(supabase, targetCategory, fields.subcategory_id);
    } else if (fields.category && fields.subcategory_id === undefined) {
      payload["subcategory_id"] = null;
    }

    const annual = fields.annual_amount ?? Number(current.data.annual_amount ?? 0);
    if (fields.monthly_override) {
      const mismatch = splitMismatch(annual, fields.monthly_override);
      if (mismatch) throw new ToolError(mismatch);
    } else if (
      fields.monthly_override === undefined &&
      fields.annual_amount !== undefined &&
      Array.isArray(current.data.monthly_override) &&
      fields.annual_amount !== Number(current.data.annual_amount ?? 0)
    ) {
      throw new ToolError(
        "Linjen har en månedsfordeling. Send en ny monthly_override, der summer til det nye årsbeløb, eller null for at fordele ligeligt.",
      );
    }

    const { data, error } = await supabase
      .from("budget_lines")
      .update(payload)
      .eq("id", id)
      .select()
      .single();
    if (error) throw new ToolError(error.message);
    return json({ updated: data });
  },
});
