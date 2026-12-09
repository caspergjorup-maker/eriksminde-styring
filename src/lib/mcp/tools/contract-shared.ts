import { ToolError } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { contractSchema, normalizeContractBuildings, type ContractInput } from "@/lib/contracts";
import { validateContractBuildings } from "@/lib/contracts-relations";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

const fields = contractSchema.shape;
export const contractFields = {
  name: fields.name.describe("Aftalenavn."),
  kind: fields.kind.describe(
    "land = jordforpagtning, building = bygningsleje, hunting = jagtleje, other = andet.",
  ),
  contact_id: fields.contact_id.describe(
    "Aftalepartens UUID fra contacts; null fjerner tilknytningen.",
  ),
  annual_amount: fields.annual_amount.describe(
    "Årsbeløb i DKK ekskl. moms ved fixed. Ved usage indgår beløbet ikke som fast indtægt. Ændrer ikke budgettet automatisk.",
  ),
  billing_form: fields.billing_form
    .removeDefault()
    .describe("fixed = Fast beløb; usage = Efter forbrug, uden fast årlig indtægt."),
  payment_frequency: fields.payment_frequency.describe(
    "monthly, quarterly, half_yearly eller yearly. Angiver betalingstermin, ikke automatisk fakturering.",
  ),
  next_invoice_date: fields.next_invoice_date.describe(
    "Næste fakturadato, YYYY-MM-DD; null fjerner datoen.",
  ),
  contract_start: fields.contract_start.describe("Startdato, YYYY-MM-DD; null = uden startdato."),
  contract_end: fields.contract_end.describe(
    "Slutdato, YYYY-MM-DD; null = uden slutdato. Må ikke ligge før startdato.",
  ),
  notice_months: fields.notice_months.describe(
    "Opsigelsesvarsel i hele måneder; null = ikke angivet.",
  ),
  status: fields.status.describe(
    "created = oprettet, men endnu ikke aktiv; active, pending_payment, expiring_soon, vacant eller ended.",
  ),
  building_id: fields.building_id.describe("Bygningens UUID; null fjerner tilknytningen."),
  building_ids: fields.building_ids
    .removeDefault()
    .describe(
      "UUID'er for alle aftalens bygninger; [] fjerner alle bygninger. Udelad feltet for at bevare tilknytninger.",
    ),
  unit_id: fields.unit_id.describe(
    "Enhedens UUID. Skal høre til en af aftalens bygninger; null fjerner tilknytningen.",
  ),
  parcel_id: fields.parcel_id.describe("Matriklens UUID; null fjerner tilknytningen."),
  document_id: fields.document_id.describe(
    "Kontraktdokumentets UUID fra documents; null fjerner tilknytningen. Upload dokumentet separat.",
  ),
  area_ha: fields.area_ha.describe("Areal i hektar; null = ikke angivet."),
  price_per_ha: fields.price_per_ha.describe(
    "Pris pr. hektar. annual_amount er det gældende årsbeløb; beregnes ikke automatisk.",
  ),
  deposit: fields.deposit.describe("Depositum i DKK."),
  notes: fields.notes.describe("Noter og særlige betalingsvilkår; null fjerner noterne."),
};
export const optionalContractFields = {
  name: contractFields.name.optional(),
  kind: contractFields.kind.optional(),
  contact_id: contractFields.contact_id.optional(),
  annual_amount: contractFields.annual_amount.optional(),
  billing_form: contractFields.billing_form.optional(),
  payment_frequency: contractFields.payment_frequency.optional(),
  next_invoice_date: contractFields.next_invoice_date.optional(),
  contract_start: contractFields.contract_start.optional(),
  contract_end: contractFields.contract_end.optional(),
  notice_months: contractFields.notice_months.optional(),
  status: contractFields.status.optional(),
  building_id: contractFields.building_id.optional(),
  building_ids: contractFields.building_ids.optional(),
  unit_id: contractFields.unit_id.optional(),
  parcel_id: contractFields.parcel_id.optional(),
  document_id: contractFields.document_id.optional(),
  area_ha: contractFields.area_ha.optional(),
  price_per_ha: contractFields.price_per_ha.optional(),
  deposit: contractFields.deposit.optional(),
  notes: contractFields.notes.optional(),
};
export const contractCreateSchema = z
  .object({
    ...optionalContractFields,
    name: contractFields.name,
    kind: contractFields.kind,
    annual_amount: contractFields.annual_amount.optional(),
  })
  .strict();
export const contractPatchSchema = z.object(optionalContractFields).strict();

function validate(values: unknown): ContractInput {
  const parsed = contractSchema.safeParse(values);
  if (!parsed.success)
    throw new ToolError(parsed.error.issues[0]?.message ?? "Kontroller aftalens oplysninger.");
  return normalizeContractBuildings(parsed.data);
}
export function prepareContractCreate(input: unknown): ContractInput {
  const parsed = contractCreateSchema.safeParse(input);
  if (!parsed.success)
    throw new ToolError(parsed.error.issues[0]?.message ?? "Kontroller aftalens oplysninger.");
  if (parsed.data.billing_form !== "usage" && parsed.data.annual_amount === undefined)
    throw new ToolError("Angiv årsbeløb for en aftale med fast beløb.");
  return validate({
    annual_amount: 0,
    billing_form: "fixed",
    contact_id: null,
    payment_frequency: "yearly",
    next_invoice_date: null,
    contract_start: null,
    contract_end: null,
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
    ...Object.fromEntries(Object.entries(parsed.data).filter(([, value]) => value !== undefined)),
    ...(parsed.data.building_ids !== undefined
      ? {
          building_id: parsed.data.building_ids.includes(parsed.data.building_id ?? "")
            ? parsed.data.building_id
            : (parsed.data.building_ids[0] ?? null),
        }
      : {}),
  });
}
export function prepareContractUpdate(existing: unknown, input: unknown) {
  const parsed = contractPatchSchema.safeParse(input);
  if (!parsed.success)
    throw new ToolError(parsed.error.issues[0]?.message ?? "Kontroller rettelserne.");
  const patch = Object.fromEntries(
    Object.entries(parsed.data).filter(([, value]) => value !== undefined),
  ) as Partial<ContractInput>;
  if (!Object.keys(patch).length) throw new ToolError("Angiv mindst ét felt, der skal opdateres.");
  const current = validate(existing);
  if (patch.building_ids !== undefined) {
    patch.building_ids = [...new Set(patch.building_ids)];
    const primary = patch.building_id === undefined ? current.building_id : patch.building_id;
    patch.building_id =
      primary && patch.building_ids.includes(primary) ? primary : (patch.building_ids[0] ?? null);
  } else if (patch.building_id !== undefined) {
    patch.building_ids = patch.building_id ? [patch.building_id] : [];
  }
  const merged = validate({ ...current, ...patch });
  return { patch, merged };
}
export async function validateContractUnit(sb: SupabaseClient<Database>, values: ContractInput) {
  try {
    await validateContractBuildings(sb, values);
  } catch (error) {
    throw new ToolError(error instanceof Error ? error.message : "Kontroller bygningerne.");
  }
}
export const contractWriteAnnotations = {
  readOnlyHint: false,
  destructiveHint: false,
  openWorldHint: false,
} as const;
