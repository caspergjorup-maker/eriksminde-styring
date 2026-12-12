import { z } from 'zod';
import { looseId } from './ids';

/** Photos of buildings and machines share the private bucket used for guide media. */
export const PHOTO_BUCKET = 'farm-guides';
export const PHOTO_MAX_BYTES = 25 * 1024 * 1024;
export const PHOTO_MIMES = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'] as const;
export const PHOTO_EXTENSIONS: Record<(typeof PHOTO_MIMES)[number], string> = {
  'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/heic': 'heic', 'image/heif': 'heif',
};
export const PHOTO_KIND_LABEL = { building: 'Bygning', machine: 'Maskine' } as const;

/** A photo belongs to exactly one building or one machine. */
export const photoTargetSchema = z.object({ kind: z.enum(['building', 'machine']), id: looseId() });
export type PhotoTarget = z.infer<typeof photoTargetSchema>;

export const photoCreateSchema = photoTargetSchema.extend({
  note: z.string().trim().max(2000, 'Bemærkningen er for lang'),
  file_path: z.string().regex(/^[a-f0-9-]{36}\/[a-f0-9-]{36}\.[a-z0-9]+$/),
  mime_type: z.enum(PHOTO_MIMES),
  file_size: z.number().int().positive().max(PHOTO_MAX_BYTES),
});

export function isPhotoMime(type: string): type is (typeof PHOTO_MIMES)[number] {
  return PHOTO_MIMES.some(m => m === type);
}

export function validatePhotoFile(file: { size: number; type: string }) {
  if (!isPhotoMime(file.type)) throw new Error('Vælg et foto (JPEG, PNG, WebP eller HEIC).');
  if (file.size === 0) throw new Error('Billedet er tomt.');
  if (file.size > PHOTO_MAX_BYTES) throw new Error('Billedet er større end 25 MB.');
}
