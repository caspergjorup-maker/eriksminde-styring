import { z } from 'zod';
import { PHOTO_MAX_BYTES, PHOTO_MIMES } from './asset-photos';
import { looseId } from './ids';

/** Firewood stacks: client-safe rules shared by the Brænde page, the phone screen and the server. */
export const WOOD_TYPES = ['boeg', 'eg', 'ask', 'birk', 'naal', 'blandet', 'andet'] as const;
export type WoodType = (typeof WOOD_TYPES)[number];
export const WOOD_LABEL: Record<WoodType, string> = {
  boeg: 'Bøg', eg: 'Eg', ask: 'Ask', birk: 'Birk', naal: 'Nåletræ', blandet: 'Blandet', andet: 'Andet',
};

export const STACK_STATUSES = ['toerrer', 'klar', 'opbrugt'] as const;
export type StackStatus = (typeof STACK_STATUSES)[number];
export const STATUS_LABEL: Record<StackStatus, string> = { toerrer: 'Tørrer', klar: 'Klar til brug', opbrugt: 'Opbrugt' };

export const isWoodType = (v: string): v is WoodType => WOOD_TYPES.some(w => w === v);
export const isStackStatus = (v: string): v is StackStatus => STACK_STATUSES.some(s => s === v);

const photoSchema = z.object({
  file_path: z.string().regex(/^[a-f0-9-]{36}\/[a-f0-9-]{36}\.[a-z0-9]+$/),
  mime_type: z.enum(PHOTO_MIMES),
  file_size: z.number().int().positive().max(PHOTO_MAX_BYTES),
});
export type StackPhoto = z.infer<typeof photoSchema>;

const fields = {
  name: z.string().trim().max(120, 'Navnet er for langt'),
  building_id: looseId().nullable(),
  location_note: z.string().trim().max(200, 'Placeringen er for lang'),
  wood_type: z.enum(WOOD_TYPES),
  volume_rm: z.number().min(0, 'Mængden kan ikke være negativ').max(10000, 'Mængden er for stor').nullable(),
  status: z.enum(STACK_STATUSES),
  split_year: z.number().int().min(1990, 'Ugyldigt årstal').max(2100, 'Ugyldigt årstal').nullable(),
  note: z.string().trim().max(2000, 'Bemærkningen er for lang'),
};

/** Nothing is required on a stack, so it can be saved from the phone with only a picture. */
export const stackCreateSchema = z.object({
  name: fields.name.default(''),
  building_id: fields.building_id.default(null),
  location_note: fields.location_note.default(''),
  wood_type: fields.wood_type.default('blandet'),
  volume_rm: fields.volume_rm.default(null),
  status: fields.status.default('toerrer'),
  split_year: fields.split_year.default(null),
  note: fields.note.default(''),
  photo: photoSchema.nullable().default(null),
});
export type StackCreateInput = z.input<typeof stackCreateSchema>;

/** Only supplied fields change; a supplied photo replaces the current one. */
export const stackUpdateSchema = z.object({
  id: z.guid(),
  name: fields.name.optional(),
  building_id: fields.building_id.optional(),
  location_note: fields.location_note.optional(),
  wood_type: fields.wood_type.optional(),
  volume_rm: fields.volume_rm.optional(),
  status: fields.status.optional(),
  split_year: fields.split_year.optional(),
  note: fields.note.optional(),
  photo: photoSchema.optional(),
});
export type StackUpdateInput = z.input<typeof stackUpdateSchema>;

/** Reads "12,5" or "12.5" as rummeter; empty means not stated. */
export function parseVolume(text: string): number | null {
  const t = text.trim().replace(/\s/g, '');
  if (t === '') return null;
  if (!/^\d+([.,]\d+)?$/.test(t)) throw new Error('Skriv mængden som et tal, fx 12,5');
  const n = Number(t.replace(',', '.'));
  if (!Number.isFinite(n) || n > 10000) throw new Error('Mængden er for stor');
  return Math.round(n * 10) / 10;
}

export function parseYear(text: string): number | null {
  const t = text.trim();
  if (t === '') return null;
  const n = Number(t);
  if (!/^\d{4}$/.test(t) || n < 1990 || n > 2100) throw new Error('Skriv året med fire cifre, fx 2026');
  return n;
}

export const formatRm = (n: number) => n.toLocaleString('da-DK', { maximumFractionDigits: 1 });

/** The name shown for a stack: its own name, else wood type and building. */
export function stackTitle(s: { name: string; wood_type: string; building_name: string | null }): string {
  if (s.name.trim()) return s.name.trim();
  const wood = isWoodType(s.wood_type) ? WOOD_LABEL[s.wood_type] : 'Brænde';
  return s.building_name ? `${wood} – ${s.building_name}` : wood;
}

/** What is in stock: used-up stacks never count, and stacks without an amount are counted separately. */
export function stackTotals(stacks: { status: string; volume_rm: number | null }[]) {
  const t = { stacks: 0, onHand: 0, ready: 0, drying: 0, withoutVolume: 0, usedUp: 0 };
  for (const s of stacks) {
    if (s.status === 'opbrugt') { t.usedUp += 1; continue; }
    t.stacks += 1;
    if (s.volume_rm === null) { t.withoutVolume += 1; continue; }
    t.onHand += s.volume_rm;
    if (s.status === 'klar') t.ready += s.volume_rm; else t.drying += s.volume_rm;
  }
  return t;
}
