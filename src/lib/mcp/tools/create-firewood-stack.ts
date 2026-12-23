import { defineTool, ToolError } from '@lovable.dev/mcp-js';
import { json, supabaseForUser } from '../supabase';
import { createFirewood, firewoodCreateSchema } from './firewood-shared';

export default defineTool({
  name: 'create_firewood_stack',
  title: 'Opret brændestabel',
  description: 'Opret en brændestabel med navn, bygning, placering, træsort, rummeter, status, kløvningsår og note. wood_type: boeg, eg, ask, birk, naal, blandet, andet. status: toerrer, klar, opbrugt. Alle felter er valgfrie som i appen.',
  inputSchema: firewoodCreateSchema.shape,
  annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: false },
  handler: async (fields, ctx) => {
    const userId = ctx.getUserId();
    if (!userId) throw new ToolError('Log ind for at oprette en brændestabel.');
    return json({ created: await createFirewood(supabaseForUser(ctx), userId, fields) });
  },
});