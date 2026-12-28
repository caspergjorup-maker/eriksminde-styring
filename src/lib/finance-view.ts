import type { BudgetLine, BudgetLoan } from "./budget.functions";
import { MONTHS, capitalByMonth, lineMonthly, loanMonthly } from "./budget-math";
import { LOAN_CATEGORY, categoryKey, categoryLabel, categoryOrder } from "./finance-categories";

export { LOAN_CATEGORY, categoryLabel };

/** Fælles talgrundlag for Budget, Faktisk, Prognose og Likviditet, så de fire sider altid regner ens. */

export type FinanceTx = {
  booked_date: string;
  amount: number;
  kind: string | null;
  category: string | null;
};
export type MonthRow = { key: string; label: string; values: number[] };
export type YearBudget = { year: number; lines: BudgetLine[]; loans: BudgetLoan[] };

export const zeros = (): number[] => MONTHS.map(() => 0);
export const sum = (xs: readonly (number | null)[]): number =>
  xs.reduce<number>((s, x) => s + (x ?? 0), 0);
export const sumRows = (rows: readonly { values: readonly (number | null)[] }[]): number[] =>
  MONTHS.map((_, m) => rows.reduce((s, r) => s + (r.values[m] ?? 0), 0));

const inCatalogOrder = (a: { key: string }, b: { key: string }) => categoryOrder(a.key) - categoryOrder(b.key);

/** Summerer pr. fælles kategori, så en budgetlinje og en bankpost med samme kategori altid mødes på samme række. */
function byCategory(entries: [category: string | null, month: number, amount: number][]): MonthRow[] {
  const map = new Map<string, number[]>();
  for (const [category, month, amount] of entries) {
    const key = categoryKey(category);
    const values = map.get(key) ?? zeros();
    values[month] = (values[month] ?? 0) + amount;
    map.set(key, values);
  }
  return [...map.entries()]
    .map(([key, values]) => ({ key, label: categoryLabel(key), values }))
    .sort(inCatalogOrder);
}

/** Budgettet pr. kategori og måned; lån står for sig med én række pr. lån. */
export function budgetRows(year: number, lines: BudgetLine[], loans: BudgetLoan[]) {
  const rows = (kind: "income" | "expense") =>
    byCategory(
      lines
        .filter((l) => (kind === "income" ? l.kind === "income" : l.kind !== "income"))
        .flatMap((l) =>
          MONTHS.map((_, m): [string, number, number] => [l.category, m, lineMonthly(l, m)]),
        ),
    );
  return {
    income: rows("income"),
    expenses: rows("expense"),
    loans: loans.map((lo) => ({
      key: lo.id,
      label: lo.name,
      values: MONTHS.map((_, m) => loanMonthly(lo, year, m)),
    })),
  };
}

/** Faktiske bankposter pr. kategori og måned. Udgifter er positive tal; kapital står for sig og tæller ikke i resultatet. */
export function actualRows(year: number, txs: FinanceTx[]) {
  const pick = (kind: string, sign: 1 | -1) =>
    byCategory(
      txs
        .filter((t) => t.kind === kind && t.booked_date.startsWith(`${year}-`))
        .map((t): [string | null, number, number] => [
          t.category,
          Number(t.booked_date.slice(5, 7)) - 1,
          sign * t.amount,
        ])
        .filter(([, m]) => m >= 0 && m < 12),
    );
  return { income: pick("income", 1), expenses: pick("expense", -1), capital: pick("capital", 1) };
}

/** Antal måneder i året, som kontoudtogene dækker helt: en måned tæller først, når der findes en bankpost efter månedens sidste dag. */
export function actualThrough(year: number, txs: FinanceTx[]): number {
  const latest = txs.reduce((max, t) => (t.booked_date > max ? t.booked_date : max), "");
  let n = 0;
  for (let m = 0; m < 12; m++) {
    const end = new Date(Date.UTC(year, m + 1, 0)).toISOString().slice(0, 10);
    if (end < latest) n++;
    else break;
  }
  return n;
}

