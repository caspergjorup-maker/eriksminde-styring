import { defineTool, ToolError } from "@lovable.dev/mcp-js";
import { supabaseForUser, json } from "../supabase";
import {
  contractFields,
  optionalContractFields,
  prepareContractCreate,
  validateContractUnit,
  contractWriteAnnotations,
} from "./contract-shared";

export default defineTool({
  name: "create_contract",
  title: "Opret aftale",
  description:
    "Opret en jordforpagtning, bygningsleje, jagtleje eller anden aftale med beløb, betalingstermin og valgfrit kontraktdokument; ændrer ikke budget eller fakturaer.",
  inputSchema: {
    ...optionalContractFields,
    name: contractFields.name,
    kind: contractFields.kind,
    annual_amount: contractFields.annual_amount.optional(),
  },
  annotations: { ...contractWriteAnnotations, idempotentHint: false },
  handler: async (input, ctx) => {
    const sb = supabaseForUser(ctx);
    const values = prepareContractCreate(input);
    await validateContractUnit(sb, values);
    const { data, error } = await sb.from("contracts").insert(values).select().single();
    if (error) throw new ToolError(error.message);
    return json({ created: data });
  },
});
