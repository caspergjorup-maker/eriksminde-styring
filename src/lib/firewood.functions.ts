import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import type { Database } from '@/integrations/supabase/types';
import { PHOTO_BUCKET } from './asset-photos';
import { resolveCreatorNames } from './creators.server';
import { stackCreateSchema, stackUpdateSchema } from './firewood';

export type FirewoodStack = {
  id: string;
  name: string;
  building_id: string | null;
  building_name: string | null;
  location_note: string;
  wood_type: string;
  volume_rm: number | null;
  status: string;
  split_year: number | null;
  note: string;
  created_at: string;
  created_by: string;
  creator_name: string | null;
  /** Short-lived link to the picture; null when the stack has none or the file is missing. */
  url: string | null;
};

type Client = import('@supabase/supabase-js').SupabaseClient<Database>;

async function assertUploaded(sb: Client, userId: string, filePath: string) {
  if (!filePath.startsWith(`${userId}/`)) throw new Error('Ugyldig filplacering');
  const slash = filePath.lastIndexOf('/');
  const fileName = filePath.slice(slash + 1);
  const { data, error } = await sb.storage.from(PHOTO_BUCKET).list(filePath.slice(0, slash), { search: fileName, limit: 1 });
  if (error || !data?.some(o => o.name === fileName)) throw new Error('Billedet blev ikke uploadet. Prøv igen.');
}

const saveError = (e: { code?: string; message: string }) =>
  new Error(e.code === '23503' ? 'Bygningen findes ikke længere. Vælg en anden.' : e.message);

export const listFirewoodStacks = createServerFn({ method: 'GET' })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<FirewoodStack[]> => {
    const sb = context.supabase;
    const { data: rows, error } = await sb
      .from('firewood_stacks')
      .select('id, name, building_id, location_note, wood_type, volume_rm, status, split_year, note, file_path, created_at, created_by, buildings(name)')
      .order('created_at', { ascending: false })
      .order('id')
      .limit(500);
    if (error) throw new Error(error.message);
    if (!rows || rows.length === 0) return [];
    const paths = rows.flatMap(r => (r.file_path ? [r.file_path] : []));
    const [signed, names] = await Promise.all([
      paths.length > 0 ? sb.storage.from(PHOTO_BUCKET).createSignedUrls(paths, 7200) : Promise.resolve({ data: [] }),
      resolveCreatorNames(sb, rows.map(r => r.created_by)),
    ]);
    const urls = new Map((signed.data ?? []).map(s => [s.path, s.error ? null : s.signedUrl]));
    return rows.map(r => ({
      id: r.id,
      name: r.name,
      building_id: r.building_id,
      building_name: r.buildings?.name ?? null,
      location_note: r.location_note,
      wood_type: r.wood_type,
      volume_rm: r.volume_rm,
      status: r.status,
      split_year: r.split_year,
      note: r.note,
      created_at: r.created_at,
      created_by: r.created_by,
      creator_name: names.get(r.created_by) ?? null,
      url: r.file_path ? (urls.get(r.file_path) ?? null) : null,
    }));
  });

export const createFirewoodStack = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((v: unknown) => stackCreateSchema.parse(v))
  .handler(async ({ data, context }) => {
    const { photo, ...rest } = data;
    if (photo) await assertUploaded(context.supabase, context.userId, photo.file_path);
    const { data: row, error } = await context.supabase
      .from('firewood_stacks')
      .insert({ ...rest, ...(photo ?? {}), created_by: context.userId })
      .select('id')
      .single();
    if (error) throw saveError(error);
    return row;
  });

export const updateFirewoodStack = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((v: unknown) => stackUpdateSchema.parse(v))
  .handler(async ({ data, context }) => {
    const { id, photo, ...rest } = data;
    const sb = context.supabase;
    const patch = Object.fromEntries(Object.entries({ ...rest, ...(photo ?? {}) }).filter(([, v]) => v !== undefined)) as Database['public']['Tables']['firewood_stacks']['Update'];
    if (Object.keys(patch).length === 0) return { id };
    let oldPath: string | null = null;
    if (photo) {
      await assertUploaded(sb, context.userId, photo.file_path);
      const { data: current, error } = await sb.from('firewood_stacks').select('file_path').eq('id', id).maybeSingle();
      if (error) throw new Error(error.message);
      oldPath = current?.file_path ?? null;
    }
    const { data: rows, error } = await sb.from('firewood_stacks').update(patch).eq('id', id).select('id');
    if (error) throw saveError(error);
    if (!rows || rows.length === 0) throw new Error('Stablen findes ikke længere.');
    // The replaced picture is cleared after the row, since storage only lets go of files nothing uses.
    if (oldPath && oldPath !== photo?.file_path) {
      const { error: fileError } = await sb.storage.from(PHOTO_BUCKET).remove([oldPath]);
      if (fileError) console.error('firewood photo cleanup failed', fileError.message);
    }
    return { id };
  });

export const deleteFirewoodStack = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((v: unknown) => z.object({ id: z.guid() }).parse(v))
  .handler(async ({ data, context }) => {
    const { data: rows, error } = await context.supabase.from('firewood_stacks').delete().eq('id', data.id).select('file_path');
    if (error) throw new Error(error.message);
    const row = rows?.[0];
    if (!row) throw new Error('Du kan kun slette stabler, du selv har oprettet.');
    if (row.file_path) {
      const { error: fileError } = await context.supabase.storage.from(PHOTO_BUCKET).remove([row.file_path]);
      if (fileError) console.error('firewood photo cleanup failed', fileError.message);
    }
    return { id: data.id };
  });
