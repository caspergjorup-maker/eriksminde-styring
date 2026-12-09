/// <reference types="bun" />
import { expect, test } from "bun:test";
import { prepareContractCreate, prepareContractUpdate } from "./contract-shared";

const current = prepareContractCreate({
  name: "Jordforpagtning",
  kind: "land",
  annual_amount: 300000,
  payment_frequency: "half_yearly",
  contract_start: "2026-11-01",
  contract_end: "2028-12-31",
  notes: "Betales forud",
  document_id: "00192925-a67f-4288-848e-39fa41953dc4",
});
test("Claude kan oprette med aftalens navn, type og årsbeløb", () => {
  const created = prepareContractCreate({
    name: "Bygningsleje",
    kind: "building",
    annual_amount: 50000,
  });
  expect(created.name).toBe("Bygningsleje");
  expect(created.annual_amount).toBe(50000);
  expect(created.payment_frequency).toBe("yearly");
  expect(created.status).toBe("active");
});
test("en rettelse ændrer kun det angivne felt", () => {
  const { patch, merged } = prepareContractUpdate(current, { annual_amount: 310000 });
  expect(patch).toEqual({ annual_amount: 310000 });
  expect(merged).toEqual({ ...current, annual_amount: 310000 });
});
test("null fjerner noten uden at fjerne kontraktdokumentet", () => {
  const { patch, merged } = prepareContractUpdate(current, { notes: null });
  expect(patch).toEqual({ notes: null });
  expect(merged.notes).toBeNull();
  expect(merged.document_id).toBe("00192925-a67f-4288-848e-39fa41953dc4");
});
test("manglende felter i en rettelse afvises", () => {
  expect(() => prepareContractUpdate(current, {})).toThrow("Angiv mindst ét felt");
});
test("slutdato valideres mod den eksisterende startdato", () => {
  expect(() => prepareContractUpdate(current, { contract_end: "2026-10-31" })).toThrow("Slutdato");
});
test("startdato valideres mod den eksisterende slutdato", () => {
  expect(() => prepareContractUpdate(current, { contract_start: "2029-01-01" })).toThrow(
    "Slutdato",
  );
});
test("negative beløb afvises", () => {
  expect(() => prepareContractUpdate(current, { annual_amount: -1 })).toThrow();
});
test("ukendte felter kan ikke bruges til at ændre ejerskab", () => {
  expect(() =>
    prepareContractUpdate(current, { created_by: "00192925-a67f-4288-848e-39fa41953dc4" }),
  ).toThrow();
});
test("ugyldige datoer afvises", () => {
  expect(() =>
    prepareContractCreate({
      name: "Leje",
      kind: "building",
      annual_amount: 50000,
      next_invoice_date: "2027-02-30",
    }),
  ).toThrow();
});
test("Claude kan oprette og rette til status oprettet", () => {
  expect(
    prepareContractCreate({
      name: "Ny aftale",
      kind: "land",
      annual_amount: 300000,
      status: "created",
    }).status,
  ).toBe("created");
  const { patch, merged } = prepareContractUpdate(current, { status: "created" });
  expect(patch).toEqual({ status: "created" });
  expect(merged).toEqual({ ...current, status: "created" });
});
test("Claude kan oprette efter forbrug uden et årsbeløb", () => {
  const usage = prepareContractCreate({
    name: "Forbrugsaftale",
    kind: "other",
    billing_form: "usage",
  });
  expect(usage.billing_form).toBe("usage");
  expect(usage.annual_amount).toBe(0);
});
test("Claude skal stadig angive årsbeløb ved fast beløb", () => {
  expect(() => prepareContractCreate({ name: "Fast aftale", kind: "land" })).toThrow(
    "Angiv årsbeløb",
  );
});
test("Claude kan ændre afregningsform uden at ændre øvrige aftaleoplysninger", () => {
  const { patch, merged } = prepareContractUpdate(current, { billing_form: "usage" });
  expect(patch).toEqual({ billing_form: "usage" });
  expect(merged).toEqual({ ...current, billing_form: "usage" });
  expect(prepareContractUpdate(merged, { notes: "Pris pr. enhed" }).merged.billing_form).toBe(
    "usage",
  );
});
const buildingA = "11111111-1111-4111-8111-111111111111";
const buildingB = "22222222-2222-4222-8222-222222222222";
test("Claude kan oprette med flere bygninger", () => {
  const created = prepareContractCreate({
    name: "Fælles leje",
    kind: "building",
    annual_amount: 60000,
    building_ids: [buildingA, buildingB],
  });
  expect(created.building_ids).toEqual([buildingA, buildingB]);
  expect(created.building_id).toBe(buildingA);
});
test("Claude bevarer bygninger ved andre rettelser og kan tilføje eller fjerne dem", () => {
  const created = prepareContractCreate({
    name: "Fælles leje",
    kind: "building",
    annual_amount: 60000,
    building_ids: [buildingA, buildingB],
  });
  expect(prepareContractUpdate(created, { notes: "Fælles aftale" }).merged.building_ids).toEqual([
    buildingA,
    buildingB,
  ]);
  const changed = prepareContractUpdate(created, { building_ids: [buildingB] });
  expect(changed.patch).toEqual({ building_ids: [buildingB], building_id: buildingB });
  const cleared = prepareContractUpdate(created, { building_ids: [] });
  expect(cleared.merged.building_ids).toEqual([]);
  expect(cleared.merged.building_id).toBeNull();
});
test("Claude kan stadig bruge det gamle enkeltbygningsfelt", () => {
  const changed = prepareContractUpdate(current, { building_id: buildingB });
  expect(changed.merged.building_ids).toEqual([buildingB]);
});
