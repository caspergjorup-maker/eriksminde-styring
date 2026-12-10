import { ToolError } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { looseId } from "@/lib/ids";

import { ACTIVITY_TYPES, PARCEL_STATUS, TREE_SPECIES } from "@/lib/forest";

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Brug YYYY-MM-DD");

/** Fields Claude can set on a forest parcel; create and update share them. */
export const parcelFields = {
  field_id: looseId()
    .nullable()
    .describe(
      "UUID på marken (fields.id) parcellen hører til. Marken skal have use_type skov og må ikke være koblet til en anden parcel. Parcellen overtager markens omrids og areal. null fjerner koblingen.",
    ),
  area_ha: z
    .number()
    .min(0)
    .max(100000)
    .nullable()
    .describe(
      "Areal i hektar. Udelades det ved kobling til en mark, beregnes det fra markens omrids.",
    ),
  tree_species: z
    .string()
    .trim()
    .min(1)
    .max(60)
    .nullable()
    .describe(`Hovedtræart. Appen bruger: ${TREE_SPECIES.join(", ")}.`),
  planting_year: z.number().int().min(1700).max(2200).nullable().describe("Plantningsår."),
  average_age_years: z.number().int().min(0).max(500).nullable().describe("Gennemsnitsalder i år."),
  estimated_harvest_year_from: z.number().int().min(1900).max(2200).nullable(),
  estimated_harvest_year_to: z.number().int().min(1900).max(2200).nullable(),
  status: z.enum(PARCEL_STATUS).describe("aktiv, plantet, afdrevet eller fredet."),
  notes: z.string().trim().max(2000).nullable(),
};

/** Fields Claude can set on a forest activity; create and update share them. */
export const activityFields = {
  parcel_id: z
    .string()
    .uuid()
    .nullable()
    .describe("UUID på skovparcellen (forest_parcels.id) aktiviteten hører til."),
  activity_date: date.nullable().describe("Dato, YYYY-MM-DD."),
  contractor_id: z.string().uuid().nullable().describe("UUID på entreprenøren i contacts."),
  volume_m3: z.number().min(0).max(1_000_000).nullable().describe("Volumen i m³."),
  quantity_units: z.number().int().min(0).max(1_000_000).nullable().describe("Antal enheder."),
  cost: z.number().min(0).max(100_000_000).nullable().describe("Omkostning i DKK."),
  revenue: z.number().min(0).max(100_000_000).nullable().describe("Indtægt i DKK."),
  notes: z.string().trim().max(2000).nullable(),
};

export const activityType = z
  .enum(ACTIVITY_TYPES)
  .describe("hugst, udtynding, plantning, rydning, vedligehold, salg_trae eller andet.");

export function optional<T extends Record<string, z.ZodTypeAny>>(shape: T) {
  return Object.fromEntries(
    Object.entries(shape).map(([key, schema]) => [key, schema.optional()]),
  ) as { [K in keyof T]: z.ZodOptional<T[K]> };
}

export async function toolErrors<T>(run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (error) {
    if (error instanceof ToolError) throw error;
    throw new ToolError(error instanceof Error ? error.message : "Ukendt fejl");
  }
}

type Reader = {
  from: (table: "forest_parcels" | "contacts") => {
    select: (columns: string) => {
      eq: (
        column: string,
        value: string,
      ) => { maybeSingle: () => PromiseLike<{ data: unknown; error: { message: string } | null }> };
    };
  };
};

/** Friendly errors for a parcel or contractor that does not exist. */
export async function assertActivityLinks(
  sb: unknown,
  links: { parcel_id?: string | null | undefined; contractor_id?: string | null | undefined },
) {
  const reader = sb as Reader;
  if (links.parcel_id) {
    const { data, error } = await reader
      .from("forest_parcels")
      .select("id")
      .eq("id", links.parcel_id)
      .maybeSingle();
    if (error) throw new ToolError(error.message);
    if (!data) throw new ToolError("Skovparcellen findes ikke eller er ikke tilgængelig.");
  }
  if (links.contractor_id) {
    const { data, error } = await reader
      .from("contacts")
      .select("id")
      .eq("id", links.contractor_id)
      .maybeSingle();
    if (error) throw new ToolError(error.message);
    if (!data) throw new ToolError("Entreprenøren findes ikke i kontakter.");
  }
}

export const writeAnnotations = {
  readOnlyHint: false,
  destructiveHint: false,
  openWorldHint: false,
} as const;
