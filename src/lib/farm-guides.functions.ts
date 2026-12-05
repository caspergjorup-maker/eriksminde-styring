import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { guideCreateSchema, guideMetadataSchema } from './farm-guides';

export const listFarmGuides = createServerFn({ method: 'GET' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const sb = context.supabase;
  const [guides, buildings, machines] = await Promise.all([
    sb.from('farm_guides').select('*, buildings(name), machines(name)', { count: 'exact' }).order('created_at', { ascending: false }).limit(500),
    sb.from('buildings').select('id,name').order('name').limit(500),
    sb.from('machines').select('id,name').order('name').limit(500),
  ]);
  for (const result of [guides, buildings, machines]) if (result.error) throw new Error(result.error.message);
  const ids = [...new Set((guides.data ?? []).map(g => g.created_by))];
  const profiles = ids.length ? await sb.from('profiles').select('id,display_name').in('id', ids) : { data: [], error: null };
  if (profiles.error) throw new Error(profiles.error.message);
  return { guides: (guides.data ?? []).map(g => ({ ...g, creator_name: profiles.data?.find(p => p.id === g.created_by)?.display_name ?? null })), buildings: buildings.data ?? [], machines: machines.data ?? [], total: guides.count ?? 0 };
});
export const createFarmGuide = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((v: unknown) => guideCreateSchema.parse(v)).handler(async ({ data, context }) => {
  const filePath = data.file_path;
  if (filePath) {
    if (!filePath.startsWith(`${context.userId}/`)) throw new Error('Ugyldig filplacering');
    const slash = filePath.lastIndexOf('/');
    const { data: objects, error: objectError } = await context.supabase.storage.from('farm-guides').list(filePath.slice(0, slash), { search: filePath.slice(slash + 1), limit: 1 });
    if (objectError || !objects?.some(o => o.name === filePath.slice(slash + 1))) throw new Error('Filen blev ikke uploadet. Prøv igen.');
  }
  const { data: row, error } = await context.supabase.from('farm_guides').insert({ ...data, created_by: context.userId }).select().single();
  if (error) throw new Error(error.message);
  return row;
});
export const updateFarmGuide = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((v: unknown) => guideMetadataSchema.extend({ id: z.string().uuid() }).parse(v)).handler(async ({ data, context }) => {
  const { id, ...fields } = data;
  const { data: row, error } = await context.supabase.from('farm_guides').update(fields).eq('id', id).select().single();
  if (error) throw new Error(error.message);
  return row;
});
export const transcribeFarmGuide = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((v: unknown) => z.object({ file_path: z.string().regex(/^[a-f0-9-]{36}\/[a-f0-9-]{36}\.[a-z0-9]+$/) }).parse(v)).handler(async ({ data, context }) => {
  const { transcribeGuideMedia } = await import('./guide-transcribe.server');
  return transcribeGuideMedia(context.supabase, data.file_path);
});
