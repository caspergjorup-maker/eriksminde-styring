import { Link } from "@tanstack/react-router";
import { Fragment, useState, useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Camera, ChevronDown, ChevronRight, FileText, MapPin, Pencil, Plus, Shapes, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { BuildingUnitEditor } from "@/components/building-map/building-unit-editor";
import { AssetPhotoGallery } from "@/components/asset-photos/asset-photo-gallery";
import { EntityDocuments } from "@/components/documents/entity-documents";


import {
  BUILDING_TYPES,
  BUILDING_CONDITIONS,
  BUILDING_LEASE_STATUSES,
  BUILDING_TYPE_COLOR,
  HEATING_TYPES,
  ROOF_TYPES,
  createBuilding,
  deleteBuilding,
  listBuildingLeases,
  listBuildings,
  updateBuilding,
  type Building,
  type BuildingCondition,
  type BuildingLease,
  type BuildingLeaseStatus,
  type BuildingType,
  type HeatingType,
  type RoofType,
} from "@/lib/buildings.functions";
import {
  UNIT_LEASE_STATUSES,
  UNIT_LEASE_STATUS_LABEL,
  UNIT_LEASE_STATUS_TONE,
  createBuildingUnit,
  deleteBuildingUnit,
  listBuildingUnits,
  updateBuildingUnit,
  type BuildingUnit,
  type UnitLeaseStatus,
} from "@/lib/building-units.functions";
import { getBudgetByYear } from "@/lib/budget.functions";
import { formatDKK, formatDate } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Switch } from "@/components/ui/switch";
import {
  TableToolbar,
  SortableHeader,
  useTableFilters,
  type FilterColumn,
} from "@/components/table-filters";



const NONE = "__none__";

function isOnMap(b: Building) {
  return b.map_x != null && b.map_y != null && b.map_w != null && b.map_h != null;
}

const BUILDING_TYPE_LABEL: Record<BuildingType, string> = {
  stuehus: "Stuehus",
  lade: "Lade",
  maskinhus: "Maskinhus",
  lagerhal: "Lagerhal",
  vaerksted: "Værksted",
  smedie: "Smedie",
  garage: "Garage",
};

const CONDITION_LABEL: Record<BuildingCondition, string> = {
  god: "God",
  vedligeholdelse_nødvendig: "Vedligeholdelse nødvendig",
  renovering_nødvendig: "Renovering nødvendig",
};

const LEASE_STATUS_LABEL: Record<BuildingLeaseStatus, string> = {
  udlejet: "Udlejet",
  ledig: "Ledig",
  intern_brug: "Intern brug",
};

const ROOF_LABEL: Record<RoofType, string> = {
  fladt: "Fladt tag",
  saddeltag: "Saddeltag",
  pulttag: "Pulttag",
  valmtag: "Valmtag",
  skur_tag: "Skur-tag",
};

export const LEASE_STATUS_TONE: Record<BuildingLeaseStatus, string> = {
  udlejet: "bg-emerald-100 text-emerald-900",
  ledig: "bg-blue-100 text-blue-900",
  intern_brug: "bg-teal-100 text-teal-900",
};

const HEATING_LABEL: Record<HeatingType, string> = {
  fjernvarme: "Fjernvarme",
  olie: "Olie",
  varmepumpe: "Varmepumpe",
  elvarme: "Elvarme",
  ingen: "Ingen",
};

function buildingPotential(b: Building, units: BuildingUnit[]): number {
  const bUnits = units.filter((u) => u.building_id === b.id);
  const unitSum = bUnits.reduce((s, u) => s + (u.estimated_monthly_rent ?? 0), 0);
  return unitSum > 0 ? unitSum : (b.estimated_monthly_rent ?? 0);
}

function RentalPotentialSection({
  buildings, units, leases,
}: {
  buildings: Building[];
  units: BuildingUnit[];
  leases: BuildingLease[];
}) {
  const budgetYear = new Date().getFullYear();
  const fetchBudget = useServerFn(getBudgetByYear);
  const { data: budget } = useQuery({
    queryKey: ["budget", budgetYear],
    queryFn: () => fetchBudget({ data: { year: budgetYear } }),
  });

  const budgetedMonthly = useMemo(() => {
    const lines = (budget?.lines ?? []).filter(
      (l) => l.kind === "income" && l.category === "bygningsudlejning",
    );
    return lines.reduce((s, l) => s + (l.annual_amount ?? 0), 0) / 12;
  }, [budget]);

  const totals = useMemo(() => {
    let totalPotential = 0;
    let totalArea = 0;
    const byStatus: Record<BuildingLeaseStatus, number> = {
      udlejet: 0,
      ledig: 0,
      intern_brug: 0,
    };
    const areaByStatus: Record<BuildingLeaseStatus, number> = {
      udlejet: 0,
      ledig: 0,
      intern_brug: 0,
    };

    for (const b of buildings) {
      const potential = buildingPotential(b, units);
      totalPotential += potential;
      const status = b.lease_status ?? "ledig";
      byStatus[status] = (byStatus[status] ?? 0) + potential;
      if (b.type !== "stuehus") {
        const area = b.area_m2_gross ?? 0;
        totalArea += area;
        areaByStatus[status] = (areaByStatus[status] ?? 0) + area;
      }
    }

    const actualIncome = leases.reduce((s, l) => s + (l.monthly_rent ?? 0), 0);
    const unrealized = totalPotential - actualIncome;

    return { totalPotential, byStatus, actualIncome, unrealized, totalArea, areaByStatus };
  }, [buildings, units, leases]);


  const cards = [
    {
      label: "Samlet udlejningspotentiale",
      value: formatDKK(totals.totalPotential),
      sub: `Pr. måned`,
      tone: "text-[var(--brand-900)]",
    },
    {
      label: `Udlejningsbudget ${budgetYear}`,
      value: budget ? formatDKK(budgetedMonthly) : "—",
      sub: budget ? "Budgetteret pr. måned" : "Intet budget for året",
      tone: "text-[var(--brand-900)]",
    },
    {
      label: "Aktuel lejeindtægt",
      value: formatDKK(totals.actualIncome),
      sub: `${leases.length} lejemål`,
      tone: "text-emerald-700",
    },
    {
      label: "Urealiseret potentiale",
      value: formatDKK(totals.unrealized),
      sub: totals.unrealized > 0 ? "Ledigt / ikke udlejet" : "Potentiale udnyttet",
      tone: totals.unrealized > 0 ? "text-amber-700" : "text-emerald-700",
    },
    {
      label: "Udlejet andel",
      value: totals.totalPotential > 0
        ? `${Math.round((totals.actualIncome / totals.totalPotential) * 100)} %`
        : "—",
      sub: budget && budgetedMonthly > 0
        ? `${Math.round((totals.actualIncome / budgetedMonthly) * 100)} % af budget`
        : "af potentialet",
      tone: "text-[var(--brand-900)]",
    },
    {
      label: "Samlet areal (ekskl. stuehus)",
      value: `${totals.totalArea.toLocaleString("da-DK")} m²`,
      sub: "Bruttoareal",
      tone: "text-[var(--brand-900)]",
    },
  ];


  return (
    <section>
      <h2 className="font-semibold text-[var(--brand-900)] mb-3">Udlejningspotentiale</h2>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4 mb-4">
        {cards.map((c) => (
          <Card key={c.label}>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">{c.label}</CardTitle>
            </CardHeader>
            <CardContent>
              <p className={`text-2xl font-semibold ${c.tone}`}>{c.value}</p>
              <p className="text-xs text-muted-foreground mt-0.5">{c.sub}</p>
            </CardContent>
          </Card>
        ))}
      </div>
      <div className="bg-card border border-border rounded-xl px-4 py-3 flex flex-wrap gap-4 text-sm">
        <span className="text-muted-foreground">Potentiale efter status:</span>
        {BUILDING_LEASE_STATUSES.map((s) => (
          <span key={s} className="inline-flex items-center gap-1.5">
            <span className={`inline-block w-2 h-2 rounded-full ${LEASE_STATUS_TONE[s].split(" ")[0].replace("bg-", "bg-").replace("100", "500")}`} />
            <span className="text-muted-foreground">{LEASE_STATUS_LABEL[s]}:</span>
            <span className="font-medium tabular-nums">{formatDKK(totals.byStatus[s])}/md.</span>
          </span>
        ))}
      </div>
      <div className="bg-card border border-border rounded-xl px-4 py-3 flex flex-wrap gap-4 text-sm mt-3">
        <span className="text-muted-foreground">Areal efter status (ekskl. stuehus):</span>
        {BUILDING_LEASE_STATUSES.map((s) => (
          <span key={s} className="inline-flex items-center gap-1.5">
            <span className={`inline-block w-2 h-2 rounded-full ${LEASE_STATUS_TONE[s].split(" ")[0].replace("bg-", "bg-").replace("100", "500")}`} />
            <span className="text-muted-foreground">{LEASE_STATUS_LABEL[s]}:</span>
            <span className="font-medium tabular-nums">{totals.areaByStatus[s].toLocaleString("da-DK")} m²</span>
          </span>
        ))}
      </div>

    </section>
  );
}

