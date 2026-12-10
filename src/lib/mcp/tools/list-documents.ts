import { defineTool, ToolError } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { looseId } from "@/lib/ids";
import { supabaseForUser, json } from "../supabase";
import { DOC_CATEGORIES, DOC_ENTITY_TYPES, DOC_SELECT } from "./document-shared";

export default defineTool({
  name: "list_documents",
  title: "Søg i dokumentbiblioteket",
  description:
    "List dokumenter i dokumentbiblioteket med navn, kategori, noter og koblinger. Kan filtreres på tekst, kategori eller en koblet bygning/mark/kontakt.",
  inputSchema: {
    search: z.string().max(100).optional().describe("Tekst i navn eller noter."),
    category: z.enum(DOC_CATEGORIES).optional(),
    entity_type: z.enum(DOC_ENTITY_TYPES).optional(),
    entity_id: looseId().optional().describe("Kun dokumenter koblet til denne post."),
    limit: z.number().int().min(1).max(200).optional(),
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async ({ search, category, entity_type, entity_id, limit }, ctx) => {
    const sb = supabaseForUser(ctx);
    let q = sb.from("documents").select(DOC_SELECT).order("upload_date", { ascending: false }).limit(limit ?? 100);
    if (category) q = q.eq("category", category);
    if (search) {
      const s = search.replace(/[%,()]/g, " ");
      q = q.or(`name.ilike.%${s}%,notes.ilike.%${s}%`);
    }
    if (entity_id) {
      let lq = sb.from("document_links").select("document_id").eq("entity_id", entity_id);
      if (entity_type) lq = lq.eq("entity_type", entity_type);
      const { data: links, error: le } = await lq;
      if (le) throw new ToolError(le.message);
      q = q.in("id", (links ?? []).map((l) => l.document_id));
    }
    const { data, error } = await q;
    if (error) throw new ToolError(error.message);
    return json({ count: data.length, documents: data });
  },
});
