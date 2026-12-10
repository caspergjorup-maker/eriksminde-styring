/// <reference types="bun" />
import { expect, test } from "bun:test";
import {
  ACTIVE_CONTRACT_STATUSES,
  contractSchema,
  installmentAmount,
  isActiveContract,
  fixedAnnualAmount,
  createdContractsAnnualAmount,
  normalizeContractBuildings,
  contractBuildingIds,
} from "./contracts";
const values = {
  name: "Jordforpagtning",
  kind: "land",
  contact_id: null,
  annual_amount: 300000,
  payment_frequency: "half_yearly",
  next_invoice_date: null,
  contract_start: "2026-11-01",
  contract_end: "2028-12-31",
  notice_months: null,
  status: "active",
  building_id: null,
  unit_id: null,
  parcel_id: null,
  document_id: null,
  area_ha: null,
  price_per_ha: null,
  deposit: 0,
  notes: null,
};
test("slutdato kan ikke ligge før startdato", () => {
  expect(contractSchema.safeParse({ ...values, contract_end: "2026-10-31" }).success).toBe(false);
  expect(contractSchema.safeParse(values).success).toBe(true);
});
test("halvårlig termin er halvdelen af årsbeløbet", () =>
  expect(installmentAmount(300000, "half_yearly")).toBe(150000));
test("månedlig termin er en tolvtedel af årsbeløbet", () =>
  expect(installmentAmount(60000, "monthly")).toBe(5000));
test("kvartalsvis termin er en fjerdedel af årsbeløbet", () =>
  expect(installmentAmount(60000, "quarterly")).toBe(15000));
test("årlig termin er årsbeløbet", () => expect(installmentAmount(60000, "yearly")).toBe(60000));
test("en aftale kan gemmes som oprettet uden at være aktiv", () => {
  const created = contractSchema.parse({ ...values, status: "created" });
  expect(created.status).toBe("created");
  expect(isActiveContract(created)).toBe(false);
  expect(isActiveContract({ ...created, status: "active" })).toBe(true);
});
test("kun aktive statusser tæller som aktuelle aftaler", () => {
  expect(ACTIVE_CONTRACT_STATUSES).toEqual(["active", "pending_payment", "expiring_soon"]);
  for (const status of ["created", "vacant", "ended"]) {
    expect(isActiveContract({ status })).toBe(false);
  }
  for (const status of ["active", "pending_payment", "expiring_soon"]) {
    expect(isActiveContract({ status })).toBe(true);
  }
});
test("status Aktiv tæller som aktiv uanset start- og slutdato", () => {
  const future = contractSchema.parse({
    ...values,
    contract_start: "2027-01-01",
    contract_end: null,
  });
  expect(isActiveContract(future)).toBe(true);
  const past = contractSchema.parse({
    ...values,
    contract_start: "2020-01-01",
    contract_end: "2021-12-31",
  });
  expect(isActiveContract(past)).toBe(true);
  expect(isActiveContract({ ...future, status: "ended" })).toBe(false);
});
test("fast beløb er standard og tæller som fast årlig indtægt", () => {
  const fixed = contractSchema.parse(values);
  expect(fixed.billing_form).toBe("fixed");
  expect(fixedAnnualAmount(fixed)).toBe(300000);
});
test("efter forbrug tæller ikke som fast årlig indtægt og bevarer det gemte beløb", () => {
  const usage = contractSchema.parse({ ...values, billing_form: "usage" });
  expect(usage.billing_form).toBe("usage");
  expect(fixedAnnualAmount(usage)).toBe(0);
  expect(usage.annual_amount).toBe(300000);
  expect(fixedAnnualAmount({ ...usage, billing_form: "fixed" })).toBe(300000);
});
test("kun de to afregningsformer accepteres", () => {
  expect(contractSchema.safeParse({ ...values, billing_form: "other" }).success).toBe(false);
});
test("årsbeløb for oprettede aftaler medregner kun oprettede aftaler med fast beløb", () => {
  expect(
    createdContractsAnnualAmount([
      { status: "created", billing_form: "fixed", annual_amount: 300000 },
      { status: "created", billing_form: "fixed", annual_amount: 50000 },
      { status: "created", billing_form: "usage", annual_amount: 100000 },
      { status: "active", billing_form: "fixed", annual_amount: 25000 },
      { status: "ended", billing_form: "fixed", annual_amount: 12000 },
    ]),
  ).toBe(350000);
  expect(createdContractsAnnualAmount([])).toBe(0);
});
const buildingA = "11111111-1111-4111-8111-111111111111";
const buildingB = "22222222-2222-4222-8222-222222222222";
test("en aftale kan omfatte flere bygninger uden at duplikere årsbeløbet", () => {
  const contract = normalizeContractBuildings(
    contractSchema.parse({ ...values, building_ids: [buildingA, buildingB, buildingA] }),
  );
  expect(contractBuildingIds(contract)).toEqual([buildingA, buildingB]);
  expect(contract.building_id).toBe(buildingA);
  expect(fixedAnnualAmount(contract)).toBe(300000);
});
test("en eksisterende bygningsaftale beholder sin bygning", () => {
  expect(
    normalizeContractBuildings(contractSchema.parse({ ...values, building_id: buildingA }))
      .building_ids,
  ).toEqual([buildingA]);
});
