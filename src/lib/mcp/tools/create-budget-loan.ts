import { defineTool, ToolError } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { supabaseForUser, json } from "../supabase";
import { assertMcpSubcategory, LOAN_CATEGORY, loanFields, writeAnnotations } from "./budget-shared";

export default defineTool({
  name: "create_budget_loan",
  title: "Opret lån",
  description: "Opret et nyt lån i et budget og returnér det.",
  inputSchema: {
    scenario_id: z.string().uuid().describe("Budgettets UUID."),
    name: loanFields.name,
    subcategory_id: loanFields.subcategory_id.optional(),
    principal: loanFields.principal,
    interest_rate: loanFields.interest_rate,
    term_months: loanFields.term_months,
    loan_type: loanFields.loan_type,
    start_date: loanFields.start_date,
    monthly_payment: loanFields.monthly_payment.optional(),
    payment_frequency: loanFields.payment_frequency.optional().describe("Standard: monthly."),
    notes: loanFields.notes.optional(),
    sort_order: loanFields.sort_order.optional(),
  },
  annotations: writeAnnotations,
  handler: async (input, ctx) => {
    const supabase = supabaseForUser(ctx);
    await assertMcpSubcategory(supabase, LOAN_CATEGORY, input.subcategory_id);
    const scenario = await supabase
      .from("budget_scenarios")
      .select("id")
      .eq("id", input.scenario_id)
      .maybeSingle();
    if (scenario.error) throw new ToolError(scenario.error.message);
    if (!scenario.data) throw new ToolError("Budgettet blev ikke fundet.");
    const { data, error } = await supabase
      .from("budget_loans")
      .insert({
        scenario_id: input.scenario_id,
        name: input.name,
        subcategory_id: input.subcategory_id ?? null,
        principal: input.principal,
        interest_rate: input.interest_rate,
        term_months: input.term_months,
        loan_type: input.loan_type,
        start_date: input.start_date,
        monthly_payment: input.monthly_payment ?? null,
        payment_frequency: input.payment_frequency ?? "monthly",
        notes: input.notes ?? null,
        sort_order: input.sort_order ?? 0,
      })
      .select()
      .single();
    if (error) throw new ToolError(error.message);
    return json({ created: data });
  },
});
