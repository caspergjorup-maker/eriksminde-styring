import { useEffect, useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { z } from "zod";

import { categorizeBankTransaction, getBankStatementBalance, importBankCsv, listBankTransactions, type BankTx } from "@/lib/bank.functions";
import type { BankKind } from "@/lib/bank-csv";
import { bankTransactionYears, filterBankTransactions } from "@/lib/bank-filters";
import { categoriesFor, categoryKey, FINANCE_CATEGORIES, isCategoryFor } from "@/lib/finance-categories";
import { listFinanceSubcategories, type FinanceSubcategory } from "@/lib/finance-subcategories.functions";
import { formatDKK } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const searchSchema = z.object({
  q: z.string().default("").catch(""),
  kind: z.string().default("all").catch("all"),
  category: z.string().default("all").catch("all"),
  year: z.string().default("all").catch("all"),
  status: z.string().default("all").catch("all"),
});

export const Route = createFileRoute("/_authenticated/kontoudtog")({
  validateSearch: searchSchema,
  head: () => ({
    meta: [
      { title: "Kontoudtog — Eriksminde" },
      { name: "description", content: "Indlæs kontoudtog fra banken, ret kategorier direkte og filtrér posteringerne." },
      { property: "og:title", content: "Kontoudtog — Eriksminde" },
      { property: "og:description", content: "Indlæs kontoudtog fra banken, ret kategorier direkte og filtrér posteringerne." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Page,
});

const KIND_LABEL: Record<BankKind, string> = { income: "Indtægt", expense: "Udgift", capital: "Kapital (ikke drift)" };
const KINDS = Object.keys(KIND_LABEL) as BankKind[];

function Page() {
  const qc = useQueryClient();
  const navigate = Route.useNavigate();
  const search = Route.useSearch();
  const list = useServerFn(listBankTransactions);
  const imp = useServerFn(importBankCsv);
  const fetchBalance = useServerFn(getBankStatementBalance);
  const listSubs = useServerFn(listFinanceSubcategories);
  const balance = useQuery({ queryKey: ["bank-tx", "latest-balance"], queryFn: () => fetchBalance() });
  const q = useQuery({ queryKey: ["bank-tx"], queryFn: () => list() });
  const subsQ = useQuery({ queryKey: ["finance-subcategories"], queryFn: () => listSubs() });
  const subcategories = subsQ.data ?? [];
  const importMut = useMutation({
    mutationFn: async (file: File) => {
      const buf = await file.arrayBuffer();
      let csv = new TextDecoder("utf-8", { fatal: false }).decode(buf);
      if (csv.includes("\uFFFD")) csv = new TextDecoder("windows-1252").decode(buf);
      return imp({ data: { csv } });
    },
    onSuccess: (r) => {
      toast.success(`${r.added} nye posteringer (${r.total - r.added} fandtes allerede). ${r.unknown} mangler kategori.`);
      qc.invalidateQueries({ queryKey: ["bank-tx"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const rows = q.data ?? [];
  const saldo = balance.data;
  const filteredRows = useMemo(() => filterBankTransactions(rows, search), [rows, search]);
  const years = useMemo(() => bankTransactionYears(rows), [rows]);
  const kindFilter = KINDS.includes(search.kind as BankKind) ? search.kind as BankKind : "all";
  const filterCategories = kindFilter === "all" ? FINANCE_CATEGORIES : categoriesFor(kindFilter);
  const yearOptions = search.year !== "all" && !years.includes(search.year) ? [search.year, ...years] : years;
  const hasFilters = search.q !== "" || search.kind !== "all" || search.category !== "all" || search.year !== "all" || search.status !== "all";
  const missingCount = rows.filter((row) => !row.kind || !row.category).length;

  const clearFilters = () => navigate({
    to: ".",
    replace: true,
    search: { q: "", kind: "all", category: "all", year: "all", status: "all" },
  });

  return (
    <div className="px-6 py-6 w-full mx-auto space-y-6">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-semibold text-[var(--brand-900)]">Kontoudtog</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Ret type og kategori direkte i tabellen. Appen husker dit valg til lignende posteringer.
          </p>
        </div>
        <div className="flex items-center gap-4">
          {saldo && (
            <div className="text-right">
              <div className="text-xs text-muted-foreground">Saldo {saldo.asOf.split("-").reverse().join(".")}</div>
              <div className="text-lg font-semibold tabular-nums">{saldo.balance == null ? "—" : formatDKK(saldo.balance)}</div>
              {saldo.orderUncertain && <div className="text-xs text-muted-foreground">Rækkefølge ukendt – genimportér kontoudtoget</div>}
            </div>
          )}
          <label>
            <input type="file" accept=".csv,text/csv" className="hidden"
              onChange={(e) => { const f = e.target.files?.[0]; if (f) importMut.mutate(f); e.target.value = ""; }} />
            <Button asChild disabled={importMut.isPending}>
              <span>{importMut.isPending ? "Indlæser…" : "Indlæs kontoudtog (CSV)"}</span>
            </Button>
          </label>
        </div>
      </div>

      <div className="bg-card border border-border rounded-xl p-4 space-y-3">
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-6">
          <div className="space-y-1 xl:col-span-2">
            <label htmlFor="bank-search" className="text-xs font-medium text-muted-foreground">Søg i tekst</label>
            <Input
              id="bank-search"
              value={search.q}
              onChange={(e) => navigate({ to: ".", replace: true, search: (prev) => ({ ...prev, q: e.target.value }) })}
              placeholder="Fx elværket eller husleje"
            />
          </div>
          <div className="space-y-1">
            <span className="text-xs font-medium text-muted-foreground">Type</span>
            <Select value={search.kind} onValueChange={(value) => navigate({ to: ".", replace: true, search: (prev) => ({ ...prev, kind: value, category: "all" }) })}>
              <SelectTrigger aria-label="Filtrér efter type" className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Alle typer</SelectItem>
                {KINDS.map((kind) => <SelectItem key={kind} value={kind}>{KIND_LABEL[kind]}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <span className="text-xs font-medium text-muted-foreground">Kategori</span>
            <Select value={search.category} onValueChange={(value) => navigate({ to: ".", replace: true, search: (prev) => ({ ...prev, category: value }) })}>
              <SelectTrigger aria-label="Filtrér efter kategori" className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Alle kategorier</SelectItem>
                {filterCategories.map((category) => <SelectItem key={category.key} value={category.key}>{category.label}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <span className="text-xs font-medium text-muted-foreground">År</span>
            <Select value={search.year} onValueChange={(value) => navigate({ to: ".", replace: true, search: (prev) => ({ ...prev, year: value }) })}>
              <SelectTrigger aria-label="Filtrér efter år" className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Alle år</SelectItem>
                {yearOptions.map((year) => <SelectItem key={year} value={year}>{year}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <span className="text-xs font-medium text-muted-foreground">Kategorisering</span>
            <Select value={search.status} onValueChange={(value) => navigate({ to: ".", replace: true, search: (prev) => ({ ...prev, status: value }) })}>
              <SelectTrigger aria-label="Filtrér efter kategorisering" className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Alle</SelectItem>
                <SelectItem value="missing">Mangler kategori</SelectItem>
                <SelectItem value="categorized">Kategoriseret</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        <div className="flex items-center justify-between gap-3 flex-wrap text-xs text-muted-foreground">
          <span>Viser {filteredRows.length} af {rows.length} posteringer{missingCount > 0 ? ` · ${missingCount} mangler kategori` : ""}</span>
          {hasFilters && <Button variant="ghost" size="sm" onClick={clearFilters}>Nulstil filtre</Button>}
        </div>
      </div>

      <div className="bg-card border border-border rounded-xl overflow-x-auto">
        <table className="w-full min-w-[1220px] text-sm tabular-nums">
          <thead className="bg-muted/50 text-xs uppercase text-muted-foreground">
            <tr>
              <th className="px-3 py-2 text-left">Dato</th><th className="px-3 py-2 text-left">Tekst</th>
              <th className="px-3 py-2 text-left">Type</th><th className="px-3 py-2 text-left">Kategori</th>
              <th className="px-3 py-2 text-left">Underkategori</th>
              <th className="px-3 py-2 text-right">Beløb</th><th className="px-3 py-2 text-right">Saldo</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {filteredRows.map((row) => <TransactionRow key={row.id} tx={row} subcategories={subcategories} />)}
            {q.isLoading && (
              <tr><td colSpan={7} className="px-3 py-10 text-center text-muted-foreground">Indlæser kontoudtog…</td></tr>
            )}
            {rows.length === 0 && !q.isLoading && (
              <tr><td colSpan={7} className="px-3 py-10 text-center text-muted-foreground">Ingen posteringer endnu.</td></tr>
            )}
            {rows.length > 0 && filteredRows.length === 0 && (
              <tr><td colSpan={7} className="px-3 py-10 text-center text-muted-foreground">Ingen posteringer matcher filtrene.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

type Draft = { kind: BankKind; category: string; subcategory_id: string | null };

function TransactionRow({ tx, subcategories }: { tx: BankTx; subcategories: FinanceSubcategory[] }) {
  const qc = useQueryClient();
  const cat = useServerFn(categorizeBankTransaction);
  const [draft, setDraft] = useState<Draft | null>(null);
  const savedKind = tx.kind ?? (tx.amount >= 0 ? "income" : "expense");
  const savedCategory = tx.category ? categoryKey(tx.category) : "";
  const savedSub = tx.subcategory_id ?? null;
  const kind = draft?.kind ?? savedKind;
  const category = draft?.category ?? savedCategory;
  const subcategoryId = draft ? draft.subcategory_id : savedSub;
  const availableSubs = subcategories.filter(
    (s) => s.category_key === category && (!s.archived || s.id === subcategoryId),
  );
  const m = useMutation({
    mutationFn: (next: Draft) =>
      cat({
        data: {
          id: tx.id,
          kind: next.kind,
          category: next.category,
          subcategory_id: next.subcategory_id,
          remember: true,
        },
      }),
    onSuccess: (r) => {
      toast.success(r.alsoUpdated ? `Gemt – også anvendt på ${r.alsoUpdated} andre posteringer` : "Posteringen er opdateret");
      qc.invalidateQueries({ queryKey: ["bank-tx"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  useEffect(() => {
    if (draft && tx.kind === draft.kind && savedCategory === draft.category && savedSub === draft.subcategory_id) {
      setDraft(null);
    }
  }, [tx.kind, savedCategory, savedSub, draft]);

  const save = (nextKind: BankKind, nextCategory: string, nextSub: string | null) => {
    if (!nextCategory || !isCategoryFor(nextKind, nextCategory)) return;
    m.mutate({ kind: nextKind, category: nextCategory, subcategory_id: nextSub });
  };

  const changeKind = (value: string) => {
    const nextKind = value as BankKind;
    const nextCategory = category && isCategoryFor(nextKind, category) ? category : "";
    const nextSub = nextCategory === category ? subcategoryId : null;
    setDraft({ kind: nextKind, category: nextCategory, subcategory_id: nextSub });
    if (nextCategory) save(nextKind, nextCategory, nextSub);
  };

  const changeCategory = (value: string) => {
    setDraft({ kind, category: value, subcategory_id: null });
    save(kind, value, null);
  };

  const changeSubcategory = (value: string) => {
    const nextSub = value === "__none__" ? null : value;
    setDraft({ kind, category, subcategory_id: nextSub });
    save(kind, category, nextSub);
  };

  return (
    <tr>
      <td className="px-3 py-2 whitespace-nowrap">{tx.booked_date.split("-").reverse().join(".")}</td>
      <td className="px-3 py-2 min-w-56">{tx.text}</td>
      <td className="px-3 py-2">
        <Select value={kind} onValueChange={changeKind} disabled={m.isPending}>
          <SelectTrigger aria-label={`Type for ${tx.text}`} className="w-44"><SelectValue /></SelectTrigger>
          <SelectContent>
            {KINDS.map((k) => <SelectItem key={k} value={k}>{KIND_LABEL[k]}</SelectItem>)}
          </SelectContent>
        </Select>
      </td>
      <td className="px-3 py-2">
        <div className="flex items-center gap-2">
          <Select value={category || undefined} onValueChange={changeCategory} disabled={m.isPending}>
            <SelectTrigger aria-label={`Kategori for ${tx.text}`} className="w-56"><SelectValue placeholder="Vælg kategori" /></SelectTrigger>
            <SelectContent>
              {categoriesFor(kind).map((c) => <SelectItem key={c.key} value={c.key}>{c.label}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      </td>
      <td className="px-3 py-2">
        <div className="flex items-center gap-2">
          <Select
            value={subcategoryId ?? "__none__"}
            onValueChange={changeSubcategory}
            disabled={m.isPending || !category || availableSubs.length === 0}
          >
            <SelectTrigger aria-label={`Underkategori for ${tx.text}`} className="w-52">
              <SelectValue placeholder="Ingen" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__none__">Ingen</SelectItem>
              {availableSubs.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
            </SelectContent>
          </Select>
          {m.isPending && <span className="text-xs text-muted-foreground whitespace-nowrap">Gemmer…</span>}
        </div>
      </td>
      <td className={`px-3 py-2 text-right whitespace-nowrap ${tx.amount < 0 ? "text-destructive" : ""}`}>{formatDKK(tx.amount)}</td>
      <td className="px-3 py-2 text-right whitespace-nowrap">{tx.balance != null ? formatDKK(tx.balance) : ""}</td>
    </tr>
  );
}
