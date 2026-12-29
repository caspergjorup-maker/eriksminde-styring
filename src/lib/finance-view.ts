import type { BudgetLine, BudgetLoan } from "./budget.functions";
import { MONTHS, capitalByMonth, lineMonthly, loanMonthly } from "./budget-math";
import { LOAN_CATEGORY, categoryKey, categoryLabel, categoryOrder } from "./finance-categories";
import type { FinanceSubcategory } from "./finance-subcategories.functions";

export { LOAN_CATEGORY, categoryLabel };

/** Fælles talgrundlag for Budget, Faktisk, Prognose og Likviditet, så de fire sider altid regner ens. */

export type FinanceTx = {
  booked_date: string;
  amount: number;
  kind: string | null;
  category: string | null;
  subcategory_id?: string | null;
};
export type MonthRow = { key: string; label: string; values: number[]; children?: MonthRow[] };
export type YearBudget = { year: number; lines: BudgetLine[]; loans: BudgetLoan[] };

const UNASSIGNED_SUB = "__none__";
const UNASSIGNED_LABEL = "Ikke angivet";

export const zeros = (): number[] => MONTHS.map(() => 0);
export const sum = (xs: readonly (number | null)[]): number =>
  xs.reduce<number>((s, x) => s + (x ?? 0), 0);
export const sumRows = (rows: readonly { values: readonly (number | null)[] }[]): number[] =>
  MONTHS.map((_, m) => rows.reduce((s, r) => s + (r.values[m] ?? 0), 0));

const inCatalogOrder = (a: { key: string }, b: { key: string }) => categoryOrder(a.key) - categoryOrder(b.key);

type SubMap = Map<string, FinanceSubcategory>;
const toSubMap = (subs: readonly FinanceSubcategory[]): SubMap => new Map(subs.map((s) => [s.id, s]));

function sortSubKey(subMap: SubMap) {
  return (a: { key: string; label: string }, b: { key: string; label: string }) => {
    if (a.key === UNASSIGNED_SUB && b.key !== UNASSIGNED_SUB) return 1;
    if (b.key === UNASSIGNED_SUB && a.key !== UNASSIGNED_SUB) return -1;
    const sa = subMap.get(a.key);
    const sb = subMap.get(b.key);
    const oa = sa?.sort_order ?? 0;
    const ob = sb?.sort_order ?? 0;
    return oa !== ob ? oa - ob : a.label.localeCompare(b.label, "da-DK");
  };
}

type CategoryEntry = [category: string | null, subcategoryId: string | null, month: number, amount: number];

/** Summerer pr. fælles kategori, så en budgetlinje og en bankpost med samme kategori altid mødes på samme række. */
function byCategory(entries: CategoryEntry[], subs: readonly FinanceSubcategory[] = []): MonthRow[] {
  const subMap = toSubMap(subs);
  const map = new Map<string, { values: number[]; children: Map<string, number[]> }>();
  for (const [category, subcategoryId, month, amount] of entries) {
    const key = categoryKey(category);
    let bucket = map.get(key);
    if (!bucket) {
      bucket = { values: zeros(), children: new Map() };
      map.set(key, bucket);
    }
    bucket.values[month] = (bucket.values[month] ?? 0) + amount;
    const validSub = subcategoryId && subMap.get(subcategoryId)?.category_key === key ? subcategoryId : UNASSIGNED_SUB;
    const childVals = bucket.children.get(validSub) ?? zeros();
    childVals[month] = (childVals[month] ?? 0) + amount;
    bucket.children.set(validSub, childVals);
  }
  const orderSub = sortSubKey(subMap);
  return [...map.entries()]
    .map(([key, bucket]): MonthRow => {
      const hasNamedSub = [...bucket.children.keys()].some((k) => k !== UNASSIGNED_SUB);
      const children = hasNamedSub
        ? [...bucket.children.entries()]
            .map(([sk, vals]) => ({
              key: sk,
              label: sk === UNASSIGNED_SUB ? UNASSIGNED_LABEL : (subMap.get(sk)?.name ?? UNASSIGNED_LABEL),
              values: vals,
            }))
            .sort(orderSub)
        : undefined;
      return children
        ? { key, label: categoryLabel(key), values: bucket.values, children }
        : { key, label: categoryLabel(key), values: bucket.values };
    })
    .sort(inCatalogOrder);
}

