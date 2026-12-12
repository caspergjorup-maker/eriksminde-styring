import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { PHOTO_BUCKET, photoCreateSchema, photoTargetSchema } from './asset-photos';
import { resolveCreatorNames } from './creators.server';

export type AssetPhoto = {
  id: string;
  note: string;
  created_at: string;
  created_by: string;
  creator_name: string | null;
  /** Short-lived link to the image; null when the file could not be found. */
  url: string | null;
};

export const listAssetPhotos = createServerFn({ method: 'GET' })
  .middleware([requireSupabaseAuth])
  .inputValidator((v: unknown) => photoTargetSchema.parse(v))
  .handler(async ({ data, context }): Promise<AssetPhoto[]> => {
    const sb = context.supabase;
    const { data: rows, error } = await sb
      .from('asset_photos')
      .select('id, note, file_path, created_at, created_by')
      .eq(data.kind === 'building' ? 'building_id' : 'machine_id', data.id)
      .order('created_at', { ascending: false })
      .limit(300);
    if (error) throw new Error(error.message);
    if (!rows || rows.length === 0) return [];
    const [signed, names] = await Promise.all([
      sb.storage.from(PHOTO_BUCKET).createSignedUrls(rows.map(r => r.file_path), 7200),
      resolveCreatorNames(sb, rows.map(r => r.created_by)),
    ]);
    const urls = new Map((signed.data ?? []).map(s => [s.path, s.error ? null : s.signedUrl]));
    return rows.map(r => ({
      id: r.id,
      note: r.note,
      created_at: r.created_at,
      created_by: r.created_by,
      creator_name: names.get(r.created_by) ?? null,
      url: urls.get(r.file_path) ?? null,
    }));
  });

export const createAssetPhoto = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((v: unknown) => photoCreateSchema.parse(v))
  .handler(async ({ data, context }) => {
    const { kind, id, file_path, ...rest } = data;
    if (!file_path.startsWith(`${context.userId}/`)) throw new Error('Ugyldig filplacering');
    const slash = file_path.lastIndexOf('/');
    const fileName = file_path.slice(slash + 1);
    const { data: objects, error: objectError } = await context.supabase.storage
      .from(PHOTO_BUCKET)
      .list(file_path.slice(0, slash), { search: fileName, limit: 1 });
    if (objectError || !objects?.some(o => o.name === fileName)) throw new Error('Billedet blev ikke uploadet. Prøv igen.');
    const { data: row, error } = await context.supabase
      .from('asset_photos')
      .insert({
        ...rest,
        file_path,
        building_id: kind === 'building' ? id : null,
        machine_id: kind === 'machine' ? id : null,
        created_by: context.userId,
      })
      .select('id')
      .single();
    if (error) throw new Error(error.message);
    return row;
  });

export const deleteAssetPhoto = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((v: unknown) => z.object({ id: z.guid() }).parse(v))
  .handler(async ({ data, context }) => {
    const { data: rows, error } = await context.supabase.from('asset_photos').delete().eq('id', data.id).select('file_path');
    if (error) throw new Error(error.message);
    const row = rows?.[0];
    if (!row) throw new Error('Du kan kun slette billeder, du selv har taget.');
    // The file is removed after the row, since a stored file can only be cleared once nothing uses it.
    const { error: fileError } = await context.supabase.storage.from(PHOTO_BUCKET).remove([row.file_path]);
    if (fileError) console.error('asset photo file cleanup failed', fileError.message);
    return { id: data.id };
  });
