/** The owner's eligibility rule for the field table, independent of stored hectares. */
export function fieldSupportLabel(useType: string | null): "Ja" | "Nej" {
  return useType === "omdrift" ? "Ja" : "Nej";
}