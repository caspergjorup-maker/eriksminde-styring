import { defineTool, ToolError } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { supabaseForUser } from "../supabase";
import { DOC_SELECT } from "./document-shared";

const MAX_INLINE = 8 * 1024 * 1024;

export default defineTool({
  name: "read_document",
  title: "Læs dokument",
  description:
    "Hent ét dokument med metadata og selve filens indhold: tekstfiler som tekst, PDF og billeder som fil. Indeholder også et downloadlink, der virker i 10 minutter.",
  inputSchema: { id: z.string().uuid().describe("Dokumentets UUID.") },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async ({ id }, ctx) => {
    const sb = supabaseForUser(ctx);
    const { data: doc, error } = await sb.from("documents").select(DOC_SELECT).eq("id", id).single();
    if (error) throw new ToolError(error.message);
    const meta = { type: "text" as const, text: JSON.stringify(doc, null, 2) };
    if (!doc.file_url) return { content: [meta, { type: "text" as const, text: "Dokumentet har ingen fil." }] };

    const { data: signed } = await sb.storage.from("documents").createSignedUrl(doc.file_url, 600);
    const { data: blob, error: dlErr } = await sb.storage.from("documents").download(doc.file_url);
    if (dlErr || !blob) throw new ToolError(`Filen kunne ikke hentes: ${dlErr?.message ?? "ukendt fejl"}`);
    const mime = blob.type || "application/octet-stream";
    const link = { type: "text" as const, text: `Downloadlink (10 min): ${signed?.signedUrl ?? "ikke tilgængeligt"}` };

    if (mime.startsWith("text/") || /json|xml|csv/.test(mime) || /\.(txt|md|csv|json)$/i.test(doc.file_url)) {
      const text = await blob.text();
      return { content: [meta, link, { type: "text" as const, text: text.slice(0, 200_000) }] };
    }
    if (blob.size > MAX_INLINE) return { content: [meta, link, { type: "text" as const, text: "Filen er for stor til at sendes direkte; brug downloadlinket." }] };
    const b64 = Buffer.from(await blob.arrayBuffer()).toString("base64");
    if (mime.startsWith("image/")) return { content: [meta, link, { type: "image" as const, data: b64, mimeType: mime }] };
    return {
      content: [meta, link, { type: "resource" as const, resource: { uri: `document://${id}`, mimeType: mime, blob: b64 } }],
    };
  },
});
