import { test, expect } from 'bun:test';
import { parseVolume, parseYear, stackCreateSchema, stackTitle, stackTotals, stackUpdateSchema } from './firewood';

test('lageret tæller kun stabler, der ikke er opbrugt, delt i klar og tørrer', () => {
  const t = stackTotals([
    { status: 'klar', volume_rm: 10 },
    { status: 'toerrer', volume_rm: 4.5 },
    { status: 'opbrugt', volume_rm: 20 },
    { status: 'toerrer', volume_rm: null },
  ]);
  expect(t.onHand).toBe(14.5);
  expect(t.ready).toBe(10);
  expect(t.drying).toBe(4.5);
  expect(t.stacks).toBe(3);
  expect(t.withoutVolume).toBe(1);
  expect(t.usedUp).toBe(1);
});
test('en stabel kan gemmes helt uden felter og står så som blandet brænde, der tørrer', () => {
  const s = stackCreateSchema.parse({});
  expect(s.status).toBe('toerrer');
  expect(s.wood_type).toBe('blandet');
  expect(s.volume_rm).toBeNull();
  expect(s.building_id).toBeNull();
  expect(s.photo).toBeNull();
});
test('negativ mængde, ukendt status og billeder uden for egen mappe afvises', () => {
  expect(stackCreateSchema.safeParse({ volume_rm: -1 }).success).toBe(false);
  expect(stackCreateSchema.safeParse({ status: 'solgt' }).success).toBe(false);
  expect(stackCreateSchema.safeParse({ photo: { file_path: '../x.jpg', mime_type: 'image/jpeg', file_size: 10 } }).success).toBe(false);
  expect(stackUpdateSchema.safeParse({ id: '33333333-3333-4333-8333-333333333333', status: 'opbrugt' }).success).toBe(true);
});
test('mængde læses med komma eller punktum, og tomt betyder ikke angivet', () => {
  expect(parseVolume('12,5')).toBe(12.5);
  expect(parseVolume('8.25')).toBe(8.3);
  expect(parseVolume('  ')).toBeNull();
  expect(parseVolume('0')).toBe(0);
  expect(() => parseVolume('ca. 5')).toThrow();
  expect(() => parseVolume('-3')).toThrow();
  expect(parseYear('2026')).toBe(2026);
  expect(parseYear('')).toBeNull();
  expect(() => parseYear('26')).toThrow();
});
test('en stabel uden navn får navn efter træsort og bygning', () => {
  expect(stackTitle({ name: ' Bag laden ', wood_type: 'boeg', building_name: 'Lade' })).toBe('Bag laden');
  expect(stackTitle({ name: '', wood_type: 'boeg', building_name: 'Lade' })).toBe('Bøg – Lade');
  expect(stackTitle({ name: '', wood_type: 'blandet', building_name: null })).toBe('Blandet');
});
