import { z } from "zod";

import { BUDGET_CATEGORY_KEYS } from "@/lib/finance-categories";

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Brug YYYY-MM-DD");

export const lineKind = z.enum(["income", "expense"]).describe("income = indtægt, expense = udgift.");
export const lineFields = {
  category: z
    .enum(BUDGET_CATEGORY_KEYS as [string, ...string[]])
    .describe("Kategori fra det fælles katalog, som Budget, Faktisk og Prognose deler. Brug andet, hvis ingen passer."),
  label: z.string().trim().min(1).max(200).describe("Linjens tekst."),
  annual_amount: z
    .number()
    .finite()
    .min(-100_000_000)
    .max(100_000_000)
    .describe("Årsbeløb i DKK."),
  monthly_override: z
    .array(z.number().finite())
    .length(12)
    .nullable()
    .describe(
      "Månedsfordeling jan–dec (12 tal), som skal summe til årsbeløbet. null = fordel ligeligt over året.",
    ),
  source_note: z.string().trim().max(2000).nullable(),
  sort_order: z.number().int(),
};

export const loanType = z
  .enum(["annuity", "interest_only", "standing"])
  .describe("annuity = annuitetslån, interest_only = afdragsfrit, standing = stående lån.");
export const paymentFrequency = z
  .enum(["monthly", "quarterly"])
  .describe("quarterly = monthly_payment er ydelsen pr. termin (marts, juni, september, december).");
export const loanFields = {
  name: z.string().trim().min(1).max(200),
  principal: z.number().finite().min(0).max(1_000_000_000).describe("Hovedstol i DKK."),
  interest_rate: z.number().finite().min(0).max(1).describe("Årlig rente som decimal, fx 0.025 = 2,5 %."),
  term_months: z.number().int().min(0).max(600).describe("Løbetid i måneder."),
  loan_type: loanType,
  start_date: date.describe("Lånets startdato, YYYY-MM-DD."),
  monthly_payment: z
    .number()
    .finite()
    .min(0)
    .max(100_000_000)
    .nullable()
    .describe("Fast ydelse pr. måned (eller pr. termin ved quarterly). null = beregn ud fra hovedstol og rente."),
  payment_frequency: paymentFrequency,
  notes: z.string().trim().max(2000).nullable(),
  sort_order: z.number().int(),
};

export const writeAnnotations = {
  readOnlyHint: false,
  destructiveHint: false,
  openWorldHint: false,
} as const;
