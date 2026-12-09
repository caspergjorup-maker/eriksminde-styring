import { defineTool, ToolError } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { supabaseForUser, json } from "../supabase";
import {
  optionalContractFields,
  prepareContractUpdate,
  validateContractUnit,
  contractWriteAnnotations,
} from "./contract-shared";

export default defineTool({
  name: "update_contract",
  title: "Ret aftale",
  description:
    "Ret de angivne felter på en eksisterende aftale. Udeladte felter bevares; null fjerner valgfrie oplysninger. Ændrer ikke budget eller fakturaer og kan ikke slette aftalen.",
  inputSchema: { id: z.uuid().describe("Aftalens UUID fra contracts."), ...optionalContractFields },
  annotations: { ...contractWriteAnnotations, idempotentHint: true },
  handler: async ({ id, ...input }, ctx) => {
    const sb = supabaseForUser(ctx);
    const { data: existing, error: readError } = await sb
      .from("contracts")
      .select()
      .eq("id", id)
      .maybeSingle();
    if (readError) throw new ToolError(readError.message);
    if (!existing)
      throw new ToolError("Aftalen blev ikke fundet, eller du har ikke adgang til den.");
    const { patch, merged } = prepareContractUpdate(existing, input);
    await validateContractUnit(sb, merged);
    const { data, error } = await sb
      .from("contracts")
      .update(patch)
      .eq("id", id)
      .eq("updated_at", existing.updated_at)
      .select()
      .maybeSingle();
    if (error) throw new ToolError(error.message);
    if (!data)
      throw new ToolError(
        "Aftalen blev ændret imens eller er ikke længere tilgængelig. Hent den igen og prøv på ny.",
      );
    return json({ updated: data });
  },
});
