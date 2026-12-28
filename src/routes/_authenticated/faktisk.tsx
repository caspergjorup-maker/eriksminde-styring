import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";

import { FinanceHeader, KpiCards, signTone } from "@/components/finance/finance-shell";
import { MonthTable, type MonthTableBlock } from "@/components/finance/month-table";
import { useFinanceData } from "@/components/finance/use-finance-data";
import { getDineroYear } from "@/lib/dinero.functions";
import {
  actualRows,
  budgetExpenseRows,
  budgetRows,
  compareRows,
  parseFinanceSearch,
  sum,
  sumRows,
} from "@/lib/finance-view";
import { formatDKK } from "@/lib/format";
import { MONTHS } from "@/lib/budget-math";

export const Route = createFileRoute("/_authenticated/faktisk")({
  validateSearch: parseFinanceSearch,
  head: () => ({
    meta: [
      { title: "Faktisk — Eriksminde" },
      { name: "description", content: "Faktiske indtægter og udgifter måned for måned, sat over for budgettet." },
      { property: "og:title", content: "Faktisk — Eriksminde" },
      { property: "og:description", content: "Faktiske indtægter og udgifter måned for måned, sat over for budgettet." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Page,
});

function Page() {
  const { aar } = Route.useSearch();
  const d = useFinanceData(aar);
  const year = d.year;

  const getDinero = useServerFn(getDineroYear);
  const dinero = useQuery({
    queryKey: ["dinero-year", year],
    queryFn: () => getDinero({ data: { year: year ?? 0 } }),
    enabled: year !== null,
    retry: false,
    staleTime: 5 * 60_000,
  });

  const actual = actualRows(year ?? 0, d.txs, d.subcategories);
  const lines = d.budget?.lines ?? [];
  const loans = d.budget?.loans ?? [];
  const income = compareRows(actual.income, budgetRows(year ?? 0, lines, loans, d.subcategories).income, 1, d.subcategories);
  const expenses = compareRows(actual.expenses, budgetExpenseRows(year ?? 0, lines, loans, d.subcategories), -1, d.subcategories);
  const incomeM = sumRows(income);
  const expenseM = sumRows(expenses);
  const resultM = MONTHS.map((_, m) => (incomeM[m] ?? 0) - (expenseM[m] ?? 0));
  const budgetResult = sum(income.map((r) => r.budget)) - sum(expenses.map((r) => r.budget));
  const capitalTotal = sum(sumRows(actual.capital));

  const withExtra = (rows: typeof income): import("@/components/finance/month-table").MonthTableRow[] =>
    rows.map((r) => ({
      key: r.key,
      label: r.label,
      values: r.values,
      extra: [r.budget, r.diff],
      ...(r.children ? { children: withExtra(r.children) } : {}),
    }));
  const capitalRows = (rows: typeof actual.capital): import("@/components/finance/month-table").MonthTableRow[] =>
    rows.map((r) => ({
      key: r.key,
      label: r.label,
      values: r.values,
      signed: true,
      ...(r.children ? { children: capitalRows(r.children) } : {}),
    }));
  const blocks: MonthTableBlock[] = [
    { key: "income", title: "Indtægter", rows: withExtra(income), note: "Ingen indtægter i kontoudtog eller budget" },
    { key: "expenses", title: "Udgifter", rows: withExtra(expenses), note: "Ingen udgifter i kontoudtog eller budget" },
    {
      key: "result",
      label: "Resultat",
      values: resultM,
      result: true,
      extra: [budgetResult, sum(resultM) - budgetResult],
    },
    {
      key: "capital",
      title: "Kapital & etablering (ikke med i resultatet)",
      rows: capitalRows(actual.capital),
      note: "Ingen kapitalposter",
    },
  ];
  if (dinero.data) {
    blocks.push({
      key: "dinero",
      title: `Bogført i Dinero (${dinero.data.orgName}) — til sammenligning`,
      rows: [
        { key: "dinero-income", label: "Indtægter", values: dinero.data.income },
        { key: "dinero-expense", label: "Udgifter", values: dinero.data.expense },
      ],
    });
  }

  return (
    <div className="px-6 py-6 w-full mx-auto space-y-6">
      <FinanceHeader
        path="/faktisk"
        title="Faktisk"
        description={
          <>
            Det der reelt er gået ind og ud ifølge de indlæste kontoudtog. Kategorier sættes på{" "}
            <Link to="/kontoudtog" className="underline">
              Kontoudtog
            </Link>
            .
          </>
        }
        year={year}
        years={d.years}
      />
      {d.error && <p className="text-sm text-destructive">{d.error}</p>}
      {d.loading && <p className="text-sm text-muted-foreground">Henter tal…</p>}
      {year !== null && !d.loading && (
        <>
          <KpiCards
            items={[
              { label: "Indtægter", value: formatDKK(sum(incomeM)), tone: "good" },
              { label: "Udgifter", value: formatDKK(sum(expenseM)), tone: "bad" },
              { label: "Resultat", value: formatDKK(sum(resultM)), tone: signTone(sum(resultM)), emphasise: true },
              { label: "Kapital & etablering", value: formatDKK(capitalTotal), hint: "Indskud og købsomkostninger" },
            ]}
          />
          <h2 className="text-sm font-medium text-muted-foreground">Faktisk {year} · Beløb i kr.</h2>
          <MonthTable
            ariaLabel={`Faktiske tal ${year}`}
            firstColumn="Kategori"
            blocks={blocks}
            extraHeads={["Budget", "Afvigelse"]}
            signedExtra={1}
          />
          <p className="text-xs text-muted-foreground">
            Budget er hele årets budget. Afvigelse er grøn, når det går bedre end budgettet.
            {dinero.error ? " Tallene fra Dinero kunne ikke hentes lige nu." : ""}
          </p>
        </>
      )}
      {year === null && !d.loading && <NoBudget />}
    </div>
  );
}

function NoBudget() {
  return (
    <div className="bg-card border border-border rounded-xl p-8 text-center text-muted-foreground">
      Der er ingen budgetter endnu. Opret det første på{" "}
      <Link to="/budget" className="underline">
        Budget
      </Link>
      .
    </div>
  );
}
