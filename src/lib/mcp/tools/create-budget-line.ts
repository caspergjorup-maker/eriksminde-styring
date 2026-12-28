import { defineTool, ToolError } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { carryOverride, splitMismatch } from "@/lib/budget-math";
import { supabaseForUser, json } from "../supabase";
import { assertMcpSubcategory, lineFields, lineKind, writeAnnotations } from "./budget-shared";

const key = (r: { kind: string; label: string }) => `${r.kind}|${r.label.trim().toLowerCase()}`;

export default defineTool({
  name: "create_budget_line",
  title: "Opret budgetlinje",
  description:
    "Opret en ny budgetlinje i et budget og returnér den. Linjen føres som standard også med over i senere budgetår, hvor den ikke allerede findes.",
  inputSchema: {
    scenario_id: z.string().uuid().describe("Budgettets UUID."),
    kind: lineKind,
    label: lineFields.label,
    annual_amount: lineFields.annual_amount,
    category: lineFields.category.optional().describe("Kategori. Standard: andet."),
    subcategory_id: lineFields.subcategory_id.optional(),
    monthly_override: lineFields.monthly_override.optional(),
    source_note: lineFields.source_note.optional(),
    sort_order: lineFields.sort_order
      .optional()
      .describe("Standard: sidst i budgettet."),
    include_future: z
      .boolean()
      .optional()
      .describe("Opret også linjen i senere budgetår. Standard: true."),
  },
  annotations: writeAnnotations,
  handler: async (input, ctx) => {
    const override = input.monthly_override ?? null;
    const mismatch = splitMismatch(input.annual_amount, override);
    if (mismatch) throw new ToolError(mismatch);

    const supabase = supabaseForUser(ctx);
    const category = input.category ?? "andet";
    await assertMcpSubcategory(supabase, category, input.subcategory_id);
    const scenario = await supabase
      .from("budget_scenarios")
      .select("id, year")
      .eq("id", input.scenario_id)
      .maybeSingle();
    if (scenario.error) throw new ToolError(scenario.error.message);
    if (!scenario.data) throw new ToolError("Budgettet blev ikke fundet.");

    let sortOrder = input.sort_order;
    if (sortOrder === undefined) {
      const last = await supabase
        .from("budget_lines")
        .select("sort_order")
        .eq("scenario_id", input.scenario_id)
        .order("sort_order", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (last.error) throw new ToolError(last.error.message);
      sortOrder = last.data ? last.data.sort_order + 1 : 0;
    }

    const line = {
      kind: input.kind,
      category,
      subcategory_id: input.subcategory_id ?? null,
      label: input.label,
      annual_amount: input.annual_amount,
      source_note: input.source_note ?? null,
      sort_order: sortOrder,
    };
    const { data, error } = await supabase
      .from("budget_lines")
      .insert({ ...line, scenario_id: input.scenario_id, monthly_override: override })
      .select()
      .single();
    if (error) throw new ToolError(error.message);

    const alsoCreatedInYears: number[] = [];
    if (input.include_future ?? true) {
      const future = await supabase
        .from("budget_scenarios")
        .select("id, year")
        .gt("year", scenario.data.year)
        .order("year");
      if (future.error) throw new ToolError(future.error.message);
      for (const sc of future.data ?? []) {
        const existing = await supabase
          .from("budget_lines")
          .select("kind, label")
          .eq("scenario_id", sc.id);
        if (existing.error) throw new ToolError(existing.error.message);
        if ((existing.data ?? []).some((r) => key(r) === key(line))) continue;
        const ins = await supabase
          .from("budget_lines")
          .insert({ ...line, scenario_id: sc.id, monthly_override: carryOverride(override) });
        if (ins.error) throw new ToolError(ins.error.message);
        alsoCreatedInYears.push(sc.year);
      }
    }
    return json({ created: data, also_created_in_years: alsoCreatedInYears });
  },
});