export type ComparedRow = MonthRow & { budget: number; diff: number };

/** Faktiske rækker sat over for årets budget pr. kategori. Afvigelsen er positiv, når det går bedre end budgettet. */
export function compareRows(actual: MonthRow[], budget: MonthRow[], better: 1 | -1): ComparedRow[] {
  const keys = [...new Set([...budget.map((r) => r.key), ...actual.map((r) => r.key)])];
  return keys
    .map((key) => {
      const a = actual.find((r) => r.key === key);
      const b = budget.find((r) => r.key === key);
      const budgetTotal = sum(b?.values ?? []);
      return {
        key,
        label: categoryLabel(key),
        values: a?.values ?? zeros(),
        budget: budgetTotal,
        diff: better * (sum(a?.values ?? []) - budgetTotal),
      };
    })
    .sort(inCatalogOrder);
}

/** Årets budgetudgifter som kategorier, med låneydelserne lagt i Finansiering og lån sammen med budgetlinjer i samme kategori. */
export function budgetExpenseRows(year: number, lines: BudgetLine[], loans: BudgetLoan[]): MonthRow[] {
  const b = budgetRows(year, lines, loans);
  const loanValues = sumRows(b.loans);
  if (sum(loanValues) === 0) return b.expenses;
  const own = b.expenses.find((r) => r.key === LOAN_CATEGORY)?.values ?? zeros();
  const merged: MonthRow = {
    key: LOAN_CATEGORY,
    label: categoryLabel(LOAN_CATEGORY),
    values: MONTHS.map((_, m) => (own[m] ?? 0) + (loanValues[m] ?? 0)),
  };
  return [...b.expenses.filter((r) => r.key !== LOAN_CATEGORY), merged].sort(inCatalogOrder);
}

/** Prognose: faktiske tal for de måneder kontoudtogene dækker, budget for resten af året. */
export function forecast(year: number, lines: BudgetLine[], loans: BudgetLoan[], txs: FinanceTx[]) {
  const through = actualThrough(year, txs);
  const b = budgetRows(year, lines, loans);
  const a = actualRows(year, txs);
  const budgetExpenses = budgetExpenseRows(year, lines, loans);
  // Hver række får årets budget og afvigelsen med, så Prognose kan vise de samme to kolonner som Faktisk.
  const mix = (budget: MonthRow[], actual: MonthRow[], better: 1 | -1): ComparedRow[] =>
    compareRows(actual, budget, better).map(({ key, label, budget: budgetTotal }) => {
      const av = actual.find((r) => r.key === key)?.values ?? zeros();
      const bv = budget.find((r) => r.key === key)?.values ?? zeros();
      const values = MONTHS.map((_, m) => (m < through ? (av[m] ?? 0) : (bv[m] ?? 0)));
      return { key, label, values, budget: budgetTotal, diff: better * (sum(values) - budgetTotal) };
    });
  const income = mix(b.income, a.income, 1);
  const expenses = mix(budgetExpenses, a.expenses, -1);
  const incomeTotal = sumRows(income);
  const expenseTotal = sumRows(expenses);
  const result = MONTHS.map((_, m) => (incomeTotal[m] ?? 0) - (expenseTotal[m] ?? 0));
  const budgetIncome = sumRows(b.income);
  const budgetExpense = sumRows(budgetExpenses);
  const budgetResult = MONTHS.map((_, m) => (budgetIncome[m] ?? 0) - (budgetExpense[m] ?? 0));
  return {
    through,
    income,
    expenses,
    result,
    budgetResult,
    diff: MONTHS.map((_, m) => (result[m] ?? 0) - (budgetResult[m] ?? 0)),
    actualToDate: sum(result.slice(0, through)),
  };
}

export type DifferenceRow = { key: string; label: string; values: (number | null)[]; actual: number; budget: number };

