import { describe, expect, test } from "bun:test";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { latestStatementBalance } from "./bank-balance.server";

function client(row: { booked_date: string; balance: number | null } | null, fail = false) {
  const requests: URL[] = [];
  const sb = createClient<Database>("https://statement.test", "test-key", {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: Object.assign(async (input: RequestInfo | URL) => {
      requests.push(new URL(String(input)));
      return new Response(JSON.stringify(fail ? { message: "Read failed" } : row ? [row] : []), {
        status: fail ? 500 : 200,
        headers: { "Content-Type": "application/json" },
      });
    }, { preconnect: fetch.preconnect }) },
  });
  return { sb, requests };
}

describe("latest statement bank balance", () => {
  test("reads only the newest row across all dates with deterministic tie breakers", async () => {
    const c = client({ booked_date: "2026-12-08", balance: 29147.68 });
    expect(await latestStatementBalance(c.sb)).toEqual({ asOf: "2026-12-08", balance: 29147.68 });
    const params = c.requests[0]?.searchParams;
    expect(params?.get("order")).toBe("booked_date.desc,created_at.desc,id.desc");
    expect(params?.get("limit")).toBe("1");
    expect(params?.has("booked_date")).toBe(false);
    expect(params?.has("balance")).toBe(false);
  });
  test("zero is a real balance", async () => {
    expect(await latestStatementBalance(client({ booked_date: "2026-12-08", balance: 0 }).sb))
      .toEqual({ asOf: "2026-12-08", balance: 0 });
  });
  test("does not replace a missing latest balance with an older balance", async () => {
    expect(await latestStatementBalance(client({ booked_date: "2026-12-08", balance: null }).sb))
      .toEqual({ asOf: "2026-12-08", balance: null });
  });
  test("no statement is not a zero balance", async () => {
    expect(await latestStatementBalance(client(null).sb)).toBeNull();
  });
  test("read errors are surfaced instead of displaying zero", async () => {
    await expect(latestStatementBalance(client(null, true).sb)).rejects.toThrow("Read failed");
  });
});