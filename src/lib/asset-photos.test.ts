import { test, expect } from 'bun:test';
import { PHOTO_MAX_BYTES, photoCreateSchema, validatePhotoFile } from './asset-photos';

const path = '11111111-1111-4111-8111-111111111111/22222222-2222-4222-8222-222222222222.jpg';
const base = { kind: 'building', id: '33333333-3333-4333-8333-333333333333', note: '', file_path: path, mime_type: 'image/jpeg', file_size: 1000 };

test('kun fotos accepteres, ikke video eller dokumenter', () => {
  expect(() => validatePhotoFile({ size: 100, type: 'image/jpeg' })).not.toThrow();
  expect(() => validatePhotoFile({ size: 100, type: 'image/heic' })).not.toThrow();
  expect(() => validatePhotoFile({ size: 100, type: 'video/mp4' })).toThrow();
  expect(() => validatePhotoFile({ size: 100, type: 'application/pdf' })).toThrow();
});
test('tomme og for store billeder afvises', () => {
  expect(() => validatePhotoFile({ size: 0, type: 'image/jpeg' })).toThrow();
  expect(() => validatePhotoFile({ size: PHOTO_MAX_BYTES, type: 'image/jpeg' })).not.toThrow();
  expect(() => validatePhotoFile({ size: PHOTO_MAX_BYTES + 1, type: 'image/jpeg' })).toThrow();
});
test('et billede knyttes til en bygning eller en maskine, og bemærkningen er valgfri', () => {
  expect(photoCreateSchema.safeParse(base).success).toBe(true);
  expect(photoCreateSchema.safeParse({ ...base, kind: 'machine', note: 'Nyt oliefilter' }).success).toBe(true);
  expect(photoCreateSchema.safeParse({ ...base, kind: 'field' }).success).toBe(false);
  expect(photoCreateSchema.safeParse({ ...base, id: 'ikke-et-id' }).success).toBe(false);
  expect(photoCreateSchema.safeParse({ ...base, file_path: '../andet/sted.jpg' }).success).toBe(false);
});
