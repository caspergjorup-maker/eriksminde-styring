import { FinanceHeader, KpiCards, signTone } from "@/components/finance/finance-shell";
import { MonthTable, type MonthTableBlock, type MonthTableRow } from "@/components/finance/month-table";
import { budgetRows, budgetExpenseRows, sumRows, parseFinanceSearch, pickYear } from "@/lib/finance-view";
import { Fragment, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ChevronDown, ChevronRight, Pencil, Plus, Trash2, CalendarDays, Copy, MoreHorizontal, List } from "lucide-react";
import { toast } from "sonner";

import {
  copyBudgetToYear,
  createBudgetLine,
  getMissingLinesFromPreviousYear,
  importLinesFromPreviousYear,
  createLoan,
  createScenario,
  deleteBudgetLine,
  deleteBudgetYear,
  deleteLoan,
  getBudgetByYear,
  listBudgetYears,
  updateBudgetLine,
  updateLoan,
  updateScenario,
  type BudgetLine,
  type BudgetLoan,
  type LoanType,
  type PaymentFrequency,
} from "@/lib/budget.functions";
import { buildAmortization, calcLoan } from "@/lib/loan-math";
import { lineMonthly, loanMonthly } from "@/lib/budget-math";
import { categoriesFor, categoryKey, categoryLabel, categoryOrder } from "@/lib/finance-categories";
import { listFinanceSubcategories, type FinanceSubcategory } from "@/lib/finance-subcategories.functions";

function loanYearTotal(l: BudgetLoan, year: number) {
  let t = 0;
  for (let m = 0; m < 12; m++) t += loanMonthly(l, year, m);
  return t;
}

import { formatDKK } from "@/lib/format";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Switch } from "@/components/ui/switch";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

// ---------- Spreadsheet helpers ----------

function parseAmount(s: string): number | null {
  const cleaned = s
    .replace(/\s|kr\.?/gi, "")
    .replace(/\./g, "")
    .replace(",", ".");
  if (cleaned === "" || cleaned === "-") return 0;
  const n = Number(cleaned);
  return Number.isFinite(n) ? Math.round(n) : null;
}

/** Fordeler et beløb på de givne måneder i hele kroner; rest lægges i sidste måned. */
function distribute(total: number, monthIdx: number[]): number[] {
  const out = Array(12).fill(0) as number[];
  if (monthIdx.length === 0) return out;
  const each = Math.round(total / monthIdx.length);
  monthIdx.forEach((m) => (out[m] = each));
  out[monthIdx[monthIdx.length - 1]] += Math.round(total) - each * monthIdx.length;
  return out;
}

function scaleRounded(values: number[], factor: number, target: number): number[] {
  const out = values.map((v) => Math.round(v * factor));
  const diff = Math.round(target) - out.reduce((s, x) => s + x, 0);
  let last = -1;
  out.forEach((v, i) => {
    if (v !== 0) last = i;
  });
  out[last >= 0 ? last : 11] += diff;
  return out;
}

function EditableNumber({ value, onCommit, ariaLabel }: { value: number; onCommit: (n: number) => void; ariaLabel?: string }) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState("");
  const commit = () => {
    setEditing(false);
    const n = parseAmount(text);
    if (n !== null && n !== Math.round(value)) onCommit(n);
  };
  if (editing) {
    return (
      <input
        autoFocus
        aria-label={ariaLabel}
        inputMode="decimal"
        className="w-full min-w-16 text-right tabular-nums bg-background border border-[var(--brand-500)] rounded px-1.5 py-0.5 outline-none"
        value={text}
        onFocus={(e) => e.currentTarget.select()}
        onChange={(e) => setText(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
          if (e.key === "Escape") setEditing(false);
        }}
      />
    );
  }
  return (
    <Button
      type="button"
      aria-label={ariaLabel}
      title="Klik for at rette"
      variant="ghost"
      className="h-auto w-full justify-end text-right tabular-nums rounded-none px-2 py-1 cursor-text font-normal hover:bg-muted focus:ring-ring"
      onClick={() => {
        setText(String(Math.round(value)));
        setEditing(true);
      }}
      onFocus={() => {
        setText(String(Math.round(value)));
        setEditing(true);
      }}
    >
      {ariaLabel ? Math.round(value).toLocaleString("da-DK") : formatDKK(value)}
    </Button>
  );
}

function EditableText({
  value,
  onCommit,
  placeholder,
}: {
  value: string;
  onCommit: (v: string) => void;
  placeholder?: string;
}) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(value);
  const commit = () => {
    setEditing(false);
    if (text.trim() !== value) onCommit(text.trim());
  };
  if (editing) {
    return (
      <input
        autoFocus
        className="w-full bg-background border border-[var(--brand-500)] rounded px-1.5 py-0.5 outline-none"
        value={text}
        onChange={(e) => setText(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
          if (e.key === "Escape") setEditing(false);
        }}
      />
    );
  }
  return (
    <Button
      type="button"
      title="Klik for at rette"
      variant="ghost"
      className="h-auto w-full justify-start whitespace-normal text-left rounded px-1.5 py-1 cursor-text font-medium hover:bg-muted hover:ring-1 hover:ring-border"
      onClick={() => {
        setText(value);
        setEditing(true);
      }}
    >
      {value || <span className="text-muted-foreground">{placeholder ?? "—"}</span>}
    </Button>
  );
}

function DistributionMenu({
  total,
  onApply,
}: {
  total: number;
  onApply: (months: number[] | null) => void;
}) {
  const all = MONTHS.map((_, i) => i);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button size="icon" className="h-8 w-8" variant="ghost" title="Fordel på måneder">
          <CalendarDays className="h-3.5 w-3.5" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel className="text-xs text-muted-foreground">
          Fordel {formatDKK(total)}
        </DropdownMenuLabel>
        <DropdownMenuItem onSelect={() => onApply(null)}>Ligeligt (1/12)</DropdownMenuItem>
        <DropdownMenuSub>
          <DropdownMenuSubTrigger>Fra måned og resten af året</DropdownMenuSubTrigger>
          <DropdownMenuSubContent>
            {MONTHS.map((m, i) => (
              <DropdownMenuItem key={m} onSelect={() => onApply(distribute(total, all.slice(i)))}>
                Fra {m}
              </DropdownMenuItem>
            ))}
          </DropdownMenuSubContent>
        </DropdownMenuSub>
        <DropdownMenuItem onSelect={() => onApply(distribute(total, [0, 3, 6, 9]))}>
          Kvartalsvis (jan/apr/jul/okt)
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => onApply(distribute(total, [2, 5, 8, 11]))}>
          Kvartalsvis bagud (mar/jun/sep/dec)
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => onApply(distribute(total, [3, 9]))}>
          Halvårligt (apr/okt)
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => onApply(distribute(total, [5, 11]))}>
          Halvårligt (jun/dec)
        </DropdownMenuItem>
        <DropdownMenuSub>
          <DropdownMenuSubTrigger>Engangsbeløb i måned</DropdownMenuSubTrigger>
          <DropdownMenuSubContent>
            {MONTHS.map((m, i) => (
              <DropdownMenuItem key={m} onSelect={() => onApply(distribute(total, [i]))}>
                {m}
              </DropdownMenuItem>
            ))}
          </DropdownMenuSubContent>
        </DropdownMenuSub>
        <DropdownMenuSeparator />
        <DropdownMenuItem className="text-destructive" onSelect={() => onApply(Array(12).fill(0))}>
          Nulstil alle måneder
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function QuickAddRow({
  colSpan,
  pending,
  onAdd,
  includeFuture,
  onIncludeFutureChange,
}: {
  colSpan: number;
  includeFuture: boolean;
  onIncludeFutureChange: (v: boolean) => void;
  pending: boolean;
  onAdd: (label: string, amount: number) => void;
}) {
  const [label, setLabel] = useState("");
  const [amount, setAmount] = useState("");
  const submit = () => {
    if (!label.trim()) return;
    onAdd(label.trim(), parseAmount(amount) ?? 0);
    setLabel("");
    setAmount("");
  };
  return (
    <TableRow className="hover:bg-transparent">
      <TableCell colSpan={colSpan} className="py-2">
        <div className="flex items-center gap-2">
          <Plus className="h-4 w-4 text-muted-foreground shrink-0" />
          <Input
            className="h-8 max-w-xs"
            placeholder="Tilføj linje — skriv navn…"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && submit()}
          />
          <Input
            className="h-8 w-36 text-right"
            placeholder="Beløb pr. år"
            inputMode="decimal"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && submit()}
          />
          <Button size="sm" variant="outline" disabled={!label.trim() || pending} onClick={submit}>
            Tilføj
          </Button>
          <label className="flex items-center gap-2 text-xs text-muted-foreground ml-2 cursor-pointer">
            <input
              type="checkbox"
              className="h-4 w-4 accent-primary"
              checked={includeFuture}
              onChange={(e) => onIncludeFutureChange(e.target.checked)}
            />
            Opret også i senere budgetår
          </label>
        </div>
      </TableCell>
    </TableRow>
  );
}

