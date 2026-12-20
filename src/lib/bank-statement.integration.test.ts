import { describe, expect, test } from 'bun:test';
import { createClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';
import { latestStatementBalance } from './bank-balance.server';

// Opt-in: the signed-in preview session is ephemeral and is never committed.
describe.skipIf(!process.env['BANK_TEST_SESSION'])('bank statement database regression', () => {
  test('same-day order, reimport, missing data and rollback use caller-scoped SQL', async () => {
    const session = await Bun.file(process.env['BANK_TEST_SESSION']!).json();
    const sb = createClient<Database>(process.env['VITE_SUPABASE_URL']!, process.env['VITE_SUPABASE_PUBLISHABLE_KEY'] ?? process.env['VITE_SUPABASE_ANON_KEY']!, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: `Bearer ${session.access_token}` } },
    });
    const suffix = crypto.randomUUID();
    const rows = [
      { id: crypto.randomUUID(), booked_date: '2099-12-30', text: `Order first ${suffix}`, amount: 100, balance: 100, dedupe_key: `first-${suffix}`, kind: 'income', category: 'other' },
      { id: crypto.randomUUID(), booked_date: '2099-12-30', text: `Order last ${suffix}`, amount: -20, balance: 80, dedupe_key: `last-${suffix}`, kind: 'expense', category: 'other' },
      { id: crypto.randomUUID(), booked_date: '2099-12-29', text: `Older ${suffix}`, amount: 25, balance: 25, dedupe_key: `older-${suffix}`, kind: 'income', category: 'other' },
    ];
    const ids: string[] = [];
    try {
      const inserted = await sb.from('bank_transactions').insert(rows).select('id');
      if (inserted.error) throw inserted.error;
      ids.push(...inserted.data.map(r => r.id));
      expect(await latestStatementBalance(sb)).toEqual({ asOf: '2099-12-30', balance: null, orderUncertain: true });
      const input = rows.map((r,i) => ({...r, kind: null, category: null, statement_order: i+1}));
      const imported = await sb.rpc('import_bank_statement', { p_rows: input }).single();
      if (imported.error) throw imported.error;
      expect(imported.data).toEqual({ total: 3, added: 0, unknown: 0 });
      expect(await latestStatementBalance(sb)).toEqual({ asOf: '2099-12-30', balance: 80, orderUncertain: false });
      const saved = await sb.from('bank_transactions').select('id,kind,category,statement_import_id').in('id',ids);
      expect(saved.data?.length).toBe(3);
      expect(saved.data?.every(r => r.kind !== null && r.category === 'other')).toBe(true);
      const batch = saved.data?.[0]?.statement_import_id;
      const repeated = await sb.rpc('import_bank_statement', { p_rows: [...input].reverse() }).single();
      if (repeated.error) throw repeated.error;
      expect(repeated.data.added).toBe(0);
      expect(await latestStatementBalance(sb)).toEqual({ asOf: '2099-12-30', balance: 80, orderUncertain: false });
      const latest = await sb.from('bank_transactions').select('statement_import_id').eq('id',ids[0]!).single();
      expect(latest.data?.statement_import_id).not.toBe(batch);
      // A failed import must not update metadata on the first existing row.
      const before = latest.data?.statement_import_id;
      const bad = await sb.rpc('import_bank_statement', { p_rows: [input[0]!, {...input[1]!, amount: 'not-a-number'}] });
      expect(bad.error).not.toBeNull();
      expect((await sb.from('bank_transactions').select('statement_import_id').eq('id',ids[0]!).single()).data?.statement_import_id).toBe(before);
      // Importing only part of the latest day cannot establish the closing row.
      await sb.rpc('import_bank_statement', { p_rows: [input[0]!] });
      expect((await latestStatementBalance(sb))?.orderUncertain).toBe(true);
      await sb.rpc('import_bank_statement', { p_rows: input });
      await sb.rpc('import_bank_statement', { p_rows: [input[2]!] });
      expect((await latestStatementBalance(sb))?.balance).toBe(80); // latest date beats newer import
      const update = await sb.from('bank_transactions').update({ balance: null }).eq('id',ids[1]!);
      if (update.error) throw update.error;
      expect(await latestStatementBalance(sb)).toEqual({ asOf: '2099-12-30', balance: null, orderUncertain: false });
      await sb.from('bank_transactions').update({ balance: 0 }).eq('id',ids[1]!);
      expect((await latestStatementBalance(sb))?.balance).toBe(0);
    } finally {
      if (ids.length) {
        const cleanup = await sb.from('bank_transactions').delete().in('id',ids);
        if (cleanup.error) throw cleanup.error;
      }
    }
  });
});
