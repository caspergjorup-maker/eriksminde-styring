import { defineTool } from '@lovable.dev/mcp-js';
import { z } from 'zod';
import { supabaseForUser } from '../supabase';
import { readFirewoodPhoto } from './firewood-shared';

export default defineTool({
  name: 'read_firewood_photo',
  title: 'Læs billede af brændestabel',
  description: 'Hent stablens metadata og billede som billedindhold samt et downloadlink, der virker i 10 minutter. Store billeder returneres kun som link, ligesom read_document.',
  inputSchema: { id: z.guid().describe('Stablens UUID i firewood_stacks.') },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async ({ id }, ctx) => readFirewoodPhoto(supabaseForUser(ctx), id),
});