/// <reference types="bun" />
import { describe, expect, it } from "bun:test";
import type { BudgetLine, BudgetLoan } from "./budget.functions";
import {
  actualRows,
  actualThrough,
  compareRows,
  budgetExpenseRows,
  budgetRows,
  difference,
  forecast,
  liquidityYears,
  pickYear,
  sum,
} from "./finance-view";

const line = (kind: "income" | "expense", category: string, annual: number): BudgetLine => ({
  id: category, scenario_id: "s", kind, category, label: category, annual_amount: annual,
  monthly_override: null, source_note: null, sort_order: 0,
});
const loan: BudgetLoan = {
  id: "l", scenario_id: "s", name: "Lån", principal: 0, interest_rate: 0, term_months: 0,
  loan_type: "standing", start_date: null, notes: null, sort_order: 0, monthly_payment: 1000,
};
const txs = [
  { booked_date: "2027-01-10", amount: 5000, kind: "income", category: "jagtleje" },
  { booked_date: "2027-02-02", amount: -800, kind: "expense", category: "andet" },
  { booked_date: "2027-02-03", amount: 100000, kind: "capital", category: "indskud" },
  { booked_date: "2027-03-09", amount: -100, kind: "expense", category: "andet" },
];

describe("faktisk", () => {
  it("lægger bankposter i deres måned og holder kapital ude af indtægter og udgifter", () => {
    const a = actualRows(2027, txs);
    expect(a.income[0]?.values[0]).toBe(5000);
    expect(a.expenses[0]?.values[1]).toBe(800);
    expect(sum(a.capital[0]?.values ?? [])).toBe(100000);
    expect(a.income.some((r) => r.key === "indskud")).toBe(false);
  });
  it("afvigelsen er positiv, når det går bedre end budgettet", () => {
    const b = budgetRows(2027, [line("income", "jagtleje", 4000), line("expense", "andet", 1000)], []);
    const a = actualRows(2027, txs);
    expect(compareRows(a.income, b.income, 1)[0]?.diff).toBeCloseTo(1000);
    expect(compareRows(a.expenses, b.expenses, -1)[0]?.diff).toBeCloseTo(100);
  });
});

describe("fælles kategorier", () => {
  it("lægger planlagte låneydelser og bankens finansieringsposter på samme række", () => {
    const budget = budgetExpenseRows(2027, [line("expense", "finansiering", 1200)], [loan]);
    expect(budget.filter((r) => r.key === "finansiering")).toHaveLength(1);
    expect(sum(budget[0]?.values ?? [])).toBeCloseTo(13200);
    const actual = actualRows(2027, [
      { booked_date: "2027-01-31", amount: -1000, kind: "expense", category: "finansiering" },
      { booked_date: "2027-02-28", amount: -1000, kind: "expense", category: "låneydelser" },
    ]);
    const rows = compareRows(actual.expenses, budget, -1);
    expect(rows).toHaveLength(1);
    expect(rows[0]?.label).toBe("Finansiering og lån");
    expect(sum(rows[0]?.values ?? [])).toBe(2000);
  });
  it("viser kategorierne i samme rækkefølge i budget og faktisk", () => {
    const b = budgetRows(2027, [line("expense", "vedligehold", 1), line("expense", "forsikring", 1)], []);
    const a = actualRows(2027, [
      { booked_date: "2027-01-05", amount: -1, kind: "expense", category: "vedligehold" },
      { booked_date: "2027-01-05", amount: -1, kind: "expense", category: "forsikring" },
    ]);
    expect(b.expenses.map((r) => r.key)).toEqual(["forsikring", "vedligehold"]);
    expect(a.expenses.map((r) => r.key)).toEqual(["forsikring", "vedligehold"]);
  });
});

