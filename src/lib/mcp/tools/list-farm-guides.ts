import { defineTool, ToolError } from '@lovable.dev/mcp-js';
import { z } from 'zod';
import { supabaseForUser, json } from '../supabase';
export default defineTool({
 name: 'list_farm_guides', title: 'Søg i Vidensbanken', description: 'Find gårdens vejledninger, instruktioner og tags, med kobling til bygning eller maskine. Noter kan indeholde AI-transskription af videoer.',
 inputSchema: { search: z.string().max(100).optional(), category: z.enum(['generelt','maskine','bygning','forsyning','mark']).optional(), limit: z.number().int().min(1).max(100).optional() },
 annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
 handler: async ({ search, category, limit }, ctx) => {
   let q = supabaseForUser(ctx).from('farm_guides').select('id,title,category,notes,tags,building_id,machine_id,media_type,created_at,buildings(name),machines(name)').order('created_at', { ascending: false }).limit(limit ?? 50);
   if (category) q = q.eq('category', category);
   if (search) { const s = search.replace(/[^\p{L}\p{N}\s-]/gu, ' ').trim(); if (s) q = q.or(`title.ilike.%${s}%,notes.ilike.%${s}%`); }
   const { data, error } = await q; if (error) throw new ToolError(error.message); return json({ guides: data });
 }
});
