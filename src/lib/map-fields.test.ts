import { expect, test } from "bun:test";
import { buildMapModel, matrikelOutline, simplifyShape, type MatrikelResponse } from "./map-fields";

const square = (x: number, y: number, size = 0.01) => ({
  type: "Polygon" as const,
  coordinates: [
    [
      [x, y],
      [x + size, y],
      [x + size, y + size],
      [x, y + size],
      [x, y],
    ],
  ],
});

const field = (id: string, name: string, geometry: unknown = null) => ({
  id,
  name,
  use_type: "omdrift" as const,
  notes: null,
  lease_area_ha: null,
  lease_price_per_ha: null,
  soil_type: null,
  is_drained: null,
  has_irrigation: null,
  eligible_area_ha: null,
  non_eligible_area_ha: null,
  geometry,
});

const feature = (matrikelnr: string, geometry: unknown, f: ReturnType<typeof field> | null) => ({
  geometry,
  properties: {
    matrikelnr,
    registreretAreal: 240900,
    originalGeometry: geometry,
    parcel: {
      id: `parcel-${matrikelnr}`,
      matrikel_id: matrikelnr,
      ejerlav: "Harre By, Harre",
      use_type: "omdrift" as const,
      net_area_ha: 24.09,
      notes: null,
      field_id: f?.id ?? null,
      field: f,
      land_leases: null,
    },
  },
});

const dalstrup = field("dalstrup", "Dalstrup");
const nikko = field("nikko", "Nikko");
const drawn = field("drawn", "Harrevig", square(8.95, 56.72, 0.001));
const response: MatrikelResponse = {
  features: [
    feature("57", square(8.9, 56.7), dalstrup),
    feature("57", square(8.9, 56.7), nikko),
    feature("2cc", square(8.95, 56.72), drawn),
  ],
  allFields: [dalstrup, nikko, drawn, field("loose", "Uden matrikel")],
};

test("a field that has not been drawn gets no shape from its parcel", () => {
  const { fields } = buildMapModel(response);
  const byName = Object.fromEntries(fields.map((f) => [f.name, f]));
  expect(byName["Dalstrup"]?.geometry).toBeNull();
  expect(byName["Dalstrup"]?.drawnHa).toBeNull();
  expect(byName["Nikko"]?.geometry).toBeNull();
  expect(byName["Dalstrup"]?.matrikler).toEqual(["57"]);
  expect(byName["Uden matrikel"]?.matrikler).toEqual([]);
});

test("a drawn field keeps its own shape and area", () => {
  const { fields } = buildMapModel(response);
  const harrevig = fields.find((f) => f.name === "Harrevig");
  expect(harrevig?.geometry).toEqual(square(8.95, 56.72, 0.001));
  expect(harrevig?.drawnHa).toBeGreaterThan(0);
  expect(harrevig?.drawnHa).toBeLessThan(2);
});

test("a parcel shared by two fields is one parcel naming both", () => {
  const { matrikler } = buildMapModel(response);
  expect(matrikler.map((m) => m.matrikelnr)).toEqual(["2cc", "57"]);
  const m57 = matrikler.find((m) => m.matrikelnr === "57");
  expect(m57?.fieldNames).toEqual(["Dalstrup", "Nikko"]);
  expect(m57?.registreretHa).toBe(24.09);
});

test("the parcel outline is only offered for fields that lie on a parcel", () => {
  const { matrikler } = buildMapModel(response);
  expect(matrikelOutline("dalstrup", matrikler)).toEqual(square(8.9, 56.7));
  expect(matrikelOutline("loose", matrikler)).toBeNull();
});

test("simplifying a parcel outline keeps real corners and drops survey points on a straight edge", () => {
  const detailed = {
    type: "Polygon" as const,
    coordinates: [
      [
        [8.9, 56.7],
        [8.9025, 56.7],
        [8.905, 56.7000001],
        [8.9075, 56.7],
        [8.91, 56.7],
        [8.91, 56.705],
        [8.91, 56.71],
        [8.9, 56.71],
        [8.9, 56.7],
      ],
    ],
  };
  expect(simplifyShape(detailed)).toEqual(square(8.9, 56.7));
});

test("simplifying leaves a bend of several metres in place", () => {
  const bent = {
    type: "Polygon" as const,
    coordinates: [
      [
        [8.9, 56.7],
        [8.905, 56.6999],
        [8.91, 56.7],
        [8.91, 56.71],
        [8.9, 56.71],
        [8.9, 56.7],
      ],
    ],
  };
  expect(simplifyShape(bent)).toEqual(bent);
});
