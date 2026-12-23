/// <reference types="bun" />
import { expect, test } from 'bun:test';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';
import { createFirewood, firewoodCreateSchema, firewoodUpdateSchema, prepareFirewoodUpdate, readFirewoodPhoto, updateFirewood } from './firewood-shared';

const id = '33333333-3333-4333-8333-333333333333';
const userId = '44444444-4444-4444-8444-444444444444';
const stack = { id, name: 'Bag laden', file_path: `${userId}/stabel.jpg`, mime_type: 'image/jpeg', volume_rm: 8, note: 'Bevar noten', status: 'toerrer' };

/** Fake only the remote boundary: production helpers still build and execute the query. */
function client(options: { data?: unknown; error?: { message: string } | null; signError?: { message: string }; blob?: Blob } = {}) {
  const calls: { action: string; value: unknown }[] = [];
  const result = { data: options.data === undefined ? stack : options.data, error: options.error ?? null };
  const query = {
    select: (value: string) => { calls.push({ action: 'select', value }); return query; },
    eq: (column: string, value: string) => { calls.push({ action: 'eq', value: { column, value } }); return query; },
    insert: (value: unknown) => { calls.push({ action: 'insert', value }); return query; },
    update: (value: unknown) => { calls.push({ action: 'update', value }); return query; },
    single: async () => result,
    maybeSingle: async () => result,
  };
  const sb = {
    from: (value: string) => { calls.push({ action: 'table', value }); return query; },
    storage: { from: (value: string) => {
      calls.push({ action: 'bucket', value });
      return {
        createSignedUrl: async (path: string, seconds: number) => {
          calls.push({ action: 'sign', value: { path, seconds } });
          return { data: options.signError ? null : { signedUrl: 'https://example.invalid/photo' }, error: options.signError ?? null };
        },
        download: async (value: string) => {
          calls.push({ action: 'download', value });
          return { data: options.blob ?? new Blob(['photo-bytes'], { type: 'image/jpeg' }), error: null };
        },
      };
    } },
  } as unknown as SupabaseClient<Database>;
  return { sb, calls };
}

test('opret accepterer alle otte felter og bruger appens validering', async () => {
  const fields = { name: 'Eg', building_id: id, location_note: 'Ved porten', wood_type: 'eg', volume_rm: 12.5, status: 'klar', split_year: 2026, note: 'Tørt' };
  const { sb, calls } = client();
  await createFirewood(sb, userId, fields);
  expect(calls.find(c => c.action === 'insert')?.value).toEqual({ ...fields, created_by: userId });
  expect(firewoodCreateSchema.safeParse({ volume_rm: -1 }).success).toBe(false);
  expect(firewoodCreateSchema.safeParse({ status: 'solgt' }).success).toBe(false);
});

test('delvis rettelse sender kun angivne felter og bevarer billede og resten', async () => {
  const { sb, calls } = client();
  await updateFirewood(sb, { id, volume_rm: 4 });
  expect(calls.find(c => c.action === 'update')?.value).toEqual({ volume_rm: 4 });
  expect(calls.find(c => c.action === 'eq')?.value).toEqual({ column: 'id', value: id });
  expect(calls.some(c => c.action === 'bucket')).toBe(false);
});

test('null rydder valgfrie felter; nul og tom tekst er gyldige rettelser', () => {
  expect(prepareFirewoodUpdate({ id, building_id: null, volume_rm: 0, split_year: null, note: '' }).patch)
    .toEqual({ building_id: null, volume_rm: 0, split_year: null, note: '' });
  expect(prepareFirewoodUpdate({ id, name: undefined, status: 'klar' }).patch).toEqual({ status: 'klar' });
  expect(() => prepareFirewoodUpdate({ id })).toThrow('Angiv mindst ét felt');
});

test('ejerskab og filplacering kan ikke ændres gennem metadata-værktøjerne', () => {
  expect(firewoodCreateSchema.safeParse({ created_by: userId }).success).toBe(false);
  expect(firewoodUpdateSchema.safeParse({ id, file_path: 'andet.jpg' }).success).toBe(false);
  expect(firewoodUpdateSchema.safeParse({ id, photo: {} }).success).toBe(false);
});

test('foto returneres som billedindhold og signeres til præcis 10 minutter', async () => {
  const { sb, calls } = client();
  const result = await readFirewoodPhoto(sb, id);
  expect(calls.find(c => c.action === 'bucket')?.value).toBe('farm-guides');
  expect(calls.find(c => c.action === 'sign')?.value).toEqual({ path: stack.file_path, seconds: 600 });
  expect(calls.find(c => c.action === 'download')?.value).toBe(stack.file_path);
  expect(result.content).toContainEqual({ type: 'image', data: Buffer.from('photo-bytes').toString('base64'), mimeType: 'image/jpeg' });
  expect(result.content).toContainEqual({ type: 'text', text: 'Downloadlink (10 min): https://example.invalid/photo' });
});

test('stabel uden foto forklares uden at hente filer', async () => {
  const { sb, calls } = client({ data: { ...stack, file_path: null } });
  const result = await readFirewoodPhoto(sb, id);
  expect(result.content).toContainEqual({ type: 'text', text: 'Stablen har intet billede.' });
  expect(calls.some(c => c.action === 'bucket')).toBe(false);
});

test('utilgængelig stabel giver ingen filadgang', async () => {
  const { sb, calls } = client({ data: null });
  await expect(readFirewoodPhoto(sb, id)).rejects.toThrow('ikke tilgængelig');
  expect(calls.some(c => c.action === 'bucket')).toBe(false);
  await expect(updateFirewood(sb, { id, status: 'klar' })).rejects.toThrow('ikke tilgængelig');
});

test('adgangsafvisning fra tabellen eller privat lager omgås ikke', async () => {
  const { sb } = client({ error: { message: 'permission denied' } });
  await expect(createFirewood(sb, userId, {})).rejects.toThrow('permission denied');
  await expect(updateFirewood(sb, { id, note: 'x' })).rejects.toThrow('permission denied');
  const denied = client({ signError: { message: 'permission denied' } });
  await expect(readFirewoodPhoto(denied.sb, id)).rejects.toThrow('permission denied');
  expect(denied.calls.some(c => c.action === 'download')).toBe(false);
});

test('store billeder returneres som link ligesom read_document', async () => {
  const { sb } = client({ blob: new Blob([new Uint8Array(8 * 1024 * 1024 + 1)], { type: 'image/jpeg' }) });
  const result = await readFirewoodPhoto(sb, id);
  expect(result.content.some(c => c.type === 'image')).toBe(false);
  expect(result.content).toContainEqual({ type: 'text', text: 'Downloadlink (10 min): https://example.invalid/photo' });
});