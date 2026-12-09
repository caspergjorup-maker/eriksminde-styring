import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Plus, Pencil, FileText, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
} from "@/components/ui/alert-dialog";
import { ContractEditor } from "@/components/contract-editor";
import {
  listContracts,
  contractOptions,
  createContract,
  updateContract,
  deleteContract,
  type Contract,
} from "@/lib/contracts.functions";
import {
  CONTRACT_KINDS,
  BILLING_FORM_LABEL,
  CONTRACT_KIND_LABEL,
  CONTRACT_STATUSES,
  CONTRACT_STATUS_LABEL,
  PAYMENT_FREQUENCY_LABEL,
  installmentAmount,
  isActiveContract,
  fixedAnnualAmount,
  createdContractsAnnualAmount,
  contractBuildingIds,
  type ContractInput,
} from "@/lib/contracts";
import { getSignedDownloadUrl } from "@/lib/documents.functions";
import { formatDKK, formatDate } from "@/lib/format";

const contractsQuery = queryOptions({ queryKey: ["contracts"], queryFn: () => listContracts() });
const optionsQuery = queryOptions({
  queryKey: ["contract-options"],
  queryFn: () => contractOptions(),
});
export const Route = createFileRoute("/_authenticated/aftaler")({
  head: () => ({
    meta: [
      { title: "Aftaler — Eriksminde" },
      {
        name: "description",
        content:
          "Eriksmindes jordforpagtning, bygningsleje og jagtaftaler med betalingsdatoer og kontrakter.",
      },
      { property: "og:title", content: "Aftaler — Eriksminde" },
      {
        property: "og:description",
        content:
          "Samlet aftaleregister for Eriksminde med aftaleparter, beløb, betalingsterminer og løbetid.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: async ({ context }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(contractsQuery),
      context.queryClient.ensureQueryData(optionsQuery),
    ]);
  },
  component: AgreementsPage,
});
function AgreementsPage() {
  const { data: rows } = useSuspenseQuery(contractsQuery);
  const { data: options } = useSuspenseQuery(optionsQuery);
  const qc = useQueryClient();
  const create = useServerFn(createContract);
  const update = useServerFn(updateContract);
  const remove = useServerFn(deleteContract);
  const download = useServerFn(getSignedDownloadUrl);
  const [editor, setEditor] = useState<{ row: Contract | null } | null>(null);
  const [toDelete, setToDelete] = useState<Contract | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [search, setSearch] = useState("");
  const [kind, setKind] = useState("all");
  const [status, setStatus] = useState("all");
  const today = new Date().toISOString().slice(0, 10);
  const filtered = rows.filter(
    (r) =>
      (kind === "all" || r.kind === kind) &&
      (status === "all" || (status === "open" ? r.status !== "ended" : r.status === status)) &&
      [
        r.name,
        r.contact?.name,
        ...options.buildings
          .filter((b) => contractBuildingIds(r).includes(b.id))
          .map((b) => b.name),
        r.unit?.name,
        r.notes,
      ]
        .filter(Boolean)
        .join(" ")
        .toLocaleLowerCase("da")
        .includes(search.toLocaleLowerCase("da")),
  );
  const active = rows.filter((r) => isActiveContract(r, today));
  async function refresh() {
    await Promise.all(
      [
        "contracts",
        "dashboard-summary",
        "building-leases",
        "buildings",
        "building-units",
        "land-leases",
        "hunting-leases",
        "hunting-records",
        "contract-options",
        "documents",
      ].map((key) => qc.invalidateQueries({ queryKey: [key] })),
    );
  }
  async function save(values: ContractInput) {
    if (editor?.row) await update({ data: { id: editor.row.id, values } });
    else await create({ data: values });
    await refresh();
    setEditor(null);
    toast.success("Aftale gemt");
  }
  async function openDocument(row: Contract) {
    if (!row.document_id) return;
    const tab = window.open("about:blank", "_blank");
    if (tab) tab.opener = null;
    try {
      const result = await download({ data: { documentId: row.document_id } });
      if (tab) tab.location.href = result.url;
      else window.location.assign(result.url);
    } catch (err) {
      tab?.close();
      toast.error(err instanceof Error ? err.message : "Dokumentet kunne ikke åbnes");
    }
  }
  return (
    <div className="w-full min-w-0 px-4 py-6 sm:px-6 space-y-6">
      <div className="flex flex-wrap justify-between items-center gap-3">
        <h1 className="text-2xl font-semibold text-brand-900">Aftaler</h1>
        <Button onClick={() => setEditor({ row: null })}>
          <Plus className="size-4" />
          Ny aftale
        </Button>
      </div>
      <dl className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 border-y border-border py-4">
        <div>
          <dt className="text-sm text-muted-foreground">Aktive aftaler</dt>
          <dd className="text-2xl font-semibold tabular-nums">{active.length}</dd>
        </div>
        <div>
          <dt className="text-sm text-muted-foreground">Samlet årsbeløb · aktive aftaler</dt>
          <dd className="text-2xl font-semibold tabular-nums">
            {formatDKK(active.reduce((sum, r) => sum + fixedAnnualAmount(r), 0))}
          </dd>
        </div>
        <div>
          <dt className="text-sm text-muted-foreground">Samlet årsbeløb · oprettede aftaler</dt>
          <dd className="text-2xl font-semibold tabular-nums">
            {formatDKK(createdContractsAnnualAmount(rows))}
          </dd>
        </div>
        <div>
          <dt className="text-sm text-muted-foreground">Næste fakturadato</dt>
          <dd className="text-2xl font-semibold">
            {formatDate(
              active
                .map((r) => r.next_invoice_date)
                .filter((d): d is string => Boolean(d))
                .sort()[0] ?? null,
            )}
          </dd>
        </div>
      </dl>
      <div className="flex flex-wrap gap-3">
        <Input
          aria-label="Søg aftaler"
          placeholder="Søg aftale eller aftalepart…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full sm:max-w-sm"
        />
        <Select value={kind} onValueChange={setKind}>
          <SelectTrigger aria-label="Filtrer aftaletype" className="w-full sm:w-52">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Alle aftaletyper</SelectItem>
            {CONTRACT_KINDS.map((k) => (
              <SelectItem key={k} value={k}>
                {CONTRACT_KIND_LABEL[k]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger aria-label="Filtrer status" className="w-full sm:w-44">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Alle statusser</SelectItem>
            <SelectItem value="open">Ikke afsluttede</SelectItem>
            {CONTRACT_STATUSES.map((s) => (
              <SelectItem key={s} value={s}>
                {CONTRACT_STATUS_LABEL[s]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="overflow-x-auto border-y border-border">
        <table className="w-full min-w-[1050px] text-sm">
          <thead className="text-left text-xs text-muted-foreground bg-muted">
            <tr>
              {[
                "Aftale / type",
                "Aftalepart",
                "Afregningsform",
                "Årsbeløb",
                "Betalingstermin",
                "Næste fakturadato",
                "Løbetid",
                "Status",
                "",
              ].map((label) => (
                <th key={label} className="px-4 py-3 font-medium whitespace-nowrap">
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {filtered.map((row) => (
              <tr
                key={row.id}
                className={
                  isActiveContract(row, today)
                    ? "bg-success/10 hover:bg-success/15"
                    : "hover:bg-muted/40"
                }
              >
                <td className="px-4 py-3 max-w-80">
                  <Button
                    variant="link"
                    className="p-0 h-auto text-left whitespace-normal justify-start text-foreground"
                    onClick={() => setEditor({ row })}
                  >
                    {row.name}
                  </Button>
                  <div className="text-xs text-muted-foreground mt-1">
                    {CONTRACT_KIND_LABEL[row.kind as ContractInput["kind"]]}
                    {contractBuildingIds(row).length
                      ? ` · ${options.buildings
                          .filter((b) => contractBuildingIds(row).includes(b.id))
                          .map((b) => b.name)
                          .join(", ")}`
                      : ""}
                    {row.unit ? ` / ${row.unit.name}` : ""}
                  </div>
                </td>
                <td className="px-4 py-3">{row.contact?.name ?? "—"}</td>
                <td className="px-4 py-3 whitespace-nowrap">
                  {BILLING_FORM_LABEL[row.billing_form as ContractInput["billing_form"]]}
                </td>
                <td className="px-4 py-3 whitespace-nowrap tabular-nums">
                  {row.billing_form === "usage"
                    ? "Efter forbrug"
                    : formatDKK(Number(row.annual_amount))}
                </td>
                <td className="px-4 py-3 whitespace-nowrap">
                  <div>
                    {
                      PAYMENT_FREQUENCY_LABEL[
                        row.payment_frequency as ContractInput["payment_frequency"]
                      ]
                    }
                  </div>
                  {row.billing_form !== "usage" && (
                    <div className="text-xs text-muted-foreground tabular-nums">
                      {formatDKK(
                        installmentAmount(
                          Number(row.annual_amount),
                          row.payment_frequency as ContractInput["payment_frequency"],
                        ),
                      )}
                    </div>
                  )}
                </td>
                <td className="px-4 py-3 whitespace-nowrap">{formatDate(row.next_invoice_date)}</td>
                <td className="px-4 py-3 whitespace-nowrap text-xs">
                  {formatDate(row.contract_start)} – {formatDate(row.contract_end)}
                </td>
                <td className="px-4 py-3 whitespace-nowrap">
                  {CONTRACT_STATUS_LABEL[row.status as ContractInput["status"]]}
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Rediger ${row.name}`}
                      title="Rediger aftale"
                      onClick={() => setEditor({ row })}
                    >
                      <Pencil className="size-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Åbn kontrakt for ${row.name}`}
                      title={row.document?.name ?? "Ingen kontrakt tilknyttet"}
                      disabled={!row.document?.file_url}
                      onClick={() => void openDocument(row)}
                    >
                      <FileText className="size-4" />
                    </Button>
                    {options.canDelete && (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="text-destructive"
                        aria-label={`Slet ${row.name}`}
                        title="Slet aftale"
                        onClick={() => setToDelete(row)}
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={9} className="text-center text-muted-foreground py-12">
                  {rows.length ? "Ingen aftaler matcher dine filtre." : "Ingen aftaler endnu."}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {editor && (
        <ContractEditor
          editing={editor.row}
          options={options}
          onClose={() => setEditor(null)}
          onSave={save}
        />
      )}
      <AlertDialog
        open={Boolean(toDelete)}
        onOpenChange={(o) => {
          if (!o && !deleting) setToDelete(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Slet aftale?</AlertDialogTitle>
            <AlertDialogDescription>
              “{toDelete?.name}” slettes. Dokumentet og eventuelle jagtrapporter bevares.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Annullér</AlertDialogCancel>
            <Button
              variant="destructive"
              disabled={deleting}
              onClick={async () => {
                if (!toDelete) return;
                setDeleting(true);
                try {
                  await remove({ data: { id: toDelete.id } });
                  await refresh();
                  setToDelete(null);
                  toast.success("Aftale slettet");
                } catch (err) {
                  toast.error(err instanceof Error ? err.message : "Aftalen kunne ikke slettes");
                } finally {
                  setDeleting(false);
                }
              }}
            >
              {deleting ? "Sletter…" : "Slet aftale"}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
