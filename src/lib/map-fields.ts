// Builds what the field map shows from the /api/matrikel response.
// A field only has a shape when someone drew it: a cadastral parcel can hold
// several fields, so parcel boundaries are never used as a stand-in.
import union from "@turf/union";
import { featureCollection } from "@turf/helpers";
import type { Feature, MultiPolygon, Polygon } from "geojson";

import { geometryAreaHa } from "@/lib/geo-area";

export type UseType = "omdrift" | "skov" | "gaard";
export type Shape = Polygon | MultiPolygon;

type ApiField = {
  id: string;
  name: string;
  use_type: UseType | null;
  notes: string | null;
  lease_area_ha: number | null;
  lease_price_per_ha: number | null;
  soil_type: string | null;
  is_drained: boolean | null;
  has_irrigation: boolean | null;
  eligible_area_ha: number | null;
  non_eligible_area_ha: number | null;
  geometry?: unknown;
};
type ApiLease = {
  annual_fee?: number | null;
  contract_end?: string | null;
  leaseholder?: { name?: string | null } | null;
};
type ApiParcel = {
  id: string;
  matrikel_id: string;
  ejerlav: string;
  use_type: UseType | null;
  net_area_ha: number | null;
  notes: string | null;
  field_id?: string | null;
  field?: ApiField | null;
  land_leases?: ApiLease | null;
};
type ApiFeature = {
  geometry: unknown;
  properties: {
    matrikelnr?: string;
    ejerlavsnavn?: string;
    registreretAreal?: number | null;
    parcel: ApiParcel | null;
    originalGeometry?: unknown;
  };
};
export type MatrikelResponse = { features?: ApiFeature[]; allFields?: ApiField[] };

export type MapField = {
  id: string;
  name: string;
  use_type: UseType | null;
  notes: string | null;
  /** The field's own drawing, or null when it has not been drawn yet. */
  geometry: Shape | null;
  drawnHa: number | null;
  matrikler: string[];
  lease_area_ha: number | null;
  lease_price_per_ha: number | null;
  soil_type: string | null;
  is_drained: boolean | null;
  has_irrigation: boolean | null;
  eligible_area_ha: number | null;
  leaseholder: string | null;
  contractEnd: string | null;
  annualFee: number | null;
};

export type MapMatrikel = {
  key: string;
  matrikelnr: string;
  ejerlavsnavn: string | null;
  geometry: Shape;
  registreretHa: number | null;
  netHa: number | null;
  use_type: UseType | null;
  parcelId: string | null;
  notes: string | null;
  fieldIds: string[];
  fieldNames: string[];
  leaseholder: string | null;
  annualFee: number | null;
  contractEnd: string | null;
};

export type MapModel = { fields: MapField[]; matrikler: MapMatrikel[] };

export function asShape(geom: unknown): Shape | null {
  if (!geom || typeof geom !== "object") return null;
  const g = geom as { type?: unknown; coordinates?: unknown };
  if (g.type !== "Polygon" && g.type !== "MultiPolygon") return null;
  if (!Array.isArray(g.coordinates) || g.coordinates.length === 0) return null;
  return geom as Shape;
}

export function buildMapModel(data: MatrikelResponse): MapModel {
  const matrikler = new Map<string, MapMatrikel>();
  const fieldMeta = new Map<string, ApiField>();
  const fieldMatrikler = new Map<string, string[]>();
  const fieldLease = new Map<string, ApiLease>();

  for (const f of data.features ?? []) {
    const p = f.properties.parcel;
    const matrikelnr = f.properties.matrikelnr ?? p?.matrikel_id ?? "?";
    const key = `${matrikelnr}__${p?.ejerlav ?? ""}`;
    let m = matrikler.get(key);
    if (!m) {
      const geometry = asShape(f.properties.originalGeometry) ?? asShape(f.geometry);
      if (geometry) {
        m = {
          key,
          matrikelnr,
          ejerlavsnavn: f.properties.ejerlavsnavn ?? null,
          geometry,
          registreretHa:
            f.properties.registreretAreal != null
              ? Number((f.properties.registreretAreal / 10000).toFixed(2))
              : null,
          netHa: p?.net_area_ha ?? null,
          use_type: p?.use_type ?? null,
          parcelId: p?.id ?? null,
          notes: p?.notes ?? null,
          fieldIds: [],
          fieldNames: [],
          leaseholder: p?.land_leases?.leaseholder?.name ?? null,
          annualFee: p?.land_leases?.annual_fee ?? null,
          contractEnd: p?.land_leases?.contract_end ?? null,
        };
        matrikler.set(key, m);
      }
    }
    const field = p?.field;
    if (!field) continue;
    fieldMeta.set(field.id, field);
    const list = fieldMatrikler.get(field.id) ?? [];
    if (!list.includes(matrikelnr)) list.push(matrikelnr);
    fieldMatrikler.set(field.id, list);
    if (p?.land_leases && !fieldLease.has(field.id)) fieldLease.set(field.id, p.land_leases);
    if (m && !m.fieldIds.includes(field.id)) {
      m.fieldIds.push(field.id);
      m.fieldNames.push(field.name);
    }
  }

  for (const af of data.allFields ?? []) fieldMeta.set(af.id, af);

  const fields: MapField[] = Array.from(fieldMeta.values()).map((f) => {
    const geometry = asShape(f.geometry);
    const lease = fieldLease.get(f.id);
    return {
      id: f.id,
      name: f.name,
      use_type: f.use_type,
      notes: f.notes,
      geometry,
      drawnHa: geometry ? geometryAreaHa(geometry) : null,
      matrikler: fieldMatrikler.get(f.id) ?? [],
      lease_area_ha: f.lease_area_ha ?? null,
      lease_price_per_ha: f.lease_price_per_ha ?? null,
      soil_type: f.soil_type ?? null,
      is_drained: f.is_drained ?? null,
      has_irrigation: f.has_irrigation ?? null,
      eligible_area_ha: f.eligible_area_ha ?? null,
      leaseholder: lease?.leaseholder?.name ?? null,
      contractEnd: lease?.contract_end ?? null,
      annualFee: lease?.annual_fee ?? null,
    };
  });

  fields.sort((a, b) => a.name.localeCompare(b.name, "da"));
  const sorted = Array.from(matrikler.values()).sort((a, b) =>
    a.matrikelnr.localeCompare(b.matrikelnr, "da", { numeric: true }),
  );
  return { fields, matrikler: sorted };
}

