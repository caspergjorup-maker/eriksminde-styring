import { MONTHS } from "./budget-math";
import type { FinanceSubcategory } from "./finance-subcategories.functions";
import {
  actualRows,
  actualThrough,
  budgetExpenseRows,
  budgetRows,
  compareRows,
  difference,
  forecast,
  liquidityYears,
  sum,
  sumRows,
  type FinanceTx,
  type YearBudget,
} from "./finance-view";

/** Samme tal som Budget, Faktisk, Difference, Prognose og Likviditet viser, samlet til Claude: alt regnes i finance-view, intet regnes om her. */

export const FINANCE_VIEWS = ["budget", "faktisk", "difference", "prognose", "likviditet"] as const;
export type FinanceViewName = (typeof FINANCE_VIEWS)[number];

export type StatementBalance = { asOf: string; balance: number | null; orderUncertain: boolean } | null;

export type FinanceReportInput = {
  year: number;
  budgets: YearBudget[];
  txs: FinanceTx[];
  subcategories: readonly FinanceSubcategory[];
  opening: number;
  statementBalance?: StatementBalance;
  views?: readonly FinanceViewName[];
  includeSubcategories?: boolean;
  now?: Date;
};

const r2 = (n: number) => Math.round(n * 100) / 100;
const months = (xs: readonly (number | null)[]) => xs.map((v) => (v === null ? null : r2(v)));
const monthName = (m: number) => (m >= 0 ? (MONTHS[m] ?? null) : null);

type ViewRow = {
  key: string;
  label: string;
  values: readonly (number | null)[];
  children?: ViewRow[];
  budget?: number;
  diff?: number;
  actual?: number;
};

function buildRows(rows: readonly ViewRow[], withSubs: boolean, extra: (r: ViewRow) => Record<string, number>, child = false) {
  return rows.map((r): Record<string, unknown> => ({
    ...(child ? { subcategory_id: r.key === "__none__" ? null : r.key } : { category: r.key }),
    label: r.label,
    months: months(r.values),
    total: r2(sum(r.values)),
    ...extra(r),
    ...(withSubs && r.children?.length ? { subcategories: buildRows(r.children, withSubs, extra, true) } : {}),
  }));
}

const plain = () => ({});
const compared = (r: ViewRow) => ({ budget_year: r2(r.budget ?? 0), deviation: r2(r.diff ?? 0) });
const toDate = (r: ViewRow) => ({ actual_to_date: r2(r.actual ?? 0), budget_to_date: r2(r.budget ?? 0) });

export function financeReport(input: FinanceReportInput) {
  const { year, budgets, txs, subcategories: subs, opening } = input;
  const views = new Set<FinanceViewName>(input.views?.length ? input.views : FINANCE_VIEWS);
  const withSubs = input.includeSubcategories ?? true;
  const now = input.now ?? new Date();
  const budget = budgets.find((b) => b.year === year) ?? null;
  const lines = budget?.lines ?? [];
  const loans = budget?.loans ?? [];
  const latest = txs.reduce((max, t) => (t.booked_date > max ? t.booked_date : max), "");
  const closed = actualThrough(year, txs);
  const balance = input.statementBalance ?? null;

  const report: Record<string, unknown> = {
    year,
    available_years: budgets.map((b) => b.year).sort((a, b) => a - b),
    has_budget: budget !== null,
    as_of: now.toISOString().slice(0, 10),
    month_names: [...MONTHS],
    bank: {
      latest_posting_date: latest || null,
      closed_months: closed,
      closed_through: monthName(closed - 1),
      uncategorized_postings_in_year: txs.filter((t) => !t.kind && t.booked_date.startsWith(`${year}-`)).length,
      statement_balance: balance
        ? { as_of: balance.asOf, balance: balance.balance, order_uncertain: balance.orderUncertain }
        : null,
    },
  };

  const b = budgetRows(year, lines, loans, subs);
  const budgetExpenses = budgetExpenseRows(year, lines, loans, subs);

  if (views.has("budget")) {
    const inc = sumRows(b.income);
    const exp = sumRows(budgetExpenses);
    report["budget"] = {
      income: buildRows(b.income, withSubs, plain),
      expenses: buildRows(budgetExpenses, withSubs, plain),
      result_months: months(MONTHS.map((_, m) => (inc[m] ?? 0) - (exp[m] ?? 0))),
      totals: {
        income: r2(sum(inc)),
        expenses: r2(sum(exp)),
        result: r2(sum(inc) - sum(exp)),
        loan_payments_included_in_expenses: r2(sum(sumRows(b.loans))),
      },
    };
  }

  if (views.has("faktisk")) {
    const a = actualRows(year, txs, subs);
    const income = compareRows(a.income, b.income, 1, subs);
    const expenses = compareRows(a.expenses, budgetExpenses, -1, subs);
    const inc = sumRows(income);
    const exp = sumRows(expenses);
    const result = sum(inc) - sum(exp);
    const budgetResult = sum(income.map((r) => r.budget)) - sum(expenses.map((r) => r.budget));
    report["faktisk"] = {
      income: buildRows(income, withSubs, compared),
      expenses: buildRows(expenses, withSubs, compared),
      capital: buildRows(a.capital, withSubs, plain),
      result_months: months(MONTHS.map((_, m) => (inc[m] ?? 0) - (exp[m] ?? 0))),
      totals: {
        income: r2(sum(inc)),
        expenses: r2(sum(exp)),
        result: r2(result),
        budget_result_year: r2(budgetResult),
        deviation: r2(result - budgetResult),
        capital: r2(sum(sumRows(a.capital))),
      },
    };
  }

  if (views.has("difference")) {
    const d = difference(year, lines, loans, txs, subs, now);
    report["difference"] = {
      closed_months: d.through,
      shown_months: d.shownThrough,
      open_month: monthName(d.currentMonth >= d.through ? d.currentMonth : -1),
      income: buildRows(d.income, withSubs, toDate),
      expenses: buildRows(d.expenses, withSubs, toDate),
      result_months: months(d.result),
      totals: {
        actual_result_to_date: r2(d.actualResult),
        budget_result_to_date: r2(d.budgetResult),
        difference: r2(d.actualResult - d.budgetResult),
      },
    };
  }

  if (views.has("prognose")) {
    const f = forecast(year, lines, loans, txs, subs);
    report["prognose"] = {
      actual_months: f.through,
      income: buildRows(f.income, withSubs, compared),
      expenses: buildRows(f.expenses, withSubs, compared),
      result_months: months(f.result),
      budget_result_months: months(f.budgetResult),
      deviation_months: months(f.diff),
      totals: {
        forecast_result: r2(sum(f.result)),
        budget_result: r2(sum(f.budgetResult)),
        deviation: r2(sum(f.diff)),
        actual_result_to_date: r2(f.actualToDate),
      },
    };
  }

  if (views.has("likviditet")) {
    const all = liquidityYears(budgets, txs, opening, subs);
    report["likviditet"] = {
      opening_balance: r2(opening),
      years: all.map((y) => ({
        year: y.year,
        first_month: monthName(y.first),
        opening: r2(y.opening),
        capital_months: months(y.capital),
        net_months: months(y.net),
        closing_balance_months: months(y.closing),
        lowest_balance: r2(y.lowest),
        end_balance: r2(y.end),
        ...(y.year === year
          ? {
              income: buildRows(y.income, withSubs, plain),
              expenses: buildRows(y.expenses, withSubs, plain),
            }
          : {}),
      })),
    };
  }

  return report;
}
