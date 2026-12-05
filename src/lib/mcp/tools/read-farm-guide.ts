import { defineTool, ToolError } from '@lovable.dev/mcp-js';
import { z } from 'zod';
import { supabaseForUser, json } from '../supabase';
export default defineTool({
 name: 'read_farm_guide', title: 'Læs en gårdvejledning', description: 'Læs en vejlednings instruktioner og metadata samt hent et privat link til foto eller video, gyldigt i 10 minutter. Instruktionsteksten kan indeholde en AI-transskription, hvis brugeren har valgt det.',
 inputSchema: { id: z.string().uuid().describe('Vejledningens id') },
 annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
 handler: async ({ id }, ctx) => {
   const sb = supabaseForUser(ctx);
   const { data, error } = await sb.from('farm_guides').select('*,buildings(name),machines(name)').eq('id', id).single();
   if (error) throw new ToolError(error.message);
   const signed = await sb.storage.from('farm-guides').createSignedUrl(data.file_path, 600);
   if (signed.error) throw new ToolError(signed.error.message);
   return json({ guide: data, media_url: signed.data.signedUrl, expires_in_seconds: 600 });
 }
});
