import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { FinanceHeader, KpiCards, signTone } from "@/components/finance/finance-shell";
import { MonthTable, type MonthTableBlock } from "@/components/finance/month-table";
import { OpeningBalance } from "@/components/finance/opening-balance";
import { useFinanceData } from "@/components/finance/use-finance-data";
import { MONTHS } from "@/lib/budget-math";
import { getDineroBank } from "@/lib/dinero.functions";
import { liquidityFirstMonth, liquidityYears, parseFinanceSearch, sum } from "@/lib/finance-view";
import { formatDKK } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/likviditet")({
  validateSearch: parseFinanceSearch,
  head: () => ({
    meta: [
      { title: "Likviditet — Eriksminde" },
      { name: "description", content: "Likviditet måned for måned på tværs af alle budgetår." },
      { property: "og:title", content: "Likviditet — Eriksminde" },
      {
        property: "og:description",
        content: "Likviditet måned for måned på tværs af alle budgetår.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: LiquidityPage,
});

function LiquidityPage() {
  const { aar } = Route.useSearch();
  const d = useFinanceData(aar);
  const year = d.year;
  const [opening, setOpening] = useState(0);

  const getBank = useServerFn(getDineroBank);
  const dinero = useQuery({ queryKey: ["dinero-bank"], queryFn: () => getBank(), staleTime: 5 * 60_000, retry: false });

  // Én løbende saldo for både kurven og årets tabel.
  const all = liquidityYears(d.budgets, d.txs, opening);
  const cur = all.find((y) => y.year === year) ?? null;
  const points = all.flatMap((y) =>
    y.closing.flatMap((saldo, m) =>
      saldo === null ? [] : [{ label: `${MONTHS[m]} ${String(y.year).slice(2)}`, saldo: Math.round(saldo) }],
    ),
  );
  const firstYear = all[0]?.year;
  const startLabel =
    firstYear === undefined ? "" : `${liquidityFirstMonth(firstYear) === 0 ? "1. jan" : "1. okt"} ${firstYear}`;

  const blocks: MonthTableBlock[] = cur
    ? [
        {
          key: "opening",
          label: "Saldo primo",
          values: cur.closing.map((_, m) =>
            m < cur.first ? null : m === cur.first ? cur.opening : (cur.closing[m - 1] ?? null),
          ),
          noTotal: true,
        },
        { key: "income", title: "Indtægter", rows: cur.income },
        { key: "expenses", title: "Driftsudgifter", rows: cur.expenses },
        { key: "loans", title: "Låneydelser", rows: cur.loans, note: "Ingen lån" },
        { key: "capital", label: "Kapital & etablering", values: cur.capital, signed: true },
        { key: "net", label: "Netto", values: cur.net, signed: true },
        { key: "closing", label: "Saldo ultimo", values: cur.closing, result: true, noTotal: true },
      ]
    : [];
  const dineroTotal = dinero.data ? sum(dinero.data.accounts.map((a) => a.balance)) : null;

  return (
    <div className="px-6 py-6 w-full mx-auto space-y-6">
      <FinanceHeader
        path="/likviditet"
        title="Likviditet"
        description="Penge ind og ud og saldoen måned for måned — ud fra budgettet plus kapitalposter fra kontoudtog."
        year={year}
        years={d.years}
        actions={
          firstYear !== undefined && (
            <div className="flex items-center gap-2 text-sm">
              <span className="text-muted-foreground">Startbeløb {startLabel}:</span>
              <OpeningBalance value={opening} onCommit={setOpening} />
            </div>
          )
        }
      />
      {d.error && <p className="text-sm text-destructive">{d.error}</p>}
      {d.loading && <p className="text-sm text-muted-foreground">Henter tal…</p>}
      {cur && year !== null && !d.loading && (
        <>
          <KpiCards
            items={[
              { label: "Saldo primo", value: formatDKK(cur.opening), tone: signTone(cur.opening) === "bad" ? "bad" : "neutral" },
              { label: "Laveste punkt", value: formatDKK(cur.lowest), tone: cur.lowest < 0 ? "bad" : "neutral" },
              { label: "Saldo ultimo", value: formatDKK(cur.end), tone: cur.end < 0 ? "bad" : "good", emphasise: true },
              {
                label: "Saldo i Dinero",
                value: dineroTotal === null ? "—" : formatDKK(dineroTotal),
                hint: dinero.data
                  ? `Bogført pr. ${dinero.data.asOf}`
                  : dinero.isLoading
                    ? "Henter fra Dinero…"
                    : "Kunne ikke hentes fra Dinero",
              },
            ]}
          />

          {cur.lowest < 0 && (
            <div className="rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
              Likviditeten går i minus i {year} (laveste punkt {formatDKK(cur.lowest)}). Overvej at flytte udgifter eller
              aftale kredit.
            </div>
          )}

          <div className="bg-card border border-border rounded-xl p-4">
            <h2 className="font-semibold text-[var(--brand-900)] mb-2">Saldo over tid — alle budgetår</h2>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={points} margin={{ top: 10, right: 20, left: 20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                  <XAxis dataKey="label" tick={{ fontSize: 11 }} interval="preserveStartEnd" />
                  <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `${Math.round(v / 1000)}k`} width={60} />
                  <Tooltip formatter={(v: number) => formatDKK(v)} />
                  <ReferenceLine y={0} stroke="var(--destructive)" strokeDasharray="4 4" />
                  <Area
                    type="monotone"
                    dataKey="saldo"
                    name="Saldo"
                    stroke="var(--brand-500)"
                    fill="var(--brand-500)"
                    fillOpacity={0.2}
                    strokeWidth={2}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          <h2 className="text-sm font-medium text-muted-foreground">Likviditet {year} · Beløb i kr.</h2>
          <MonthTable ariaLabel={`Likviditet ${year}`} firstColumn="Post" blocks={blocks} />
          {cur.first > 0 && (
            <p className="text-xs text-muted-foreground">
              {year} starter ved overtagelsen i {MONTHS[cur.first]?.toLowerCase()}; månederne før tæller ikke med.
            </p>
          )}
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
