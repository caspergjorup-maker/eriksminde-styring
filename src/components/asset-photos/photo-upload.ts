import { supabase } from '@/integrations/supabase/client';
import { PHOTO_BUCKET, PHOTO_EXTENSIONS, isPhotoMime, validatePhotoFile, type PhotoTarget } from '@/lib/asset-photos';

const MAX_SIDE = 2000;

/** Shrinks a phone photo so it uploads quickly on mobile data; falls back to the original file. */
export async function shrinkPhoto(file: File): Promise<File> {
  if (file.type === 'image/jpeg' && file.size < 700_000) return file;
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.82));
    if (!blob || blob.size === 0 || blob.size >= file.size) return file;
    return new File([blob], 'foto.jpg', { type: 'image/jpeg' });
  } catch {
    return file;
  }
}

type CreateFn = (args: { data: { kind: PhotoTarget['kind']; id: string; note: string; file_path: string; mime_type: string; file_size: number } }) => Promise<unknown>;

/** Uploads one photo to the signed-in user's folder and records it on the building or machine. */
export async function uploadAssetPhoto(file: File, target: PhotoTarget, note: string, create: CreateFn) {
  validatePhotoFile(file);
  const photo = await shrinkPhoto(file);
  if (!isPhotoMime(photo.type)) throw new Error('Vælg et foto (JPEG, PNG, WebP eller HEIC).');
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) throw new Error('Log ind igen for at gemme.');
  const path = `${data.user.id}/${crypto.randomUUID()}.${PHOTO_EXTENSIONS[photo.type]}`;
  const { error: uploadError } = await supabase.storage.from(PHOTO_BUCKET).upload(path, photo, { contentType: photo.type, upsert: false });
  if (uploadError) throw new Error(`Upload mislykkedes: ${uploadError.message}`);
  try {
    await create({ data: { ...target, note: note.trim(), file_path: path, mime_type: photo.type, file_size: photo.size } });
  } catch (e) {
    await supabase.storage.from(PHOTO_BUCKET).remove([path]);
    throw e;
  }
}
