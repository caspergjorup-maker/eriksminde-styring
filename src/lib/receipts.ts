import { z } from 'zod';

/** Receipts are bookkeeping papers, so they get a private bucket of their own. */
export const RECEIPT_BUCKET = 'receipts';
export const RECEIPT_MAX_BYTES = 25 * 1024 * 1024;
export const RECEIPT_MIMES = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif', 'application/pdf'] as const;
export type ReceiptMime = (typeof RECEIPT_MIMES)[number];
export const RECEIPT_EXTENSIONS: Record<ReceiptMime, string> = {
  'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/heic': 'heic', 'image/heif': 'heif', 'application/pdf': 'pdf',
};

export function isReceiptMime(type: string): type is ReceiptMime {
  return RECEIPT_MIMES.some(m => m === type);
}

export function validateReceiptFile(file: { size: number; type: string }) {
  if (!isReceiptMime(file.type)) throw new Error('Vælg et billede eller en PDF.');
  if (file.size === 0) throw new Error('Filen er tom.');
  if (file.size > RECEIPT_MAX_BYTES) throw new Error('Filen er større end 25 MB.');
}

const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Ugyldig dato').refine(v => !Number.isNaN(Date.parse(`${v}T00:00:00Z`)), 'Ugyldig dato');
const amountSchema = z.number().min(0, 'Beløbet kan ikke være negativt').max(100_000_000, 'Beløbet er for stort').nullable();
const merchantSchema = z.string().trim().max(200, 'Butikkens navn er for langt');
const noteSchema = z.string().trim().max(2000, 'Bemærkningen er for lang');

/** Only the picture is required: amount, shop and note may be filled in later at the computer. */
export const receiptCreateSchema = z.object({
  file_path: z.string().regex(/^[a-f0-9-]{36}\/[a-f0-9-]{36}\.[a-z0-9]+$/),
  mime_type: z.enum(RECEIPT_MIMES),
  file_size: z.number().int().positive().max(RECEIPT_MAX_BYTES),
  receipt_date: dateSchema.optional(),
  amount: amountSchema.default(null),
  merchant: merchantSchema.default(''),
  note: noteSchema.default(''),
});

export const receiptUpdateSchema = z.object({
  id: z.guid(),
  receipt_date: dateSchema.optional(),
  amount: amountSchema.optional(),
  merchant: merchantSchema.optional(),
  note: noteSchema.optional(),
  in_dinero: z.boolean().optional(),
});

/** Reads an amount typed the Danish way ("449,95", "1.234,50", "449 kr"); empty means not filled in. */
export function parseAmount(text: string): number | null {
  const cleaned = text.replace(/kr\.?/gi, '').replace(/\s/g, '');
  if (cleaned === '') return null;
  const normalised = cleaned.includes(',')
    ? cleaned.replace(/\./g, '').replace(',', '.')
    : /^\d{1,3}(\.\d{3})+$/.test(cleaned) ? cleaned.replace(/\./g, '') : cleaned;
  if (!/^\d+(\.\d{1,2})?$/.test(normalised)) throw new Error('Skriv beløbet som tal, fx 449,95');
  return Number(normalised);
}

export function formatAmount(amount: number | null): string {
  return amount === null ? '—' : amount.toLocaleString('da-DK', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/** Today's date on this device as YYYY-MM-DD. */
export function todayLocal(now: Date = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
}

/** What is still waiting to be put into Dinero, and how much of it has an amount. */
export function receiptSummary(rows: Array<{ in_dinero: boolean; amount: number | null }>) {
  const missing = rows.filter(r => !r.in_dinero);
  return {
    total: rows.length,
    missing: missing.length,
    missingAmount: missing.reduce((s, r) => s + (r.amount ?? 0), 0),
    missingWithoutAmount: missing.filter(r => r.amount === null).length,
    done: rows.length - missing.length,
  };
}