export function BygningerPage() {
  const qc = useQueryClient();
  const listB = useServerFn(listBuildings);
  const listL = useServerFn(listBuildingLeases);
  const listU = useServerFn(listBuildingUnits);

  const { data: buildings = [], isLoading: lb } = useQuery({ queryKey: ["buildings"], queryFn: () => listB() });
  const { data: leases = [] } = useQuery({ queryKey: ["building-leases"], queryFn: () => listL() });
  const { data: units = [] } = useQuery({ queryKey: ["building-units"], queryFn: () => listU() });

  return (
    <div className="space-y-8">
      <RentalPotentialSection buildings={buildings} units={units} leases={leases} />
      <BuildingsSection buildings={buildings} units={units} loading={lb} qc={qc} />
      <Button variant="outline" asChild><Link to="/aftaler">Aftaler</Link></Button>
    </div>
  );
}

/* ---------- Buildings ---------- */

function BuildingsSection({
  buildings, units, loading, qc,
}: {
  buildings: Building[];
  units: BuildingUnit[];
  loading: boolean;
  qc: ReturnType<typeof useQueryClient>;
}) {
  const create = useServerFn(createBuilding);
  const update = useServerFn(updateBuilding);
  const remove = useServerFn(deleteBuilding);

  const [editing, setEditing] = useState<Building | null>(null);
  const [creating, setCreating] = useState(false);
  const [toDelete, setToDelete] = useState<Building | null>(null);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [photosFor, setPhotosFor] = useState<Building | null>(null);
  const [docsFor, setDocsFor] = useState<Building | null>(null);
  const [editingUnit, setEditingUnit] = useState<BuildingUnit | null>(null);
  const [creatingUnitFor, setCreatingUnitFor] = useState<Building | null>(null);
  const [drawingFor, setDrawingFor] = useState<Building | null>(null);
  const [tableEdit, setTableEdit] = useState(false);

  const patchMut = useMutation({
    mutationFn: (v: BuildingSubmit & { id: string }) => update({ data: v }),
    onSuccess: () => {
      toast.success("Gemt");
      qc.invalidateQueries({ queryKey: ["buildings"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  function patchBuilding(b: Building, patch: Partial<BuildingSubmit>) {
    patchMut.mutate({
      id: b.id,
      name: b.name,
      type: b.type,
      description: b.description ?? null,
      bbr_number: b.bbr_number ?? null,
      bbr_usage: b.bbr_usage ?? null,
      rebuild_year: b.rebuild_year ?? null,
      roof_material: b.roof_material ?? null,
      wall_material: b.wall_material ?? null,
      build_year: b.build_year ?? null,
      area_m2_gross: b.area_m2_gross ?? null,
      area_m2_net: b.area_m2_net ?? null,
      floors: b.floors ?? null,
      parcel_id: b.parcel_id ?? null,
      condition: b.condition ?? null,
      last_inspection: b.last_inspection ?? null,
      lease_status: b.lease_status ?? "ledig",
      lease_status_note: b.lease_status_note ?? null,
      estimated_monthly_rent: b.estimated_monthly_rent ?? null,
      has_electricity: !!b.has_electricity,
      has_water: !!b.has_water,
      has_heating: !!b.has_heating,
      heating_type: b.heating_type ?? null,
      has_sewage: !!b.has_sewage,
      has_internet: !!b.has_internet,
      internal_notes: b.internal_notes ?? null,
      height_m: b.height_m ?? null,
      roof_type: b.roof_type ?? null,
      roof_color: b.roof_color ?? null,
      wall_color: b.wall_color ?? null,
      map_angle: b.map_angle ?? null,
      ...patch,
    });
  }

  const unitsByBuilding = new Map<string, BuildingUnit[]>();
  for (const u of units) {
    if (!u.building_id) continue;
    const arr = unitsByBuilding.get(u.building_id) ?? [];
    arr.push(u);
    unitsByBuilding.set(u.building_id, arr);
  }

  const toggleExpand = (id: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const deleteMut = useMutation({
    mutationFn: (id: string) => remove({ data: { id } }),
    onSuccess: () => {
      toast.success("Bygning slettet");
      qc.invalidateQueries({ queryKey: ["buildings"] });
      qc.invalidateQueries({ queryKey: ["building-leases"] });
      qc.invalidateQueries({ queryKey: ["building-units"] });
      setToDelete(null);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const buildingCols: FilterColumn<Building>[] = [
    { key: "name", label: "Navn", sortable: true, sortValue: (b) => b.name },
    { key: "type", label: "Type", type: "enum", get: (b) => b.type, options: BUILDING_TYPES.map((t) => ({ value: t, label: BUILDING_TYPE_LABEL[t] ?? t })), sortable: true, sortValue: (b) => b.type },
    { key: "bbr_number", label: "BBR-nr.", sortable: true, sortValue: (b) => b.bbr_number ?? "" },
    { key: "area_m2_gross", label: "Areal (m²)", type: "number", get: (b) => b.area_m2_gross, sortable: true, sortValue: (b) => b.area_m2_gross },
    { key: "build_year", label: "Byggeår", type: "number", get: (b) => b.build_year, sortable: true, sortValue: (b) => b.build_year },
    { key: "roof_material", label: "Tag", sortable: true, sortValue: (b) => b.roof_material ?? "" },
    { key: "condition", label: "Stand", type: "enum", get: (b) => b.condition ?? "", options: BUILDING_CONDITIONS.map((c) => ({ value: c, label: CONDITION_LABEL[c] ?? c })), sortable: true, sortValue: (b) => b.condition ?? "" },
    { key: "estimated_monthly_rent", label: "Udlejningspotentiale (md.)", type: "number", get: (b) => b.estimated_monthly_rent, sortable: true, sortValue: (b) => b.estimated_monthly_rent },
    { key: "on_map", label: "På bygningsplan", type: "enum", get: (b) => (isOnMap(b) ? "ja" : "nej"), options: [{ value: "ja", label: "Ja" }, { value: "nej", label: "Ikke placeret" }], sortable: true, sortValue: (b) => (isOnMap(b) ? 1 : 0) },
    { key: "lease_status", label: "Status", type: "enum", get: (b) => b.lease_status ?? "", options: BUILDING_LEASE_STATUSES.map((s) => ({ value: s, label: LEASE_STATUS_LABEL[s] ?? s })) },
  ];
  const tableFilters = useTableFilters({
    rows: buildings,
    columns: buildingCols,
    searchFields: [(b) => b.name, (b) => BUILDING_TYPE_LABEL[b.type] ?? b.type, (b) => b.bbr_number, (b) => b.roof_material, (b) => b.wall_material, (b) => b.bbr_usage],
  });
  const filteredBuildings = tableFilters.rows;

  const totals = useMemo(() => {
    let area = 0;
    let potential = 0;
    for (const b of filteredBuildings) {
      area += b.area_m2_gross ?? 0;
      const bUnits = unitsByBuilding.get(b.id) ?? [];
      const unitSum = bUnits.reduce((s, u) => s + (u.estimated_monthly_rent ?? 0), 0);
      potential += unitSum > 0 ? unitSum : (b.estimated_monthly_rent ?? 0);
    }
    return { area, potential, count: filteredBuildings.length };
  }, [filteredBuildings, unitsByBuilding]);


  return (
    <section>
      <div className="flex items-center justify-between mb-3">
        <h2 className="font-semibold text-[var(--brand-900)]">Bygninger</h2>
        <div className="flex items-center gap-2">
          <Button variant={tableEdit ? "default" : "outline"} size="sm" onClick={() => setTableEdit((v) => !v)}>
            {tableEdit ? "Færdig" : "Rediger i tabel"}
          </Button>
          <Button size="sm" onClick={() => setCreating(true)}>
            <Plus className="h-4 w-4 mr-1" /> Ny bygning
          </Button>
        </div>
      </div>
      <TableToolbar api={tableFilters} searchPlaceholder="Søg bygning…" />
      <div className="bg-card border border-border rounded-xl overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-left text-xs uppercase tracking-wide text-muted-foreground">
            <tr>
              <SortableHeader label="Navn" sortKey="name" sort={tableFilters.sort} onToggle={tableFilters.toggleSort} className="px-4 py-2.5" />
              <SortableHeader label="Type" sortKey="type" sort={tableFilters.sort} onToggle={tableFilters.toggleSort} className="px-4 py-2.5" />
              <SortableHeader label="BBR-nr." sortKey="bbr_number" sort={tableFilters.sort} onToggle={tableFilters.toggleSort} className="px-4 py-2.5" />
              <SortableHeader label="Areal" sortKey="area_m2_gross" sort={tableFilters.sort} onToggle={tableFilters.toggleSort} className="px-4 py-2.5" />
              <SortableHeader label="Byggeår" sortKey="build_year" sort={tableFilters.sort} onToggle={tableFilters.toggleSort} className="px-4 py-2.5" />
              <SortableHeader label="Tag" sortKey="roof_material" sort={tableFilters.sort} onToggle={tableFilters.toggleSort} className="px-4 py-2.5" />
              <SortableHeader label="Stand" sortKey="condition" sort={tableFilters.sort} onToggle={tableFilters.toggleSort} className="px-4 py-2.5" />
              <SortableHeader label="Udlejningspot./md." sortKey="estimated_monthly_rent" sort={tableFilters.sort} onToggle={tableFilters.toggleSort} className="px-4 py-2.5" />
              <SortableHeader label="På plan" sortKey="on_map" sort={tableFilters.sort} onToggle={tableFilters.toggleSort} className="px-4 py-2.5" />
              <th className="px-4 py-2.5 font-medium">Status / lejer</th>
              <th className="px-4 py-2.5 w-48"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {loading && <tr><td colSpan={11} className="px-4 py-6 text-center text-muted-foreground">Indlæser…</td></tr>}
            {!loading && filteredBuildings.length === 0 && (
              <tr><td colSpan={11} className="px-4 py-6 text-center text-muted-foreground">{buildings.length === 0 ? "Ingen bygninger endnu." : "Ingen bygninger matcher filtrene."}</td></tr>
            )}
            {filteredBuildings.map((b) => {
              const bUnits = unitsByBuilding.get(b.id) ?? [];
              const isExpanded = expanded.has(b.id);
              const hasUnits = bUnits.length > 0;
              return (
                <Fragment key={b.id}>
                  <tr
                    key={b.id}
                    className="hover:bg-muted/30 cursor-pointer"
                    onClick={() => hasUnits && toggleExpand(b.id)}
                  >
                    <td className="px-4 py-2.5 font-medium">
                      <div className="flex items-center gap-1.5">
                        {hasUnits ? (
                          isExpanded
                            ? <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
                            : <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />
                        ) : <span className="w-3.5" />}
                        {tableEdit ? (
                          <Input
                            defaultValue={b.name}
                            className="h-7 text-sm"
                            onClick={(e) => e.stopPropagation()}
                            onBlur={(e) => {
                              const v = e.target.value.trim();
                              if (v && v !== b.name) patchBuilding(b, { name: v });
                            }}
                          />
                        ) : b.name}
                      </div>
                    </td>
                    <td className="px-4 py-2.5" onClick={(e) => tableEdit && e.stopPropagation()}>
                      {tableEdit ? (
                        <Select value={b.type} onValueChange={(v) => patchBuilding(b, { type: v as BuildingType })}>
                          <SelectTrigger className="h-7 text-sm"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            {BUILDING_TYPES.map((t) => (
                              <SelectItem key={t} value={t}>{BUILDING_TYPE_LABEL[t] ?? t}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      ) : (BUILDING_TYPE_LABEL[b.type] ?? b.type)}
                    </td>
                    <td className="px-4 py-2.5 text-muted-foreground tabular-nums" data-testid={`bbr-${b.id}`}>
                      {tableEdit ? (
                        <Input
                          defaultValue={b.bbr_number ?? ""}
                          maxLength={60}
                          aria-label={`BBR-nr. for ${b.name}`}
                          className="h-7 text-sm w-36"
                          onClick={(e) => e.stopPropagation()}
                          onBlur={(e) => {
                            const v = e.target.value.trim() || null;
                            if (v !== (b.bbr_number ?? null)) patchBuilding(b, { bbr_number: v });
                          }}
                        />
                      ) : (b.bbr_number ?? "—")}
                    </td>
                    <td className="px-4 py-2.5 text-muted-foreground tabular-nums">
                      {tableEdit ? (
                        <Input
                          type="number"
                          defaultValue={b.area_m2_gross ?? ""}
                          className="h-7 text-sm w-24"
                          onClick={(e) => e.stopPropagation()}
                          onBlur={(e) => {
                            const v = e.target.value === "" ? null : Number(e.target.value);
                            if (v !== (b.area_m2_gross ?? null)) patchBuilding(b, { area_m2_gross: v });
                          }}
                        />
                      ) : (b.area_m2_gross != null ? `${b.area_m2_gross} m²` : "—")}
                    </td>
                    <td className="px-4 py-2.5 text-muted-foreground tabular-nums whitespace-nowrap" data-testid={`year-${b.id}`}>
                      {b.build_year ?? "—"}
                      {b.rebuild_year != null && <span className="text-xs"> (omb. {b.rebuild_year})</span>}
                    </td>
                    <td className="px-4 py-2.5 text-muted-foreground" data-testid={`roof-${b.id}`}>
                      {b.roof_material ?? "—"}
                    </td>
                    <td className="px-4 py-2.5 text-muted-foreground" onClick={(e) => tableEdit && e.stopPropagation()}>
                      {tableEdit ? (
                        <Select
                          value={b.condition ?? NONE}
                          onValueChange={(v) => patchBuilding(b, { condition: v === NONE ? null : (v as BuildingCondition) })}
                        >
                          <SelectTrigger className="h-7 text-sm"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value={NONE}>—</SelectItem>
                            {BUILDING_CONDITIONS.map((c) => (
                              <SelectItem key={c} value={c}>{CONDITION_LABEL[c] ?? c}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      ) : (b.condition ? CONDITION_LABEL[b.condition] : "—")}
                    </td>
                    <td className="px-4 py-2.5 tabular-nums text-muted-foreground">
                      {tableEdit ? (
                        <Input
                          type="number"
                          defaultValue={b.estimated_monthly_rent ?? ""}
                          className="h-7 text-sm w-28"
                          onClick={(e) => e.stopPropagation()}
                          onBlur={(e) => {
                            const v = e.target.value === "" ? null : Number(e.target.value);
                            if (v !== (b.estimated_monthly_rent ?? null)) patchBuilding(b, { estimated_monthly_rent: v });
                          }}
                        />
                      ) : (() => {
                        const unitSum = bUnits.reduce((s, u) => s + (u.estimated_monthly_rent ?? 0), 0);
                        const val = hasUnits && unitSum > 0 ? unitSum : b.estimated_monthly_rent;
                        return val ? `${formatDKK(val)}/md.` : "—";
                      })()}
                    </td>
                    <td className="px-4 py-2.5">
                      {isOnMap(b) ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] bg-emerald-100 text-emerald-900">
                          <MapPin className="h-3 w-3" /> Ja
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] bg-muted text-muted-foreground">
                          Ikke placeret
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-2.5">
                      {hasUnits ? (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] bg-muted text-muted-foreground">
                          {bUnits.length} enheder
                        </span>
                      ) : b.lease_status ? (
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] ${LEASE_STATUS_TONE[b.lease_status] ?? LEASE_STATUS_TONE.intern_brug}`}
                          title={b.lease_status_note ?? undefined}
                        >
                          {LEASE_STATUS_LABEL[b.lease_status] ?? LEASE_STATUS_LABEL.intern_brug}
                        </span>
                      ) : "—"}
                    </td>
                    <td className="px-4 py-2.5 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                      <button
                        onClick={() => setCreatingUnitFor(b)}
                        className="p-1.5 rounded hover:bg-muted text-muted-foreground"
                        title="Tilføj enhed"
                      ><Plus className="h-4 w-4" /></button>
                      <button
                        onClick={() => setDrawingFor(b)}
                        className="p-1.5 rounded hover:bg-muted text-muted-foreground"
                        title="Tegn enheder på kort"
                        disabled={!hasUnits}
                      ><Shapes className="h-4 w-4" /></button>
                      <button
                        onClick={() => setPhotosFor(b)}
                        className="p-1.5 rounded hover:bg-muted text-muted-foreground"
                        title="Billeder"
                        aria-label={`Billeder af ${b.name}`}
                      ><Camera className="h-4 w-4" /></button>
                      <button
                        onClick={() => setDocsFor(b)}
                        className="p-1.5 rounded hover:bg-muted text-muted-foreground"
                        title="Dokumenter"
                        aria-label={`Dokumenter for ${b.name}`}
                      ><FileText className="h-4 w-4" /></button>
                      <button onClick={() => setEditing(b)} className="p-1.5 rounded hover:bg-muted"><Pencil className="h-4 w-4" /></button>
                      <button onClick={() => setToDelete(b)} className="p-1.5 rounded hover:bg-muted text-red-600"><Trash2 className="h-4 w-4" /></button>
                    </td>
                  </tr>

                  {isExpanded && bUnits.map((u) => (
                    <tr key={u.id} className="bg-muted/30 text-[13px]">
                      <td className="px-4 py-2 pl-10 text-muted-foreground">↳ {u.name}</td>
                      <td className="px-4 py-2" />
                      <td className="px-4 py-2 text-muted-foreground">
                        {u.area_m2 != null ? `${u.area_m2} m²` : "—"}
                      </td>
                      <td className="px-4 py-2" />
                      <td className="px-4 py-2" />
                      <td className="px-4 py-2 text-muted-foreground">
                        {u.lease?.tenant?.name ?? "—"}
                      </td>
                      <td className="px-4 py-2 text-muted-foreground tabular-nums">
                        {u.lease?.monthly_rent ? formatDKK(u.lease.monthly_rent) : "—"}
                      </td>
                      <td className="px-4 py-2 text-muted-foreground tabular-nums">
                        {u.estimated_monthly_rent ? `${formatDKK(u.estimated_monthly_rent)}/md.` : "—"}
                      </td>
                      <td className="px-4 py-2">
                        {u.map_geometry && u.map_kind ? (
                          <span className="inline-flex items-center gap-1 text-[11px] text-emerald-700"><MapPin className="h-3.5 w-3.5" /> Ja</span>
                        ) : <span className="text-muted-foreground text-xs">—</span>}
                      </td>
                      <td className="px-4 py-2">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] ${UNIT_LEASE_STATUS_TONE[u.lease_status] ?? UNIT_LEASE_STATUS_TONE.intern_brug}`}
                          title={u.lease_status_note ?? undefined}
                        >
                          {UNIT_LEASE_STATUS_LABEL[u.lease_status] ?? UNIT_LEASE_STATUS_LABEL.intern_brug}
                        </span>
                      </td>
                      <td className="px-4 py-2 text-right">
                        <button onClick={() => setEditingUnit(u)} className="p-1.5 rounded hover:bg-muted">
                          <Pencil className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </Fragment>
              );
            })}
          </tbody>
          <tfoot className="bg-muted/50 border-t border-border font-medium text-sm">
            <tr>
              <td className="px-4 py-2.5 text-muted-foreground">I alt ({totals.count})</td>
              <td className="px-4 py-2.5" />
              <td className="px-4 py-2.5" />
              <td className="px-4 py-2.5 tabular-nums text-muted-foreground">
                {totals.area > 0 ? `${totals.area.toLocaleString("da-DK")} m²` : "—"}
              </td>
              <td className="px-4 py-2.5" />
              <td className="px-4 py-2.5" />
              <td className="px-4 py-2.5" />
              <td className="px-4 py-2.5 tabular-nums text-muted-foreground">
                {totals.potential > 0 ? `${formatDKK(totals.potential)}/md.` : "—"}
              </td>
              <td className="px-4 py-2.5" />
              <td className="px-4 py-2.5" />
              <td className="px-4 py-2.5" />
            </tr>
          </tfoot>
        </table>

      </div>

      <BuildingDialog
        open={creating || editing != null}
        editing={editing}
        onOpenChange={(o) => { if (!o) { setCreating(false); setEditing(null); } }}
        onSubmit={async (v) => {
          try {
            if (editing) {
              await update({ data: { id: editing.id, ...v } });
              toast.success("Opdateret");
            } else {
              await create({ data: v });
              toast.success("Oprettet");
            }
            qc.invalidateQueries({ queryKey: ["buildings"] });
            qc.invalidateQueries({ queryKey: ["building-leases"] });
            setCreating(false); setEditing(null);
          } catch (e) { toast.error((e as Error).message); }
        }}
      />

      <UnitDialog
        open={creatingUnitFor != null || editingUnit != null}
        editing={editingUnit}
        building={creatingUnitFor}
        onOpenChange={(o) => { if (!o) { setCreatingUnitFor(null); setEditingUnit(null); } }}
        onSaved={() => {
          qc.invalidateQueries({ queryKey: ["building-units"] });
          qc.invalidateQueries({ queryKey: ["building-leases"] });
          setCreatingUnitFor(null);
          setEditingUnit(null);
        }}
      />

      {drawingFor && (
        <BuildingUnitEditor
          building={drawingFor}
          units={units}
          open={drawingFor != null}
          onOpenChange={(o) => !o && setDrawingFor(null)}
        />
      )}

      <Dialog open={photosFor != null} onOpenChange={(o) => !o && setPhotosFor(null)}>
        {photosFor && (
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader><DialogTitle>Billeder af {photosFor.name}</DialogTitle></DialogHeader>
            <AssetPhotoGallery target={{ kind: "building", id: photosFor.id }} name={photosFor.name} />
          </DialogContent>
        )}
      </Dialog>

      <Dialog open={docsFor != null} onOpenChange={(o) => !o && setDocsFor(null)}>
        {docsFor && (
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader><DialogTitle>Dokumenter for {docsFor.name}</DialogTitle></DialogHeader>
            <EntityDocuments entityType="building" entityId={docsFor.id} name={docsFor.name} />
          </DialogContent>
        )}
      </Dialog>

      <AlertDialog open={toDelete != null} onOpenChange={(o) => !o && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Slet bygning</AlertDialogTitle>
            <AlertDialogDescription>Slet "{toDelete?.name}"? Lejemål og enheder slettes også.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annullér</AlertDialogCancel>
            <AlertDialogAction onClick={() => toDelete && deleteMut.mutate(toDelete.id)} className="bg-red-600 hover:bg-red-700">Slet</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}

type BuildingForm = {
  name: string;
  type: BuildingType;
  description: string;
  bbr_number: string;
  bbr_usage: string;
  rebuild_year: string;
  roof_material: string;
  wall_material: string;
  build_year: string;
  area_m2_gross: string;
  area_m2_net: string;
  floors: string;
  parcel_id: string | null;
  condition: BuildingCondition | null;
  last_inspection: string;
  lease_status: BuildingLeaseStatus;
  lease_status_note: string;
  estimated_monthly_rent: string;
  has_electricity: boolean;
  has_water: boolean;
  has_heating: boolean;
  heating_type: HeatingType | null;
  has_sewage: boolean;
  has_internet: boolean;
  internal_notes: string;
  height_m: string;
  roof_type: RoofType | null;
  roof_color: string;
  wall_color: string;
  map_angle: string;
};

const emptyBuilding: BuildingForm = {
  name: "", type: "lade", description: "", bbr_number: "",
  bbr_usage: "", rebuild_year: "", roof_material: "", wall_material: "",
  build_year: "", area_m2_gross: "", area_m2_net: "", floors: "1",
  parcel_id: null,
  condition: null, last_inspection: "",
  lease_status: "ledig", lease_status_note: "", estimated_monthly_rent: "",
  has_electricity: false, has_water: false, has_heating: false, heating_type: null,
  has_sewage: false, has_internet: false,
  internal_notes: "",
  height_m: "", roof_type: "saddeltag", roof_color: "", wall_color: "", map_angle: "0",
};

function toForm(b: Building): BuildingForm {
  return {
    name: b.name,
    type: b.type,
    description: b.description ?? "",
    bbr_number: b.bbr_number ?? "",
    bbr_usage: b.bbr_usage ?? "",
    rebuild_year: b.rebuild_year != null ? String(b.rebuild_year) : "",
    roof_material: b.roof_material ?? "",
    wall_material: b.wall_material ?? "",
    build_year: b.build_year != null ? String(b.build_year) : "",
    area_m2_gross: b.area_m2_gross != null ? String(b.area_m2_gross) : "",
    area_m2_net: b.area_m2_net != null ? String(b.area_m2_net) : "",
    floors: b.floors != null ? String(b.floors) : "1",
    parcel_id: b.parcel_id,
    condition: b.condition,
    last_inspection: b.last_inspection ?? "",
    lease_status: b.lease_status ?? "ledig",
    lease_status_note: b.lease_status_note ?? "",
    estimated_monthly_rent: b.estimated_monthly_rent != null ? String(b.estimated_monthly_rent) : "",
    has_electricity: !!b.has_electricity,
    has_water: !!b.has_water,
    has_heating: !!b.has_heating,
    heating_type: b.heating_type,
    has_sewage: !!b.has_sewage,
    has_internet: !!b.has_internet,
    internal_notes: b.internal_notes ?? "",
    height_m: b.height_m != null ? String(b.height_m) : "",
    roof_type: b.roof_type ?? "saddeltag",
    roof_color: b.roof_color ?? "",
    wall_color: b.wall_color ?? "",
    map_angle: b.map_angle != null ? String(b.map_angle) : "0",
  };
}

export type BuildingSubmit = {
  name: string; type: BuildingType; description: string | null;
  bbr_number: string | null;
  bbr_usage: string | null; rebuild_year: number | null;
  roof_material: string | null; wall_material: string | null;
  build_year: number | null; area_m2_gross: number | null; area_m2_net: number | null;
  floors: number | null; parcel_id: string | null;
  condition: BuildingCondition | null; last_inspection: string | null;
  lease_status: BuildingLeaseStatus; lease_status_note: string | null;
  estimated_monthly_rent: number | null;
  has_electricity: boolean; has_water: boolean; has_heating: boolean;
  heating_type: HeatingType | null;
  has_sewage: boolean; has_internet: boolean;
  internal_notes: string | null;
  height_m: number | null;
  roof_type: RoofType | null;
  roof_color: string | null;
  wall_color: string | null;
  map_angle: number | null;
};




function ToggleRow({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-center justify-between rounded-md border border-border px-3 py-2">
      <span className="text-sm">{label}</span>
      <Switch checked={checked} onCheckedChange={onChange} />
    </div>
  );
}

function BuildingDialog({
  open, editing, onOpenChange, onSubmit,
}: {
  open: boolean;
  editing: Building | null;
  onOpenChange: (o: boolean) => void;
  onSubmit: (v: BuildingSubmit) => Promise<void>;
}) {
  const [v, setV] = useState<BuildingForm>(emptyBuilding);
  const [saving, setSaving] = useState(false);
  const key = `${open}-${editing?.id ?? "new"}`;
  const [lastKey, setLastKey] = useState("");
  if (open && lastKey !== key) {
    setLastKey(key);
    setV(editing ? toForm(editing) : emptyBuilding);
  }
  const showLeaseNote = v.lease_status === "intern_brug";
  const numOrNull = (s: string) => (s.trim() === "" ? null : Number(s));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle>{editing ? "Rediger bygning" : "Ny bygning"}</DialogTitle></DialogHeader>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!v.name.trim()) return;
            setSaving(true);
            try {
              await onSubmit({
                name: v.name.trim(),
                type: v.type,
                description: v.description.trim() || null,
                bbr_number: v.bbr_number.trim() || null,
                bbr_usage: v.bbr_usage.trim() || null,
                rebuild_year: numOrNull(v.rebuild_year),
                roof_material: v.roof_material.trim() || null,
                wall_material: v.wall_material.trim() || null,
                build_year: numOrNull(v.build_year),
                area_m2_gross: numOrNull(v.area_m2_gross),
                area_m2_net: numOrNull(v.area_m2_net),
                floors: numOrNull(v.floors),
                parcel_id: v.parcel_id,
                condition: v.condition,
                last_inspection: v.last_inspection || null,
                lease_status: v.lease_status,
                lease_status_note: showLeaseNote ? (v.lease_status_note.trim() || null) : null,
                estimated_monthly_rent: numOrNull(v.estimated_monthly_rent),
                has_electricity: v.has_electricity,
                has_water: v.has_water,
                has_heating: v.has_heating,
                heating_type: v.has_heating ? v.heating_type : null,
                has_sewage: v.has_sewage,
                has_internet: v.has_internet,
                internal_notes: v.internal_notes.trim() || null,
                height_m: numOrNull(v.height_m),
                roof_type: v.roof_type,
                roof_color: v.roof_color.trim() || null,
                wall_color: v.wall_color.trim() || null,
                map_angle: numOrNull(v.map_angle),
              });
            } finally { setSaving(false); }
          }}
          className="space-y-5"
        >
          <section className="space-y-3">
            <h3 className="text-xs uppercase tracking-wider text-muted-foreground font-medium">Generelt</h3>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="bn">Navn *</Label>
                <Input id="bn" required maxLength={200} value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label>Type</Label>
                <Select value={v.type} onValueChange={(x) => setV({ ...v, type: x as BuildingType })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {BUILDING_TYPES.map((t) => <SelectItem key={t} value={t}>{BUILDING_TYPE_LABEL[t]}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="bbr">BBR-nr.</Label>
                <Input id="bbr" maxLength={60} placeholder="Nummeret fra BBR-meddelelsen" value={v.bbr_number} onChange={(e) => setV({ ...v, bbr_number: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="bbru">Anvendelse ifølge BBR</Label>
                <Input id="bbru" maxLength={200} value={v.bbr_usage} onChange={(e) => setV({ ...v, bbr_usage: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="by">Byggeår</Label>
                <Input id="by" type="number" min={1500} max={2100} value={v.build_year} onChange={(e) => setV({ ...v, build_year: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ry">Ombygget år</Label>
                <Input id="ry" type="number" min={1500} max={2100} value={v.rebuild_year} onChange={(e) => setV({ ...v, rebuild_year: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="rm">Tagmateriale</Label>
                <Input id="rm" maxLength={120} placeholder="F.eks. Fibercement, herunder asbest" value={v.roof_material} onChange={(e) => setV({ ...v, roof_material: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="wm">Ydervæg</Label>
                <Input id="wm" maxLength={120} placeholder="F.eks. Mursten" value={v.wall_material} onChange={(e) => setV({ ...v, wall_material: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="fl">Etager</Label>
                <Input id="fl" type="number" min={0} max={50} value={v.floors} onChange={(e) => setV({ ...v, floors: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ag">Areal brutto (m²)</Label>
                <Input id="ag" type="number" min={0} value={v.area_m2_gross} onChange={(e) => setV({ ...v, area_m2_gross: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="an">Areal netto (m²)</Label>
                <Input id="an" type="number" min={0} value={v.area_m2_net} onChange={(e) => setV({ ...v, area_m2_net: e.target.value })} />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="bd">Beskrivelse</Label>
              <Textarea id="bd" rows={2} maxLength={2000} value={v.description} onChange={(e) => setV({ ...v, description: e.target.value })} />
            </div>
          </section>

          <section className="space-y-3">
            <h3 className="text-xs uppercase tracking-wider text-muted-foreground font-medium">Stand</h3>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Bygningsstand</Label>
                <Select
                  value={v.condition ?? NONE}
                  onValueChange={(x) => setV({ ...v, condition: x === NONE ? null : (x as BuildingCondition) })}
                >
                  <SelectTrigger><SelectValue placeholder="Vælg…" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NONE}>— Ikke angivet —</SelectItem>
                    {BUILDING_CONDITIONS.map((c) => <SelectItem key={c} value={c}>{CONDITION_LABEL[c]}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="li">Seneste bygningssyn</Label>
                <Input id="li" type="date" value={v.last_inspection} onChange={(e) => setV({ ...v, last_inspection: e.target.value })} />
              </div>
            </div>
          </section>

          <section className="space-y-3">
            <h3 className="text-xs uppercase tracking-wider text-muted-foreground font-medium">Udlejning</h3>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Udlejningsstatus</Label>
                <Select value={v.lease_status} onValueChange={(x) => setV({ ...v, lease_status: x as BuildingLeaseStatus })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {BUILDING_LEASE_STATUSES.map((s) => <SelectItem key={s} value={s}>{LEASE_STATUS_LABEL[s]}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="emr">Estimeret månedlig markedsleje (kr)</Label>
                <Input id="emr" type="number" min={0} value={v.estimated_monthly_rent}
                  onChange={(e) => setV({ ...v, estimated_monthly_rent: e.target.value })} />
              </div>
            </div>
            {showLeaseNote && (
              <div className="space-y-1.5">
                <Label htmlFor="lsn">Årsag / note</Label>
                <Input id="lsn" maxLength={2000} value={v.lease_status_note}
                  onChange={(e) => setV({ ...v, lease_status_note: e.target.value })} />
              </div>
            )}
          </section>

          <section className="space-y-3">
            <h3 className="text-xs uppercase tracking-wider text-muted-foreground font-medium">Forsyning</h3>
            <div className="grid grid-cols-2 gap-3">
              <ToggleRow label="El" checked={v.has_electricity} onChange={(x) => setV({ ...v, has_electricity: x })} />
              <ToggleRow label="Vand" checked={v.has_water} onChange={(x) => setV({ ...v, has_water: x })} />
              <ToggleRow label="Varme" checked={v.has_heating} onChange={(x) => setV({ ...v, has_heating: x })} />
              <ToggleRow label="Kloak / spildevand" checked={v.has_sewage} onChange={(x) => setV({ ...v, has_sewage: x })} />
              <ToggleRow label="Internet" checked={v.has_internet} onChange={(x) => setV({ ...v, has_internet: x })} />
            </div>
            {v.has_heating && (
              <div className="space-y-1.5">
                <Label>Varmetype</Label>
                <Select
                  value={v.heating_type ?? NONE}
                  onValueChange={(x) => setV({ ...v, heating_type: x === NONE ? null : (x as HeatingType) })}
                >
                  <SelectTrigger><SelectValue placeholder="Vælg…" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NONE}>— Ikke angivet —</SelectItem>
                    {HEATING_TYPES.map((h) => <SelectItem key={h} value={h}>{HEATING_LABEL[h]}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            )}
          </section>

          <section className="space-y-3">
            <h3 className="text-xs uppercase tracking-wider text-muted-foreground font-medium">Bygningsplan (visuelt)</h3>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Tagtype</Label>
                <Select
                  value={v.roof_type ?? "saddeltag"}
                  onValueChange={(x) => setV({ ...v, roof_type: x as RoofType })}
                >
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {ROOF_TYPES.map((r) => <SelectItem key={r} value={r}>{ROOF_LABEL[r]}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="hm">Højde (m)</Label>
                <Input id="hm" type="number" min={0} max={200} step={0.1} value={v.height_m}
                  onChange={(e) => setV({ ...v, height_m: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="wc">Vægfarve</Label>
                <div className="flex items-center gap-2">
                  <input
                    id="wc"
                    type="color"
                    value={v.wall_color || BUILDING_TYPE_COLOR[v.type] || "#8A9A8C"}
                    onChange={(e) => setV({ ...v, wall_color: e.target.value })}
                    className="w-10 h-10 p-0 border rounded cursor-pointer"
                  />
                  <Input
                    value={v.wall_color}
                    placeholder="Standard"
                    onChange={(e) => setV({ ...v, wall_color: e.target.value })}
                    className="flex-1"
                  />
                  {v.wall_color && (
                    <Button type="button" variant="ghost" size="sm" onClick={() => setV({ ...v, wall_color: "" })}>
                      <X className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="rc">Tagfarve</Label>
                <div className="flex items-center gap-2">
                  <input
                    id="rc"
                    type="color"
                    value={v.roof_color || v.wall_color || BUILDING_TYPE_COLOR[v.type] || "#8A9A8C"}
                    onChange={(e) => setV({ ...v, roof_color: e.target.value })}
                    className="w-10 h-10 p-0 border rounded cursor-pointer"
                  />
                  <Input
                    value={v.roof_color}
                    placeholder="Samme som væg"
                    onChange={(e) => setV({ ...v, roof_color: e.target.value })}
                    className="flex-1"
                  />
                  {v.roof_color && (
                    <Button type="button" variant="ghost" size="sm" onClick={() => setV({ ...v, roof_color: "" })}>
                      <X className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ma">Vinkel på plan (°)</Label>
                <Input id="ma" type="number" min={-180} max={180} step={1} value={v.map_angle}
                  onChange={(e) => setV({ ...v, map_angle: e.target.value })} />
              </div>
            </div>
          </section>

          <section className="space-y-3">
            <h3 className="text-xs uppercase tracking-wider text-muted-foreground font-medium">Interne noter</h3>
            <Textarea rows={3} maxLength={5000} placeholder="Ikke synlig for lejere"
              value={v.internal_notes} onChange={(e) => setV({ ...v, internal_notes: e.target.value })} />
          </section>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Annullér</Button>
            <Button type="submit" disabled={saving}>{saving ? "Gemmer…" : "Gem"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/* ---------- Units ---------- */

type UnitForm = {
  name: string;
  description: string;
  area_m2: string;
  lease_status: UnitLeaseStatus;
  lease_status_note: string;
  estimated_monthly_rent: string;
  inherit_utilities: boolean;
  has_electricity: boolean;
  has_water: boolean;
  has_heating: boolean;
  heating_type: string;
  has_sewage: boolean;
  has_internet: boolean;
  notes: string;
};

const emptyUnit: UnitForm = {
  name: "", description: "", area_m2: "", lease_status: "ledig",
  lease_status_note: "", estimated_monthly_rent: "",
  inherit_utilities: true,
  has_electricity: false, has_water: false, has_heating: false, heating_type: "",
  has_sewage: false, has_internet: false, notes: "",
};

function UnitDialog({
  open, editing, building, onOpenChange, onSaved,
}: {
  open: boolean;
  editing: BuildingUnit | null;
  building: Building | null;
  onOpenChange: (o: boolean) => void;
  onSaved: () => void;
}) {
  const create = useServerFn(createBuildingUnit);
  const update = useServerFn(updateBuildingUnit);
  const remove = useServerFn(deleteBuildingUnit);
  const [v, setV] = useState<UnitForm>(emptyUnit);
  const [saving, setSaving] = useState(false);
  const key = `${open}-${editing?.id ?? "new"}-${building?.id ?? "-"}`;
  const [lastKey, setLastKey] = useState("");
  if (open && lastKey !== key) {
    setLastKey(key);
    setV(editing ? {
      name: editing.name,
      description: editing.description ?? "",
      area_m2: editing.area_m2 != null ? String(editing.area_m2) : "",
      lease_status: editing.lease_status,
      lease_status_note: editing.lease_status_note ?? "",
      estimated_monthly_rent: editing.estimated_monthly_rent != null ? String(editing.estimated_monthly_rent) : "",
      inherit_utilities: editing.has_electricity == null && editing.has_water == null && editing.has_heating == null && editing.has_sewage == null && editing.has_internet == null,
      has_electricity: !!editing.has_electricity,
      has_water: !!editing.has_water,
      has_heating: !!editing.has_heating,
      heating_type: editing.heating_type ?? "",
      has_sewage: !!editing.has_sewage,
      has_internet: !!editing.has_internet,
      notes: editing.notes ?? "",
    } : emptyUnit);
  }

  const showLeaseNote = v.lease_status === "intern_brug";
  const buildingId = editing?.building_id ?? building?.id ?? null;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!v.name.trim() || !buildingId) return;
    setSaving(true);
    try {
      const payload = {
        building_id: buildingId,
        name: v.name.trim(),
        description: v.description.trim() || null,
        area_m2: v.area_m2 ? Number(v.area_m2) : null,
        lease_status: v.lease_status,
        lease_status_note: showLeaseNote ? (v.lease_status_note.trim() || null) : null,
        estimated_monthly_rent: v.estimated_monthly_rent ? Number(v.estimated_monthly_rent) : null,
        has_electricity: v.inherit_utilities ? null : v.has_electricity,
        has_water: v.inherit_utilities ? null : v.has_water,
        has_heating: v.inherit_utilities ? null : v.has_heating,
        heating_type: v.inherit_utilities || !v.has_heating ? null : (v.heating_type || null),
        has_sewage: v.inherit_utilities ? null : v.has_sewage,
        has_internet: v.inherit_utilities ? null : v.has_internet,
        notes: v.notes.trim() || null,
      };
      if (editing) {
        await update({ data: { id: editing.id, ...payload } });
        toast.success("Enhed opdateret");
      } else {
        await create({ data: payload });
        toast.success("Enhed oprettet");
      }
      onSaved();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!editing) return;
    try {
      await remove({ data: { id: editing.id } });
      toast.success("Enhed slettet");
      onSaved();
    } catch (e) {
      toast.error((e as Error).message);
    }
  }

  const title = editing
    ? `Rediger enhed — ${editing.name}`
    : building ? `Ny enhed på ${building.name}` : "Ny enhed";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle>{title}</DialogTitle></DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <section className="space-y-3">
            <h3 className="text-xs uppercase tracking-wider text-muted-foreground font-medium">Generelt</h3>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="un">Navn *</Label>
                <Input id="un" required maxLength={200} value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ua">Areal (m²)</Label>
                <Input id="ua" type="number" min={0} value={v.area_m2} onChange={(e) => setV({ ...v, area_m2: e.target.value })} />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ud">Beskrivelse</Label>
              <Textarea id="ud" rows={2} maxLength={2000} value={v.description} onChange={(e) => setV({ ...v, description: e.target.value })} />
            </div>
          </section>

          <section className="space-y-3">
            <h3 className="text-xs uppercase tracking-wider text-muted-foreground font-medium">Udlejning</h3>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Status</Label>
                <Select value={v.lease_status} onValueChange={(x) => setV({ ...v, lease_status: x as UnitLeaseStatus })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {UNIT_LEASE_STATUSES.map((s) => <SelectItem key={s} value={s}>{UNIT_LEASE_STATUS_LABEL[s]}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="uemr">Est. mdl. leje (kr)</Label>
                <Input id="uemr" type="number" min={0} value={v.estimated_monthly_rent}
                  onChange={(e) => setV({ ...v, estimated_monthly_rent: e.target.value })} />
              </div>
            </div>
            {showLeaseNote && (
              <div className="space-y-1.5">
                <Label htmlFor="ulsn">Årsag / note</Label>
                <Input id="ulsn" maxLength={2000} value={v.lease_status_note}
                  onChange={(e) => setV({ ...v, lease_status_note: e.target.value })} />
              </div>
            )}
          </section>

          <section className="space-y-3">
            <h3 className="text-xs uppercase tracking-wider text-muted-foreground font-medium">Forsyning</h3>
            <ToggleRow label="Arv fra bygning" checked={v.inherit_utilities} onChange={(x) => setV({ ...v, inherit_utilities: x })} />
            {!v.inherit_utilities && (
              <div className="grid grid-cols-2 gap-3">
                <ToggleRow label="El" checked={v.has_electricity} onChange={(x) => setV({ ...v, has_electricity: x })} />
                <ToggleRow label="Vand" checked={v.has_water} onChange={(x) => setV({ ...v, has_water: x })} />
                <ToggleRow label="Varme" checked={v.has_heating} onChange={(x) => setV({ ...v, has_heating: x })} />
                <ToggleRow label="Kloak" checked={v.has_sewage} onChange={(x) => setV({ ...v, has_sewage: x })} />
                <ToggleRow label="Internet" checked={v.has_internet} onChange={(x) => setV({ ...v, has_internet: x })} />
              </div>
            )}
          </section>

          <section className="space-y-1.5">
            <Label htmlFor="unotes">Noter</Label>
            <Textarea id="unotes" rows={3} maxLength={4000} value={v.notes} onChange={(e) => setV({ ...v, notes: e.target.value })} />
          </section>

          <DialogFooter>
            {editing && (
              <Button type="button" variant="outline" className="mr-auto text-red-600" onClick={handleDelete}>
                <Trash2 className="h-4 w-4 mr-1" /> Slet enhed
              </Button>
            )}
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Annullér</Button>
            <Button type="submit" disabled={saving}>{saving ? "Gemmer…" : "Gem"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

