import { defineTool, ToolError } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { supabaseForUser, json } from "../supabase";
import { DOC_CATEGORIES, DOC_SELECT, linkSchema, safeFileName } from "./document-shared";

export default defineTool({
  name: "create_document",
  title: "Opret dokument",
  description:
    "Læg et nyt dokument i dokumentbiblioteket, evt. med fil (som tekst eller base64) og koblinger til bygninger, marker, kontakter m.m. Returnerer det oprettede dokument.",
  inputSchema: {
    name: z.string().trim().min(1).max(200),
    category: z.enum(DOC_CATEGORIES).optional(),
    notes: z.string().max(5000).optional(),
    upload_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().describe("ÅÅÅÅ-MM-DD, standard i dag."),
    related_contact_id: z.string().uuid().optional(),
    file: z
      .object({
        filename: z.string().trim().min(1).max(200),
        mime_type: z.string().max(100).optional(),
        content_text: z.string().max(2_000_000).optional().describe("Filindhold som tekst (fx .md, .txt, .csv)."),
        content_base64: z.string().max(14_000_000).optional().describe("Filindhold som base64 (fx PDF)."),
      })
      .optional(),
    links: linkSchema,
  },
  annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
  handler: async ({ file, links, ...fields }, ctx) => {
    const sb = supabaseForUser(ctx);
    let path: string | null = null;
    if (file) {
      if (!file.content_text === !file.content_base64)
        throw new ToolError("Angiv enten content_text eller content_base64 for filen.");
      const body = file.content_text !== undefined
        ? new TextEncoder().encode(file.content_text)
        : Buffer.from(file.content_base64!, "base64");
      const { data: u } = await sb.auth.getUser();
      path = `${u.user?.id ?? "mcp"}/${crypto.randomUUID()}/${safeFileName(file.filename)}`;
      const { error: upErr } = await sb.storage.from("documents").upload(path, body, {
        contentType: file.mime_type ?? (file.content_text !== undefined ? "text/plain; charset=utf-8" : "application/octet-stream"),
      });
      if (upErr) throw new ToolError(`Upload fejlede: ${upErr.message}`);
    }
    const { data: doc, error } = await sb
      .from("documents")
      .insert({ ...fields, upload_date: fields.upload_date ?? new Date().toISOString().slice(0, 10), file_url: path })
      .select("id")
      .single();
    if (error) throw new ToolError(error.message);
    if (links?.length) {
      const { error: le } = await sb.from("document_links").insert(links.map((l) => ({ ...l, document_id: doc.id })));
      if (le) throw new ToolError(le.message);
    }
    const { data: full } = await sb.from("documents").select(DOC_SELECT).eq("id", doc.id).single();
    return json({ created: full });
  },
});
