/// <reference types="bun" />
import { describe, expect, it } from "bun:test";
import type { BudgetLine, BudgetLoan } from "./budget.functions";
import { financeReport } from "./finance-report";
import { difference, forecast, liquidityYears, sum } from "./finance-view";

const line = (kind: "income" | "expense", category: string, annual: number): BudgetLine => ({
  id: category, scenario_id: "s", kind, category, label: category, annual_amount: annual,
  monthly_override: null, source_note: null, sort_order: 0,
});
const loan: BudgetLoan = {
  id: "l", scenario_id: "s", name: "Lån", principal: 0, interest_rate: 0, term_months: 0,
  loan_type: "standing", start_date: null, notes: null, sort_order: 0, monthly_payment: 1000,
};
const lines = [line("income", "jagtleje", 24000), line("expense", "andet", 12000)];
const txs = [
  { booked_date: "2027-01-10", amount: 5000, kind: "income", category: "jagtleje" },
  { booked_date: "2027-02-02", amount: -800, kind: "expense", category: "andet" },
  { booked_date: "2027-02-03", amount: 100000, kind: "capital", category: "indskud" },
  { booked_date: "2027-03-09", amount: -100, kind: null, category: null },
];
const now = new Date("2027-03-15T00:00:00Z");
const base = { year: 2027, budgets: [{ year: 2027, lines, loans: [loan] }], txs, subcategories: [], opening: 500, now };

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const any = (v: unknown) => v as any;

describe("financeReport", () => {
  it("giver Claude de samme tal som økonomisiderne", () => {
    const r = financeReport(base);
    const d = difference(2027, lines, [loan], txs, [], now);
    const f = forecast(2027, lines, [loan], txs, []);
    const l = liquidityYears(base.budgets, txs, 500, []);

    expect(any(r["budget"]).totals).toEqual({
      income: 24000, expenses: 24000, result: 0, loan_payments_included_in_expenses: 12000,
    });
    expect(any(r["faktisk"]).totals).toMatchObject({ income: 5000, expenses: 800, result: 4200, capital: 100000 });
    expect(any(r["difference"]).totals.difference).toBe(d.actualResult - d.budgetResult);
    expect(any(r["difference"]).open_month).toBe("Mar");
    expect(any(r["prognose"]).totals.forecast_result).toBe(sum(f.result));
    expect(any(r["likviditet"]).years[0].end_balance).toBe(l[0]?.end);
    expect(any(r["bank"])).toMatchObject({
      latest_posting_date: "2027-03-09", closed_months: 2, closed_through: "Feb", uncategorized_postings_in_year: 1,
    });
  });

  it("kan nøjes med udvalgte oversigter og udelade underkategorier", () => {
    const subs = [{ id: "u1", category_key: "jagtleje", name: "Jagt A", sort_order: 0, archived: false }];
    const withSub = { ...base, subcategories: any(subs), budgets: [{ year: 2027, lines: [{ ...lines[0]!, subcategory_id: "u1" }], loans: [] }] };
    const full = financeReport({ ...withSub, views: ["budget"] });
    expect(Object.keys(full)).not.toContain("faktisk");
    expect(any(full["budget"]).income[0].subcategories[0]).toMatchObject({ subcategory_id: "u1", label: "Jagt A", total: 24000 });
    const flat = financeReport({ ...withSub, views: ["budget"], includeSubcategories: false });
    expect(any(flat["budget"]).income[0].subcategories).toBeUndefined();
  });

  it("melder et år uden budget i stedet for at opfinde tal", () => {
    const r = financeReport({ ...base, year: 2030 });
    expect(r["has_budget"]).toBe(false);
    expect(any(r["budget"]).totals.result).toBe(0);
  });
});
