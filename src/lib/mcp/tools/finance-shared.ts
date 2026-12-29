import { ToolError, type ToolContext } from "@lovable.dev/mcp-js";
import { supabaseForUser } from "../supabase";
import { latestStatementBalance } from "@/lib/bank-balance.server";
import type { BudgetLine, BudgetLoan } from "@/lib/budget.functions";
import type { FinanceSubcategory } from "@/lib/finance-subcategories.functions";
import type { FinanceTx, YearBudget } from "@/lib/finance-view";

type Page<T> = PromiseLike<{ data: T[] | null; error: { message: string } | null }>;

/** Læser alle rækker side for side, så en rækkegrænse i databasen aldrig kan skære ældre poster ud af økonomitallene. */
export async function pageAll<T>(page: (from: number, to: number) => Page<T>, size = 1000): Promise<T[]> {
  const rows: T[] = [];
  for (;;) {
    const { data, error } = await page(rows.length, rows.length + size - 1);
    if (error) throw new ToolError(error.message);
    if (!data?.length) return rows;
    rows.push(...data);
  }
}

/** Henter økonomidata med kalderens egne rettigheder, de samme rækker som økonomisiderne bruger. */
export async function loadFinanceData(ctx: ToolContext) {
  const sb = supabaseForUser(ctx);
  const [scenarios, lineRows, loanRows, txRows, subRows, settings] = await Promise.all([
    pageAll((from, to) => sb.from("budget_scenarios").select("id, year").order("year").order("id").range(from, to)),
    pageAll((from, to) => sb.from("budget_lines").select("*").order("sort_order").order("created_at").order("id").range(from, to)),
    pageAll((from, to) => sb.from("budget_loans").select("*").order("sort_order").order("created_at").order("id").range(from, to)),
    pageAll((from, to) =>
      sb
        .from("bank_transactions")
        .select("booked_date, amount, kind, category, subcategory_id")
        .order("booked_date")
        .order("id")
        .range(from, to),
    ),
    pageAll((from, to) => sb.from("finance_subcategories").select("*").order("sort_order").order("id").range(from, to)),
    sb.from("site_settings").select("liquidity_opening_balance").order("id").limit(1).maybeSingle(),
  ]);
  if (settings.error) throw new ToolError(settings.error.message);

  const budgets: YearBudget[] = scenarios.map((s) => ({
    year: s.year,
    lines: lineRows
      .filter((r) => r.scenario_id === s.id)
      .map((r) => ({
        ...r,
        subcategory_id: r.subcategory_id ?? null,
        annual_amount: Number(r.annual_amount ?? 0),
        monthly_override: Array.isArray(r.monthly_override) ? r.monthly_override.map(Number) : null,
      })) as BudgetLine[],
    loans: loanRows
      .filter((r) => r.scenario_id === s.id)
      .map((r) => ({
        ...r,
        subcategory_id: r.subcategory_id ?? null,
        principal: Number(r.principal ?? 0),
        interest_rate: Number(r.interest_rate ?? 0),
        term_months: Number(r.term_months ?? 0),
        monthly_payment: r.monthly_payment != null ? Number(r.monthly_payment) : null,
        payment_frequency: r.payment_frequency === "quarterly" ? "quarterly" : "monthly",
      })) as BudgetLoan[],
  }));
  const txs: FinanceTx[] = txRows.map((r) => ({
    booked_date: r.booked_date,
    amount: Number(r.amount),
    kind: r.kind ?? null,
    category: r.category ?? null,
    subcategory_id: r.subcategory_id ?? null,
  }));

  let statementBalance;
  try {
    statementBalance = await latestStatementBalance(sb);
  } catch (error) {
    throw new ToolError(error instanceof Error ? error.message : "Banksaldoen kunne ikke hentes.");
  }

  return {
    budgets,
    txs,
    subcategories: subRows as FinanceSubcategory[],
    opening: Number(settings.data?.liquidity_opening_balance ?? 0),
    statementBalance,
  };
}
