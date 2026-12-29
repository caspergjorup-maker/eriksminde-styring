/// <reference types="bun" />
import { describe, expect, it } from "bun:test";
import { pageAll } from "./finance-shared";

describe("pageAll", () => {
  it("læser videre, når databasen giver færre rækker end der blev bedt om", async () => {
    const all = Array.from({ length: 7 }, (_, i) => i);
    // Databasen afleverer højst 2 rækker pr. svar, selvom der bedes om 5.
    const rows = await pageAll(async (from, to) => ({ data: all.slice(from, Math.min(to + 1, from + 2)), error: null }), 5);
    expect(rows).toEqual(all);
  });

  it("stopper med en fejl i stedet for at returnere halve tal", async () => {
    await expect(pageAll(async () => ({ data: null, error: { message: "nede" } }))).rejects.toThrow("nede");
  });
});
