import { z } from "zod";
import { looseId } from "@/lib/ids";

export const DOC_CATEGORIES = [
  "lease_contract", "insurance", "drawing", "deed", "bbr", "invoice", "receipt",
  "certificate", "permit", "correspondence", "other",
] as const;
export const DOC_ENTITY_TYPES = [
  "contact", "contract", "building", "building_unit", "machine", "field", "parcel",
  "land_lease", "building_lease", "hunting_lease", "task", "maintenance_task",
] as const;

export const DOC_SELECT =
  "id, name, category, file_url, related_contact_id, upload_date, notes, created_at, updated_at, contacts:related_contact_id(name), document_links(entity_type, entity_id)";

export const linkSchema = z
  .array(z.object({ entity_type: z.enum(DOC_ENTITY_TYPES), entity_id: looseId() }))
  .max(20)
  .optional()
  .describe("Knyt dokumentet til bygninger, marker, kontakter m.m.");

export function safeFileName(name: string) {
  return name.toLowerCase().replace(/æ/g, "ae").replace(/ø/g, "oe").replace(/å/g, "aa")
    .normalize("NFKD").replace(/[^a-z0-9_.-]/g, "_").replace(/_+/g, "_");
}
