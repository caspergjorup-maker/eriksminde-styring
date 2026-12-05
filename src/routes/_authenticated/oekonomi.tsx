import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";

import { getBudgetByYear, listBudgetYears } from "@/lib/budget.functions";
import { listBankTransactions } from "@/lib/bank.functions";
import { categoryComparison, yearResult } from "@/lib/annual-result";
import { formatDKK } from "@/lib/format";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export const Route = createFileRoute("/_authenticated/oekonomi")({
  head: () => ({ meta: [
    { title: "Årsresultat — Eriksminde" },
    { name: "description", content: "Eriksmindes årsresultat og økonomiske overblik." },
    { property: "og:title", content: "Årsresultat — Eriksminde" },
    { property: "og:description", content: "Eriksmindes årsresultat og økonomiske overblik." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: Page,
});

const kr = (x: number) => formatDKK(Math.round(x) || 0);
const tone = (x: number) => (x > 0 ? "text-brand-700" : x < 0 ? "text-destructive" : "");
const label = (c: string) => c.charAt(0).toUpperCase() + c.slice(1);

function Page() {
  const getYears = useServerFn(listBudgetYears);
  const getBudget = useServerFn(getBudgetByYear);
  const getBank = useServerFn(listBankTransactions);
  const years = useQuery({ queryKey: ["budget-years"], queryFn: () => getYears() });
  const sorted = [...new Set(years.data ?? [])].sort((a, b) => a - b);
  const bundles = useQuery({
    queryKey: ["budget-all", sorted],
    enabled: sorted.length > 0,
    queryFn: () => Promise.all(sorted.map((y) => getBudget({ data: { year: y } }))),
  });
  const bank = useQuery({ queryKey: ["bank-tx"], queryFn: () => getBank() });
  const txs = bank.data ?? [];
  const results = (bundles.data ?? []).flatMap((b) => (b ? [yearResult(b.scenario.year, b.lines, b.loans, txs)] : []));

  const [picked, setPicked] = useState<number | null>(null);
  const year = picked ?? sorted.find((y) => y === new Date().getFullYear()) ?? sorted[0];
  const bundle = (bundles.data ?? []).find((b) => b?.scenario.year === year);
  const cats = bundle && year ? categoryComparison(year, bundle.lines, bundle.loans, txs) : [];

  const yearRows: { label: string; key: keyof (typeof results)[number]; strong?: boolean; diff?: boolean }[] = [
    { label: "Indtægter", key: "income" },
    { label: "Driftsudgifter", key: "expenses" },
    { label: "Låneydelser", key: "loans" },
    { label: "Budgetteret resultat", key: "result", strong: true },
    { label: "Faktiske indtægter", key: "actualIncome" },
    { label: "Faktiske udgifter", key: "actualExpenses" },
    { label: "Faktisk resultat", key: "actualResult", strong: true },
  ];

  return (
    <div className="px-6 py-6 w-full mx-auto space-y-8">
      <div>
        <h1 className="text-2xl font-semibold text-[var(--brand-900)]">Årsresultat</h1>
        <p className="text-sm text-muted-foreground mt-0.5">
          Indtægter minus driftsudgifter og låneydelser. Faktiske tal kommer fra indlæste kontoudtog; kapital og etablering tæller ikke med.
        </p>
      </div>

      {(years.isLoading || bundles.isLoading) && <p className="text-sm text-muted-foreground">Henter tal…</p>}

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">På tværs af år</h2>
        <div className="grid gap-3 grid-cols-[repeat(auto-fill,minmax(220px,1fr))]">
          {results.map((r) => (
            <div key={r.year} className="bg-card border border-border rounded-xl p-4">
              <div className="text-xs uppercase text-muted-foreground">{r.year}</div>
              <div className={`text-2xl font-semibold tabular-nums ${tone(r.result)}`}>{kr(r.result)}</div>
              <div className="text-xs text-muted-foreground">
                Margin {r.income ? Math.round((r.result / r.income) * 100) : 0}% · faktisk {kr(r.actualResult)}
              </div>
            </div>
          ))}
        </div>
        <div className="bg-card border border-border rounded-xl overflow-x-auto">
          <table className="w-full text-sm tabular-nums">
            <thead className="bg-muted/50 text-xs uppercase text-muted-foreground">
              <tr>
                <th className="px-3 py-2 text-left w-56"></th>
                {results.map((r) => <th key={r.year} className="px-3 py-2 text-right">{r.year}</th>)}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {yearRows.map((row) => (
                <tr key={row.key} className={row.strong ? "bg-muted/20 font-medium" : ""}>
                  <td className="px-3 py-2">{row.label}</td>
                  {results.map((r) => (
                    <td key={r.year} className={`px-3 py-2 text-right ${row.strong ? tone(r[row.key]) : ""}`}>{kr(r[row.key])}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="space-y-3">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-lg font-semibold">Budget vs. faktisk pr. kategori</h2>
          {year && (
            <Select value={String(year)} onValueChange={(v) => setPicked(Number(v))}>
              <SelectTrigger className="w-28" aria-label="Vælg år"><SelectValue /></SelectTrigger>
              <SelectContent>
                {sorted.map((y) => <SelectItem key={y} value={String(y)}>{y}</SelectItem>)}
              </SelectContent>
            </Select>
          )}
        </div>
        <div className="bg-card border border-border rounded-xl overflow-x-auto">
          <table className="w-full text-sm tabular-nums">
            <thead className="bg-muted/50 text-xs uppercase text-muted-foreground">
              <tr>
                <th className="px-3 py-2 text-left">Kategori</th>
                <th className="px-3 py-2 text-right">Budget</th>
                <th className="px-3 py-2 text-right">Faktisk</th>
                <th className="px-3 py-2 text-right">Afvigelse</th>
                <th className="px-3 py-2 text-right">Brugt af budget</th>
              </tr>
            </thead>
            {(["income", "expense"] as const).map((kind) => {
              const rows = cats.filter((c) => c.kind === kind);
              const t = rows.reduce((s, r) => ({ b: s.b + r.budget, a: s.a + r.actual, d: s.d + r.diff }), { b: 0, a: 0, d: 0 });
              return (
                <tbody key={kind} className="divide-y divide-border">
                  <tr className="bg-muted/30"><td colSpan={5} className="px-3 py-1.5 text-xs font-semibold uppercase text-muted-foreground">{kind === "income" ? "Indtægter" : "Udgifter"}</td></tr>
                  {rows.map((r) => (
                    <tr key={r.category}>
                      <td className="px-3 py-2">{label(r.category)}</td>
                      <td className="px-3 py-2 text-right">{kr(r.budget)}</td>
                      <td className="px-3 py-2 text-right">{r.actual ? kr(r.actual) : "—"}</td>
                      <td className={`px-3 py-2 text-right ${tone(r.diff)}`}>{kr(r.diff)}</td>
                      <td className="px-3 py-2 text-right text-muted-foreground">{r.budget ? `${Math.round((r.actual / r.budget) * 100)}%` : "—"}</td>
                    </tr>
                  ))}
                  <tr className="font-medium">
                    <td className="px-3 py-2">I alt</td>
                    <td className="px-3 py-2 text-right">{kr(t.b)}</td>
                    <td className="px-3 py-2 text-right">{kr(t.a)}</td>
                    <td className={`px-3 py-2 text-right ${tone(t.d)}`}>{kr(t.d)}</td>
                    <td className="px-3 py-2 text-right text-muted-foreground">{t.b ? `${Math.round((t.a / t.b) * 100)}%` : "—"}</td>
                  </tr>
                </tbody>
              );
            })}
          </table>
        </div>
        <p className="text-xs text-muted-foreground">Afvigelse er grøn, når det går bedre end budgettet. Kategorier fra kontoudtog sættes på siden Kontoudtog.</p>
      </section>
    </div>
  );
}
