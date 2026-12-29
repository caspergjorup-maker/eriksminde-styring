import { createFileRoute, Link } from "@tanstack/react-router";

import { FinanceHeader, KpiCards, signTone } from "@/components/finance/finance-shell";
import { MonthTable, type MonthTableBlock } from "@/components/finance/month-table";
import { useFinanceData } from "@/components/finance/use-finance-data";
import { MONTHS } from "@/lib/budget-math";
import { difference, parseFinanceSearch, sum, type DifferenceRow } from "@/lib/finance-view";
import { formatDKK } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/difference")({
  validateSearch: parseFinanceSearch,
  head: () => ({
    meta: [
      { title: "Difference — Eriksminde" },
      { name: "description", content: "Forskellen mellem budget og faktiske tal måned for måned." },
      { property: "og:title", content: "Difference — Eriksminde" },
      { property: "og:description", content: "Forskellen mellem budget og faktiske tal måned for måned." },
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
  const diff = difference(year ?? 0, d.budget?.lines ?? [], d.budget?.loans ?? [], d.txs, d.subcategories);
  const total = sum(diff.result);
  const lastMonth = diff.shownThrough > 0 ? MONTHS[diff.shownThrough - 1] : undefined;
  const openMonth = diff.currentMonth >= diff.through ? diff.currentMonth : -1;

  const rows = (list: DifferenceRow[]): import("@/components/finance/month-table").MonthTableRow[] =>
    list.map((r) => ({
      key: r.key,
      label: r.label,
      values: r.values,
      signed: true,
      extra: [r.actual, r.budget],
      ...(r.children ? { children: rows(r.children) } : {}),
    }));
  const blocks: MonthTableBlock[] = [
    { key: "income", title: "Indtægter", rows: rows(diff.income), signed: true, note: "Ingen indtægter i kontoudtog eller budget" },
    { key: "expenses", title: "Udgifter", rows: rows(diff.expenses), signed: true, note: "Ingen udgifter i kontoudtog eller budget" },
    {
      key: "result",
      label: "Resultat",
      values: diff.result,
      result: true,
      extra: [diff.actualResult, diff.budgetResult],
    },
  ];

  return (
    <div className="px-6 py-6 w-full mx-auto space-y-6">
      <FinanceHeader
        path="/difference"
        title="Difference"
        description="Forskellen mellem det, der reelt er gået ind og ud, og det, budgettet regnede med — måned for måned."
        year={year}
        years={d.years}
      />
      {d.error && <p className="text-sm text-destructive">{d.error}</p>}
      {d.loading && <p className="text-sm text-muted-foreground">Henter tal…</p>}
      {year !== null && !d.loading && (
        <>
          <KpiCards
            items={[
              { label: "Budgetteret resultat til dato", value: formatDKK(diff.budgetResult) },
              { label: "Faktisk resultat til dato", value: formatDKK(diff.actualResult), tone: signTone(diff.actualResult) },
              {
                label: "Difference",
                value: formatDKK(total),
                tone: signTone(total),
                emphasise: true,
                hint: total > 0 ? "Bedre end budgettet" : total < 0 ? "Dårligere end budgettet" : "Som budgettet",
              },
              {
                label: "Opgjort til og med",
                value: lastMonth ? `${lastMonth} ${year}` : "—",
                hint:
                  openMonth >= 0
                    ? `${MONTHS[openMonth]} er ikke lukket endnu — foreløbige tal`
                    : lastMonth
                      ? "Følger de indlæste kontoudtog"
                      : "Ingen hele måneder med kontoudtog endnu",
              },
            ]}
          />
          <h2 className="text-sm font-medium text-muted-foreground">Difference {year} · Faktisk i forhold til budget · Beløb i kr.</h2>
          <MonthTable
            ariaLabel={`Difference ${year}`}
            firstColumn="Kategori"
            blocks={blocks}
            extraHeads={["Faktisk", "Budget"]}
            actualThrough={diff.shownThrough}
            openMonth={openMonth}
          />
          <p className="text-xs text-muted-foreground">
            Grøn er bedre end budgettet (flere indtægter eller færre udgifter), rød er dårligere. Faktisk og Budget er
            summen for de viste måneder. En måned er lukket, når der er indlæst kontoudtog, som rækker ud over
            månedens sidste dag. Den indeværende måned vises også, men kun med de poster, der allerede er i
            kontoudtoget, mod hele månedens budget. Kategorier sættes på{" "}
            <Link to="/kontoudtog" className="underline">
              Kontoudtog
            </Link>
            .
          </p>
        </>
      )}
      {year === null && !d.loading && (
        <div className="bg-card border border-border rounded-xl p-8 text-center text-muted-foreground">
          Der er ingen budgetter endnu. Opret det første på{" "}
          <Link to="/budget" className="underline">
            Budget
          </Link>
          .
        </div>
      )}
    </div>
  );
}