/** Outline of the parcels a field lies on: a starting point to trim, never a saved shape. */
export function matrikelOutline(fieldId: string, matrikler: MapMatrikel[]): Shape | null {
  const shapes = matrikler.filter((m) => m.fieldIds.includes(fieldId)).map((m) => m.geometry);
  const first = shapes[0];
  if (!first) return null;
  if (shapes.length === 1) return first;
  try {
    const merged = union(
      featureCollection(
        shapes.map((geometry): Feature<Shape> => ({ type: "Feature", geometry, properties: {} })),
      ),
    );
    if (merged) return merged.geometry;
  } catch {
    /* fall through to the plain collection below */
  }
  const coordinates: MultiPolygon["coordinates"] = [];
  for (const s of shapes) {
    if (s.type === "Polygon") coordinates.push(s.coordinates);
    else coordinates.push(...s.coordinates);
  }
  return { type: "MultiPolygon", coordinates };
}

type Position = number[];

function distanceToSegment(p: Position, a: Position, b: Position, lonScale: number): number {
  const M = 111_320; // metres per degree of latitude
  const px = ((p[0] ?? 0) - (a[0] ?? 0)) * lonScale * M;
  const py = ((p[1] ?? 0) - (a[1] ?? 0)) * M;
  const bx = ((b[0] ?? 0) - (a[0] ?? 0)) * lonScale * M;
  const by = ((b[1] ?? 0) - (a[1] ?? 0)) * M;
  const length = bx * bx + by * by;
  const t = length === 0 ? 0 : Math.max(0, Math.min(1, (px * bx + py * by) / length));
  return Math.hypot(px - t * bx, py - t * by);
}

function simplifyLine(points: Position[], tolerance: number, lonScale: number): Position[] {
  const first = points[0];
  const last = points[points.length - 1];
  if (points.length <= 2 || !first || !last) return points;
  let index = 0;
  let max = 0;
  for (let i = 1; i < points.length - 1; i++) {
    const point = points[i];
    if (!point) continue;
    const d = distanceToSegment(point, first, last, lonScale);
    if (d > max) {
      max = d;
      index = i;
    }
  }
  if (max <= tolerance) return [first, last];
  const left = simplifyLine(points.slice(0, index + 1), tolerance, lonScale);
  const right = simplifyLine(points.slice(index), tolerance, lonScale);
  return [...left.slice(0, -1), ...right];
}

function simplifyRing(ring: Position[], tolerance: number): Position[] {
  if (ring.length <= 5) return ring;
  const lonScale = Math.cos((((ring[0]?.[1] ?? 56) as number) * Math.PI) / 180);
  // Split the closed ring at its farthest point so both halves keep their end corners.
  const start = ring[0];
  let far = 1;
  let farDistance = 0;
  for (let i = 1; i < ring.length - 1; i++) {
    const point = ring[i];
    if (!start || !point) continue;
    const d = distanceToSegment(point, start, start, lonScale);
    if (d > farDistance) {
      farDistance = d;
      far = i;
    }
  }
  const a = simplifyLine(ring.slice(0, far + 1), tolerance, lonScale);
  const b = simplifyLine(ring.slice(far), tolerance, lonScale);
  const out = [...a.slice(0, -1), ...b];
  return out.length >= 4 ? out : ring;
}

/**
 * Drops corners that move the edge by less than `toleranceMeters`, so a parcel
 * outline with hundreds of survey points becomes something a person can edit.
 */
export function simplifyShape(shape: Shape, toleranceMeters = 1.5): Shape {
  const polygon = (rings: Position[][]) => rings.map((r) => simplifyRing(r, toleranceMeters));
  return shape.type === "Polygon"
    ? { type: "Polygon", coordinates: polygon(shape.coordinates) }
    : { type: "MultiPolygon", coordinates: shape.coordinates.map(polygon) };
}
