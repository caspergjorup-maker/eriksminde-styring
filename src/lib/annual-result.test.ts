/// <reference types="bun" />
import { describe, expect, it } from "bun:test";
import { categoryComparison, yearResult } from "./annual-result";
import type { BudgetLine, BudgetLoan } from "./budget.functions";

const line = (kind: "income" | "expense", category: string, annual: number): BudgetLine => ({
  id: category, scenario_id: "s", kind, category, label: category, annual_amount: annual,
  monthly_override: null, source_note: null, sort_order: 0,
});
const loan: BudgetLoan = {
  id: "l", scenario_id: "s", name: "Lån", principal: 0, interest_rate: 0, term_months: 0,
  loan_type: "standing", start_date: null, notes: null, sort_order: 0, monthly_payment: 1000,
};
const txs = [
  { booked_date: "2027-03-01", amount: 5000, kind: "income", category: "jagtleje" },
  { booked_date: "2027-03-02", amount: -800, kind: "expense", category: "andet" },
  { booked_date: "2027-03-03", amount: 100000, kind: "capital", category: "indskud" },
];

describe("årsresultat", () => {
  it("trækker udgifter og låneydelser fra og udelader kapital", () => {
    const r = yearResult(2027, [line("income", "jagtleje", 12000), line("expense", "andet", 2400)], [loan], txs);
    expect(r.result).toBe(12000 - 2400 - 12000);
    expect(r.actualResult).toBe(5000 - 800);
  });
  it("tæller kun nov–dec lån i 2026", () => {
    expect(yearResult(2026, [], [loan], []).loans).toBe(2000);
  });
  it("afvigelse pr. kategori er positiv når det går bedre end budgettet", () => {
    const rows = categoryComparison(2027, [line("income", "jagtleje", 4000), line("expense", "andet", 1000)], [], txs);
    expect(rows.find((r) => r.category === "jagtleje")?.diff).toBeCloseTo(1000);
    expect(rows.find((r) => r.category === "andet")?.diff).toBeCloseTo(200);
    expect(rows.some((r) => r.category === "indskud")).toBe(false);
  });
});
