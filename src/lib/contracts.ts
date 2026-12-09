import { z } from "zod";

export const CONTRACT_KINDS = ["land", "building", "hunting", "other"] as const;
export const CONTRACT_KIND_LABEL = {
  land: "Jordforpagtning",
  building: "Bygningsleje",
  hunting: "Jagtleje",
  other: "Andet",
};
export const CONTRACT_STATUSES = [
  "created",
  "active",
  "pending_payment",
  "expiring_soon",
  "vacant",
  "ended",
] as const;
export const CONTRACT_STATUS_LABEL = {
  created: "Oprettet",
  active: "Aktiv",
  pending_payment: "Afventer betaling",
  expiring_soon: "Udløber snart",
  vacant: "Ledig",
  ended: "Afsluttet",
};
export const PAYMENT_FREQUENCIES = ["monthly", "quarterly", "half_yearly", "yearly"] as const;
export const BILLING_FORMS = ["fixed", "usage"] as const;
export const BILLING_FORM_LABEL = { fixed: "Fast beløb", usage: "Efter forbrug" };
export const PAYMENT_FREQUENCY_LABEL = {
  monthly: "Månedligt",
  quarterly: "Kvartalsvist",
  half_yearly: "Halvårligt",
  yearly: "Årligt",
};
const date = z.iso.date().nullable();
export const contractSchema = z
  .object({
    name: z.string().trim().min(1, "Angiv et aftalenavn").max(200),
    kind: z.enum(CONTRACT_KINDS),
    contact_id: z.uuid().nullable(),
    annual_amount: z.number().min(0).max(1_000_000_000),
    billing_form: z.enum(BILLING_FORMS).default("fixed"),
    payment_frequency: z.enum(PAYMENT_FREQUENCIES),
    next_invoice_date: date,
    contract_start: date,
    contract_end: date,
    notice_months: z.number().int().min(0).max(120).nullable(),
    status: z.enum(CONTRACT_STATUSES),
    building_id: z.uuid().nullable(),
    building_ids: z.array(z.uuid()).max(100).default([]),
    unit_id: z.uuid().nullable(),
    parcel_id: z.uuid().nullable(),
    document_id: z.uuid().nullable(),
    area_ha: z.number().min(0).max(100000).nullable(),
    price_per_ha: z.number().min(0).max(1_000_000).nullable(),
    deposit: z.number().min(0).max(1_000_000_000),
    notes: z.string().trim().max(5000).nullable(),
  })
  .refine((r) => !r.contract_start || !r.contract_end || r.contract_end >= r.contract_start, {
    message: "Slutdato skal være på eller efter startdato",
    path: ["contract_end"],
  });
export type ContractInput = z.infer<typeof contractSchema>;
export function contractBuildingIds(contract: {
  building_id?: string | null;
  building_ids?: string[];
}): string[] {
  return [
    ...new Set(
      contract.building_ids?.length
        ? contract.building_ids
        : contract.building_id
          ? [contract.building_id]
          : [],
    ),
  ];
}
export function normalizeContractBuildings(values: ContractInput): ContractInput {
  const building_ids = contractBuildingIds(values);
  const building_id =
    values.building_id && building_ids.includes(values.building_id)
      ? values.building_id
      : (building_ids[0] ?? null);
  return { ...values, building_ids, building_id };
}
export function fixedAnnualAmount(contract: {
  billing_form?: unknown;
  annual_amount: unknown;
}): number {
  return contract.billing_form === "usage" ? 0 : Number(contract.annual_amount ?? 0);
}
export function isActiveContract(
  contract: { status: string; contract_start: string | null; contract_end: string | null },
  today: string,
): boolean {
  return (
    ["active", "pending_payment", "expiring_soon"].includes(contract.status) &&
    (!contract.contract_start || contract.contract_start <= today) &&
    (!contract.contract_end || contract.contract_end >= today)
  );
}
export function createdContractsAnnualAmount(
  contracts: Array<{ status: string; billing_form?: unknown; annual_amount: unknown }>,
): number {
  return contracts
    .filter((contract) => contract.status === "created")
    .reduce((sum, contract) => sum + fixedAnnualAmount(contract), 0);
}
export function installmentAmount(
  annual: number,
  frequency: ContractInput["payment_frequency"],
): number {
  return annual / { monthly: 12, quarterly: 4, half_yearly: 2, yearly: 1 }[frequency];
}
