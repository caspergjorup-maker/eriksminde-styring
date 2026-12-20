import type { ParsedBankRow } from './bank-csv';

const cents = (n: number) => Math.round(n * 100);
const ambiguous = () => new Error('Rækkefølgen i kontoudtoget er uklar. Eksportér det igen med posteringerne sorteret efter dato.');

/** Return chronological positions, never infer chronology from UUIDs or import time. */
export function orderStatementRows(input: ParsedBankRow[]) {
  const seen = new Set<string>();
  const rows = input.filter(row => {
    if (seen.has(row.dedupe_key)) return false;
    seen.add(row.dedupe_key);
    return true;
  });
  let direction = 0; // +1 = oldest first, -1 = newest first
  for (let i = 1; i < rows.length; i++) {
    const a = rows[i - 1]!, b = rows[i]!;
    const dateDirection = Math.sign(b.booked_date.localeCompare(a.booked_date));
    if (dateDirection) {
      if (direction && direction !== dateDirection) throw ambiguous();
      direction = dateDirection;
    }
  }
  // Same-day balances independently establish/check the direction within a day.
  for (let i = 1; i < rows.length; i++) {
    const a = rows[i - 1]!, b = rows[i]!;
    if (a.booked_date !== b.booked_date) continue;
    if (a.balance === null || b.balance === null) {
      if (!direction) throw ambiguous();
      continue;
    }
    const ascending = cents(b.balance) === cents(a.balance) + cents(b.amount);
    const descending = cents(a.balance) === cents(b.balance) + cents(a.amount);
    if (!ascending && !descending) throw ambiguous();
    const pairDirection = ascending && descending ? 0 : ascending ? 1 : -1;
    if (pairDirection && direction && pairDirection !== direction) throw ambiguous();
    if (pairDirection) direction = pairDirection;
    // A reversing pair with different balances cannot establish an endpoint.
    if (!pairDirection && cents(a.balance) !== cents(b.balance)) throw ambiguous();
  }
  return rows.map((row, i) => ({ ...row, statement_order: direction < 0 ? rows.length - i : i + 1 }));
}
