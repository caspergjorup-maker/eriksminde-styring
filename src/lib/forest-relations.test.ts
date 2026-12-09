import { describe, expect, test } from "bun:test";

import { harvestWindowError, resolveForestFieldLink } from "./forest-relations";

const square = {
  type: "Polygon",
  coordinates: [
    [
      [9, 56],
      [9.001, 56],
      [9.001, 56.001],
      [9, 56.001],
      [9, 56],
    ],
  ],
};

function client(tables: Record<string, Record<string, unknown>[]>) {
  return {
    from(table: string) {
      let rows = tables[table] ?? [];
      const q = {
        select: () => q,
        eq: (column: string, value: unknown) => {
          rows = rows.filter((row) => row[column] === value);
          return q;
        },
        maybeSingle: async () => ({ data: rows[0] ?? null, error: null }),
        limit: async () => ({ data: rows, error: null }),
      };
      return q;
    },
  } as never;
}

describe("resolveForestFieldLink", () => {
  test("a forest field gives the parcel its geometry and area", async () => {
    const sb = client({
      fields: [{ id: "f1", name: "Udsigten", use_type: "skov", geometry: square }],
    });
    const link = await resolveForestFieldLink(sb, "f1");
    expect(link.geometry).toEqual(square);
    expect(link.area_ha).toBeGreaterThan(0.6);
    expect(link.area_ha).toBeLessThan(0.8);
  });

  test("a field that is not forest cannot be linked", async () => {
    const sb = client({
      fields: [{ id: "f1", name: "Vestmarken", use_type: "omdrift", geometry: null }],
    });
    await expect(resolveForestFieldLink(sb, "f1")).rejects.toThrow("har ikke typen Skov");
  });

  test("an unknown field is rejected", async () => {
    await expect(resolveForestFieldLink(client({}), "missing")).rejects.toThrow("findes ikke");
  });

  test("a field already linked to another parcel is rejected, but not for the parcel itself", async () => {
    const sb = client({
      fields: [{ id: "f1", name: "Udsigten", use_type: "skov", geometry: null }],
      forest_parcels: [{ id: "p1", name: "Udsigten", field_id: "f1" }],
    });
    await expect(resolveForestFieldLink(sb, "f1", "p2")).rejects.toThrow("allerede koblet");
    await expect(resolveForestFieldLink(sb, "f1", "p1")).resolves.toEqual({
      geometry: null,
      area_ha: null,
    });
  });
});

describe("harvestWindowError", () => {
  test("the harvest window cannot end before it starts", () => {
    expect(harvestWindowError(2040, 2035)).not.toBeNull();
    expect(harvestWindowError(2035, 2040)).toBeNull();
    expect(harvestWindowError(null, 2040)).toBeNull();
  });
});
