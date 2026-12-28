/// <reference types="bun" />
import { describe, expect, it } from "bun:test";
import { BUDGET_CATEGORY_KEYS, categoriesFor, categoryKey, categoryLabel, isCategoryFor } from "./finance-categories";

describe("økonomikategorier", () => {
  it("samler låneydelser og finansiering i én kategori", () => {
    expect(categoryKey("låneydelser")).toBe("finansiering");
    expect(categoryLabel("finansiering")).toBe("Finansiering og lån");
  });
  it("lægger ukendte og tomme værdier i Andet", () => {
    expect(categoryKey("udgifter")).toBe("andet");
    expect(categoryKey(null)).toBe("andet");
    expect(categoryKey("noget helt andet")).toBe("andet");
  });
  it("har ikke EU-tilskud som kategori", () => {
    expect(categoriesFor("income").map((c) => c.key)).not.toContain("eu-tilskud");
    expect(BUDGET_CATEGORY_KEYS).not.toContain("eu-tilskud");
    expect(categoryLabel("eu-tilskud")).toBe("Andet");
  });
  it("holder kapitalkategorier ude af budgettet", () => {
    expect(BUDGET_CATEGORY_KEYS).not.toContain("indskud");
    expect(BUDGET_CATEGORY_KEYS).not.toContain("etablering");
    expect(isCategoryFor("expense", "indskud")).toBe(false);
    expect(categoriesFor("capital").map((c) => c.key)).toContain("indskud");
  });
});
