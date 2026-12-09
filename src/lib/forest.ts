// Shared forest constants (client-safe; used by the app and the MCP tools).

export const TREE_SPECIES = [
  "gran",
  "fyr",
  "eg",
  "boeg",
  "birk",
  "ahorn",
  "blandet",
  "andet",
] as const;

export const TREE_SPECIES_LABEL: Record<string, string> = {
  gran: "Gran",
  fyr: "Fyr",
  eg: "Eg",
  boeg: "Bøg",
  birk: "Birk",
  ahorn: "Ahorn",
  blandet: "Blandet løv/nål",
  andet: "Andet",
};

export const PARCEL_STATUS = ["aktiv", "plantet", "afdrevet", "fredet"] as const;
export const PARCEL_STATUS_LABEL: Record<string, string> = {
  aktiv: "Aktiv",
  plantet: "Plantet",
  afdrevet: "Afdrevet",
  fredet: "Fredet",
};

export const ACTIVITY_TYPES = [
  "hugst",
  "udtynding",
  "plantning",
  "rydning",
  "vedligehold",
  "salg_trae",
  "andet",
] as const;

export const ACTIVITY_TYPE_LABEL: Record<string, string> = {
  hugst: "Hugst",
  udtynding: "Udtynding",
  plantning: "Plantning",
  rydning: "Rydning",
  vedligehold: "Vedligehold",
  salg_trae: "Salg af træ",
  andet: "Andet",
};

export const HUNTING_SPECIES = [
  "raavildt",
  "kronvildt",
  "daadyr",
  "vildsvin",
  "raev",
  "fasan",
  "and",
  "andet",
] as const;

export const HUNTING_SPECIES_LABEL: Record<string, string> = {
  raavildt: "Råvildt",
  kronvildt: "Kronvildt",
  daadyr: "Dådyr",
  vildsvin: "Vildsvin",
  raev: "Ræv",
  fasan: "Fasan",
  and: "And",
  andet: "Andet",
};
