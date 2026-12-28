import type { BankKind } from "./bank-csv";
import { categoryKey } from "./finance-categories";

export type BankFilters = {
  q: string;
  kind: string;
  category: string;
  year: string;
  status: string;
};

export type BankFilterRow = {
  booked_date: string;
  text: string;
  kind: BankKind | null;
  category: string | null;
};

export function filterBankTransactions<T extends BankFilterRow>(rows: readonly T[], filters: BankFilters): T[] {
  const query = filters.q.trim().toLocaleLowerCase("da-DK");
  return rows.filter((row) => {
    if (query && !row.text.toLocaleLowerCase("da-DK").includes(query)) return false;
    if (filters.kind !== "all" && row.kind !== filters.kind) return false;
    if (filters.category !== "all" && (!row.category || categoryKey(row.category) !== filters.category)) return false;
    if (filters.year !== "all" && !row.booked_date.startsWith(`${filters.year}-`)) return false;
    const categorized = Boolean(row.kind && row.category);
    if (filters.status === "missing" && categorized) return false;
    if (filters.status === "categorized" && !categorized) return false;
    return true;
  });
}

export function bankTransactionYears(rows: readonly Pick<BankFilterRow, "booked_date">[]): string[] {
  return [...new Set(rows.map((row) => row.booked_date.slice(0, 4)).filter((year) => /^\d{4}$/.test(year)))]
    .sort((a, b) => b.localeCompare(a));
}
