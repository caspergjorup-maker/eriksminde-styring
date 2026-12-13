import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { RECEIPT_BUCKET, receiptCreateSchema, receiptUpdateSchema } from './receipts';
import { resolveCreatorNames } from './creators.server';

export type Receipt = {
  id: string;
  receipt_date: string;
  amount: number | null;
  merchant: string;
  note: string;
  in_dinero: boolean;
  dinero_marked_at: string | null;
  mime_type: string;
  created_at: string;
  created_by: string;
  creator_name: string | null;
  /** Short-lived link to the picture or PDF; null when the file could not be found. */
  url: string | null;
};

export const listReceipts = createServerFn({ method: 'GET' })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<Receipt[]> => {
    const sb = context.supabase;
    const { data: rows, error } = await sb
      .from('receipts')
      .select('id, receipt_date, amount, merchant, note, in_dinero, dinero_marked_at, mime_type, file_path, created_at, created_by')
      .order('receipt_date', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(1000);
    if (error) throw new Error(error.message);
    if (!rows || rows.length === 0) return [];
    const [signed, names] = await Promise.all([
      sb.storage.from(RECEIPT_BUCKET).createSignedUrls(rows.map(r => r.file_path), 7200),
      resolveCreatorNames(sb, rows.map(r => r.created_by)),
    ]);
    const urls = new Map((signed.data ?? []).map(s => [s.path, s.error ? null : s.signedUrl]));
    return rows.map(({ file_path, ...r }) => ({
      ...r,
      amount: r.amount === null ? null : Number(r.amount),
      creator_name: names.get(r.created_by) ?? null,
      url: urls.get(file_path) ?? null,
    }));
  });

export const createReceipt = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((v: unknown) => receiptCreateSchema.parse(v))
  .handler(async ({ data, context }) => {
    const { file_path, receipt_date, ...rest } = data;
    if (!file_path.startsWith(`${context.userId}/`)) throw new Error('Ugyldig filplacering');
    const slash = file_path.lastIndexOf('/');
    const fileName = file_path.slice(slash + 1);
    const { data: objects, error: objectError } = await context.supabase.storage
      .from(RECEIPT_BUCKET)
      .list(file_path.slice(0, slash), { search: fileName, limit: 1 });
    if (objectError || !objects?.some(o => o.name === fileName)) throw new Error('Kvitteringen blev ikke uploadet. Prøv igen.');
    const { data: row, error } = await context.supabase
      .from('receipts')
      .insert({ ...rest, file_path, created_by: context.userId, ...(receipt_date ? { receipt_date } : {}) })
      .select('id')
      .single();
    if (error) throw new Error(error.message);
    return row;
  });

export const updateReceipt = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((v: unknown) => receiptUpdateSchema.parse(v))
  .handler(async ({ data, context }) => {
    const patch = {
      ...(data.receipt_date !== undefined ? { receipt_date: data.receipt_date } : {}),
      ...(data.amount !== undefined ? { amount: data.amount } : {}),
      ...(data.merchant !== undefined ? { merchant: data.merchant } : {}),
      ...(data.note !== undefined ? { note: data.note } : {}),
      ...(data.in_dinero !== undefined ? { in_dinero: data.in_dinero, dinero_marked_at: data.in_dinero ? new Date().toISOString() : null } : {}),
    };
    if (Object.keys(patch).length === 0) return { id: data.id };
    const { data: rows, error } = await context.supabase.from('receipts').update(patch).eq('id', data.id).select('id');
    if (error) throw new Error(error.message);
    if (!rows?.[0]) throw new Error('Kvitteringen findes ikke længere.');
    return { id: data.id };
  });

export const deleteReceipt = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((v: unknown) => z.object({ id: z.guid() }).parse(v))
  .handler(async ({ data, context }) => {
    const { data: rows, error } = await context.supabase.from('receipts').delete().eq('id', data.id).select('file_path');
    if (error) throw new Error(error.message);
    const row = rows?.[0];
    if (!row) throw new Error('Kun den, der har taget kvitteringen, eller en administrator kan slette den.');
    // The file goes after the row: storage only lets a file be cleared once no receipt uses it.
    const { error: fileError } = await context.supabase.storage.from(RECEIPT_BUCKET).remove([row.file_path]);
    if (fileError) console.error('receipt file cleanup failed', fileError.message);
    return { id: data.id };
  });
