import { defineTool } from '@lovable.dev/mcp-js';
import { json, supabaseForUser } from '../supabase';
import { firewoodUpdateSchema, updateFirewood } from './firewood-shared';

export default defineTool({
  name: 'update_firewood_stack',
  title: 'Ret brændestabel',
  description: 'Ret navn, bygning, placering, træsort, rummeter, status, kløvningsår og note på en brændestabel. Udeladte felter og billedet bevares. null fjerner building_id, volume_rm eller split_year; tom tekst rydder tekstfelter. wood_type: boeg, eg, ask, birk, naal, blandet, andet. status: toerrer, klar, opbrugt.',
  inputSchema: firewoodUpdateSchema.shape,
  annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  handler: async (fields, ctx) => json({ updated: await updateFirewood(supabaseForUser(ctx), fields) }),
});