function MissingLinesBanner({ year }: { year: number }) {
  const qc = useQueryClient();
  const fetchMissing = useServerFn(getMissingLinesFromPreviousYear);
  const importFn = useServerFn(importLinesFromPreviousYear);
  const q = useQuery({
    queryKey: ["budget-year", year, "missing"],
    queryFn: () => fetchMissing({ data: { year } }),
  });
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const mut = useMutation({
    mutationFn: (ids: string[]) => importFn({ data: { year, ids } }),
    onSuccess: (r) => {
      toast.success(`${r.count} linje${r.count === 1 ? "" : "r"} hentet`);
      qc.invalidateQueries({ queryKey: ["budget-year"] });
      setOpen(false);
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const lines: { id: string; kind: string; label: string; annual_amount: number }[] =
    q.data?.lines ?? [];
  if (!q.data?.prevYear || lines.length === 0) return null;
  return (
    <div className="flex items-center justify-between gap-3 rounded-md border border-border bg-muted/40 px-4 py-3 text-sm">
      <span>
        {lines.length} linje{lines.length === 1 ? "" : "r"} fra {q.data.prevYear} findes ikke i {year}:{" "}
        <span className="text-muted-foreground">{lines.map((l) => l.label).join(", ")}</span>
      </span>
      <Button
        size="sm"
        variant="outline"
        onClick={() => {
          setPicked(new Set(lines.map((l) => l.id)));
          setOpen(true);
        }}
      >
        <Copy className="h-4 w-4" /> Hent fra {q.data.prevYear}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Hent linjer fra {q.data.prevYear}</DialogTitle>
          </DialogHeader>
          <div className="space-y-2">
            {lines.map((l) => (
              <label key={l.id} className="flex items-center justify-between gap-3 cursor-pointer">
                <span className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    className="h-4 w-4 accent-primary"
                    checked={picked.has(l.id)}
                    onChange={(e) => {
                      const n = new Set(picked);
                      if (e.target.checked) n.add(l.id);
                      else n.delete(l.id);
                      setPicked(n);
                    }}
                  />
                  {l.label}
                  <span className="text-xs text-muted-foreground">
                    {l.kind === "income" ? "Indtægt" : "Udgift"}
                  </span>
                </span>
                <span className="tabular-nums">{formatDKK(l.annual_amount)}</span>
              </label>
            ))}
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Annuller
            </Button>
            <Button disabled={picked.size === 0 || mut.isPending} onClick={() => mut.mutate([...picked])}>
              Overfør til {year}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export const Route = createFileRoute("/_authenticated/budget")({
  validateSearch: parseFinanceSearch,
  head: () => ({
    meta: [
      { title: "Budget | Eriksminde" },
      {
        name: "description",
        content:
          "Eriksmindes årsbudget med månedlige indtægter, driftsudgifter, låneydelser og resultat.",
      },
      { property: "og:title", content: "Budget | Eriksminde" },
      {
        property: "og:description",
        content: "Overblik over Eriksmindes budget og resultat måned for måned.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: BudgetPage,
});

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "Maj", "Jun", "Jul", "Aug", "Sep", "Okt", "Nov", "Dec"];

const MONTHLY_TABLE_CLASS =
  "table-fixed min-w-[1800px] [&_thead]:bg-muted/60 [&_th]:border-r [&_th]:border-border/50 [&_td]:border-r [&_td]:border-border/40 [&_td]:tabular-nums";

function MonthlyColumns() {
  return (
    <colgroup>
      <col className="w-64" />
      <col className="w-44" />
      {MONTHS.map((month) => (
        <col key={month} />
      ))}
      <col className="w-32" />
      <col className="w-32" />
    </colgroup>
  );
}

function BudgetPage() {
  const qc = useQueryClient();
  const fetchYears = useServerFn(listBudgetYears);
  const fetchBudget = useServerFn(getBudgetByYear);
  const fetchSubs = useServerFn(listFinanceSubcategories);
  const createScenarioFn = useServerFn(createScenario);
  const copyBudgetFn = useServerFn(copyBudgetToYear);
  const updateScenarioFn = useServerFn(updateScenario);
  const deleteYearFn = useServerFn(deleteBudgetYear);

  const { aar } = Route.useSearch();
  const navigate = Route.useNavigate();
  // Året ligger i adressen, så Faktisk, Prognose og Likviditet åbner på samme år.
  const selectedYear = aar ?? null;
  const setSelectedYear = (y: number | null) => {
    void navigate({ to: ".", search: y === null ? {} : { aar: y } });
  };
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [copyOpen, setCopyOpen] = useState(false);

  const yearsQ = useQuery({
    queryKey: ["budget-years"],
    queryFn: () => fetchYears(),
  });
  const subsQ = useQuery({
    queryKey: ["finance-subcategories"],
    queryFn: () => fetchSubs(),
  });
  const subcategories = subsQ.data ?? [];

  const years = yearsQ.data ?? [];
  const thisYear = new Date().getFullYear();
  const currentYear = pickYear(years, selectedYear ?? undefined, thisYear);

  const bundleQ = useQuery({
    queryKey: ["budget-year", currentYear],
    queryFn: () => {
      if (currentYear === null) throw new Error("Vælg et budgetår.");
      return fetchBudget({ data: { year: currentYear } });
    },
    enabled: currentYear !== null,
  });

  const createScenarioMut = useMutation({
    mutationFn: (data: { name: string; year: number; notes: string | null }) =>
      createScenarioFn({ data }),
    onSuccess: (_res, vars) => {
      toast.success("Budget oprettet");
      qc.invalidateQueries({ queryKey: ["budget-years"] });
      setSelectedYear(vars.year);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const copyMut = useMutation({
    mutationFn: (data: {
      fromYear: number;
      toYear: number;
      adjustPct: number;
      rollForwardLoans: boolean;
    }) => copyBudgetFn({ data }),
    onSuccess: (res) => {
      toast.success(`Budget ${res.year} oprettet ud fra det forrige år`);
      qc.invalidateQueries({ queryKey: ["budget-years"] });
      setSelectedYear(res.year);
      setCopyOpen(false);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const deleteYearMut = useMutation({
    mutationFn: (year: number) => deleteYearFn({ data: { year } }),
    onSuccess: () => {
      toast.success("Budget slettet");
      setSelectedYear(null);
      qc.invalidateQueries({ queryKey: ["budget-years"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const updateScenarioMut = useMutation({
    mutationFn: (data: { id: string; name: string; year: number; notes: string | null }) =>
      updateScenarioFn({ data }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["budget-years"] });
      qc.invalidateQueries({ queryKey: ["budget-year"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const bundle = bundleQ.data ?? null;
  const scenario = bundle?.scenario ?? null;
  const lines = bundle?.lines ?? [];
  const loans = bundle?.loans ?? [];

  const incomes = lines.filter((l) => l.kind === "income");
  const expenses = lines.filter((l) => l.kind === "expense");

  const totalIncome = incomes.reduce((s, l) => s + l.annual_amount, 0);
  const totalExpense = expenses.reduce((s, l) => s + l.annual_amount, 0);
  const totalLoanPayments = loans.reduce(
    (s, l) => s + loanYearTotal(l, currentYear ?? thisYear),
    0,
  );
  const result = totalIncome - totalExpense - totalLoanPayments;

  const overviewIncome = budgetRows(currentYear ?? thisYear, lines, loans, subcategories).income;
  const overviewExpenses = budgetExpenseRows(currentYear ?? thisYear, lines, loans, subcategories);
  const incomeMonths = sumRows(overviewIncome);
  const expenseMonths = sumRows(overviewExpenses);
  const overviewBlocks: MonthTableBlock[] = [
    { key: "income", title: "Indtægter", rows: overviewIncome, note: "Ingen budgetterede indtægter" },
    { key: "expenses", title: "Udgifter", rows: overviewExpenses, note: "Ingen budgetterede udgifter" },
    {
      key: "result",
      label: "Resultat",
      values: MONTHS.map((_, m) => (incomeMonths[m] ?? 0) - (expenseMonths[m] ?? 0)),
      result: true,
    },
  ];

  const nextYear = currentYear !== null ? currentYear + 1 : thisYear + 1;
  const canCopy = currentYear !== null && !years.includes(nextYear);

  return (
    <div className="px-6 py-6 w-full mx-auto space-y-6">
      <FinanceHeader
        path="/budget"
        title="Budget"
        description="Det planlagte år: indtægter, driftsudgifter og lån måned for måned."
        year={currentYear}
        years={years}
        actions={
          canCopy && (
            <Button size="sm" onClick={() => setCopyOpen(true)}>
              <Copy className="h-4 w-4 mr-1" /> Opret budget for {nextYear}
            </Button>
          )
        }
      />

      {years.length === 0 && !yearsQ.isLoading && (
        <div className="bg-card border border-border rounded-xl p-8 text-center">
          <p className="text-muted-foreground mb-4">Der er ingen budgetter endnu.</p>
          <Button
            onClick={() =>
              createScenarioMut.mutate({ name: `Budget ${thisYear}`, year: thisYear, notes: null })
            }
          >
            <Plus className="h-4 w-4 mr-1" /> Opret budget for {thisYear}
          </Button>
        </div>
      )}

      {scenario && (
        <>
          <Dialog open={settingsOpen} onOpenChange={setSettingsOpen}>
            <DialogContent className="max-w-2xl"><DialogHeader><DialogTitle>Budgetindstillinger</DialogTitle></DialogHeader>
            <ScenarioHeader
              scenario={scenario}
              onUpdate={(patch) => updateScenarioMut.mutate({ id: scenario.id, ...patch })}
              onDelete={() => deleteYearMut.mutate(scenario.year)}
            />
            </DialogContent>
          </Dialog>

          <KpiCards
            items={[
              { label: "Indtægter", value: formatDKK(totalIncome), tone: "good" },
              { label: "Udgifter", value: formatDKK(totalExpense + totalLoanPayments), tone: "bad" },
              { label: "Resultat", value: formatDKK(result), tone: signTone(result), emphasise: true },
              { label: "Heraf låneydelser", value: formatDKK(totalLoanPayments), hint: "Medregnet i udgifter" },
            ]}
          />

          <BudgetOverview
            key={scenario.id}
            scenarioId={scenario.id}
            year={scenario.year}
            lines={lines}
            loans={loans}
            subcategories={subcategories}
            blocks={overviewBlocks}
            onSettings={() => setSettingsOpen(true)}
          />

        </>
      )}

      {currentYear !== null && (
        <CopyBudgetDialog
          open={copyOpen}
          onOpenChange={setCopyOpen}
          fromYear={currentYear}
          toYear={nextYear}
          pending={copyMut.isPending}
          onConfirm={(opts) => copyMut.mutate({ fromYear: currentYear, toYear: nextYear, ...opts })}
        />
      )}
    </div>
  );
}

function BudgetOverview({ scenarioId, year, lines, loans, subcategories, blocks, onSettings }: {
  scenarioId: string;
  year: number;
  lines: BudgetLine[];
  loans: BudgetLoan[];
  subcategories: FinanceSubcategory[];
  blocks: MonthTableBlock[];
  onSettings: () => void;
}) {
  const qc = useQueryClient();
  const updateFn = useServerFn(updateBudgetLine);
  const createFn = useServerFn(createBudgetLine);
  const removeFn = useServerFn(deleteBudgetLine);
  const updateLoanFn = useServerFn(updateLoan);
  const createLoanFn = useServerFn(createLoan);
  const [editing, setEditing] = useState<BudgetLine | null>(null);
  const [creating, setCreating] = useState<"income" | "expense" | null>(null);
  const [editingLoan, setEditingLoan] = useState<BudgetLoan | null>(null);
  const [creatingLoan, setCreatingLoan] = useState(false);
  const [removing, setRemoving] = useState<BudgetLine | null>(null);
  const [includeFuture, setIncludeFuture] = useState(true);
  const invalidate = () => qc.invalidateQueries({ queryKey: ["budget-year"] });
  const updateMut = useMutation({
    mutationFn: (data: { id: string; category?: string; subcategory_id?: string | null; label?: string; annual_amount?: number; monthly_override?: number[] | null; source_note?: string | null }) => updateFn({ data }),
    onSuccess: () => { void invalidate(); setEditing(null); toast.success("Budgetpost gemt"); },
    onError: (e: Error) => toast.error(e.message),
  });
  const createMut = useMutation({
    mutationFn: (data: { scenario_id: string; kind: "income" | "expense"; category: string; subcategory_id: string | null; label: string; annual_amount: number; monthly_override: number[] | null; source_note: string | null; sort_order: number; include_future: boolean }) => createFn({ data }),
    onSuccess: (res) => {
      void invalidate(); setCreating(null);
      toast.success(res.futureYears.length ? `Post tilføjet – også i ${res.futureYears.join(", ")}` : "Post tilføjet");
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const deleteMut = useMutation({
    mutationFn: (id: string) => removeFn({ data: { id } }),
    onSuccess: () => { void invalidate(); setRemoving(null); toast.success("Post slettet"); },
    onError: (e: Error) => toast.error(e.message),
  });
  const loanMut = useMutation({
    mutationFn: (data: { id: string; name: string; subcategory_id: string | null; monthly_payment: number; payment_frequency: PaymentFrequency }) => updateLoanFn({ data }),
    onSuccess: () => { void invalidate(); setEditingLoan(null); toast.success("Lån gemt"); },
    onError: (e: Error) => toast.error(e.message),
  });
  const newLoanMut = useMutation({
    mutationFn: (data: { scenario_id: string; name: string; subcategory_id: string | null; monthly_payment: number; payment_frequency: PaymentFrequency; sort_order: number; principal: number; interest_rate: number; term_months: number; loan_type: LoanType; start_date: string; notes: string | null }) => createLoanFn({ data }),
    onSuccess: () => { void invalidate(); setCreatingLoan(false); toast.success("Lån tilføjet"); },
    onError: (e: Error) => toast.error(e.message),
  });

  // Only individual posts are editable; category and subcategory totals stay calculated.
  const lineMap = new Map(lines.map((l) => [`line:${l.id}`, l]));
  const loanMap = new Map(loans.map((l) => [`loan:${l.id}`, l]));
  const editableBlocks = blocks.map((b): MonthTableBlock => {
    if (!("rows" in b)) return b;
    return { ...b, rows: b.rows.map((r) => {
      const categoryLines = lines.filter((l) => l.kind === b.key && categoryKey(l.category) === r.key);
      // Section keys are plural for expenses, unlike the stored line kind.
      const matchingLines = b.key === "expenses"
        ? lines.filter((l) => l.kind === "expense" && categoryKey(l.category) === r.key)
        : categoryLines;
      const matchingLoans = b.key === "expenses" && r.key === "finansiering"
        ? loans.filter((l) => loanYearTotal(l, year) !== 0) : [];
      const leaves: MonthTableRow[] = [
        ...matchingLines.map((l) => ({ key: `line:${l.id}`, label: l.label, values: MONTHS.map((_, m) => lineMonthly(l, m)) })),
        ...matchingLoans.map((l) => ({ key: `loan:${l.id}`, label: l.name, values: MONTHS.map((_, m) => loanMonthly(l, year, m)) })),
      ];
      if (!r.children?.length) return { ...r, children: leaves };
      return { ...r, children: r.children.map((c) => ({ ...c, children: leaves.filter((leaf) => {
        const subId = lineMap.get(leaf.key)?.subcategory_id ?? loanMap.get(leaf.key)?.subcategory_id;
        const validSub = subcategories.find((s) => s.id === subId && s.category_key === r.key);
        return validSub ? validSub.id === c.key : c.key === "__none__";
      }) })) };
    }) };
  });

  return <>
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="text-sm font-medium text-muted-foreground">Budget {year} · Beløb i kr.</h2>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="outline" onClick={() => setCreating("income")}><Plus className="h-4 w-4" /> Ny indtægt</Button>
        <Button size="sm" variant="outline" onClick={() => setCreating("expense")}><Plus className="h-4 w-4" /> Ny udgift</Button>
        <Button size="sm" variant="outline" onClick={() => setCreatingLoan(true)}><Plus className="h-4 w-4" /> Nyt lån</Button>
        <Button size="sm" variant="ghost" onClick={onSettings}>Budgetindstillinger</Button>
      </div>
    </div>
    <MissingLinesBanner year={year} />
    <MonthTable ariaLabel={`Budgettal ${year}`} firstColumn="Kategori / post" blocks={editableBlocks}
      renderLabel={(r) => {
        const line = lineMap.get(r.key);
        const loan = loanMap.get(r.key);
        if (!line && !loan) return null;
        return <div className="flex items-center gap-1 min-w-56">
          <span className="flex-1 text-foreground">{r.label}</span>
          <Button size="icon" variant="ghost" className="h-7 w-7 shrink-0" aria-label={`Ret ${r.label}`}
            onClick={() => line ? setEditing(line) : setEditingLoan(loan ?? null)}><Pencil className="h-3.5 w-3.5" /></Button>
          {line && <Button size="icon" variant="ghost" className="h-7 w-7 shrink-0" aria-label={`Slet ${r.label}`}
            onClick={() => setRemoving(line)}><Trash2 className="h-3.5 w-3.5" /></Button>}
        </div>;
      }}
      renderValue={(r, month) => {
        const line = lineMap.get(r.key);
        if (!line) return null;
        const months = MONTHS.map((_, m) => lineMonthly(line, m));
        const total = months.reduce((s, v) => s + v, 0);
        return <EditableNumber ariaLabel={`${r.label} · ${month === null ? "I alt" : MONTHS[month]}`} value={month === null ? total : months[month] ?? 0}
          onCommit={(value) => {
            if (month === null) {
              if (!line.monthly_override) { updateMut.mutate({ id: line.id, annual_amount: value }); return; }
              const active = months.map((v, i) => v !== 0 ? i : -1).filter((i) => i >= 0);
              const next = total !== 0 ? scaleRounded(months, value / total, value) : distribute(value, active.length ? active : MONTHS.map((_, i) => i));
              updateMut.mutate({ id: line.id, annual_amount: value, monthly_override: next });
            } else {
              const next = [...months]; next[month] = value;
              updateMut.mutate({ id: line.id, monthly_override: next, annual_amount: next.reduce((s, v) => s + v, 0) });
            }
          }} />;
      }} />
    <p className="text-xs text-muted-foreground">Fold kategorier og underkategorier ud for at se posterne. Klik på et beløb for at rette; Enter eller klik udenfor gemmer. Blyanten retter navn, kategori og fordeling. Lån rettes med blyanten, så betalingsplanen bevares.</p>
    {editing && <LineDialog key={editing.id} open onOpenChange={(open) => !open && setEditing(null)} title="Ret budgetpost" initial={editing}
      kind={editing.kind} subcategories={subcategories} onSubmit={(v) => updateMut.mutate({ id: editing.id, ...v })} />}
    {creating && <>
      <LineDialog key={creating} open onOpenChange={(open) => !open && setCreating(null)} title={creating === "income" ? "Ny indtægt" : "Ny udgift"}
        initial={null} defaultCategory={creating === "income" ? "forpagtning" : "vedligehold"} kind={creating} subcategories={subcategories}
        onSubmit={(v) => createMut.mutate({ ...v, kind: creating, scenario_id: scenarioId, sort_order: lines.length, include_future: includeFuture })} />
    </>}
    <div className="flex items-center gap-2 text-xs text-muted-foreground">
      <Switch id="budget-include-future" checked={includeFuture} onCheckedChange={setIncludeFuture} />
      <Label htmlFor="budget-include-future">Nye poster medtages også i senere budgetår</Label>
    </div>
    {(editingLoan || creatingLoan) && <LoanDialog key={editingLoan?.id ?? "new-loan"} open onOpenChange={(open) => { if (!open) { setEditingLoan(null); setCreatingLoan(false); } }}
      title={editingLoan ? "Ret lån" : "Nyt lån"} year={year} initial={editingLoan} subcategories={subcategories}
      onSubmit={(v) => editingLoan ? loanMut.mutate({ id: editingLoan.id, ...v }) : newLoanMut.mutate({ ...v, scenario_id: scenarioId,
        sort_order: loans.length, principal: 0, interest_rate: 0, term_months: 0, loan_type: "standing", start_date: `${year}-${year === 2026 ? "11" : "01"}-01`, notes: null })} />}
    <AlertDialog open={!!removing} onOpenChange={(open) => !open && setRemoving(null)}>
      <AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Slet budgetpost?</AlertDialogTitle>
        <AlertDialogDescription>Vil du slette {removing?.label} fra dette budgetår?</AlertDialogDescription></AlertDialogHeader>
        <AlertDialogFooter><AlertDialogCancel>Fortryd</AlertDialogCancel>
          <Button variant="destructive" disabled={deleteMut.isPending} onClick={() => removing && deleteMut.mutate(removing.id)}>Ja, slet posten</Button>
        </AlertDialogFooter></AlertDialogContent>
    </AlertDialog>
  </>;
}

function ScenarioHeader({
  scenario,
  onUpdate,
  onDelete,
}: {
  scenario: { id: string; name: string; year: number; notes: string | null };
  onUpdate: (patch: { name: string; year: number; notes: string | null }) => void;
  onDelete: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(scenario.name);
  const [notes, setNotes] = useState(scenario.notes ?? "");
  const [confirmDelete, setConfirmDelete] = useState(false);

  return (
    <div className="flex items-start justify-between gap-4">
      <div className="min-w-0">
        <div className="text-lg font-semibold text-brand-900">
          {scenario.name}{" "}
          <span className="text-muted-foreground font-normal">· {scenario.year}</span>
        </div>
        {scenario.notes && (
          <div className="text-sm text-muted-foreground mt-1 whitespace-pre-line">
            {scenario.notes}
          </div>
        )}
      </div>
      <div className="flex gap-2 shrink-0">
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            setName(scenario.name);
            setNotes(scenario.notes ?? "");
            setEditing(true);
          }}
        >
          <Pencil className="h-4 w-4" />
        </Button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="sm">
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem className="text-destructive" onSelect={() => setConfirmDelete(true)}>
              <Trash2 className="h-4 w-4 mr-2" /> Slet budget {scenario.year}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <Dialog open={editing} onOpenChange={setEditing}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Rediger budget</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label>Navn</Label>
              <Input value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div>
              <Label>Noter</Label>
              <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditing(false)}>
              Annuller
            </Button>
            <Button
              onClick={() => {
                onUpdate({ name: name.trim(), year: scenario.year, notes: notes.trim() || null });
                setEditing(false);
              }}
            >
              Gem
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Slet budget {scenario.year}?</AlertDialogTitle>
            <AlertDialogDescription>
              Alle poster og lån i budgettet slettes også. Dette kan ikke fortrydes.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuller</AlertDialogCancel>
            <AlertDialogAction onClick={onDelete}>Slet</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function CopyBudgetDialog({
  open,
  onOpenChange,
  fromYear,
  toYear,
  pending,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  fromYear: number;
  toYear: number;
  pending: boolean;
  onConfirm: (opts: { adjustPct: number; rollForwardLoans: boolean }) => void;
}) {
  const [rollForward, setRollForward] = useState(true);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Opret budget for {toYear}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 text-sm">
          <p className="text-muted-foreground">
            Alle poster og lån fra budget {fromYear} kopieres til {toYear}. Kopierede poster får
            noten “Kopieret fra {fromYear}”, så du kan se hvad du endnu ikke har gennemgået.
          </p>
          <div className="flex items-start gap-3">
            <Switch id="roll-forward" checked={rollForward} onCheckedChange={setRollForward} />
            <div>
              <Label htmlFor="roll-forward">Videreført restgæld på lån</Label>
              <p className="text-xs text-muted-foreground mt-0.5">
                Lånebeløbet sættes til restgælden ved udgangen af {fromYear}, og løbetiden reduceres
                med 12 måneder. Slå fra for at kopiere lånene uændret.
              </p>
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Annuller
          </Button>
          <Button
            disabled={pending}
            onClick={() => onConfirm({ adjustPct: 0, rollForwardLoans: rollForward })}
          >
            Opret {toYear}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ---------- Lines table ----------

function LinesTable({
  title,
  kind,
  scenarioId,
  lines,
  monthlyView,
  subcategories,
}: {
  title: string;
  kind: "income" | "expense";
  scenarioId: string;
  lines: BudgetLine[];
  monthlyView: boolean;
  subcategories: FinanceSubcategory[];
}) {
  const qc = useQueryClient();
  const createFn = useServerFn(createBudgetLine);
  const updateFn = useServerFn(updateBudgetLine);
  const deleteFn = useServerFn(deleteBudgetLine);

  const [editing, setEditing] = useState<BudgetLine | null>(null);
  /** Kategorien en ny linje åbner med; null = ingen dialog. */
  const [creating, setCreating] = useState<string | null>(null);
  const [closed, setClosed] = useState<Record<string, boolean>>({});
  const [confirmDelete, setConfirmDelete] = useState<BudgetLine | null>(null);
  const [includeFuture, setIncludeFuture] = useState(true);

  const invalidate = () => qc.invalidateQueries({ queryKey: ["budget-year"] });

  const createMut = useMutation({
    mutationFn: (data: {
      scenario_id: string;
      kind: "income" | "expense";
      category: string;
      subcategory_id?: string | null;
      label: string;
      annual_amount: number;
      monthly_override: number[] | null;
      source_note: string | null;
      sort_order: number;
    }) => createFn({ data: { ...data, include_future: includeFuture } }),
    onSuccess: (res) => {
      toast.success(
        res.futureYears.length > 0
          ? `Linje tilføjet – også i ${res.futureYears.join(", ")}`
          : "Linje tilføjet",
      );
      invalidate();
      setCreating(null);
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const updateMut = useMutation({
    mutationFn: (data: {
      id: string;
      category?: string;
      subcategory_id?: string | null;
      label?: string;
      annual_amount?: number;
      monthly_override?: number[] | null;
      source_note?: string | null;
      sort_order?: number;
    }) => updateFn({ data }),
    onSuccess: () => {
      invalidate();
      setEditing(null);
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const deleteMut = useMutation({
    mutationFn: (id: string) => deleteFn({ data: { id } }),
    onSuccess: () => {
      toast.success("Linje slettet");
      invalidate();
      setConfirmDelete(null);
    },
  });

  const total = lines.reduce((s, l) => s + l.annual_amount, 0);

  const monthlyOf = (l: BudgetLine, m: number) =>
    l.monthly_override ? (l.monthly_override[m] ?? 0) : l.annual_amount / 12;

  // Samme kategorier og rækkefølge som Faktisk og Prognose; posterne ligger foldet ind under hver kategori.
  const options = categoriesFor(kind);
  const defaultCategory = kind === "income" ? "forpagtning" : "vedligehold";
  const groups = [...new Set(lines.map((l) => categoryKey(l.category)))]
    .sort((x, y) => categoryOrder(x) - categoryOrder(y))
    .map((key) => ({ key, lines: lines.filter((l) => categoryKey(l.category) === key) }));

  return (
    <div className="border-t border-border">
      <div className="flex items-center justify-between py-3">
        <h2 className="font-semibold text-brand-900">{title}</h2>
        <Button size="sm" variant="outline" onClick={() => setCreating(defaultCategory)}>
          <Plus className="h-4 w-4 mr-1" /> Ny linje
        </Button>
      </div>

      <div className="overflow-x-auto">
        <Table className={monthlyView ? MONTHLY_TABLE_CLASS : "table-fixed"} aria-label={title}>
          {monthlyView && <MonthlyColumns />}
          <TableHeader>
            <TableRow>
              <TableHead className="w-64">Kategori / post</TableHead>
              <TableHead className="w-44">Kategori</TableHead>
              {monthlyView ? (
                <>
                  {MONTHS.map((m) => (
                    <TableHead key={m} className="w-[92px] text-right">
                      {m}
                    </TableHead>
                  ))}
                  <TableHead className="w-28 text-right font-semibold">I alt</TableHead>
                </>
              ) : (
                <>
                  <TableHead className="w-36 text-right">Pr. år</TableHead>
                  <TableHead className="w-36 text-right">Pr. måned</TableHead>
                  <TableHead className="w-32">Kilde</TableHead>
                </>
              )}
              <TableHead className="w-24 text-right">Handling</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {groups.map((g) => {
              const open = !closed[g.key];
              const groupMonths = MONTHS.map((_, m) => g.lines.reduce((s, l) => s + monthlyOf(l, m), 0));
              const groupAnnual = g.lines.reduce((s, l) => s + l.annual_amount, 0);
              return (
              <Fragment key={g.key}>
                <TableRow className="bg-muted/40 hover:bg-muted/40 font-semibold" data-testid={`budget-group-${kind}-${g.key}`}>
                  <TableCell>
                    <button
                      type="button"
                      aria-expanded={open}
                      onClick={() => setClosed((c) => ({ ...c, [g.key]: open }))}
                      className="flex items-center gap-1.5 font-semibold text-left"
                    >
                      {open ? <ChevronDown className="h-4 w-4 shrink-0" /> : <ChevronRight className="h-4 w-4 shrink-0" />}
                      {categoryLabel(g.key)}
                    </button>
                  </TableCell>
                  <TableCell className="text-xs font-normal text-muted-foreground">
                    {g.lines.length} {g.lines.length === 1 ? "post" : "poster"}
                  </TableCell>
                  {monthlyView ? (
                    <>
                      {groupMonths.map((v, m) => (
                        <TableCell key={m} className="text-right text-sm">
                          {Math.round(v) !== 0 ? formatDKK(v) : <span className="text-muted-foreground">–</span>}
                        </TableCell>
                      ))}
                      <TableCell className="text-right text-sm">
                        {formatDKK(groupMonths.reduce((s, x) => s + x, 0))}
                      </TableCell>
                    </>
                  ) : (
                    <>
                      <TableCell className="text-right tabular-nums">{formatDKK(groupAnnual)}</TableCell>
                      <TableCell className="text-right tabular-nums">{formatDKK(groupAnnual / 12)}</TableCell>
                      <TableCell />
                    </>
                  )}
                  <TableCell className="text-right">
                    <Button
                      size="icon"
                      className="h-8 w-8"
                      variant="ghost"
                      title={`Ny linje under ${categoryLabel(g.key)}`}
                      aria-label={`Ny linje under ${categoryLabel(g.key)}`}
                      onClick={() => setCreating(g.key)}
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </Button>
                  </TableCell>
                </TableRow>
                {open && g.lines.map((l) => {
              const months = MONTHS.map((_, m) => monthlyOf(l, m));
              const setMonth = (m: number, val: number) => {
                const next = months.map((x) => Math.round(x));
                next[m] = val;
                updateMut.mutate({
                  id: l.id,
                  monthly_override: next,
                  annual_amount: next.reduce((s, x) => s + x, 0),
                });
              };
              const setAnnual = (val: number) => {
                if (!l.monthly_override) {
                  updateMut.mutate({ id: l.id, annual_amount: val });
                  return;
                }
                const sum = months.reduce((s, x) => s + x, 0);
                const active = months.map((x, i) => (x !== 0 ? i : -1)).filter((i) => i >= 0);
                const next =
                  sum !== 0
                    ? scaleRounded(months, val / sum, val)
                    : distribute(val, active.length ? active : MONTHS.map((_, i) => i));
                updateMut.mutate({ id: l.id, annual_amount: val, monthly_override: next });
              };
              const applyDist = (next: number[] | null) => {
                const total = months.reduce((s, x) => s + x, 0);
                updateMut.mutate(
                  next === null
                    ? { id: l.id, monthly_override: null, annual_amount: Math.round(total) }
                    : {
                        id: l.id,
                        monthly_override: next,
                        annual_amount: next.reduce((s, x) => s + x, 0),
                      },
                );
              };
              return (
                <TableRow key={l.id}>
                  <TableCell className="min-w-40 pl-9">
                    <EditableText
                      value={l.label}
                      onCommit={(v) => v && updateMut.mutate({ id: l.id, label: v })}
                    />
                  </TableCell>
                  <TableCell className="p-1">
                    <div className="space-y-0.5">
                      <Select
                        value={categoryKey(l.category)}
                        onValueChange={(v) => updateMut.mutate({ id: l.id, category: v, subcategory_id: null })}
                      >
                        <SelectTrigger
                          aria-label={`Kategori for ${l.label}`}
                          className="h-7 border-transparent bg-transparent shadow-none text-sm text-muted-foreground hover:border-border"
                        >
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {options.map((c) => (
                            <SelectItem key={c.key} value={c.key}>
                              {c.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      {(() => {
                        const cat = categoryKey(l.category);
                        const subs = subcategories.filter(
                          (s) => s.category_key === cat && (!s.archived || s.id === l.subcategory_id),
                        );
                        if (subs.length === 0) return null;
                        return (
                          <Select
                            value={l.subcategory_id ?? "__none__"}
                            onValueChange={(v) =>
                              updateMut.mutate({ id: l.id, subcategory_id: v === "__none__" ? null : v })
                            }
                          >
                            <SelectTrigger
                              aria-label={`Underkategori for ${l.label}`}
                              className="h-6 border-transparent bg-transparent shadow-none text-xs text-muted-foreground hover:border-border"
                            >
                              <SelectValue placeholder="Underkategori" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="__none__">Ingen underkategori</SelectItem>
                              {subs.map((s) => (
                                <SelectItem key={s.id} value={s.id}>
                                  {s.name}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        );
                      })()}
                    </div>
                  </TableCell>
                  {monthlyView ? (
                    <>
                      {months.map((v, m) => (
                        <TableCell key={m} className="text-right text-sm px-0 py-1">
                          <EditableNumber value={v} onCommit={(n) => setMonth(m, n)} />
                        </TableCell>
                      ))}
                      <TableCell className="text-right tabular-nums text-sm font-semibold">
                        {formatDKK(months.reduce((s, x) => s + x, 0))}
                      </TableCell>
                    </>
                  ) : (
                    <>
                      <TableCell className="text-right p-1 min-w-28">
                        <EditableNumber value={l.annual_amount} onCommit={setAnnual} />
                      </TableCell>
                      <TableCell className="text-right tabular-nums text-muted-foreground">
                        {formatDKK(l.annual_amount / 12)}
                        {l.monthly_override && <div className="text-[10px]">manuel fordeling</div>}
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground min-w-40">
                        <EditableText
                          value={l.source_note ?? ""}
                          placeholder="—"
                          onCommit={(v) => updateMut.mutate({ id: l.id, source_note: v || null })}
                        />
                      </TableCell>
                    </>
                  )}
                  <TableCell className="text-right whitespace-nowrap">
                    <DistributionMenu
                      total={months.reduce((s, x) => s + x, 0)}
                      onApply={applyDist}
                    />
                    <Button
                      size="icon"
                      className="h-8 w-8"
                      variant="ghost"
                      title="Rediger"
                      onClick={() => setEditing(l)}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      size="icon"
                      className="h-8 w-8"
                      variant="ghost"
                      title="Slet"
                      onClick={() => setConfirmDelete(l)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </TableCell>
                </TableRow>
              );
            })}
              </Fragment>
              );
            })}
            {lines.length === 0 && (
              <TableRow>
                <TableCell
                  colSpan={monthlyView ? 16 : 6}
                  className="text-center text-muted-foreground py-6"
                >
                  Ingen linjer endnu.
                </TableCell>
              </TableRow>
            )}
            <QuickAddRow
              colSpan={monthlyView ? 16 : 6}
              pending={createMut.isPending}
              includeFuture={includeFuture}
              onIncludeFutureChange={setIncludeFuture}
              onAdd={(label, amount) =>
                createMut.mutate({
                  scenario_id: scenarioId,
                  kind,
                  category: "andet",
                  label,
                  annual_amount: amount,
                  monthly_override: null,
                  source_note: null,
                  sort_order: lines.length,
                })
              }
            />
          </TableBody>
          {lines.length > 0 && (
            <TableFooter>
              <TableRow>
                <TableCell colSpan={2} className="font-semibold">
                  I alt
                </TableCell>
                {monthlyView ? (
                  <>
                    {MONTHS.map((_, m) => (
                      <TableCell key={m} className="text-right tabular-nums font-semibold">
                        {formatDKK(lines.reduce((s, l) => s + monthlyOf(l, m), 0))}
                      </TableCell>
                    ))}
                    <TableCell className="text-right tabular-nums font-bold">
                      {formatDKK(
                        lines.reduce(
                          (s, l) => s + MONTHS.reduce((a, _, m) => a + monthlyOf(l, m), 0),
                          0,
                        ),
                      )}
                    </TableCell>
                  </>
                ) : (
                  <>
                    <TableCell className="text-right tabular-nums font-semibold">
                      {formatDKK(total)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums font-semibold">
                      {formatDKK(total / 12)}
                    </TableCell>
                    <TableCell />
                  </>
                )}
                <TableCell />
              </TableRow>
            </TableFooter>
          )}
        </Table>
      </div>

      {creating !== null && (
        <LineDialog
          key={creating}
          open
          onOpenChange={(v) => !v && setCreating(null)}
          title={`Ny ${kind === "income" ? "indtægt" : "udgift"}`}
          initial={null}
          defaultCategory={creating}
          kind={kind}
          subcategories={subcategories}
          onSubmit={(v) =>
            createMut.mutate({ scenario_id: scenarioId, kind, sort_order: lines.length, ...v })
          }
        />
      )}
      {editing && (
        <LineDialog
          key={editing.id}
          open
          onOpenChange={(v) => !v && setEditing(null)}
          title="Rediger linje"
          initial={editing}
          kind={kind}
          subcategories={subcategories}
          onSubmit={(v) => updateMut.mutate({ id: editing.id, ...v })}
        />
      )}

      <AlertDialog open={!!confirmDelete} onOpenChange={(v) => !v && setConfirmDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Slet linjen?</AlertDialogTitle>
            <AlertDialogDescription>{confirmDelete?.label}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuller</AlertDialogCancel>
            <AlertDialogAction onClick={() => confirmDelete && deleteMut.mutate(confirmDelete.id)}>
              Slet
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function LineDialog({
  open,
  onOpenChange,
  title,
  initial,
  defaultCategory,
  kind,
  subcategories,
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  title: string;
  initial: BudgetLine | null;
  defaultCategory?: string;
  kind: "income" | "expense";
  subcategories: FinanceSubcategory[];
  onSubmit: (v: {
    category: string;
    subcategory_id: string | null;
    label: string;
    annual_amount: number;
    monthly_override: number[] | null;
    source_note: string | null;
  }) => void;
}) {
  const [label, setLabel] = useState(initial?.label ?? "");
  const [category, setCategory] = useState(
    initial ? categoryKey(initial.category) : (defaultCategory ?? "andet"),
  );
  const [subcategoryId, setSubcategoryId] = useState<string>(initial?.subcategory_id ?? "__none__");
  const [annual, setAnnual] = useState(String(initial?.annual_amount ?? 0));
  const [source, setSource] = useState(initial?.source_note ?? "");
  const [useMonthly, setUseMonthly] = useState(!!initial?.monthly_override);
  const [monthly, setMonthly] = useState<string[]>(
    initial?.monthly_override?.map((n) => String(n)) ?? Array(12).fill("0"),
  );
  const availableSubs = subcategories.filter(
    (s) => s.category_key === category && (!s.archived || s.id === subcategoryId),
  );

  const submit = () => {
    const override = useMonthly ? monthly.map((v) => Number(v) || 0) : null;
    const annualNum =
      useMonthly && override ? override.reduce((s, v) => s + v, 0) : Number(annual) || 0;
    onSubmit({
      label: label.trim(),
      category,
      subcategory_id: subcategoryId === "__none__" ? null : subcategoryId,
      annual_amount: annualNum,
      monthly_override: override,
      source_note: source.trim() || null,
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div>
            <Label>Post</Label>
            <Input value={label} onChange={(e) => setLabel(e.target.value)} />
          </div>
          <div>
            <Label>Kategori</Label>
            <Select
              value={category}
              onValueChange={(v) => {
                setCategory(v);
                setSubcategoryId("__none__");
              }}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {categoriesFor(kind).map((c) => (
                  <SelectItem key={c.key} value={c.key}>
                    {c.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {availableSubs.length > 0 && (
            <div>
              <Label>Underkategori</Label>
              <Select value={subcategoryId} onValueChange={setSubcategoryId}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">Ingen</SelectItem>
                  {availableSubs.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          {!useMonthly && (
            <div>
              <Label>Beløb pr. år (kr.)</Label>
              <Input type="number" value={annual} onChange={(e) => setAnnual(e.target.value)} />
            </div>
          )}
          <div className="flex items-center gap-2">
            <Switch checked={useMonthly} onCheckedChange={setUseMonthly} />
            <Label className="text-sm">Fordel pr. måned manuelt</Label>
          </div>
          {useMonthly && (
            <div className="grid grid-cols-4 gap-2">
              {MONTHS.map((m, i) => (
                <div key={m}>
                  <Label className="text-xs">{m}</Label>
                  <Input
                    type="number"
                    value={monthly[i]}
                    onChange={(e) => {
                      const next = [...monthly];
                      next[i] = e.target.value;
                      setMonthly(next);
                    }}
                  />
                </div>
              ))}
            </div>
          )}
          <div>
            <Label>Kilde / note</Label>
            <Input
              value={source}
              onChange={(e) => setSource(e.target.value)}
              placeholder="Fx Note 3, skatteregnskab 2025"
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Annuller
          </Button>
          <Button disabled={!label.trim()} onClick={submit}>
            Gem
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ---------- Loans ----------

function LoansSection({
  scenarioId,
  loans,
  year,
  subcategories,
}: {
  scenarioId: string;
  loans: BudgetLoan[];
  year: number;
  subcategories: FinanceSubcategory[];
}) {
  const qc = useQueryClient();
  const createFn = useServerFn(createLoan);
  const updateFn = useServerFn(updateLoan);
  const deleteFn = useServerFn(deleteLoan);

  const [editing, setEditing] = useState<BudgetLoan | null>(null);
  const [creating, setCreating] = useState(false);
  const [amort, setAmort] = useState<BudgetLoan | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<BudgetLoan | null>(null);

  const invalidate = () => qc.invalidateQueries({ queryKey: ["budget-year"] });

  const createMut = useMutation({
    mutationFn: (data: {
      scenario_id: string;
      name: string;
      subcategory_id?: string | null;
      monthly_payment: number;
      payment_frequency: PaymentFrequency;
      sort_order: number;
    }) =>
      createFn({
        data: {
          ...data,
          principal: 0,
          interest_rate: 0,
          term_months: 0,
          loan_type: "standing" as LoanType,
          start_date: `${year}-${year === 2026 ? "11" : "01"}-01`,
          notes: null,
        },
      }),
    onSuccess: () => {
      toast.success("Lån tilføjet");
      invalidate();
      setCreating(false);
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const updateMut = useMutation({
    mutationFn: (data: {
      id: string;
      name?: string;
      subcategory_id?: string | null;
      monthly_payment?: number;
      payment_frequency?: PaymentFrequency;
    }) =>
      updateFn({ data }),
    onSuccess: () => {
      invalidate();
      setEditing(null);
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const deleteMut = useMutation({
    mutationFn: (id: string) => deleteFn({ data: { id } }),
    onSuccess: () => {
      toast.success("Lån slettet");
      invalidate();
      setConfirmDelete(null);
    },
  });

  const totalAnnual = loans.reduce((s, l) => s + loanYearTotal(l, year), 0);

  return (
    <div className="border-t border-border">
      <div className="flex items-center justify-between py-3">
        <h2 className="font-semibold text-brand-900">Lån & finansiering</h2>
        <Button size="sm" variant="outline" onClick={() => setCreating(true)}>
          <Plus className="h-4 w-4 mr-1" /> Nyt lån
        </Button>
      </div>

      <div className="overflow-x-auto">
        <Table className={MONTHLY_TABLE_CLASS} aria-label="Lån & finansiering">
          <MonthlyColumns />
          <TableHeader>
            <TableRow>
              <TableHead>Navn</TableHead>
              <TableHead>Kategori</TableHead>
              {MONTHS.map((m) => (
                <TableHead key={m} className="w-[92px] text-right">
                  {m}
                </TableHead>
              ))}
              <TableHead className="w-28 text-right font-semibold">I alt</TableHead>
              <TableHead className="w-24 text-right">Handling</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loans.map((l) => {
              const months = MONTHS.map((_, m) => loanMonthly(l, year, m));
              return (
                <TableRow key={l.id}>
                  <TableCell className="font-medium break-words">{l.name}</TableCell>
                  <TableCell className="p-1">
                    {(() => {
                      const loanSubs = subcategories.filter(
                        (s) => s.category_key === "finansiering" && (!s.archived || s.id === l.subcategory_id),
                      );
                      if (loanSubs.length === 0) return <span className="text-muted-foreground px-2">Finansiering</span>;
                      return (
                        <Select
                          value={l.subcategory_id ?? "__none__"}
                          onValueChange={(v) =>
                            updateMut.mutate({ id: l.id, subcategory_id: v === "__none__" ? null : v })
                          }
                        >
                          <SelectTrigger
                            aria-label={`Underkategori for ${l.name}`}
                            className="h-7 border-transparent bg-transparent shadow-none text-xs text-muted-foreground hover:border-border"
                          >
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="__none__">Finansiering</SelectItem>
                            {loanSubs.map((s) => (
                              <SelectItem key={s.id} value={s.id}>
                                {s.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      );
                    })()}
                  </TableCell>
                  {months.map((v, m) => (
                    <TableCell key={m} className="text-right tabular-nums">
                      {v !== 0 ? formatDKK(v) : <span className="text-muted-foreground">–</span>}
                    </TableCell>
                  ))}
                  <TableCell className="text-right tabular-nums font-medium">
                    {formatDKK(loanYearTotal(l, year))}
                  </TableCell>
                  <TableCell className="text-right whitespace-nowrap">
                    {l.monthly_payment == null && l.principal > 0 && (
                      <Button
                        size="icon"
                        className="h-8 w-8"
                        variant="ghost"
                        onClick={() => setAmort(l)}
                        title="Amortisering"
                      >
                        📊
                      </Button>
                    )}
                    <Button
                      size="icon"
                      className="h-8 w-8"
                      variant="ghost"
                      title="Rediger"
                      onClick={() => setEditing(l)}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      size="icon"
                      className="h-8 w-8"
                      variant="ghost"
                      title="Slet"
                      onClick={() => setConfirmDelete(l)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </TableCell>
                </TableRow>
              );
            })}
            {loans.length === 0 && (
              <TableRow>
                <TableCell colSpan={16} className="text-center text-muted-foreground py-6">
                  Ingen lån endnu.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
          {loans.length > 0 && (
            <TableFooter>
              <TableRow>
                <TableCell colSpan={2} className="font-semibold">
                  I alt
                </TableCell>
                {MONTHS.map((_, m) => (
                  <TableCell key={m} className="text-right tabular-nums font-semibold">
                    {formatDKK(loans.reduce((s, l) => s + loanMonthly(l, year, m), 0))}
                  </TableCell>
                ))}
                <TableCell className="text-right tabular-nums font-bold">
                  {formatDKK(totalAnnual)}
                </TableCell>
                <TableCell />
              </TableRow>
            </TableFooter>
          )}
        </Table>
      </div>

      {creating && (
        <LoanDialog
          open
          onOpenChange={setCreating}
          title="Nyt lån"
          year={year}
          initial={null}
          subcategories={subcategories}
          onSubmit={(v) =>
            createMut.mutate({ scenario_id: scenarioId, sort_order: loans.length, ...v })
          }
        />
      )}
      {editing && (
        <LoanDialog
          key={editing.id}
          open
          onOpenChange={(v) => !v && setEditing(null)}
          title="Rediger lån"
          year={year}
          initial={editing}
          subcategories={subcategories}
          onSubmit={(v) => updateMut.mutate({ id: editing.id, ...v })}
        />
      )}

      <AmortDialog loan={amort} onOpenChange={(v) => !v && setAmort(null)} />

      <AlertDialog open={!!confirmDelete} onOpenChange={(v) => !v && setConfirmDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Slet lån?</AlertDialogTitle>
            <AlertDialogDescription>{confirmDelete?.name}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuller</AlertDialogCancel>
            <AlertDialogAction onClick={() => confirmDelete && deleteMut.mutate(confirmDelete.id)}>
              Slet
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function LoanDialog({
  open,
  onOpenChange,
  title,
  year,
  initial,
  subcategories,
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  title: string;
  year: number;
  initial: BudgetLoan | null;
  subcategories: FinanceSubcategory[];
  onSubmit: (v: {
    name: string;
    subcategory_id: string | null;
    monthly_payment: number;
    payment_frequency: PaymentFrequency;
  }) => void;
}) {
  const [name, setName] = useState(initial?.name ?? "");
  const [subcategoryId, setSubcategoryId] = useState<string>(initial?.subcategory_id ?? "__none__");
  const [frequency, setFrequency] = useState<PaymentFrequency>(initial?.payment_frequency ?? "monthly");
  const [monthly, setMonthly] = useState(
    initial ? String(initial.monthly_payment ?? Math.round(calcLoan(initial).monthlyPayment)) : "",
  );
  const loanSubs = subcategories.filter(
    (s) => s.category_key === "finansiering" && (!s.archived || s.id === subcategoryId),
  );

  const monthlyNum = Number(monthly) || 0;
  const annualPayment = loanYearTotal(
    {
      ...(initial ?? {
        id: "",
        scenario_id: "",
        name: "",
        principal: 0,
        interest_rate: 0,
        term_months: 0,
        loan_type: "standing",
        notes: null,
        sort_order: 0,
        start_date: `${year}-${year === 2026 ? "11" : "01"}-01`,
      }),
      monthly_payment: monthlyNum,
      payment_frequency: frequency,
    },
    year,
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div>
            <Label>Navn</Label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Fx Realkreditlån (Nykredit)"
            />
          </div>
          {loanSubs.length > 0 && (
            <div>
              <Label>Underkategori</Label>
              <Select value={subcategoryId} onValueChange={setSubcategoryId}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">Ingen</SelectItem>
                  {loanSubs.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          <div>
            <Label>Betaling</Label>
            <select
              className="flex h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
              value={frequency}
              onChange={(e) => setFrequency(e.target.value as PaymentFrequency)}
            >
              <option value="monthly">Månedlig</option>
              <option value="quarterly">Kvartalsvis (mar, jun, sep, dec)</option>
            </select>
          </div>
          <div>
            <Label>{frequency === "quarterly" ? "Ydelse pr. termin (kr.)" : "Månedlig ydelse (kr.)"}</Label>
            <Input
              type="number"
              value={monthly}
              onChange={(e) => setMonthly(e.target.value)}
              placeholder="Fx 18.965"
            />
          </div>
          <div className="rounded-lg bg-muted p-3 text-sm">
            <div className="flex justify-between">
              <span>Ydelse i {year}</span>
              <span className="tabular-nums font-semibold">{formatDKK(annualPayment)}</span>
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Annuller
          </Button>
          <Button
            disabled={!name.trim() || monthlyNum <= 0}
            onClick={() =>
              onSubmit({
                name: name.trim(),
                subcategory_id: subcategoryId === "__none__" ? null : subcategoryId,
                monthly_payment: monthlyNum,
                payment_frequency: frequency,
              })
            }
          >
            Gem
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function AmortDialog({
  loan,
  onOpenChange,
}: {
  loan: BudgetLoan | null;
  onOpenChange: (v: boolean) => void;
}) {
  const rows = loan ? buildAmortization(loan) : [];
  return (
    <Dialog open={!!loan} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Amortisering — {loan?.name}</DialogTitle>
        </DialogHeader>
        <div className="max-h-[60vh] overflow-y-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>År</TableHead>
                <TableHead className="text-right">Ydelse</TableHead>
                <TableHead className="text-right">Rente</TableHead>
                <TableHead className="text-right">Afdrag</TableHead>
                <TableHead className="text-right">Restgæld</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((r) => (
                <TableRow key={r.year}>
                  <TableCell>{r.year}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatDKK(r.payment)}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatDKK(r.interest)}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatDKK(r.principal)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{formatDKK(r.balance)}</TableCell>
                </TableRow>
              ))}
              {rows.length === 0 && (
                <TableRow>
                  <TableCell colSpan={5} className="text-center text-muted-foreground py-4">
                    Ingen ydelser at vise.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </DialogContent>
    </Dialog>
  );
}
