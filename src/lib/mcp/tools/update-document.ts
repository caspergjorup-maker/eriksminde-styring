import { defineTool, ToolError } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { supabaseForUser, json, cleanFields } from "../supabase";
import { DOC_CATEGORIES, DOC_SELECT, linkSchema } from "./document-shared";

export default defineTool({
  name: "update_document",
  title: "Opdatér dokument",
  description:
    "Ret navn, kategori, dato, noter eller kontakt på et dokument og tilføj nye koblinger. Filen og eksisterende koblinger bevares. Returnerer det opdaterede dokument.",
  inputSchema: {
    id: z.string().uuid(),
    name: z.string().trim().min(1).max(200).optional(),
    category: z.enum(DOC_CATEGORIES).nullable().optional(),
    notes: z.string().max(5000).nullable().optional(),
    upload_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
    related_contact_id: z.string().uuid().nullable().optional(),
    add_links: linkSchema,
  },
  annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  handler: async ({ id, add_links, ...fields }, ctx) => {
    const sb = supabaseForUser(ctx);
    const payload = cleanFields(fields);
    if (!Object.keys(payload).length && !add_links?.length)
      throw new ToolError("Angiv mindst ét felt eller én kobling.");
    if (Object.keys(payload).length) {
      const { error } = await sb.from("documents").update(payload).eq("id", id);
      if (error) throw new ToolError(error.message);
    }
    if (add_links?.length) {
      const { error } = await sb.from("document_links").insert(add_links.map((l) => ({ ...l, document_id: id })));
      if (error) throw new ToolError(error.message);
    }
    const { data, error } = await sb.from("documents").select(DOC_SELECT).eq("id", id).single();
    if (error) throw new ToolError(error.message);
    return json({ updated: data });
  },
});
