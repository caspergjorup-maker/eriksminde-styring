/** Ét katalog over økonomikategorier, så Budget, Kontoudtog, Faktisk og Prognose bruger samme navne og rækkefølge. */

export type FinanceKind = "income" | "expense" | "capital";
export type FinanceCategory = { key: string; label: string; kinds: readonly FinanceKind[] };

export const FINANCE_CATEGORIES: readonly FinanceCategory[] = [
  { key: "forpagtning", label: "Forpagtning", kinds: ["income"] },
  { key: "bygningsudlejning", label: "Bygningsudlejning", kinds: ["income"] },
  { key: "stuehus", label: "Stuehus", kinds: ["income", "expense"] },
  { key: "jagtleje", label: "Jagtleje", kinds: ["income"] },
  { key: "skov", label: "Skov", kinds: ["income", "expense"] },
  { key: "halm", label: "Halm", kinds: ["income"] },
  { key: "eu-tilskud", label: "EU-tilskud", kinds: ["income"] },
  { key: "forsikring", label: "Forsikring", kinds: ["expense"] },
  { key: "ejendomsskat", label: "Ejendomsskat", kinds: ["expense"] },
  { key: "energi", label: "Energi og vand", kinds: ["expense"] },
  { key: "vedligehold", label: "Vedligehold", kinds: ["expense"] },
  { key: "maskinstation", label: "Maskinstation", kinds: ["expense"] },
  { key: "administration", label: "Administration", kinds: ["expense"] },
  { key: "finansiering", label: "Finansiering og lån", kinds: ["expense", "capital"] },
  { key: "etablering", label: "Etablering / køb", kinds: ["capital"] },
  { key: "indskud", label: "Privat indskud / hævning", kinds: ["capital"] },
  { key: "andet", label: "Andet", kinds: ["income", "expense", "capital"] },
];

export const FALLBACK_CATEGORY = "andet";
/** Budgetterede låneydelser og bankens rente- og afdragsposter mødes i denne kategori. */
export const LOAN_CATEGORY = "finansiering";

/** Ældre gemte værdier, der nu hører under en fælles kategori. */
const LEGACY: Record<string, string> = { låneydelser: LOAN_CATEGORY, udgifter: FALLBACK_CATEGORY };

const INDEX = new Map(FINANCE_CATEGORIES.map((c, i) => [c.key, i]));

/** Den fælles kategori for en gemt værdi; ukendte og tomme værdier lander i Andet. */
export function categoryKey(stored: string | null | undefined): string {
  const raw = (stored ?? "").trim().toLowerCase();
  const key = LEGACY[raw] ?? raw;
  return INDEX.has(key) ? key : FALLBACK_CATEGORY;
}

export function categoryLabel(stored: string | null | undefined): string {
  return FINANCE_CATEGORIES[INDEX.get(categoryKey(stored)) ?? 0]?.label ?? "Andet";
}

/** Sorterer kategorier i katalogets rækkefølge, så alle sider viser dem ens. */
export const categoryOrder = (stored: string | null | undefined): number =>
  INDEX.get(categoryKey(stored)) ?? FINANCE_CATEGORIES.length;

export const categoriesFor = (kind: FinanceKind): FinanceCategory[] =>
  FINANCE_CATEGORIES.filter((c) => c.kinds.includes(kind));

export const isCategoryFor = (kind: FinanceKind, key: string): boolean =>
  categoriesFor(kind).some((c) => c.key === key);

/** Kategorier et budget kan bruge: kapitalposter hører kun til på kontoudtoget. */
export const BUDGET_CATEGORY_KEYS = FINANCE_CATEGORIES.filter((c) =>
  c.kinds.some((k) => k !== "capital"),
).map((c) => c.key);
