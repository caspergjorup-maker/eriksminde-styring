import { test, expect } from 'bun:test';
import { GUIDE_MAX_BYTES, validateGuideFile, guideCreateSchema } from './farm-guides';
test('foto og video accepteres, andre filer afvises', () => {
  expect(() => validateGuideFile({ size: 100, type: 'image/jpeg' })).not.toThrow();
  expect(() => validateGuideFile({ size: 100, type: 'video/quicktime' })).not.toThrow();
  expect(() => validateGuideFile({ size: 100, type: 'application/pdf' })).toThrow();
});
test('50 MB uploadgrænse og tomme filer afvises', () => {
  expect(() => validateGuideFile({ size: GUIDE_MAX_BYTES, type: 'video/mp4' })).not.toThrow();
  expect(() => validateGuideFile({ size: GUIDE_MAX_BYTES + 1, type: 'video/mp4' })).toThrow();
  expect(() => validateGuideFile({ size: 0, type: 'image/jpeg' })).toThrow();
});
test('vejledning kræver titel og en matchende medietype', () => {
  const v = { title: 'Vandmåler', category: 'forsyning', notes: 'Læs tallene', tags: [], building_id: null, machine_id: null, file_path: '11111111-1111-4111-8111-111111111111/22222222-2222-4222-8222-222222222222.mp4', media_type: 'video', mime_type: 'video/mp4', file_size: 100 };
  expect(guideCreateSchema.safeParse(v).success).toBe(true);
  expect(guideCreateSchema.safeParse({ ...v, title: ' ' }).success).toBe(false);
  expect(guideCreateSchema.safeParse({ ...v, media_type: 'image' }).success).toBe(false);
});
test('tekstvejledning kan oprettes uden medie, men ufuldstændige mediedata afvises', () => {
  const v = { title: 'Aflæs vandmåler', category: 'forsyning', notes: 'Læs de sorte tal.', tags: ['vand'], building_id: null, machine_id: null, file_path: null, media_type: null, mime_type: null, file_size: null };
  expect(guideCreateSchema.safeParse(v).success).toBe(true);
  expect(guideCreateSchema.safeParse({ ...v, media_type: 'image' }).success).toBe(false);
});
