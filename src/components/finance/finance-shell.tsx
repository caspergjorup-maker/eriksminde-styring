import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ChevronLeft, ChevronRight } from "lucide-react";

/** Fælles sidetop for Budget, Faktisk, Difference, Prognose og Likviditet: samme faner, årsvælger og nøgletal på alle. */

const TABS = [
  { to: "/budget", label: "Budget" },
  { to: "/faktisk", label: "Faktisk" },
  { to: "/difference", label: "Difference" },
  { to: "/prognose", label: "Prognose" },
  { to: "/likviditet", label: "Likviditet" },
] as const;

export type FinancePath = (typeof TABS)[number]["to"];

const stepClass =
  "inline-flex h-8 w-8 items-center justify-center rounded-md border border-border bg-card hover:bg-muted";

function YearStep({
  path,
  year,
  label,
  children,
}: {
  path: FinancePath;
  year: number | undefined;
  label: string;
  children: ReactNode;
}) {
  if (year === undefined) {
    return (
      <span aria-hidden className={`${stepClass} opacity-40 hover:bg-card`}>
        {children}
      </span>
    );
  }
  return (
    <Link to={path} search={{ aar: year }} aria-label={`${label} (${year})`} className={stepClass}>
      {children}
    </Link>
  );
}

export function FinanceHeader({
  path,
  title,
  description,
  year,
  years,
  actions,
}: {
  path: FinancePath;
  title: string;
  description: ReactNode;
  year: number | null;
  years: number[];
  actions?: ReactNode;
}) {
  const sorted = [...years].sort((a, b) => a - b);
  const idx = year === null ? -1 : sorted.indexOf(year);
  const search = year === null ? {} : { aar: year };
  return (
    <div className="space-y-4">
      <nav aria-label="Økonomi" className="flex gap-1 border-b border-border overflow-x-auto">
        {TABS.map((t) => (
          <Link
            key={t.to}
            to={t.to}
            search={search}
            aria-current={t.to === path ? "page" : undefined}
            className={`-mb-px shrink-0 border-b-2 px-4 py-2 text-sm ${
              t.to === path
                ? "border-[var(--brand-500)] font-semibold text-[var(--brand-900)]"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            {t.label}
          </Link>
        ))}
      </nav>
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold text-[var(--brand-900)]">{title}</h1>
          <p className="text-sm text-muted-foreground mt-0.5">{description}</p>
        </div>
        <div className="flex items-center gap-3 flex-wrap">
          {actions}
          {year !== null && (
            <div className="flex items-center gap-1" role="group" aria-label="Vælg år">
              <YearStep path={path} year={idx > 0 ? sorted[idx - 1] : undefined} label="Forrige år">
                <ChevronLeft className="h-4 w-4" />
              </YearStep>
              <span
                data-testid="finance-year"
                className="w-16 text-center text-lg font-semibold tabular-nums text-[var(--brand-900)]"
              >
                {year}
              </span>
              <YearStep
                path={path}
                year={idx >= 0 && idx < sorted.length - 1 ? sorted[idx + 1] : undefined}
                label="Næste år"
              >
                <ChevronRight className="h-4 w-4" />
              </YearStep>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export type KpiItem = {
  label: string;
  value: string;
  hint?: string;
  tone?: "good" | "bad" | "neutral";
  emphasise?: boolean;
};

export const signTone = (n: number): "good" | "bad" | "neutral" =>
  n > 0 ? "good" : n < 0 ? "bad" : "neutral";

export function KpiCards({ items }: { items: KpiItem[] }) {
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      {items.map((k) => (
        <div
          key={k.label}
          className={`rounded-xl border border-border p-4 ${k.emphasise ? "bg-accent/40" : "bg-card"}`}
        >
          <div className="text-xs text-muted-foreground">{k.label}</div>
          <div
            className={`mt-1 text-xl font-semibold tabular-nums ${
              k.tone === "good" ? "text-brand-700" : k.tone === "bad" ? "text-destructive" : ""
            }`}
          >
            {k.value}
          </div>
          {k.hint && <div className="text-xs text-muted-foreground mt-0.5">{k.hint}</div>}
        </div>
      ))}
    </div>
  );
}