/** Difference: faktisk mod budget måned for måned, kun for de måneder kontoudtogene dækker helt. Positiv er bedre end budgettet. */
export function difference(year: number, lines: BudgetLine[], loans: BudgetLoan[], txs: FinanceTx[]) {
  const through = actualThrough(year, txs);
  const a = actualRows(year, txs);
  const toDate = (xs: readonly number[]) => sum(xs.slice(0, through));
  const rows = (actual: MonthRow[], budget: MonthRow[], better: 1 | -1): DifferenceRow[] =>
    compareRows(actual, budget, better).map(({ key, label }) => {
      const av = actual.find((r) => r.key === key)?.values ?? zeros();
      const bv = budget.find((r) => r.key === key)?.values ?? zeros();
      return {
        key,
        label,
        values: MONTHS.map((_, m) => (m < through ? better * ((av[m] ?? 0) - (bv[m] ?? 0)) : null)),
        actual: toDate(av),
        budget: toDate(bv),
      };
    });
  const income = rows(a.income, budgetRows(year, lines, loans).income, 1);
  const expenses = rows(a.expenses, budgetExpenseRows(year, lines, loans), -1);
  const inc = sumRows(income);
  const exp = sumRows(expenses);
  return {
    through,
    income,
    expenses,
    result: MONTHS.map((_, m) => (m < through ? (inc[m] ?? 0) + (exp[m] ?? 0) : null)),
    actualResult: sum(income.map((r) => r.actual)) - sum(expenses.map((r) => r.actual)),
    budgetResult: sum(income.map((r) => r.budget)) - sum(expenses.map((r) => r.budget)),
  };
}

/** Første måned med i likviditeten: overtagelsen i oktober 2026, ellers januar. */
export const liquidityFirstMonth = (year: number): number => (year === 2026 ? 9 : 0);

/** Likviditet år for år med én løbende saldo: hvert år åbner med forrige års slutsaldo, og måneder før overtagelsen tæller ikke. */
export function liquidityYears(budgets: YearBudget[], txs: FinanceTx[], opening: number) {
  let run = opening;
  return [...budgets]
    .sort((a, b) => a.year - b.year)
    .map(({ year, lines, loans }) => {
      const first = liquidityFirstMonth(year);
      const mask = (rows: MonthRow[]): MonthRow[] =>
        rows.map((r) => ({ ...r, values: r.values.map((v, m) => (m < first ? 0 : v)) }));
      const income = mask(budgetRows(year, lines, loans).income);
      // Låneydelserne ligger under Finansiering og lån, som på Budget, Faktisk og Prognose.
      const expenses = mask(budgetExpenseRows(year, lines, loans));
      const capital = capitalByMonth(year, txs).map((v, m) => (m < first ? 0 : v));
      const inc = sumRows(income);
      const exp = sumRows(expenses);
      const net = MONTHS.map((_, m) => (inc[m] ?? 0) - (exp[m] ?? 0) + (capital[m] ?? 0));
      const yearOpening = run;
      const closing = net.map((n, m) => (m < first ? null : (run += n)));
      const balances = closing.filter((v): v is number => v !== null);
      return {
        year,
        first,
        opening: yearOpening,
        income,
        expenses,
        capital,
        net: net.map((n, m) => (m < first ? null : n)),
        closing,
        lowest: balances.length ? Math.min(...balances) : yearOpening,
        end: run,
      };
    });
}

/** Årstallet fra adressen (?aar=2027), så de fire økonomisider bliver på samme år. */
export function parseFinanceSearch(search: Record<string, unknown>): { aar?: number } {
  const n = Number(search["aar"]);
  return Number.isInteger(n) && n > 1900 && n < 3000 ? { aar: n } : {};
}

/** Valgt år: det fra adressen, ellers indeværende år, ellers det første budgetår. */
export function pickYear(years: number[], aar: number | undefined, thisYear: number): number | null {
  if (aar !== undefined && years.includes(aar)) return aar;
  if (years.includes(thisYear)) return thisYear;
  return [...years].sort((a, b) => a - b)[0] ?? null;
}