describe("prognose", () => {
  it("regner en måned som faktisk, først når der er en bankpost efter månedens udløb", () => {
    expect(actualThrough(2027, txs)).toBe(2);
    expect(actualThrough(2026, txs)).toBe(12);
    expect(actualThrough(2028, txs)).toBe(0);
  });
  it("bruger faktiske tal i de dækkede måneder og budget i resten", () => {
    const f = forecast(2027, [line("income", "jagtleje", 12000), line("expense", "andet", 2400)], [loan], txs);
    expect(f.through).toBe(2);
    // Jan faktisk: 5000 ind, 0 ud. Feb faktisk: 0 ind, 800 ud. Mar-dec budget: 1000 − 200 − 1000 lån.
    expect(f.result[0]).toBe(5000);
    expect(f.result[1]).toBe(-800);
    expect(f.result[2]).toBeCloseTo(-200);
    expect(sum(f.result)).toBeCloseTo(5000 - 800 + 10 * -200);
    expect(sum(f.budgetResult)).toBeCloseTo(12000 - 2400 - 12000);
    expect(f.actualToDate).toBe(4200);
  });
  it("sætter årets budget og afvigelsen på hver kategori", () => {
    const f = forecast(2027, [line("income", "jagtleje", 12000), line("expense", "andet", 2400)], [loan], txs);
    // Jagtleje: 5000 faktisk + 10 × 1000 budget = 15000 mod 12000 i budget.
    expect(f.income[0]?.budget).toBeCloseTo(12000);
    expect(f.income[0]?.diff).toBeCloseTo(3000);
    // Andet: 800 faktisk + 10 × 200 budget = 2800 mod 2400 – en merudgift er en negativ afvigelse.
    const andet = f.expenses.find((r) => r.key === "andet");
    expect(andet?.budget).toBeCloseTo(2400);
    expect(andet?.diff).toBeCloseTo(-400);
    const all = [...f.income, ...f.expenses];
    expect(sum(all.map((r) => r.diff))).toBeCloseTo(sum(f.diff));
  });
});

describe("difference", () => {
  it("viser faktisk mod budget for de dækkede måneder, og positiv er bedre end budgettet", () => {
    const d = difference(2027, [line("income", "jagtleje", 12000), line("expense", "andet", 2400)], [loan], txs);
    expect(d.through).toBe(2);
    // Jagtleje: 5000 ind i januar mod 1000 i budget, intet i februar mod 1000.
    expect(d.income[0]?.values.slice(0, 3)).toEqual([4000, -1000, null]);
    // Andet: ingen udgift i januar mod 200 i budget er bedre; 800 i februar mod 200 er dårligere.
    const andet = d.expenses.find((r) => r.key === "andet");
    expect(andet?.values[0]).toBeCloseTo(200);
    expect(andet?.values[1]).toBeCloseTo(-600);
    expect(andet?.actual).toBe(800);
    expect(andet?.budget).toBeCloseTo(400);
    // Resultat til dato: faktisk 4200 mod budget −400 (2000 ind, 400 ud, 2000 i lån).
    expect(d.actualResult).toBe(4200);
    expect(d.budgetResult).toBeCloseTo(-400);
    expect(sum(d.result)).toBeCloseTo(4600);
    expect(d.result[2]).toBeNull();
  });

  it("viser indeværende måned, selvom den ikke er lukket", () => {
    const now = new Date("2027-03-15T12:00:00Z");
    const d = difference(2027, [line("income", "jagtleje", 12000), line("expense", "andet", 2400)], [loan], txs, [], now);
    // Januar og februar er lukket (der er en post i marts), marts er indeværende og vises alligevel.
    expect(d.through).toBe(2);
    expect(d.currentMonth).toBe(2);
    expect(d.shownThrough).toBe(3);
    // Marts: ingen jagtleje ind mod 1000 i budget.
    expect(d.income[0]?.values[2]).toBeCloseTo(-1000);
    // Andet: 100 ud mod 200 i budget er bedre.
    expect(d.expenses.find((r) => r.key === "andet")?.values[2]).toBeCloseTo(100);
    expect(d.result[2]).toBeCloseTo(100);
    expect(d.result[3]).toBeNull();
    // Det indeværende måned taler med i totalerne: faktisk 5000 ind og 900 ud mod budget 3000 ind og 3600 ud.
    expect(d.actualResult).toBe(4100);
    expect(d.budgetResult).toBeCloseTo(-600);
    expect(sum(d.result)).toBeCloseTo(4700);
  });

  it("lader være med at vise en indeværende måned i et andet år, og tæller en allerede lukket måned kun én gang", () => {
    const lines = [line("income", "jagtleje", 12000), line("expense", "andet", 2400)];
    const future = difference(2027, lines, [loan], txs, [], new Date("2028-06-15T12:00:00Z"));
    expect(future.currentMonth).toBe(-1);
    expect(future.shownThrough).toBe(2);
    expect(future.result[2]).toBeNull();
    expect(future.actualResult).toBe(4200);
    // Februar er indeværende, men allerede lukket: den vises ikke én gang mere.
    const closed = difference(2027, lines, [loan], txs, [], new Date("2027-02-15T12:00:00Z"));
    expect(closed.currentMonth).toBe(1);
    expect(closed.shownThrough).toBe(2);
    expect(closed.result[2]).toBeNull();
  });
});

