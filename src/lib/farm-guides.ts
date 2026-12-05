import { z } from 'zod';

export const GUIDE_CATEGORIES = { generelt: 'Generelt', maskine: 'Maskiner', bygning: 'Bygninger', forsyning: 'Forsyning & installationer', mark: 'Marker' };
export const GUIDE_MAX_BYTES = 50 * 1024 * 1024;
export const GUIDE_MIMES = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif', 'video/mp4', 'video/quicktime', 'video/webm'] as const;
export const guideMetadataSchema = z.object({
  title: z.string().trim().min(1, 'Skriv en titel').max(200),
  category: z.enum(['generelt', 'maskine', 'bygning', 'forsyning', 'mark']),
  notes: z.string().max(30000),
  tags: z.array(z.string().trim().min(1).max(60)).max(30),
  building_id: z.string().uuid().nullable(),
  machine_id: z.string().uuid().nullable(),
});
export const guideCreateSchema = guideMetadataSchema.extend({
  file_path: z.string().regex(/^[a-f0-9-]{36}\/[a-f0-9-]{36}\.[a-z0-9]+$/).nullable(),
  media_type: z.enum(['video', 'image']).nullable(),
  mime_type: z.enum(GUIDE_MIMES).nullable(),
  file_size: z.number().int().positive().max(GUIDE_MAX_BYTES).nullable(),
}).superRefine((v, ctx) => {
  const mediaValues = [v.file_path, v.media_type, v.mime_type, v.file_size];
  const present = mediaValues.filter(value => value !== null).length;
  if (present === 0) return;
  if (present !== 4) {
    ctx.addIssue({ code: 'custom', message: 'Medieoplysningerne er ufuldstændige' });
    return;
  }
  if (v.media_type && v.mime_type && !v.mime_type.startsWith(v.media_type === 'video' ? 'video/' : 'image/')) {
    ctx.addIssue({ code: 'custom', message: 'Filtypen stemmer ikke' });
  }
});
export type GuideMetadata = z.infer<typeof guideMetadataSchema>;
export function validateGuideFile(file: { size: number; type: string }) {
  if (!GUIDE_MIMES.some(m => m === file.type)) throw new Error('Vælg et foto (JPEG, PNG, WebP eller HEIC) eller en video (MP4, MOV eller WebM).');
  if (file.size === 0) throw new Error('Filen er tom.');
  if (file.size > GUIDE_MAX_BYTES) throw new Error('Filen er større end 50 MB. Vælg et kortere klip eller en mindre fil.');
}
