import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";

import {
  HUNTING_SPECIES,
  HUNTING_SPECIES_LABEL,
  createHuntingRecord,
  deleteHuntingRecord,
  listHuntingLeases,
  listHuntingRecords,
  updateHuntingRecord,
  type HuntingLeaseRow,
  type HuntingRecordRow,
} from "@/lib/forest.functions";
import { isActiveContract } from "@/lib/contracts";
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

export const Route = createFileRoute("/_authenticated/jagtleje")({
  head: () => ({
    meta: [
      { title: "Jagtleje — Eriksminde" },
      { name: "description", content: "Jagtaftaler og vildtregistrering på Eriksminde." },
      { property: "og:title", content: "Jagtleje — Eriksminde" },
      { property: "og:description", content: "Jagtaftaler og vildtregistrering på Eriksminde." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: JagtlejePage,
});

const NONE = "__none__";

type RecordForm = {
  lease_id: string;
  season: string;
  species: string;
  quota: string;
  harvested: string;
  notes: string;
};
const emptyRecord: RecordForm = {
  lease_id: NONE,
  season: String(new Date().getFullYear()),
  species: "raavildt",
  quota: "",
  harvested: "",
  notes: "",
};

function JagtlejePage() {
  const qc = useQueryClient();
  const listLeases = useServerFn(listHuntingLeases);
  const listRecords = useServerFn(listHuntingRecords);
  const createRecord = useServerFn(createHuntingRecord);
  const updateRecord = useServerFn(updateHuntingRecord);
  const removeRecord = useServerFn(deleteHuntingRecord);

  const { data: leases = [] } = useQuery({
    queryKey: ["hunting-leases"],
    queryFn: () => listLeases(),
  });
  const { data: records = [], isLoading: recordsLoading } = useQuery({
    queryKey: ["hunting-records"],
    queryFn: () => listRecords(),
  });
  const [editingRecord, setEditingRecord] = useState<HuntingRecordRow | null>(null);
  const [creatingRecord, setCreatingRecord] = useState(false);
  const [toDeleteRecord, setToDeleteRecord] = useState<HuntingRecordRow | null>(null);

  const activeLeases = leases.filter(isActiveContract);
  const totalFee = activeLeases.reduce((s, l) => s + Number(l.annual_fee ?? 0), 0);
  const totalArea = activeLeases.reduce((s, l) => s + Number(l.area_ha ?? 0), 0);

  const recordDeleteMut = useMutation({
    mutationFn: (id: string) => removeRecord({ data: { id } }),
    onSuccess: () => {
      toast.success("Slettet");
      qc.invalidateQueries({ queryKey: ["hunting-records"] });
      setToDeleteRecord(null);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const recordOpen = creatingRecord || editingRecord != null;

  return (
    <div className="px-6 py-6 w-full mx-auto space-y-8">
      <div>
        <h1 className="text-2xl font-semibold text-[var(--brand-900)]">Jagtleje</h1>
        <p className="text-sm text-muted-foreground mt-0.5">
          Jagtlejeaftaler og afskydningsrapporter
        </p>
      </div>

      <div className="grid grid-cols-3 gap-4">
        <div className="bg-card border border-border rounded-xl p-4">
          <div className="text-xs uppercase tracking-wide text-muted-foreground">
            Aktive aftaler
          </div>
          <div className="text-2xl font-semibold mt-1 tabular-nums">{activeLeases.length}</div>
        </div>
        <div className="bg-card border border-border rounded-xl p-4">
          <div className="text-xs uppercase tracking-wide text-muted-foreground">
            Samlet areal (ha)
          </div>
          <div className="text-2xl font-semibold mt-1 tabular-nums">
            {totalArea.toLocaleString("da-DK")}
          </div>
        </div>
        <div className="bg-card border border-border rounded-xl p-4">
          <div className="text-xs uppercase tracking-wide text-muted-foreground">Årlig leje</div>
          <div className="text-2xl font-semibold mt-1 tabular-nums text-emerald-700">
            {formatDKK(totalFee)}
          </div>
        </div>
      </div>

      <Button variant="outline" asChild>
        <Link to="/aftaler">Aftaler</Link>
      </Button>

      {/* RECORDS */}
      <section>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-lg font-semibold">Afskydningsrapporter</h2>
          <Button onClick={() => setCreatingRecord(true)} disabled={leases.length === 0}>
            <Plus className="h-4 w-4 mr-1" /> Ny rapport
          </Button>
        </div>
        <div className="bg-card border border-border rounded-xl overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-left text-xs uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="px-4 py-2.5 font-medium">Sæson</th>
                <th className="px-4 py-2.5 font-medium">Aftale</th>
                <th className="px-4 py-2.5 font-medium">Vildtart</th>
                <th className="px-4 py-2.5 font-medium text-right">Kvote</th>
                <th className="px-4 py-2.5 font-medium text-right">Skudt</th>
                <th className="px-4 py-2.5 font-medium text-right">%</th>
                <th className="px-4 py-2.5 w-24"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {recordsLoading && (
                <tr>
                  <td colSpan={7} className="px-4 py-6 text-center text-muted-foreground">
                    Indlæser…
                  </td>
                </tr>
              )}
              {!recordsLoading && records.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-6 text-center text-muted-foreground">
                    Ingen rapporter endnu.
                  </td>
                </tr>
              )}
              {records.map((r) => {
                const pct =
                  r.quota && r.quota > 0 && r.harvested != null
                    ? Math.round((r.harvested / r.quota) * 100)
                    : null;
                return (
                  <tr key={r.id} className="hover:bg-muted/30">
                    <td className="px-4 py-2.5 font-medium">{r.season ?? "—"}</td>
                    <td className="px-4 py-2.5 text-muted-foreground">{r.lease_name ?? "—"}</td>
                    <td className="px-4 py-2.5 text-muted-foreground">
                      {r.species ? (HUNTING_SPECIES_LABEL[r.species] ?? r.species) : "—"}
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums">{r.quota ?? "—"}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums">{r.harvested ?? "—"}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums text-muted-foreground">
                      {pct != null ? `${pct}%` : "—"}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <button
                        onClick={() => setEditingRecord(r)}
                        className="p-1.5 rounded hover:bg-muted"
                        aria-label="Rediger"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => setToDeleteRecord(r)}
                        className="p-1.5 rounded hover:bg-muted text-red-600"
                        aria-label="Slet"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <RecordDialog
        open={recordOpen}
        editing={editingRecord}
        leases={leases}
        onOpenChange={(o) => {
          if (!o) {
            setCreatingRecord(false);
            setEditingRecord(null);
          }
        }}
        onSubmit={async (v) => {
          const payload = {
            lease_id: v.lease_id === NONE ? null : v.lease_id,
            season: v.season || null,
            species: v.species || null,
            quota: v.quota ? parseInt(v.quota, 10) : null,
            harvested: v.harvested ? parseInt(v.harvested, 10) : null,
            notes: v.notes || null,
          };
          try {
            if (editingRecord) {
              await updateRecord({ data: { id: editingRecord.id, ...payload } });
              toast.success("Opdateret");
            } else {
              await createRecord({ data: payload });
              toast.success("Oprettet");
            }
            qc.invalidateQueries({ queryKey: ["hunting-records"] });
            setCreatingRecord(false);
            setEditingRecord(null);
          } catch (e) {
            toast.error((e as Error).message);
          }
        }}
      />

      <AlertDialog
        open={toDeleteRecord != null}
        onOpenChange={(o) => !o && setToDeleteRecord(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Slet rapport</AlertDialogTitle>
            <AlertDialogDescription>Slet denne rapport?</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annullér</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => toDeleteRecord && recordDeleteMut.mutate(toDeleteRecord.id)}
              className="bg-red-600 hover:bg-red-700"
            >
              Slet
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function RecordDialog({
  open,
  editing,
  leases,
  onOpenChange,
  onSubmit,
}: {
  open: boolean;
  editing: HuntingRecordRow | null;
  leases: HuntingLeaseRow[];
  onOpenChange: (o: boolean) => void;
  onSubmit: (v: RecordForm) => Promise<void>;
}) {
  const [values, setValues] = useState<RecordForm>(emptyRecord);
  const [saving, setSaving] = useState(false);
  const key = `${open}-${editing?.id ?? "new"}`;
  const [lastKey, setLastKey] = useState("");
  if (open && lastKey !== key) {
    setLastKey(key);
    setValues(
      editing
        ? {
            lease_id: editing.lease_id ?? NONE,
            season: editing.season ?? "",
            species: editing.species ?? "raavildt",
            quota: editing.quota != null ? String(editing.quota) : "",
            harvested: editing.harvested != null ? String(editing.harvested) : "",
            notes: editing.notes ?? "",
          }
        : emptyRecord,
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{editing ? "Rediger rapport" : "Ny afskydningsrapport"}</DialogTitle>
        </DialogHeader>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setSaving(true);
            try {
              await onSubmit(values);
            } finally {
              setSaving(false);
            }
          }}
          className="space-y-3"
        >
          <div className="space-y-1.5">
            <Label>Aftale</Label>
            <Select
              value={values.lease_id}
              onValueChange={(v) => setValues({ ...values, lease_id: v })}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NONE}>—</SelectItem>
                {leases.map((l) => (
                  <SelectItem key={l.id} value={l.id}>
                    {l.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="season">Sæson</Label>
              <Input
                id="season"
                maxLength={20}
                placeholder="fx 2025/26"
                value={values.season}
                onChange={(e) => setValues({ ...values, season: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Vildtart</Label>
              <Select
                value={values.species}
                onValueChange={(v) => setValues({ ...values, species: v })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {HUNTING_SPECIES.map((s) => (
                    <SelectItem key={s} value={s}>
                      {HUNTING_SPECIES_LABEL[s]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="quota">Kvote</Label>
              <Input
                id="quota"
                type="number"
                step="1"
                min="0"
                value={values.quota}
                onChange={(e) => setValues({ ...values, quota: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="harv">Skudt</Label>
              <Input
                id="harv"
                type="number"
                step="1"
                min="0"
                value={values.harvested}
                onChange={(e) => setValues({ ...values, harvested: e.target.value })}
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="notes">Noter</Label>
            <Textarea
              id="notes"
              rows={3}
              maxLength={2000}
              value={values.notes}
              onChange={(e) => setValues({ ...values, notes: e.target.value })}
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Annullér
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Gemmer…" : "Gem"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
