import { test, expect } from 'bun:test';
import { parseAmount, receiptCreateSchema, receiptSummary, receiptUpdateSchema, validateReceiptFile } from './receipts';

const path = '11111111-1111-4111-8111-111111111111/22222222-2222-4222-8222-222222222222.jpg';
const base = { file_path: path, mime_type: 'image/jpeg', file_size: 1000 };

test('en kvittering kan gemmes med kun billedet; beløb, butik og bemærkning er valgfrie', () => {
  const parsed = receiptCreateSchema.parse(base);
  expect(parsed.amount).toBeNull();
  expect(parsed.merchant).toBe('');
  expect(parsed.note).toBe('');
  expect(receiptCreateSchema.safeParse({ ...base, amount: 449.95, merchant: 'Stark' }).success).toBe(true);
});
test('negative beløb og filer uden for egen mappe afvises', () => {
  expect(receiptCreateSchema.safeParse({ ...base, amount: -1 }).success).toBe(false);
  expect(receiptCreateSchema.safeParse({ ...base, file_path: '../andet/sted.jpg' }).success).toBe(false);
  expect(receiptUpdateSchema.safeParse({ id: '33333333-3333-4333-8333-333333333333', receipt_date: '2026-13-45' }).success).toBe(false);
});
test('billeder og PDF accepteres, video og tomme filer afvises', () => {
  expect(() => validateReceiptFile({ size: 100, type: 'image/jpeg' })).not.toThrow();
  expect(() => validateReceiptFile({ size: 100, type: 'application/pdf' })).not.toThrow();
  expect(() => validateReceiptFile({ size: 100, type: 'video/mp4' })).toThrow();
  expect(() => validateReceiptFile({ size: 0, type: 'image/jpeg' })).toThrow();
});
test('beløb læses på dansk: komma er decimaltegn og punktum tusindtal', () => {
  expect(parseAmount('')).toBeNull();
  expect(parseAmount('  ')).toBeNull();
  expect(parseAmount('449,95')).toBe(449.95);
  expect(parseAmount('1.234,50')).toBe(1234.5);
  expect(parseAmount('1.234')).toBe(1234);
  expect(parseAmount('449.95')).toBe(449.95);
  expect(parseAmount('449 kr')).toBe(449);
  expect(() => parseAmount('ca. 400')).toThrow();
  expect(() => parseAmount('-50')).toThrow();
});
test('kun kvitteringer, der ikke er uploadet til Dinero, tæller som manglende', () => {
  const s = receiptSummary([
    { in_dinero: false, amount: 100 },
    { in_dinero: false, amount: null },
    { in_dinero: true, amount: 999 },
  ]);
  expect(s).toEqual({ total: 3, missing: 2, missingAmount: 100, missingWithoutAmount: 1, done: 1 });
});
