import { supabase } from '@/integrations/supabase/client';
import { shrinkPhoto } from '@/components/asset-photos/photo-upload';
import { RECEIPT_BUCKET, RECEIPT_EXTENSIONS, isReceiptMime, validateReceiptFile } from '@/lib/receipts';

export const receiptsKey = ['receipts'] as const;

export type ReceiptFields = { receipt_date?: string; amount?: number | null; merchant?: string; note?: string };
type CreateFn = (args: { data: ReceiptFields & { file_path: string; mime_type: string; file_size: number } }) => Promise<unknown>;

/** Uploads one receipt to the signed-in user's folder and records it; pictures are shrunk first so phones stay fast. */
export async function uploadReceipt(file: File, fields: ReceiptFields, create: CreateFn) {
  validateReceiptFile(file);
  const upload = file.type === 'application/pdf' ? file : await shrinkPhoto(file);
  if (!isReceiptMime(upload.type)) throw new Error('Vælg et billede eller en PDF.');
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) throw new Error('Log ind igen for at gemme.');
  const path = `${data.user.id}/${crypto.randomUUID()}.${RECEIPT_EXTENSIONS[upload.type]}`;
  const { error: uploadError } = await supabase.storage.from(RECEIPT_BUCKET).upload(path, upload, { contentType: upload.type, upsert: false });
  if (uploadError) throw new Error(`Upload mislykkedes: ${uploadError.message}`);
  try {
    await create({ data: { ...fields, file_path: path, mime_type: upload.type, file_size: upload.size } });
  } catch (e) {
    await supabase.storage.from(RECEIPT_BUCKET).remove([path]);
    throw e;
  }
}
