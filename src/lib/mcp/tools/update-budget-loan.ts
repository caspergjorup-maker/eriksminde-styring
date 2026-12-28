import { defineTool, ToolError } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { supabaseForUser, json, cleanFields } from "../supabase";
import { assertMcpSubcategory, LOAN_CATEGORY, loanFields, writeAnnotations } from "./budget-shared";

export default defineTool({
  name: "update_budget_loan",
  title: "Opdatér lån",
  description:
    "Opdatér et lån i budgettet (hovedstol, rente, løbetid, type, startdato, ydelse, frekvens eller noter) og returnér det opdaterede lån.",
  inputSchema: {
    id: z.string().uuid().describe("Lånets UUID."),
    name: loanFields.name.optional(),
    subcategory_id: loanFields.subcategory_id.optional(),
    principal: loanFields.principal.optional(),
    interest_rate: loanFields.interest_rate.optional(),
    term_months: loanFields.term_months.optional(),
    loan_type: loanFields.loan_type.optional(),
    start_date: loanFields.start_date.optional(),
    monthly_payment: loanFields.monthly_payment.optional(),
    payment_frequency: loanFields.payment_frequency.optional(),
    notes: loanFields.notes.optional(),
    sort_order: loanFields.sort_order.optional(),
  },
  annotations: { ...writeAnnotations, idempotentHint: true },
  handler: async ({ id, ...fields }, ctx) => {
    const payload = cleanFields(fields);
    if (!Object.keys(payload).length)
      throw new ToolError("Angiv mindst ét felt, der skal opdateres.");
    const supabase = supabaseForUser(ctx);
    await assertMcpSubcategory(supabase, LOAN_CATEGORY, fields.subcategory_id);
    const { data, error } = await supabase
      .from("budget_loans")
      .update(payload)
      .eq("id", id)
      .select()
      .maybeSingle();
    if (error) throw new ToolError(error.message);
    if (!data) throw new ToolError("Lånet blev ikke fundet.");
    return json({ updated: data });
  },
});
