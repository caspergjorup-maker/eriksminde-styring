import { describe, expect, test } from 'bun:test';
import { parseBankCsv, type ParsedBankRow } from './bank-csv';
import { orderStatementRows } from './bank-statement-order';
const header = 'Dato;Valør;Tekst;;Beløb;Saldo';
const csv = `${header}\n09.11.2026;;Last;;-2.111,25;30.341,60\n09.11.2026;;Earlier;;-2.997,15;32.452,85\n21.10.2026;;Older;;-150,00;35.450,00`;
function latest(rows: ParsedBankRow[]) {
  return orderStatementRows(rows).sort((a,b) => b.statement_order-a.statement_order)[0];
}
describe('statement chronology', () => {
  test('same-day newest-first CSV uses final balance, not random ids', () => {
    expect(latest(parseBankCsv(csv))?.balance).toBe(30341.6);
  });
  test('oldest-first export gives identical closing balance', () => {
    expect(latest(parseBankCsv(csv).reverse())?.balance).toBe(30341.6);
  });
  test('a single-date export is oriented by running balances', () => {
    const rows = parseBankCsv(csv).slice(0,2);
    expect(latest(rows)?.text).toBe('Last');
    expect(latest(rows.reverse())?.text).toBe('Last');
  });
  test('different dates cannot be unsorted', () => {
    const rows = parseBankCsv(csv);
    expect(() => orderStatementRows([rows[2]!, rows[0]!, { ...rows[2]!, booked_date: '2026-11-01', dedupe_key: 'different-date' }])).toThrow('Rækkefølgen');
  });
  test('ambiguous or inconsistent same-day balances are rejected', () => {
    const rows = parseBankCsv(csv).slice(0,2);
    expect(() => orderStatementRows(rows.map(r => ({...r, balance: null})))).toThrow('Rækkefølgen');
    expect(() => orderStatementRows(rows.map(r => ({...r, balance: 100})))).toThrow('Rækkefølgen');
  });
  test('contradictory date and intra-day order is rejected', () => {
    const rows = parseBankCsv(csv);
    expect(() => orderStatementRows([rows[1]!, rows[0]!, rows[2]!])).toThrow('Rækkefølgen');
  });
  test('zero balance and zero movements are valid', () => {
    const rows = parseBankCsv(`${header}\n09.11.2026;;Zero;;0;0\n09.11.2026;;Zero2;;0;0`);
    expect(latest(rows)?.balance).toBe(0);
  });
  test('duplicate lines keep their first position without duplicate inserts', () => {
    const row = parseBankCsv(csv)[0]!;
    expect(orderStatementRows([row,row]).length).toBe(1);
  });
});