/** Budgettet pr. kategori og måned; lån står for sig med én række pr. lån. */
export function budgetRows(
  year: number,
  lines: BudgetLine[],
  loans: BudgetLoan[],
  subcategories: readonly FinanceSubcategory[] = [],
) {
  const rows = (kind: "income" | "expense") =>
    byCategory(
      lines
        .filter((l) => (kind === "income" ? l.kind === "income" : l.kind !== "income"))
        .flatMap((l) =>
          MONTHS.map((_, m): CategoryEntry => [l.category, l.subcategory_id ?? null, m, lineMonthly(l, m)]),
        ),
      subcategories,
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
export function actualRows(
  year: number,
  txs: FinanceTx[],
  subcategories: readonly FinanceSubcategory[] = [],
) {
  const pick = (kind: string, sign: 1 | -1) =>
    byCategory(
      txs
        .filter((t) => t.kind === kind && t.booked_date.startsWith(`${year}-`))
        .map((t): CategoryEntry => [
          t.category,
          t.subcategory_id ?? null,
          Number(t.booked_date.slice(5, 7)) - 1,
          sign * t.amount,
        ])
        .filter(([, , m]) => m >= 0 && m < 12),
      subcategories,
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

export type ComparedRow = {
  key: string;
  label: string;
  values: number[];
  budget: number;
  diff: number;
  children?: ComparedRow[];
};

function subEntries(row: MonthRow | undefined): MonthRow[] {
  if (!row) return [];
  if (row.children?.length) return row.children;
  return [{ key: UNASSIGNED_SUB, label: UNASSIGNED_LABEL, values: row.values }];
}

/** Faktiske rækker sat over for årets budget pr. kategori. Afvigelsen er positiv, når det går bedre end budgettet. */
export function compareRows(
  actual: MonthRow[],
  budget: MonthRow[],
  better: 1 | -1,
  subcategories: readonly FinanceSubcategory[] = [],
): ComparedRow[] {
  const subMap = toSubMap(subcategories);
  const orderSub = sortSubKey(subMap);
  const keys = [...new Set([...budget.map((r) => r.key), ...actual.map((r) => r.key)])];
  return keys
    .map((key): ComparedRow => {
      const a = actual.find((r) => r.key === key);
      const b = budget.find((r) => r.key === key);
      const budgetTotal = sum(b?.values ?? []);
      const hasChildren = Boolean(a?.children?.length || b?.children?.length);
      const aKids = hasChildren ? subEntries(a) : [];
      const bKids = hasChildren ? subEntries(b) : [];
      const childKeys = hasChildren ? [...new Set([...bKids.map((c) => c.key), ...aKids.map((c) => c.key)])] : [];
      const children = hasChildren
        ? childKeys
            .map((ck): ComparedRow => {
              const ac = aKids.find((c) => c.key === ck);
              const bc = bKids.find((c) => c.key === ck);
              const cBudget = sum(bc?.values ?? []);
              return {
                key: ck,
                label: ck === UNASSIGNED_SUB ? UNASSIGNED_LABEL : (subMap.get(ck)?.name ?? ac?.label ?? bc?.label ?? UNASSIGNED_LABEL),
                values: ac?.values ?? zeros(),
                budget: cBudget,
                diff: better * (sum(ac?.values ?? []) - cBudget),
              };
            })
            .sort(orderSub)
        : undefined;
      const row: ComparedRow = {
        key,
        label: categoryLabel(key),
        values: a?.values ?? zeros(),
        budget: budgetTotal,
        diff: better * (sum(a?.values ?? []) - budgetTotal),
      };
      return children ? { ...row, children } : row;
    })
    .sort(inCatalogOrder);
}

/** Årets budgetudgifter som kategorier, med låneydelserne lagt i Finansiering og lån sammen med budgetlinjer i samme kategori. */
export function budgetExpenseRows(
  year: number,
  lines: BudgetLine[],
  loans: BudgetLoan[],
  subcategories: readonly FinanceSubcategory[] = [],
): MonthRow[] {
  const lineEntries: CategoryEntry[] = lines
    .filter((l) => l.kind !== "income")
    .flatMap((l) =>
      MONTHS.map((_, m): CategoryEntry => [l.category, l.subcategory_id ?? null, m, lineMonthly(l, m)]),
    );
  const loanEntries: CategoryEntry[] = loans.flatMap((lo) => {
    const vals = MONTHS.map((_, m) => loanMonthly(lo, year, m));
    if (sum(vals) === 0) return [];
    return vals.map((v, m): CategoryEntry => [LOAN_CATEGORY, lo.subcategory_id ?? null, m, v]);
  });
  return byCategory([...lineEntries, ...loanEntries], subcategories);
}

/** Prognose: faktiske tal for de måneder kontoudtogene dækker, budget for resten af året. */
export function forecast(
  year: number,
  lines: BudgetLine[],
  loans: BudgetLoan[],
  txs: FinanceTx[],
  subcategories: readonly FinanceSubcategory[] = [],
) {
  const through = actualThrough(year, txs);
  const b = budgetRows(year, lines, loans, subcategories);
  const a = actualRows(year, txs, subcategories);
  const budgetExpenses = budgetExpenseRows(year, lines, loans, subcategories);
  // Hver række får årets budget og afvigelsen med, så Prognose kan vise de samme to kolonner som Faktisk.
  const mixValues = (av: readonly number[], bv: readonly number[]) =>
    MONTHS.map((_, m) => (m < through ? (av[m] ?? 0) : (bv[m] ?? 0)));
  const mix = (budget: MonthRow[], actual: MonthRow[], better: 1 | -1): ComparedRow[] =>
    compareRows(actual, budget, better, subcategories).map(({ key, label, budget: budgetTotal, children: compKids }) => {
      const ar = actual.find((r) => r.key === key);
      const br = budget.find((r) => r.key === key);
      const values = mixValues(ar?.values ?? zeros(), br?.values ?? zeros());
      const aKids = compKids ? subEntries(ar) : [];
      const bKids = compKids ? subEntries(br) : [];
      const children = compKids?.map((c): ComparedRow => {
        const cv = mixValues(
          aKids.find((k) => k.key === c.key)?.values ?? zeros(),
          bKids.find((k) => k.key === c.key)?.values ?? zeros(),
        );
        return { key: c.key, label: c.label, values: cv, budget: c.budget, diff: better * (sum(cv) - c.budget) };
      });
      const row: ComparedRow = { key, label, values, budget: budgetTotal, diff: better * (sum(values) - budgetTotal) };
      return children ? { ...row, children } : row;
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

export type DifferenceRow = {
  key: string;
  label: string;
  values: (number | null)[];
  actual: number;
  budget: number;
  children?: DifferenceRow[];
};

/**
 * Difference: faktisk mod budget måned for måned. Positiv er bedre end budgettet.
 * De måneder, kontoudtoget dækker helt, er lukkede. Indeværende måned vises også, selvom den
 * ikke er lukket: der er kun de poster, der allerede er i kontoudtoget, mod hele månedens budget.
 */
export function difference(
  year: number,
  lines: BudgetLine[],
  loans: BudgetLoan[],
  txs: FinanceTx[],
  subcategories: readonly FinanceSubcategory[] = [],
  now: Date = new Date(),
) {
  const closed = actualThrough(year, txs);
  const currentMonth = year === now.getUTCFullYear() ? now.getUTCMonth() : -1;
  const shown = (m: number) => m < closed || m === currentMonth;
  const shownThrough = Math.max(closed, currentMonth + 1);
  const toDate = (xs: readonly number[]) => sum(xs.filter((_, m) => shown(m)));
  const diffValues = (av: readonly number[], bv: readonly number[], better: 1 | -1) =>
    MONTHS.map((_, m) => (shown(m) ? better * ((av[m] ?? 0) - (bv[m] ?? 0)) : null));
  const rows = (actual: MonthRow[], budget: MonthRow[], better: 1 | -1): DifferenceRow[] =>
    compareRows(actual, budget, better, subcategories).map(({ key, label, children: compKids }) => {
      const ar = actual.find((r) => r.key === key);
      const br = budget.find((r) => r.key === key);
      const av = ar?.values ?? zeros();
      const bv = br?.values ?? zeros();
      const aKids = compKids ? subEntries(ar) : [];
      const bKids = compKids ? subEntries(br) : [];
      const children = compKids?.map((c): DifferenceRow => {
        const cav = aKids.find((k) => k.key === c.key)?.values ?? zeros();
        const cbv = bKids.find((k) => k.key === c.key)?.values ?? zeros();
        return {
          key: c.key,
          label: c.label,
          values: diffValues(cav, cbv, better),
          actual: toDate(cav),
          budget: toDate(cbv),
        };
      });
      const row: DifferenceRow = {
        key,
        label,
        values: diffValues(av, bv, better),
        actual: toDate(av),
        budget: toDate(bv),
      };
      return children ? { ...row, children } : row;
    });
  const a = actualRows(year, txs, subcategories);
  const income = rows(a.income, budgetRows(year, lines, loans, subcategories).income, 1);
  const expenses = rows(a.expenses, budgetExpenseRows(year, lines, loans, subcategories), -1);
  const inc = sumRows(income);
  const exp = sumRows(expenses);
  return {
    /** Antal lukkede måneder fra januar. */
    through: closed,
    /** Antal måneder der vises, inkl. en eventuel indeværende måned. */
    shownThrough,
    /** Indeks på indeværende måned, eller -1 når året ikke er indeværende. */
    currentMonth,
    income,
    expenses,
    result: MONTHS.map((_, m) => (shown(m) ? (inc[m] ?? 0) + (exp[m] ?? 0) : null)),
    actualResult: sum(income.map((r) => r.actual)) - sum(expenses.map((r) => r.actual)),
    budgetResult: sum(income.map((r) => r.budget)) - sum(expenses.map((r) => r.budget)),
  };
}

/** Første måned med i likviditeten: overtagelsen i oktober 2026, ellers januar. */
export const liquidityFirstMonth = (year: number): number => (year === 2026 ? 9 : 0);

/** Likviditet år for år med én løbende saldo: hvert år åbner med forrige års slutsaldo, og måneder før overtagelsen tæller ikke. */
export function liquidityYears(
  budgets: YearBudget[],
  txs: FinanceTx[],
  opening: number,
  subcategories: readonly FinanceSubcategory[] = [],
) {
  let run = opening;
  return [...budgets]
    .sort((a, b) => a.year - b.year)
    .map(({ year, lines, loans }) => {
      const first = liquidityFirstMonth(year);
      const mask = (rows: MonthRow[]): MonthRow[] =>
        rows.map((r) => ({
          ...r,
          values: r.values.map((v, m) => (m < first ? 0 : v)),
          ...(r.children ? { children: mask(r.children) } : {}),
        }));
      const income = mask(budgetRows(year, lines, loans, subcategories).income);
      // Låneydelserne ligger under Finansiering og lån, som på Budget, Faktisk og Prognose.
      const expenses = mask(budgetExpenseRows(year, lines, loans, subcategories));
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
