import { useEffect, useMemo, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import "@geoman-io/leaflet-geoman-free";
import "@geoman-io/leaflet-geoman-free/dist/leaflet-geoman.css";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import type { Feature } from "geojson";
import { Check, Maximize, Minimize, Pencil, Plus, RotateCcw, Trash2, Undo2, X } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { createOrtofotoLayer } from "@/components/map/ortofoto-layer";
import { createField, saveFieldGeometry } from "@/lib/fields-geometry.functions";
import { formatDKK, formatDate } from "@/lib/format";
import { geometryAreaHa } from "@/lib/geo-area";
import {
  asShape,
  buildMapModel,
  matrikelOutline,
  simplifyShape,
  type MapField,
  type MapMatrikel,
  type MapModel,
  type MatrikelResponse,
  type Shape,
  type UseType,
} from "@/lib/map-fields";
import { requestMatrikel } from "@/lib/matrikel-request";
import { useMapFullscreen } from "@/hooks/use-map-fullscreen";

// Bright colours so outlines stay readable on top of aerial photos.
const USE_TYPE_COLORS: Record<UseType, string> = {
  omdrift: "#FFD166",
  skov: "#4ADE80",
  gaard: "#60A5FA",
};
const UNSET_COLOR = "#E5E7EB";
const USE_TYPE_LABELS: Record<UseType, string> = {
  omdrift: "Omdriftsjord",
  skov: "Skov / natur",
  gaard: "Gårdsareal",
};
const NO_TYPE = "ingen";
const EDIT_STYLE: L.PathOptions = {
  color: "#ffffff",
  weight: 3,
  fillColor: "#FFD166",
  fillOpacity: 0.3,
};
const SNAP = { snappable: true, snapDistance: 18, allowSelfIntersection: false };

type BaseMap = "luftfoto" | "satellit" | "kort";
const BASE_LABELS: Record<BaseMap, string> = {
  luftfoto: "Luftfoto",
  satellit: "Satellit",
  kort: "Kort",
};

type Session = {
  fieldId: string | null;
  name: string;
  useType: UseType | null;
  parcelId: string | null;
  hadDrawing: boolean;
  stage: "draw" | "edit";
  points: number;
  areaHa: number | null;
  canUndo: boolean;
};
type SessionTarget = Pick<Session, "fieldId" | "name" | "useType" | "parcelId">;

const ha = (value: number | null | undefined) =>
  value == null
    ? "—"
    : `${value.toLocaleString("da-DK", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ha`;
const colorOf = (useType: UseType | null) => (useType ? USE_TYPE_COLORS[useType] : UNSET_COLOR);
const toFeature = (geometry: Shape): Feature<Shape> => ({
  type: "Feature",
  geometry,
  properties: {},
});
const boundsOf = (geometry: Shape) => L.geoJSON(toFeature(geometry)).getBounds();

type DrawInternals = {
  Polygon?: { _layer?: L.Polyline; _removeLastVertex?: () => void; _finishShape?: () => void };
};

export function MatrikelMap({ drawFieldId }: { drawFieldId?: string | undefined }) {
  const { fullscreen, buttonRef, toggle } = useMapFullscreen();
  const qc = useQueryClient();
  const saveGeometryFn = useServerFn(saveFieldGeometry);
  const createFieldFn = useServerFn(createField);

  const {
    data: model,
    isLoading,
    error,
  } = useQuery({
    queryKey: ["matrikel-data", "map"],
    queryFn: async (): Promise<MapModel> =>
      buildMapModel((await requestMatrikel()) as MatrikelResponse),
    staleTime: 60_000,
  });

  const mapEl = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const baseLayers = useRef<Record<BaseMap, L.TileLayer> | null>(null);
  const overlay = useRef<L.LayerGroup | null>(null);
  const editLayer = useRef<L.Polygon | null>(null);
  const history = useRef<Shape[]>([]);
  const stage = useRef<"draw" | "edit" | null>(null);
  const pendingStart = useRef<Shape | "draw" | null>(null);
  const fitted = useRef(false);
  const triggeredDraw = useRef<string | null>(null);
  const handlers = useRef({ onCreate: (_layer: L.Layer) => {}, onDrawProgress: () => {} });

  const [base, setBase] = useState<BaseMap>("luftfoto");
  const [viewMode, setViewMode] = useState<"fields" | "parcels">("fields");
  const [showMatrikler, setShowMatrikler] = useState(true);
  const [selectedFieldId, setSelectedFieldId] = useState<string | null>(null);
  const [selectedMatrikelKey, setSelectedMatrikelKey] = useState<string | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [newField, setNewField] = useState<{
    name: string;
    useType: string;
    parcelId: string | null;
  } | null>(null);

  const fields = model?.fields ?? [];
  const drawnFields = useMemo(() => fields.filter((f) => f.geometry), [fields]);
  const missingFields = useMemo(() => fields.filter((f) => !f.geometry), [fields]);
  const selectedField = fields.find((f) => f.id === selectedFieldId) ?? null;
  const selectedMatrikel = model?.matrikler.find((m) => m.key === selectedMatrikelKey) ?? null;
  const sessionKey = session ? (session.fieldId ?? "new") : null;
  const sessionOutline =
    session?.fieldId && model ? matrikelOutline(session.fieldId, model.matrikler) : null;

  // ---- Drawing -----------------------------------------------------------

  const removeEditLayer = () => {
    const layer = editLayer.current;
    if (!layer) return;
    layer.pm.disable();
    mapRef.current?.removeLayer(layer);
    editLayer.current = null;
  };

  const refreshDrawProgress = () => {
    const map = mapRef.current;
    if (!map || stage.current !== "draw") return;
    const working = (map.pm.Draw as unknown as DrawInternals).Polygon?._layer;
    const points = (working?.getLatLngs() as L.LatLng[] | undefined) ?? [];
    const first = points[0];
    const areaHa =
      points.length >= 3 && first
        ? geometryAreaHa({
            type: "Polygon",
            coordinates: [[...points, first].map((p) => [p.lng, p.lat])],
          })
        : null;
    setSession((s) => s && { ...s, points: points.length, areaHa, canUndo: points.length > 0 });
  };

  const startDraw = () => {
    const map = mapRef.current;
    if (!map) return;
    stage.current = "draw";
    map.pm.enableDraw("Polygon", {
      ...SNAP,
      continueDrawing: false,
      tooltips: false,
      templineStyle: { color: "#ffffff", weight: 3 },
      hintlineStyle: { color: "#ffffff", weight: 2, dashArray: "6 6" },
      pathOptions: EDIT_STYLE,
    });
    setSession((s) => s && { ...s, stage: "draw", points: 0, areaHa: null, canUndo: false });
  };

  const loadShape = (shape: Shape, remember: boolean) => {
    const map = mapRef.current;
    if (!map) return;
    removeEditLayer();
    const layer = L.geoJSON(toFeature(shape), { style: () => EDIT_STYLE }).getLayers()[0] as
      | L.Polygon
      | undefined;
    if (!layer) return;
    layer.addTo(map);
    layer.pm.enable(SNAP);
    const read = () => asShape(layer.toGeoJSON().geometry);
    layer.on("pm:edit", () => {
      const current = read();
      if (!current) return;
      history.current.push(current);
      setSession((s) => s && { ...s, areaHa: geometryAreaHa(current), canUndo: true });
    });
    layer.on("pm:markerdrag", () => {
      const current = read();
      if (current) setSession((s) => s && { ...s, areaHa: geometryAreaHa(current) });
    });
    editLayer.current = layer;
    stage.current = "edit";
    if (remember) history.current.push(shape);
    setSession(
      (s) =>
        s && {
          ...s,
          stage: "edit",
          points: 0,
          areaHa: geometryAreaHa(shape),
          canUndo: history.current.length > 1,
        },
    );
  };

  const endSession = () => {
    mapRef.current?.pm.disableDraw();
    removeEditLayer();
    history.current = [];
    stage.current = null;
    pendingStart.current = null;
    setSession(null);
  };

  const beginSession = (target: SessionTarget, initial: Shape | null) => {
    const map = mapRef.current;
    if (!map) return;
    endSession();
    setSelectedFieldId(null);
    setSelectedMatrikelKey(null);
    setNewField(null);
    pendingStart.current = initial ?? "draw";
    setSession({
      ...target,
      hadDrawing: !!initial,
      stage: initial ? "edit" : "draw",
      points: 0,
      areaHa: initial ? geometryAreaHa(initial) : null,
      canUndo: false,
    });
    const around =
      initial ??
      (target.fieldId && model ? matrikelOutline(target.fieldId, model.matrikler) : null) ??
      model?.matrikler.find((m) => m.parcelId && m.parcelId === target.parcelId)?.geometry ??
      null;
    if (around) map.fitBounds(boundsOf(around), { padding: [60, 60], maxZoom: 18 });
  };

  const drawField = (field: MapField) =>
    beginSession(
      { fieldId: field.id, name: field.name, useType: field.use_type, parcelId: null },
      field.geometry,
    );

  const undo = () => {
    const map = mapRef.current;
    if (!map) return;
    if (stage.current === "draw") {
      const draw = (map.pm.Draw as unknown as DrawInternals).Polygon;
      const placed = (draw?._layer?.getLatLngs() as L.LatLng[] | undefined)?.length ?? 0;
      if (placed <= 1) {
        // Removing the only point would switch the tool off; start a clean figure instead.
        map.pm.disableDraw();
        startDraw();
        return;
      }
      draw?._removeLastVertex?.();
      refreshDrawProgress();
      return;
    }
    if (history.current.length < 2) return;
    history.current.pop();
    const previous = history.current[history.current.length - 1];
    if (previous) loadShape(previous, false);
  };

  const finishShape = () => {
    const map = mapRef.current;
    if (map) (map.pm.Draw as unknown as DrawInternals).Polygon?._finishShape?.();
  };

  const redraw = () => {
    removeEditLayer();
    history.current = [];
    startDraw();
  };

  const startFromOutline = () => {
    if (!sessionOutline) return;
    mapRef.current?.pm.disableDraw();
    history.current = [];
    loadShape(simplifyShape(sessionOutline), true);
  };

  const refresh = async () => {
    await Promise.all([
      qc.invalidateQueries({ queryKey: ["matrikel-data"] }),
      qc.invalidateQueries({ queryKey: ["forest-parcels"] }),
    ]);
  };

  const save = async () => {
    const layer = editLayer.current;
    const shape = layer ? asShape(layer.toGeoJSON().geometry) : null;
    if (!session || !shape) return;
    setSaving(true);
    try {
      let fieldId = session.fieldId;
      if (fieldId) {
        await saveGeometryFn({ data: { fieldId, geometry: shape } });
      } else {
        const created = await createFieldFn({
          data: {
            name: session.name,
            use_type: session.useType,
            geometry: shape,
            parcelId: session.parcelId,
          },
        });
        fieldId = created.id;
      }
      await refresh();
      endSession();
      setViewMode("fields");
      setSelectedFieldId(fieldId);
      toast.success(`Tegningen af "${session.name}" er gemt`);
    } catch (e) {
      console.error(e);
      toast.error("Tegningen kunne ikke gemmes. Prøv igen.");
    } finally {
      setSaving(false);
    }
  };

  const removeDrawing = async () => {
    if (!session?.fieldId) return;
    if (!window.confirm(`Fjern tegningen af "${session.name}" fra kortet? Selve marken bevares.`))
      return;
    setSaving(true);
    try {
      await saveGeometryFn({ data: { fieldId: session.fieldId, geometry: null } });
      await refresh();
      endSession();
      toast.success(`Tegningen af "${session.name}" er fjernet`);
    } catch (e) {
      console.error(e);
      toast.error("Tegningen kunne ikke fjernes. Prøv igen.");
    } finally {
      setSaving(false);
    }
  };

  handlers.current = {
    onCreate: (layer) => {
      mapRef.current?.removeLayer(layer);
      const shape = asShape((layer as L.Polygon).toGeoJSON().geometry);
      if (!shape) return;
      history.current = [];
      loadShape(shape, true);
    },
    onDrawProgress: refreshDrawProgress,
  };

  // ---- Map setup ---------------------------------------------------------

  useEffect(() => {
    if (!mapEl.current || mapRef.current) return;
    const map = L.map(mapEl.current, { zoomControl: false, maxZoom: 21 }).setView(
      [56.7115, 8.92],
      15,
    );
    mapRef.current = map;
    // Bottom right, so the zoom buttons never sit under the drawing toolbar.
    L.control.zoom({ position: "bottomright" }).addTo(map);
    const matrikelPane = map.createPane("matrikler");
    matrikelPane.style.zIndex = "390";

    const luftfoto = createOrtofotoLayer({
      maxNativeZoom: 20,
      maxZoom: 21,
      attribution: "Indeholder data fra Klimadatastyrelsen, Ortofoto forår",
    });
    let loaded = 0;
    let failed = 0;
    luftfoto.on("tileload", () => (loaded += 1));
    luftfoto.on("tileerror", () => {
      failed += 1;
      if (loaded === 0 && failed === 3) {
        setBase("satellit");
        setNotice(
          "De danske luftfotos kunne ikke hentes lige nu – viser satellitbilleder i stedet.",
        );
      }
    });
    baseLayers.current = {
      luftfoto,
      satellit: L.tileLayer(
        "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
        {
          maxNativeZoom: 18,
          maxZoom: 21,
          attribution: "Tiles © Esri — Esri, Maxar, Earthstar Geographics",
        },
      ),
      kort: L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxNativeZoom: 19,
        maxZoom: 21,
        attribution: "© OpenStreetMap contributors",
      }),
    };
    overlay.current = L.layerGroup().addTo(map);
    L.control.scale({ imperial: false }).addTo(map);

    map.on("pm:create", (e) => handlers.current.onCreate(e.layer));
    map.on("pm:drawstart", (e) => {
      e.workingLayer.on("pm:vertexadded", () =>
        window.setTimeout(() => handlers.current.onDrawProgress(), 0),
      );
    });

    const resizeObserver = new ResizeObserver(() => map.invalidateSize({ pan: false }));
    resizeObserver.observe(mapEl.current);

    return () => {
      resizeObserver.disconnect();
      map.remove();
      mapRef.current = null;
      baseLayers.current = null;
      overlay.current = null;
      editLayer.current = null;
      fitted.current = false;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const layers = baseLayers.current;
    if (!map || !layers) return;
    for (const [key, layer] of Object.entries(layers) as [BaseMap, L.TileLayer][]) {
      if (key === base) layer.addTo(map);
      else if (map.hasLayer(layer)) map.removeLayer(layer);
    }
  }, [base]);

  // Rebuild the outlines whenever data, view or selection changes.
  useEffect(() => {
    const map = mapRef.current;
    const group = overlay.current;
    if (!map || !group) return;
    group.clearLayers();
    if (!model) return;
    const drawing = sessionKey !== null;
    const lineColor = base === "kort" ? "#1f2937" : "#ffffff";

    if (viewMode === "parcels" && !drawing) {
      for (const m of model.matrikler) {
        const color = colorOf(m.use_type);
        const selected = m.key === selectedMatrikelKey;
        const layer = L.geoJSON(toFeature(m.geometry), {
          style: () => ({
            color,
            fillColor: color,
            weight: selected ? 4 : 2.5,
            fillOpacity: selected ? 0.45 : 0.2,
          }),
        });
        layer.bindTooltip(m.matrikelnr, {
          permanent: true,
          direction: "center",
          className: "field-label",
        });
        layer.on("click", () => {
          setSelectedMatrikelKey(m.key);
          setSelectedFieldId(null);
        });
        group.addLayer(layer);
      }
    } else {
      if (drawing || showMatrikler) {
        for (const m of model.matrikler) {
          const layer = L.geoJSON(toFeature(m.geometry), {
            pane: "matrikler",
            interactive: false,
            style: () => ({
              color: lineColor,
              weight: 1.5,
              opacity: 0.9,
              dashArray: "6 5",
              fill: false,
            }),
          } as L.GeoJSONOptions);
          layer.bindTooltip(m.matrikelnr, {
            permanent: true,
            direction: "center",
            className: "matrikel-label",
          });
          group.addLayer(layer);
        }
      }
      for (const f of model.fields) {
        if (!f.geometry || f.id === sessionKey) continue;
        const color = colorOf(f.use_type);
        const selected = f.id === selectedFieldId;
        const layer = L.geoJSON(toFeature(f.geometry), {
          interactive: !drawing,
          style: () => ({
            color,
            fillColor: color,
            weight: selected ? 4 : 2.5,
            opacity: drawing ? 0.7 : 1,
            fillOpacity: drawing ? 0.08 : selected ? 0.45 : 0.2,
          }),
        } as L.GeoJSONOptions);
        layer.bindTooltip(f.name, {
          permanent: true,
          direction: "center",
          className: "field-label",
        });
        layer.on("click", () => {
          setSelectedFieldId(f.id);
          setSelectedMatrikelKey(null);
        });
        group.addLayer(layer);
      }
    }

    if (!fitted.current) {
      const all = L.featureGroup(group.getLayers());
      const bounds = all.getBounds();
      if (bounds.isValid()) {
        map.fitBounds(bounds, { padding: [30, 30] });
        fitted.current = true;
      }
    }

    // Start drawing only after the helper lines are on the map, so points can snap to them.
    const pending = pendingStart.current;
    if (pending !== null) {
      pendingStart.current = null;
      if (pending === "draw") startDraw();
      else loadShape(pending, true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [model, viewMode, showMatrikler, selectedFieldId, selectedMatrikelKey, sessionKey, base]);

  // "Tegn på kort" from the field list opens the map with ?drawField=…
  useEffect(() => {
    if (!drawFieldId || !model || triggeredDraw.current === drawFieldId) return;
    const field = model.fields.find((f) => f.id === drawFieldId);
    if (!field) return;
    triggeredDraw.current = drawFieldId;
    drawField(field);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [drawFieldId, model]);

  useEffect(() => {
    if (!sessionKey) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        undo();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionKey]);

  const focusField = (field: MapField) => {
    setViewMode("fields");
    setSelectedMatrikelKey(null);
    setSelectedFieldId(field.id);
    const around = field.geometry ?? (model ? matrikelOutline(field.id, model.matrikler) : null);
    if (around) mapRef.current?.fitBounds(boundsOf(around), { padding: [60, 60], maxZoom: 18 });
  };

  const submitNewField = () => {
    const name = newField?.name.trim();
    if (!newField || !name) return;
    beginSession(
      {
        fieldId: null,
        name,
        useType: newField.useType === NO_TYPE ? null : (newField.useType as UseType),
        parcelId: newField.parcelId,
      },
      null,
    );
  };

  const busy = !!session;

  return (
    <div
      data-testid="field-map-container"
      className={fullscreen
        ? "fixed inset-0 z-40 grid gap-4 overflow-y-auto bg-background p-3 lg:grid-cols-[minmax(0,1fr)_20rem]"
        : "grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]"}
    >
      <div className={fullscreen ? "flex min-h-0 min-w-0 flex-col" : "min-w-0"}>
        <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-2">
          <div className="flex gap-1" role="group" aria-label="Visning">
            <Button
              size="sm"
              variant={viewMode === "fields" ? "default" : "outline"}
              disabled={busy}
              onClick={() => {
                setViewMode("fields");
                setSelectedMatrikelKey(null);
              }}
            >
              Marker
            </Button>
            <Button
              size="sm"
              variant={viewMode === "parcels" ? "default" : "outline"}
              disabled={busy}
              onClick={() => {
                setViewMode("parcels");
                setSelectedFieldId(null);
              }}
            >
              Matrikler
            </Button>
          </div>
          <div className="flex gap-1" role="group" aria-label="Baggrund">
            {(Object.keys(BASE_LABELS) as BaseMap[]).map((key) => (
              <Button
                key={key}
                size="sm"
                variant={base === key ? "secondary" : "ghost"}
                aria-pressed={base === key}
                onClick={() => {
                  setBase(key);
                  setNotice(null);
                }}
              >
                {BASE_LABELS[key]}
              </Button>
            ))}
          </div>
          {viewMode === "fields" && (
            <label className="flex items-center gap-2 text-sm text-muted-foreground">
              <Switch
                checked={showMatrikler}
                onCheckedChange={setShowMatrikler}
                disabled={busy}
                aria-label="Vis matrikelskel"
              />
              Matrikelskel
            </label>
          )}
          <div className="flex-1" />
          <Button ref={buttonRef} size="sm" variant="outline" onClick={toggle} aria-pressed={fullscreen}>
            {fullscreen ? <Minimize className="size-4" /> : <Maximize className="size-4" />}
            {fullscreen ? "Luk fuldskærm" : "Fuldskærm"}
          </Button>
          <Button
            size="sm"
            disabled={busy || !model}
            onClick={() => setNewField({ name: "", useType: "omdrift", parcelId: null })}
          >
            <Plus className="size-4" />
            Ny mark
          </Button>
        </div>

        {newField && !session && (
          <form
            className="mb-3 flex flex-wrap items-center gap-2 rounded-lg border border-border bg-card p-3"
            onSubmit={(e) => {
              e.preventDefault();
              submitNewField();
            }}
          >
            <Input
              autoFocus
              aria-label="Navn på den nye mark"
              placeholder="Navn på den nye mark"
              className="h-9 w-56"
              maxLength={200}
              value={newField.name}
              onChange={(e) => setNewField({ ...newField, name: e.target.value })}
            />
            <Select
              value={newField.useType}
              onValueChange={(useType) => setNewField({ ...newField, useType })}
            >
              <SelectTrigger className="h-9 w-44" aria-label="Type">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(Object.keys(USE_TYPE_LABELS) as UseType[]).map((key) => (
                  <SelectItem key={key} value={key}>
                    {USE_TYPE_LABELS[key]}
                  </SelectItem>
                ))}
                <SelectItem value={NO_TYPE}>Ikke angivet</SelectItem>
              </SelectContent>
            </Select>
            <Button type="submit" size="sm" disabled={!newField.name.trim()}>
              <Pencil className="size-4" />
              Tegn på kortet
            </Button>
            <Button type="button" size="sm" variant="ghost" onClick={() => setNewField(null)}>
              Annullér
            </Button>
          </form>
        )}

        <div className={`relative isolate w-full overflow-hidden rounded-lg border border-border bg-muted ${fullscreen ? "min-h-[50dvh] flex-1 lg:min-h-0" : "h-[72vh] min-h-[420px]"}`}>
          <div ref={mapEl} className="absolute inset-0" data-testid="field-map" />

          {isLoading && (
            <div className="absolute inset-0 z-[500] flex items-center justify-center bg-background/60 text-sm text-muted-foreground">
              Henter marker og matrikler…
            </div>
          )}
          {(error || notice) && !session && (
            <div className="absolute left-3 top-3 z-[500] max-w-xs rounded-md border border-border bg-background px-3 py-2 text-xs shadow-sm">
              {error instanceof Error ? error.message : notice}
            </div>
          )}

          {session && (
            <div
              className="absolute left-1/2 top-3 z-[500] w-[min(46rem,calc(100%-1.5rem))] -translate-x-1/2 rounded-lg border border-border bg-background p-3 shadow-lg"
              role="region"
              aria-label="Tegneværktøj"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <div className="text-sm font-medium">
                  {session.hadDrawing ? "Retter" : "Tegner"} "{session.name}"
                </div>
                <div className="text-sm tabular-nums" data-testid="draw-area">
                  Areal: <span className="font-semibold">{ha(session.areaHa)}</span>
                </div>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                {session.stage === "draw"
                  ? "Klik rundt langs markens kant – punkterne klikker selv fast på matrikelskel og nabomarker. Klik på det første punkt for at lukke figuren."
                  : "Træk i et hjørne for at flytte det, træk i et midtpunkt for at tilføje et nyt hjørne, og højreklik på et hjørne for at fjerne det."}
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={!session.canUndo || saving}
                  onClick={undo}
                >
                  <Undo2 className="size-4" />
                  Fortryd
                </Button>
                {session.stage === "draw" && session.points >= 3 && (
                  <Button size="sm" variant="outline" onClick={finishShape}>
                    <Check className="size-4" />
                    Luk figuren
                  </Button>
                )}
                {session.stage === "draw" && sessionOutline && (
                  <Button size="sm" variant="outline" onClick={startFromOutline}>
                    Start fra matrikelskel
                  </Button>
                )}
                {session.stage === "edit" && (
                  <Button size="sm" variant="outline" disabled={saving} onClick={redraw}>
                    <RotateCcw className="size-4" />
                    Tegn forfra
                  </Button>
                )}
                {session.hadDrawing && session.fieldId && (
                  <Button size="sm" variant="ghost" disabled={saving} onClick={removeDrawing}>
                    <Trash2 className="size-4" />
                    Fjern tegning
                  </Button>
                )}
                <div className="flex-1" />
                <Button size="sm" variant="ghost" disabled={saving} onClick={endSession}>
                  Annullér
                </Button>
                <Button size="sm" disabled={session.stage !== "edit" || saving} onClick={save}>
                  {saving ? "Gemmer…" : "Gem"}
                </Button>
              </div>
            </div>
          )}

          {selectedField && !session && (
            <InfoCard
              title={selectedField.name}
              subtitle={
                selectedField.use_type
                  ? USE_TYPE_LABELS[selectedField.use_type]
                  : "Type ikke angivet"
              }
              color={colorOf(selectedField.use_type)}
              onClose={() => setSelectedFieldId(null)}
            >
              <div className="mt-3 grid grid-cols-2 gap-2">
                <MetricCard
                  label="Tegnet areal"
                  value={selectedField.geometry ? ha(selectedField.drawnHa) : "Ikke tegnet"}
                />
                <MetricCard
                  label="Matrikler"
                  value={selectedField.matrikler.length ? selectedField.matrikler.join(", ") : "—"}
                />
                <MetricCard label="Forpagtningsareal" value={ha(selectedField.lease_area_ha)} />
                <MetricCard label="Støtteberettiget" value={ha(selectedField.eligible_area_ha)} />
                <MetricCard
                  label="Pris pr. ha"
                  value={
                    selectedField.lease_price_per_ha != null
                      ? formatDKK(selectedField.lease_price_per_ha)
                      : "—"
                  }
                />
                <MetricCard label="Jordtype" value={selectedField.soil_type ?? "—"} />
                <MetricCard label="Forpagter" value={selectedField.leaseholder ?? "—"} />
                <MetricCard
                  label="Årlig leje (aftale)"
                  value={selectedField.annualFee != null ? formatDKK(selectedField.annualFee) : "—"}
                />
                <MetricCard
                  label="Aftale slut"
                  value={formatDate(selectedField.contractEnd) ?? "—"}
                />
                <MetricCard
                  label="Dræn / vanding"
                  value={`${selectedField.is_drained ? "Ja" : "Nej"} / ${selectedField.has_irrigation ? "Ja" : "Nej"}`}
                />
              </div>
              {selectedField.notes && (
                <p className="mt-3 whitespace-pre-wrap text-xs text-muted-foreground">
                  {selectedField.notes}
                </p>
              )}
              <div className="mt-3 flex justify-end border-t border-border pt-3">
                <Button size="sm" onClick={() => drawField(selectedField)}>
                  <Pencil className="size-4" />
                  {selectedField.geometry ? "Ret tegning" : "Tegn marken"}
                </Button>
              </div>
            </InfoCard>
          )}

          {selectedMatrikel && !session && (
            <MatrikelCard
              matrikel={selectedMatrikel}
              onClose={() => setSelectedMatrikelKey(null)}
              onNewField={() =>
                setNewField({ name: "", useType: "omdrift", parcelId: selectedMatrikel.parcelId })
              }
            />
          )}
        </div>
      </div>

      <aside className={`min-w-0 space-y-4 ${fullscreen ? "lg:overflow-y-auto" : ""}`} aria-label="Marker">
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
          {(Object.keys(USE_TYPE_LABELS) as UseType[]).map((key) => (
            <span key={key} className="flex items-center gap-1.5">
              <span
                className="inline-block size-3 rounded-sm border border-border"
                style={{ background: USE_TYPE_COLORS[key] }}
              />
              {USE_TYPE_LABELS[key]}
            </span>
          ))}
        </div>

        <section>
          <h2 className="mb-2 text-sm font-semibold">
            Mangler indtegning ({missingFields.length})
          </h2>
          {missingFields.length === 0 ? (
            <p className="text-sm text-muted-foreground">Alle marker er tegnet på kortet.</p>
          ) : (
            <ul className="divide-y divide-border rounded-lg border border-border bg-card">
              {missingFields.map((f) => (
                <li
                  key={f.id}
                  className={`grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 px-3 py-2 ${f.id === selectedFieldId ? "bg-muted" : ""}`}
                >
                  <button
                    type="button"
                    className="min-w-0 text-left"
                    disabled={busy}
                    onClick={() => focusField(f)}
                  >
                    <div className="truncate text-sm font-medium">{f.name}</div>
                    <div className="truncate text-xs text-muted-foreground">
                      {f.matrikler.length ? `Matr. ${f.matrikler.join(", ")}` : "Ingen matrikel"}
                    </div>
                  </button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="shrink-0"
                    disabled={busy}
                    aria-label={`Tegn ${f.name}`}
                    onClick={() => drawField(f)}
                  >
                    <Pencil className="size-4" />
                    Tegn
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section>
          <h2 className="mb-2 text-sm font-semibold">Tegnet på kortet ({drawnFields.length})</h2>
          {drawnFields.length === 0 ? (
            <p className="text-sm text-muted-foreground">Ingen marker er tegnet endnu.</p>
          ) : (
            <ul className="divide-y divide-border rounded-lg border border-border bg-card">
              {drawnFields.map((f) => (
                <li key={f.id} className={f.id === selectedFieldId ? "bg-muted" : ""}>
                  <button
                    type="button"
                    className="grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 px-3 py-2 text-left"
                    disabled={busy}
                    onClick={() => focusField(f)}
                  >
                    <span
                      className="inline-block size-3 rounded-sm border border-border"
                      style={{ background: colorOf(f.use_type) }}
                    />
                    <span className="truncate text-sm font-medium">{f.name}</span>
                    <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                      {ha(f.drawnHa)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </aside>
    </div>
  );
}

function InfoCard({
  title,
  subtitle,
  color,
  onClose,
  children,
}: {
  title: string;
  subtitle: string;
  color: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="absolute bottom-3 left-3 right-3 z-[450] max-h-[60%] overflow-y-auto rounded-lg border border-border bg-background p-4 shadow-lg md:right-auto md:w-96">
      <div className="flex items-start gap-3">
        <span
          className="mt-1 inline-block size-4 shrink-0 rounded-sm border border-border"
          style={{ background: color }}
        />
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-medium">{title}</div>
          <div className="text-xs text-muted-foreground">{subtitle}</div>
        </div>
        <Button size="icon" variant="ghost" className="size-7" aria-label="Luk" onClick={onClose}>
          <X className="size-4" />
        </Button>
      </div>
      {children}
    </div>
  );
}

function MatrikelCard({
  matrikel,
  onClose,
  onNewField,
}: {
  matrikel: MapMatrikel;
  onClose: () => void;
  onNewField: () => void;
}) {
  return (
    <InfoCard
      title={`Matr. ${matrikel.matrikelnr} · ${matrikel.ejerlavsnavn ?? "Harre By, Harre"}`}
      subtitle={matrikel.use_type ? USE_TYPE_LABELS[matrikel.use_type] : "Type ikke angivet"}
      color={colorOf(matrikel.use_type)}
      onClose={onClose}
    >
      <div className="mt-3 grid grid-cols-2 gap-2">
        <MetricCard label="Areal (registreret)" value={ha(matrikel.registreretHa)} />
        <MetricCard label="Areal (netto)" value={ha(matrikel.netHa)} />
        <MetricCard
          label="Marker"
          value={matrikel.fieldNames.length ? matrikel.fieldNames.join(", ") : "—"}
        />
        <MetricCard label="Forpagter" value={matrikel.leaseholder ?? "—"} />
        <MetricCard
          label="Årlig leje"
          value={matrikel.annualFee != null ? formatDKK(matrikel.annualFee) : "—"}
        />
        <MetricCard label="Aftale slut" value={formatDate(matrikel.contractEnd) ?? "—"} />
      </div>
      {matrikel.notes && (
        <p className="mt-3 whitespace-pre-wrap text-xs text-muted-foreground">{matrikel.notes}</p>
      )}
      {matrikel.parcelId && (
        <div className="mt-3 flex justify-end border-t border-border pt-3">
          <Button size="sm" variant="outline" onClick={onNewField}>
            <Plus className="size-4" />
            Ny mark på denne matrikel
          </Button>
        </div>
      )}
    </InfoCard>
  );
}

function MetricCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border border-border bg-muted/40 px-2.5 py-1.5">
      <div className="text-[10px] uppercase tracking-wide text-muted-foreground">{label}</div>
      <div className="truncate text-sm font-medium" title={value}>
        {value}
      </div>
    </div>
  );
}
