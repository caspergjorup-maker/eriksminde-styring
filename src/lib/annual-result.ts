import type { BudgetLine, BudgetLoan } from "./budget.functions";
import { MONTHS, lineMonthly, loanMonthly } from "./budget-math";

export type ActualTx = { booked_date: string; amount: number; kind: string | null; category: string | null };

export type YearResult = {
  year: number;
  income: number;
  expenses: number;
  loans: number;
  result: number;
  actualIncome: number;
  actualExpenses: number;
  actualResult: number;
};

const sum = (xs: number[]) => xs.reduce((s, x) => s + x, 0);

/** Årsresultat = indtægter − driftsudgifter − låneydelser. Kapital/etablering tæller ikke med. */
export function yearResult(year: number, lines: BudgetLine[], loans: BudgetLoan[], txs: ActualTx[]): YearResult {
  const yearSum = (l: BudgetLine) => sum(MONTHS.map((_, m) => lineMonthly(l, m)));
  const income = sum(lines.filter((l) => l.kind === "income").map(yearSum));
  const expenses = sum(lines.filter((l) => l.kind !== "income").map(yearSum));
  const loanTotal = sum(loans.flatMap((lo) => MONTHS.map((_, m) => loanMonthly(lo, year, m))));
  const yt = txs.filter((t) => t.booked_date.startsWith(`${year}-`));
  const actualIncome = sum(yt.filter((t) => t.kind === "income").map((t) => t.amount));
  const actualExpenses = -sum(yt.filter((t) => t.kind === "expense").map((t) => t.amount));
  return {
    year, income, expenses, loans: loanTotal, result: income - expenses - loanTotal,
    actualIncome, actualExpenses, actualResult: actualIncome - actualExpenses,
  };
}

export type CategoryRow = { kind: "income" | "expense"; category: string; budget: number; actual: number; diff: number };

/** Budget vs. faktisk pr. kategori. Afvigelse er positiv, når det går bedre end budgettet. Låneydelser er én udgiftskategori. */
export function categoryComparison(year: number, lines: BudgetLine[], loans: BudgetLoan[], txs: ActualTx[]): CategoryRow[] {
  const map = new Map<string, CategoryRow>();
  const row = (kind: "income" | "expense", category: string) => {
    const key = `${kind}|${category}`;
    let r = map.get(key);
    if (!r) { r = { kind, category, budget: 0, actual: 0, diff: 0 }; map.set(key, r); }
    return r;
  };
  for (const l of lines) {
    const kind = l.kind === "income" ? "income" : "expense";
    row(kind, l.category || "andet").budget += sum(MONTHS.map((_, m) => lineMonthly(l, m)));
  }
  const loanTotal = sum(loans.flatMap((lo) => MONTHS.map((_, m) => loanMonthly(lo, year, m))));
  if (loanTotal) row("expense", "låneydelser").budget += loanTotal;
  for (const t of txs) {
    if (!t.booked_date.startsWith(`${year}-`) || (t.kind !== "income" && t.kind !== "expense")) continue;
    row(t.kind, t.category || "andet").actual += t.kind === "income" ? t.amount : -t.amount;
  }
  return [...map.values()]
    .map((r) => ({ ...r, diff: r.kind === "income" ? r.actual - r.budget : r.budget - r.actual }))
    .sort((a, b) => (a.kind === b.kind ? a.category.localeCompare(b.category, "da") : a.kind === "income" ? -1 : 1));
}
