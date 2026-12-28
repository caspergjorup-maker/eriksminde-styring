import { createFileRoute, Link } from "@tanstack/react-router";

import { FinanceHeader, KpiCards, signTone } from "@/components/finance/finance-shell";
import { MonthTable, type MonthTableBlock } from "@/components/finance/month-table";
import { useFinanceData } from "@/components/finance/use-finance-data";
import { MONTHS } from "@/lib/budget-math";
import { forecast, parseFinanceSearch, sum, sumRows } from "@/lib/finance-view";
import { formatDKK } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/prognose")({
  validateSearch: parseFinanceSearch,
  head: () => ({
    meta: [
      { title: "Prognose — Eriksminde" },
      { name: "description", content: "Forventet årsresultat: faktiske tal til dato og budget for resten af året." },
      { property: "og:title", content: "Prognose — Eriksminde" },
      { property: "og:description", content: "Forventet årsresultat: faktiske tal til dato og budget for resten af året." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Page,
});

const tone = (n: number) => (n > 0 ? "text-brand-700" : n < 0 ? "text-destructive" : "");

function Page() {
  const { aar } = Route.useSearch();
  const d = useFinanceData(aar);
  const year = d.year;
  const all = d.budgets.map((b) => ({ year: b.year, f: forecast(b.year, b.lines, b.loans, d.txs, d.subcategories) }));
  const f = all.find((x) => x.year === year)?.f ?? null;

  const withExtra = (rows: NonNullable<typeof f>["income"]): import("@/components/finance/month-table").MonthTableRow[] =>
    rows.map((r) => ({
      key: r.key,
      label: r.label,
      values: r.values,
      extra: [r.budget, r.diff],
      ...(r.children ? { children: withExtra(r.children) } : {}),
    }));
  const blocks: MonthTableBlock[] = f
    ? [
        { key: "income", title: "Indtægter", rows: withExtra(f.income), note: "Ingen indtægter i kontoudtog eller budget" },
        { key: "expenses", title: "Udgifter", rows: withExtra(f.expenses), note: "Ingen udgifter i kontoudtog eller budget" },
        {
          key: "result",
          label: "Resultat",
          values: f.result,
          result: true,
          extra: [sum(f.budgetResult), sum(f.diff)],
        },
      ]
    : [];
  const covered = f && f.through > 0 ? `Faktiske tal til og med ${MONTHS[f.through - 1]?.toLowerCase()}` : null;

  return (
    <div className="px-6 py-6 w-full mx-auto space-y-6">
      <FinanceHeader
        path="/prognose"
        title="Prognose"
        description="Sådan ser året ud til at ende: faktiske tal for de måneder kontoudtogene dækker, budget for resten."
        year={year}
        years={d.years}
      />
      {d.error && <p className="text-sm text-destructive">{d.error}</p>}
      {d.loading && <p className="text-sm text-muted-foreground">Henter tal…</p>}
      {f && year !== null && !d.loading && (
        <>
          <KpiCards
            items={[
              { label: "Forventede indtægter", value: formatDKK(sum(sumRows(f.income))), tone: "good" },
              { label: "Forventede udgifter", value: formatDKK(sum(sumRows(f.expenses))), tone: "bad" },
              {
                label: "Forventet resultat",
                value: formatDKK(sum(f.result)),
                tone: signTone(sum(f.result)),
                emphasise: true,
                hint: `Budget: ${formatDKK(sum(f.budgetResult))}`,
              },
              {
                label: "Afvigelse fra budget",
                value: formatDKK(sum(f.diff)),
                tone: signTone(sum(f.diff)),
                hint: f.through > 0 ? `Faktisk til dato: ${formatDKK(f.actualToDate)}` : "Endnu ingen faktiske måneder",
              },
            ]}
          />
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <h2 className="text-sm font-medium text-muted-foreground">Prognose {year} · Beløb i kr.</h2>
            <p className="text-xs text-muted-foreground flex items-center gap-2">
              <span className="inline-block h-3 w-3 rounded-sm bg-[var(--brand-50)] border border-border" />
              {covered ? `${covered} · budget for resten` : "Hele året er budgettal — der er ingen kontoudtog for året endnu"}
            </p>
          </div>
          <MonthTable
            ariaLabel={`Prognose ${year}`}
            firstColumn="Kategori"
            blocks={blocks}
            extraHeads={["Budget", "Afvigelse"]}
            signedExtra={1}
            actualThrough={f.through}
          />
          <p className="text-xs text-muted-foreground">
            Budget er hele årets budget. Afvigelse er grøn, når året ser ud til at ende bedre end budgettet. Låneydelser
            indgår i Finansiering og lån. En måned regnes som faktisk, når der er indlæst kontoudtog, som rækker ud over
            månedens sidste dag.
          </p>

          <section className="space-y-3">
            <h2 className="text-lg font-semibold">Alle år</h2>
            <div className="bg-card border border-border rounded-xl overflow-x-auto">
              <table aria-label="Resultat på tværs af år" className="w-full text-sm tabular-nums">
                <thead className="bg-muted/60 text-xs uppercase text-muted-foreground">
                  <tr>
                    <th scope="col" className="px-3 py-2 text-left">År</th>
                    <th scope="col" className="px-3 py-2 text-right">Budgetteret resultat</th>
                    <th scope="col" className="px-3 py-2 text-right">Forventet resultat</th>
                    <th scope="col" className="px-3 py-2 text-right">Afvigelse</th>
                    <th scope="col" className="px-3 py-2 text-right">Faktisk til dato</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {all.map((x) => (
                    <tr key={x.year} className={x.year === year ? "bg-muted/30 font-medium" : ""}>
                      <th scope="row" className="px-3 py-2 text-left font-[inherit]">
                        <Link to="/prognose" search={{ aar: x.year }} className="underline-offset-2 hover:underline">
                          {x.year}
                        </Link>
                      </th>
                      <td className="px-3 py-2 text-right">{formatDKK(sum(x.f.budgetResult))}</td>
                      <td className={`px-3 py-2 text-right ${tone(sum(x.f.result))}`}>{formatDKK(sum(x.f.result))}</td>
                      <td className={`px-3 py-2 text-right ${tone(sum(x.f.diff))}`}>{formatDKK(sum(x.f.diff))}</td>
                      <td className="px-3 py-2 text-right">{x.f.through > 0 ? formatDKK(x.f.actualToDate) : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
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