describe("likviditet", () => {
  it("starter i oktober 2026 og fører slutsaldoen videre til næste år", () => {
    const capital = [
      { booked_date: "2026-03-01", amount: 999, kind: "capital", category: "indskud" },
      { booked_date: "2026-10-20", amount: 100000, kind: "capital", category: "indskud" },
    ];
    const [y26, y27] = liquidityYears(
      [
        { year: 2027, lines: [line("income", "leje", 12000)], loans: [] },
        { year: 2026, lines: [], loans: [loan] },
      ],
      capital,
      500,
    );
    expect(y26?.opening).toBe(500);
    expect(y26?.closing[8]).toBeNull();
    expect(y26?.closing[9]).toBe(100500);
    // Lån tæller kun november og december i 2026.
    expect(y26?.end).toBe(98500);
    // Låneydelserne står under Finansiering og lån sammen med de øvrige udgifter.
    expect(y26?.expenses.map((r) => r.label)).toEqual(["Finansiering og lån"]);
    expect(sum(y26?.expenses[0]?.values ?? [])).toBe(2000);
    expect(y27?.opening).toBe(98500);
    expect(y27?.closing[11]).toBeCloseTo(110500);
  });
});

describe("valgt år", () => {
  it("følger adressen, ellers indeværende år, ellers første budgetår", () => {
    expect(pickYear([2026, 2027], 2027, 2026)).toBe(2027);
    expect(pickYear([2026, 2027], 2031, 2026)).toBe(2026);
    expect(pickYear([2028, 2027], undefined, 2026)).toBe(2027);
    expect(pickYear([], undefined, 2026)).toBeNull();
  });
});

describe("underkategorier", () => {
  const subs = [
    { id: "sub-el", category_key: "energi", name: "El og diesel", sort_order: 10, archived: false },
    { id: "sub-vand", category_key: "energi", name: "Vand", sort_order: 20, archived: false },
    { id: "sub-dlr", category_key: "finansiering", name: "DLR", sort_order: 20, archived: false },
  ];

  it("grupperer budget, faktisk, difference og prognose pr. underkategori og samler poster uden underkategori som Ikke angivet", () => {
    const lines: BudgetLine[] = [
      { ...line("expense", "energi", 12000), id: "l1", subcategory_id: "sub-el" },
      { ...line("expense", "energi", 6000), id: "l2", subcategory_id: "sub-vand" },
    ];
    const loans: BudgetLoan[] = [{ ...loan, subcategory_id: "sub-dlr" }];
    const bank = [
      { booked_date: "2027-01-15", amount: -400, kind: "expense", category: "energi", subcategory_id: "sub-vand" },
      { booked_date: "2027-01-20", amount: -200, kind: "expense", category: "energi", subcategory_id: null },
      { booked_date: "2027-02-05", amount: -100, kind: "expense", category: "andet", subcategory_id: null },
    ];

    const exp = budgetExpenseRows(2027, lines, loans, subs);
    const energi = exp.find((r) => r.key === "energi");
    expect(energi?.children?.map((c) => c.label)).toEqual(["El og diesel", "Vand"]);
    expect(sum(energi?.children?.[0]?.values ?? [])).toBeCloseTo(12000);
    const fin = exp.find((r) => r.key === "finansiering");
    expect(fin?.children?.map((c) => c.label)).toEqual(["DLR"]);

    const d = difference(2027, lines, loans, bank, subs);
    const dEnergi = d.expenses.find((r) => r.key === "energi");
    expect(dEnergi?.children?.map((c) => c.label)).toEqual(["El og diesel", "Vand", "Ikke angivet"]);
    // Vand: 400 faktisk i jan mod 500 i budget -> +100 bedre end budget.
    expect(dEnergi?.children?.[1]?.values[0]).toBeCloseTo(100);
    // Ikke angivet: 200 faktisk i jan mod 0 i budget -> -200.
    expect(dEnergi?.children?.[2]?.values[0]).toBeCloseTo(-200);

    const f = forecast(2027, lines, loans, bank, subs);
    const fEnergi = f.expenses.find((r) => r.key === "energi");
    expect(fEnergi?.children?.map((c) => c.label)).toEqual(["El og diesel", "Vand", "Ikke angivet"]);
    // Vand: 400 i jan + 11 * 500 = 5900 mod 6000 budget -> +100 afvigelse.
    expect(fEnergi?.children?.[1]?.diff).toBeCloseTo(100);
  });
});
