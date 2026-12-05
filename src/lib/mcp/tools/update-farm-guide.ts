import { defineTool, ToolError } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { supabaseForUser, json, cleanFields } from "../supabase";
import { GUIDE_CATEGORIES } from "./guide-shared";

export default defineTool({
  name: "update_farm_guide",
  title: "Ret vejledning i Vidensbanken",
  description:
    "Ret titel, kategori, instruktionstekst, tags eller tilknytning på en eksisterende vejledning. Et eventuelt foto eller video bevares urørt. Returnerer den opdaterede vejledning.",
  inputSchema: {
    id: z.string().uuid().describe("Vejledningens id"),
    title: z.string().trim().min(1).max(200).optional(),
    category: z.enum(GUIDE_CATEGORIES).optional(),
    notes: z.string().max(30000).optional().describe("Instruktion / tjekliste. Feltet erstatter den gamle tekst."),
    tags: z.array(z.string().trim().min(1).max(60)).max(30).optional(),
    building_id: z.string().uuid().nullable().optional(),
    machine_id: z.string().uuid().nullable().optional(),
  },
  annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  handler: async ({ id, building_id, machine_id, ...fields }, ctx) => {
    if (building_id && machine_id) throw new ToolError("Vælg enten en bygning eller en maskine.");
    const payload = cleanFields({ ...fields, building_id, machine_id });
    if (!Object.keys(payload).length) throw new ToolError("Angiv mindst ét felt at rette.");
    const sb = supabaseForUser(ctx);
    const { error } = await sb.from("farm_guides").update(payload).eq("id", id);
    if (error) throw new ToolError(error.message);
    const { data, error: readError } = await sb
      .from("farm_guides")
      .select("*, buildings(name), machines(name)")
      .eq("id", id)
      .single();
    if (readError) throw new ToolError(readError.message);
    return json({ updated: data });
  },
});
