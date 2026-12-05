import { defineTool, ToolError } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { GUIDE_MIMES, GUIDE_MAX_BYTES } from "@/lib/farm-guides";
import { supabaseForUser, json } from "../supabase";
import { GUIDE_CATEGORIES, GUIDE_MIME_EXTENSIONS, decodeBase64, guideMediaTypeFor } from "./guide-shared";

const MIME_VALUES = GUIDE_MIMES as unknown as [string, ...string[]];

export default defineTool({
  name: "create_farm_guide",
  title: "Opret vejledning i Vidensbanken",
  description:
    "Opret en tekstbaseret vejledning i Vidensbanken med titel, kategori, instruktionstekst, tags og valgfri tilknytning til bygning eller maskine. Foto eller video er valgfrit og sendes som base64. Filer må maks. være 50 MB, men overfør ca. 9 MB som base64 – optag lange videoer i appen i stedet. Returnerer den oprettede vejledning.",
  inputSchema: {
    title: z.string().trim().min(1).max(200),
    category: z.enum(GUIDE_CATEGORIES).optional().describe("Standard: generelt."),
    notes: z.string().max(30000).optional().describe("Instruktion / tjekliste. Trin for trin passer godt."),
    tags: z.array(z.string().trim().min(1).max(60)).max(30).optional(),
    building_id: z.string().uuid().optional(),
    machine_id: z.string().uuid().optional(),
    file: z
      .object({
        mime_type: z.enum(MIME_VALUES).describe("JPEG, PNG, WebP, HEIC/HEIF, MP4, MOV eller WebM."),
        content_base64: z.string().min(1).max(12_000_000).describe("Filen som base64 (også med data:-præfiks)."),
      })
      .optional()
      .describe("Valgfrit foto eller video. Udelad feltet for en ren tekstvejledning."),
  },
  annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
  handler: async ({ file, building_id, machine_id, ...fields }, ctx) => {
    if (building_id && machine_id) throw new ToolError("Vælg enten en bygning eller en maskine.");
    const sb = supabaseForUser(ctx);
    const { data: userData, error: userError } = await sb.auth.getUser();
    if (userError || !userData.user) throw new ToolError("Login mangler. Log ind på Eriksminde igen.");
    const userId = userData.user.id;

    let media: { path: string; mime: (typeof GUIDE_MIMES)[number]; mediaType: "video" | "image"; size: number } | null = null;
    if (file) {
      let bytes: Uint8Array;
      try {
        bytes = decodeBase64(file.content_base64);
      } catch (e) {
        throw new ToolError(e instanceof Error ? e.message : "Filen kunne ikke læses.");
      }
      if (bytes.byteLength === 0) throw new ToolError("Filen er tom.");
      if (bytes.byteLength > GUIDE_MAX_BYTES)
        throw new ToolError("Filen er større end 50 MB. Vælg et kortere klip eller en mindre fil.");

      const mime = file.mime_type as (typeof GUIDE_MIMES)[number];
      const path = `${userId}/${crypto.randomUUID()}.${GUIDE_MIME_EXTENSIONS[mime]}`;
      const { error: uploadError } = await sb.storage
        .from("farm-guides")
        .upload(path, bytes, { contentType: mime, upsert: false });
      if (uploadError) throw new ToolError(`Upload fejlede: ${uploadError.message}`);
      media = { path, mime, mediaType: guideMediaTypeFor(mime), size: bytes.byteLength };
    }

    const { data: row, error } = await sb
      .from("farm_guides")
      .insert({
        ...fields,
        category: fields.category ?? "generelt",
        notes: fields.notes ?? "",
        tags: fields.tags ?? [],
        building_id: building_id ?? null,
        machine_id: machine_id ?? null,
        created_by: userId,
        file_path: media?.path ?? null,
        media_type: media?.mediaType ?? null,
        mime_type: media?.mime ?? null,
        file_size: media?.size ?? null,
      })
      .select("id")
      .single();
    if (error || !row) {
      if (media) await sb.storage.from("farm-guides").remove([media.path]);
      throw new ToolError(error?.message ?? "Vejledningen kunne ikke gemmes.");
    }

    const { data: guide, error: readError } = await sb
      .from("farm_guides")
      .select("*, buildings(name), machines(name)")
      .eq("id", row.id)
      .single();
    if (readError) throw new ToolError(readError.message);
    return json({ created: guide });
  },
});
