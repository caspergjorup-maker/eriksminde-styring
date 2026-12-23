import { ToolError } from '@lovable.dev/mcp-js';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';
import { PHOTO_BUCKET } from '@/lib/asset-photos';
import { stackCreateSchema, stackUpdateSchema } from '@/lib/firewood';
import { cleanFields } from '../supabase';

export const firewoodCreateSchema = stackCreateSchema.omit({ photo: true }).strict();
export const firewoodUpdateSchema = stackUpdateSchema.omit({ photo: true }).strict();
export const FIREWOOD_SELECT = 'id, name, building_id, location_note, wood_type, volume_rm, status, split_year, note, file_path, mime_type, file_size, created_by, created_at, updated_at';
export const PHOTO_LINK_SECONDS = 600;
const MAX_INLINE = 8 * 1024 * 1024;
type Client = SupabaseClient<Database>;

export function prepareFirewoodUpdate(input: unknown) {
  const { id, ...fields } = firewoodUpdateSchema.parse(input);
  const patch = cleanFields(fields);
  if (!Object.keys(patch).length) throw new ToolError('Angiv mindst ét felt, der skal opdateres.');
  return { id, patch };
}

/** Uses the caller's RLS-scoped client for both metadata and private media. */
export async function readFirewoodPhoto(sb: Client, id: string) {
  const { data: stack, error } = await sb.from('firewood_stacks').select(FIREWOOD_SELECT).eq('id', id).maybeSingle();
  if (error) throw new ToolError(error.message);
  if (!stack) throw new ToolError('Stablen findes ikke eller er ikke tilgængelig.');
  const meta = { type: 'text' as const, text: JSON.stringify(stack, null, 2) };
  if (!stack.file_path) return { content: [meta, { type: 'text' as const, text: 'Stablen har intet billede.' }] };

  const bucket = sb.storage.from(PHOTO_BUCKET);
  const { data: signed, error: signError } = await bucket.createSignedUrl(stack.file_path, PHOTO_LINK_SECONDS);
  if (signError || !signed) throw new ToolError(`Downloadlinket kunne ikke oprettes: ${signError?.message ?? 'ukendt fejl'}`);
  const { data: blob, error: downloadError } = await bucket.download(stack.file_path);
  if (downloadError || !blob) throw new ToolError(`Billedet kunne ikke hentes: ${downloadError?.message ?? 'ukendt fejl'}`);
  const link = { type: 'text' as const, text: `Downloadlink (10 min): ${signed.signedUrl}` };
  if (blob.size > MAX_INLINE) return { content: [meta, link, { type: 'text' as const, text: 'Billedet er for stort til at sendes direkte; brug downloadlinket.' }] };
  const mime = stack.mime_type || blob.type;
  if (!mime.startsWith('image/')) throw new ToolError('Stablens fil er ikke et billede.');
  return { content: [meta, link, { type: 'image' as const, data: Buffer.from(await blob.arrayBuffer()).toString('base64'), mimeType: mime }] };
}

export async function createFirewood(sb: Client, userId: string, input: unknown) {
  const fields = firewoodCreateSchema.parse(input);
  const { data, error } = await sb.from('firewood_stacks').insert({ ...fields, created_by: userId }).select(FIREWOOD_SELECT).single();
  if (error) throw new ToolError(error.message);
  return data;
}

export async function updateFirewood(sb: Client, input: unknown) {
  const { id, patch } = prepareFirewoodUpdate(input);
  const { data, error } = await sb.from('firewood_stacks').update(patch).eq('id', id).select(FIREWOOD_SELECT).maybeSingle();
  if (error) throw new ToolError(error.message);
  if (!data) throw new ToolError('Stablen findes ikke eller er ikke tilgængelig.');
  return data;
}