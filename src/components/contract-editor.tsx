import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import {
  CONTRACT_KINDS,
  BILLING_FORMS,
  BILLING_FORM_LABEL,
  CONTRACT_KIND_LABEL,
  CONTRACT_STATUSES,
  CONTRACT_STATUS_LABEL,
  PAYMENT_FREQUENCIES,
  PAYMENT_FREQUENCY_LABEL,
  contractSchema,
  normalizeContractBuildings,
  installmentAmount,
  type ContractInput,
} from "@/lib/contracts";
import type { Contract, ContractOptions } from "@/lib/contracts.functions";
import { formatDKK } from "@/lib/format";

const empty: ContractInput = {
  name: "",
  kind: "land",
  contact_id: null,
  annual_amount: 0,
  billing_form: "fixed",
  payment_frequency: "yearly",
  next_invoice_date: null,
  contract_start: null,
  contract_end: null,
  notice_months: null,
  status: "active",
  building_id: null,
  building_ids: [],
  unit_id: null,
  parcel_id: null,
  document_id: null,
  area_ha: null,
  price_per_ha: null,
  deposit: 0,
  notes: null,
};
function Choice({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string | null;
  options: Array<{ id: string; name: string }>;
  onChange: (value: string | null) => void;
}) {
  return (
    <div className="min-w-0 space-y-1.5">
      <Label>{label}</Label>
      <Select value={value ?? "none"} onValueChange={(v) => onChange(v === "none" ? null : v)}>
        <SelectTrigger aria-label={label} className="w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="none">Ingen</SelectItem>
          {options.map((r) => (
            <SelectItem key={r.id} value={r.id}>
              {r.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
export function ContractEditor({
  editing,
  options,
  onClose,
  onSave,
}: {
  editing: Contract | null;
  options: ContractOptions;
  onClose: () => void;
  onSave: (values: ContractInput) => Promise<void>;
}) {
  const [values, setValues] = useState<ContractInput>(() =>
    editing ? normalizeContractBuildings(contractSchema.parse(editing)) : empty,
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  function patch<K extends keyof ContractInput>(key: K, value: ContractInput[K]) {
    setValues((v) => ({ ...v, [key]: value }));
  }
  return (
    <Dialog
      open
      onOpenChange={(o) => {
        if (!o && !saving) onClose();
      }}
    >
      <DialogContent className="sm:max-w-2xl max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{editing ? "Rediger aftale" : "Ny aftale"}</DialogTitle>
          <DialogDescription className="sr-only">
            Aftalens parter, økonomi og løbetid
          </DialogDescription>
        </DialogHeader>
        <form
          className="space-y-5"
          onSubmit={async (e) => {
            e.preventDefault();
            setError(null);
            const parsed = contractSchema.safeParse(values);
            if (!parsed.success) {
              setError(parsed.error.issues[0]?.message ?? "Kontroller oplysningerne");
              return;
            }
            setSaving(true);
            try {
              await onSave(parsed.data);
            } catch (err) {
              setError(err instanceof Error ? err.message : "Aftalen kunne ikke gemmes");
            } finally {
              setSaving(false);
            }
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor="contract-name">Aftalenavn</Label>
            <Input
              id="contract-name"
              required
              maxLength={200}
              value={values.name}
              onChange={(e) => patch("name", e.target.value)}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Choice
              label="Aftaletype"
              value={values.kind}
              options={CONTRACT_KINDS.map((k) => ({ id: k, name: CONTRACT_KIND_LABEL[k] }))}
              onChange={(v) => {
                if (v) patch("kind", v as ContractInput["kind"]);
              }}
            />
            <Choice
              label="Aftalepart"
              value={values.contact_id}
              options={options.contacts}
              onChange={(v) => patch("contact_id", v)}
            />
          </div>
          <Choice
            label="Afregningsform"
            value={values.billing_form}
            options={BILLING_FORMS.map((k) => ({ id: k, name: BILLING_FORM_LABEL[k] }))}
            onChange={(v) => {
              if (v) patch("billing_form", v as ContractInput["billing_form"]);
            }}
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {values.billing_form === "fixed" && (
              <div className="space-y-1.5">
                <Label htmlFor="contract-annual">Årsbeløb (kr. ekskl. moms)</Label>
                <Input
                  id="contract-annual"
                  type="number"
                  min={0}
                  step="0.01"
                  required
                  value={values.annual_amount}
                  onChange={(e) => patch("annual_amount", Number(e.target.value))}
                />
              </div>
            )}
            <Choice
              label="Betalingstermin"
              value={values.payment_frequency}
              options={PAYMENT_FREQUENCIES.map((k) => ({
                id: k,
                name: PAYMENT_FREQUENCY_LABEL[k],
              }))}
              onChange={(v) => {
                if (v) patch("payment_frequency", v as ContractInput["payment_frequency"]);
              }}
            />
          </div>
          {values.billing_form === "fixed" && (
            <div className="flex flex-wrap justify-between gap-2 border-y border-border py-3 text-sm">
              <span className="text-muted-foreground">Beløb pr. termin</span>
              <strong className="tabular-nums">
                {formatDKK(installmentAmount(values.annual_amount, values.payment_frequency))}
              </strong>
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="contract-invoice">Næste fakturadato</Label>
              <Input
                id="contract-invoice"
                type="date"
                value={values.next_invoice_date ?? ""}
                onChange={(e) => patch("next_invoice_date", e.target.value || null)}
              />
            </div>
            <Choice
              label="Status"
              value={values.status}
              options={CONTRACT_STATUSES.map((k) => ({ id: k, name: CONTRACT_STATUS_LABEL[k] }))}
              onChange={(v) => {
                if (v) patch("status", v as ContractInput["status"]);
              }}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {(
              [
                ["contract_start", "Startdato"],
                ["contract_end", "Slutdato"],
              ] as const
            ).map(([key, label]) => (
              <div className="space-y-1.5" key={key}>
                <Label htmlFor={key}>{label}</Label>
                <Input
                  id={key}
                  type="date"
                  value={values[key] ?? ""}
                  onChange={(e) => patch(key, e.target.value || null)}
                />
              </div>
            ))}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="notice">Opsigelsesvarsel (måneder)</Label>
              <Input
                id="notice"
                type="number"
                min={0}
                max={120}
                step={1}
                value={values.notice_months ?? ""}
                onChange={(e) =>
                  patch("notice_months", e.target.value === "" ? null : Number(e.target.value))
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="deposit">Depositum (kr.)</Label>
              <Input
                id="deposit"
                type="number"
                min={0}
                step="0.01"
                value={values.deposit}
                onChange={(e) => patch("deposit", Number(e.target.value))}
              />
            </div>
          </div>
          {values.kind === "building" && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <fieldset className="min-w-0 space-y-2">
                <legend className="text-sm font-medium mb-2">Bygninger</legend>
                <div className="max-h-48 overflow-y-auto space-y-2 border border-border rounded-md p-3">
                  {options.buildings.map((building) => (
                    <Label key={building.id} className="flex items-center gap-2 leading-normal">
                      <Checkbox
                        aria-label={building.name}
                        checked={values.building_ids.includes(building.id)}
                        onCheckedChange={(checked) =>
                          setValues((old) => {
                            const building_ids =
                              checked === true
                                ? [...old.building_ids, building.id]
                                : old.building_ids.filter((id) => id !== building.id);
                            const unit = options.units.find((u) => u.id === old.unit_id);
                            return {
                              ...old,
                              building_ids,
                              building_id: building_ids[0] ?? null,
                              unit_id:
                                unit?.building_id && building_ids.includes(unit.building_id)
                                  ? old.unit_id
                                  : null,
                            };
                          })
                        }
                      />
                      {building.name}
                    </Label>
                  ))}
                  {options.buildings.length === 0 && (
                    <p className="text-sm text-muted-foreground">Ingen bygninger endnu</p>
                  )}
                </div>
              </fieldset>
              <Choice
                label="Enhed"
                value={values.unit_id}
                options={options.units
                  .filter((u) => u.building_id && values.building_ids.includes(u.building_id))
                  .map((u) => ({
                    id: u.id,
                    name: `${options.buildings.find((b) => b.id === u.building_id)?.name ?? ""} · ${u.name}`,
                  }))}
                onChange={(v) => patch("unit_id", v)}
              />
            </div>
          )}
          {(values.kind === "land" || values.kind === "hunting") && (
            <>
              <Choice
                label="Matrikel"
                value={values.parcel_id}
                options={options.parcels.map((p) => ({
                  id: p.id,
                  name: `${p.matrikel_id} · ${p.ejerlav}`,
                }))}
                onChange={(v) => patch("parcel_id", v)}
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="area">Areal (ha)</Label>
                  <Input
                    id="area"
                    type="number"
                    min={0}
                    step="0.0001"
                    value={values.area_ha ?? ""}
                    onChange={(e) =>
                      patch("area_ha", e.target.value === "" ? null : Number(e.target.value))
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="price">Pris pr. ha (kr.)</Label>
                  <Input
                    id="price"
                    type="number"
                    min={0}
                    step="0.01"
                    value={values.price_per_ha ?? ""}
                    onChange={(e) =>
                      patch("price_per_ha", e.target.value === "" ? null : Number(e.target.value))
                    }
                  />
                </div>
              </div>
            </>
          )}
          <Choice
            label="Kontraktdokument"
            value={values.document_id}
            options={options.documents}
            onChange={(v) => patch("document_id", v)}
          />
          <div className="space-y-1.5">
            <Label htmlFor="contract-notes">Noter og særlige betalingsvilkår</Label>
            <Textarea
              id="contract-notes"
              rows={3}
              maxLength={5000}
              value={values.notes ?? ""}
              onChange={(e) => patch("notes", e.target.value || null)}
            />
          </div>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" disabled={saving} onClick={onClose}>
              Annullér
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Gemmer…" : "Gem aftale"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
