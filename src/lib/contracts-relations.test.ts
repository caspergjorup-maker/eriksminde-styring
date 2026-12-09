/// <reference types="bun" />
import { expect, test } from "bun:test";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { validateContractBuildings } from "./contracts-relations";
import { prepareContractCreate } from "./mcp/tools/contract-shared";

const a = "11111111-1111-4111-8111-111111111111";
const b = "22222222-2222-4222-8222-222222222222";
const unit = "33333333-3333-4333-8333-333333333333";
function client(available: string[], unitBuilding: string) {
  return {
    from: (table: string) => ({
      select: () =>
        table === "buildings"
          ? {
              in: (_key: string, ids: string[]) => ({
                limit: async () => ({
                  data: available.filter((id) => ids.includes(id)).map((id) => ({ id })),
                  error: null,
                }),
              }),
            }
          : {
              eq: () => ({
                maybeSingle: async () => ({ data: { building_id: unitBuilding }, error: null }),
              }),
            },
    }),
  } as unknown as SupabaseClient<Database>;
}
const values = prepareContractCreate({
  name: "Fælles aftale",
  kind: "building",
  annual_amount: 60000,
  building_ids: [a, b],
  unit_id: unit,
});
test("enhed i den anden valgte bygning accepteres", async () => {
  await expect(validateContractBuildings(client([a, b], b), values)).resolves.toBeUndefined();
});
test("enhed uden for valgte bygninger afvises", async () => {
  await expect(validateContractBuildings(client([a, b], unit), values)).rejects.toThrow(
    "Enheden skal høre til en af de valgte bygninger",
  );
});
test("bygninger uden adgang eller som ikke findes afvises", async () => {
  await expect(validateContractBuildings(client([a], a), values)).rejects.toThrow(
    "En af de valgte bygninger findes ikke",
  );
});
