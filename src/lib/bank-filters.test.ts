import { describe, expect, test } from "bun:test";
import { bankTransactionYears, filterBankTransactions } from "./bank-filters";

const rows = [
  { id: "1", booked_date: "2026-12-01", text: "Husleje stuehus", kind: "income" as const, category: "stuehus" },
  { id: "2", booked_date: "2026-11-02", text: "Elværket", kind: "expense" as const, category: "energi" },
  { id: "3", booked_date: "2025-12-20", text: "Privat indskud", kind: "capital" as const, category: "indskud" },
  { id: "4", booked_date: "2026-12-03", text: "Ukendt betaling", kind: null, category: null },
  { id: "5", booked_date: "2026-10-05", text: "Låneydelse", kind: "expense" as const, category: "låneydelser" },
];
const filters = { q: "", kind: "all", category: "all", year: "all", status: "all" };

describe("bank transaction filters", () => {
  test("searches text without regard to capitals", () => {
    expect(filterBankTransactions(rows, { ...filters, q: "ELVÆRK" }).map((row) => row.id)).toEqual(["2"]);
  });

  test("combines type and category, including an older category name", () => {
    expect(filterBankTransactions(rows, { ...filters, kind: "expense", category: "finansiering" }).map((row) => row.id)).toEqual(["5"]);
  });

  test("filters missing and completed categorisation", () => {
    expect(filterBankTransactions(rows, { ...filters, status: "missing" }).map((row) => row.id)).toEqual(["4"]);
    expect(filterBankTransactions(rows, { ...filters, status: "categorized" }).map((row) => row.id)).toEqual(["1", "2", "3", "5"]);
  });

  test("does not treat a missing category as Andet", () => {
    expect(filterBankTransactions(rows, { ...filters, category: "andet" }).map((row) => row.id)).toEqual([]);
  });

  test("filters by year and lists newest years first", () => {
    expect(filterBankTransactions(rows, { ...filters, year: "2026" }).map((row) => row.id)).toEqual(["1", "2", "4", "5"]);
    expect(bankTransactionYears(rows)).toEqual(["2026", "2025"]);
  });
});
