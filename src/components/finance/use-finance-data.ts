import { useQueries, useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";

import { listBankTransactions } from "@/lib/bank.functions";
import { getBudgetByYear, listBudgetYears } from "@/lib/budget.functions";
import { listFinanceSubcategories } from "@/lib/finance-subcategories.functions";
import { pickYear, type YearBudget } from "@/lib/finance-view";

/** Henter budgetår, budgetter og bankposter under de samme nøgler som Budget og Kontoudtog, så en rettelse dér slår igennem på alle økonomisider. */
export function useFinanceData(aar: number | undefined) {
  const listYears = useServerFn(listBudgetYears);
  const getBudget = useServerFn(getBudgetByYear);
  const listBank = useServerFn(listBankTransactions);
  const listSubs = useServerFn(listFinanceSubcategories);

  const yearsQ = useQuery({ queryKey: ["budget-years"], queryFn: () => listYears() });
  const years = [...new Set(yearsQ.data ?? [])].sort((a, b) => a - b);
  const bundles = useQueries({
    queries: years.map((y) => ({
      queryKey: ["budget-year", y],
      queryFn: () => getBudget({ data: { year: y } }),
    })),
  });
  const bankQ = useQuery({ queryKey: ["bank-tx"], queryFn: () => listBank() });
  const subsQ = useQuery({ queryKey: ["finance-subcategories"], queryFn: () => listSubs() });

  const budgets: YearBudget[] = bundles.flatMap((b) =>
    b.data ? [{ year: b.data.scenario.year, lines: b.data.lines, loans: b.data.loans }] : [],
  );
  const year = pickYear(years, aar, new Date().getFullYear());
  const error = yearsQ.error ?? bankQ.error ?? subsQ.error ?? bundles.find((b) => b.error)?.error ?? null;

  return {
    years,
    year,
    budgets,
    budget: budgets.find((b) => b.year === year) ?? null,
    txs: bankQ.data ?? [],
    subcategories: subsQ.data ?? [],
    loading: yearsQ.isLoading || bankQ.isLoading || subsQ.isLoading || bundles.some((b) => b.isLoading),
    error: error instanceof Error ? error.message : error ? "Tallene kunne ikke hentes." : null,
  };
}
