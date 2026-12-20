import { describe, expect, test } from "bun:test";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { latestStatementBalance } from "./bank-balance.server";

function client(row: { booked_date: string; balance: number | null; order_uncertain?: boolean } | null, fail = false) {
  const requests: URL[] = [];
  const sb = createClient<Database>("https://statement.test", "test-key", {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: Object.assign(async (input: RequestInfo | URL) => {
      requests.push(new URL(String(input)));
      return new Response(JSON.stringify(fail ? { message: "Read failed" } : row ? [{ ...row, order_uncertain: row.order_uncertain ?? false }] : []), {
        status: fail ? 500 : 200,
        headers: { "Content-Type": "application/json" },
      });
    }, { preconnect: fetch.preconnect }) },
  });
  return { sb, requests };
}

describe("latest statement bank balance", () => {
  test("uses the full-day caller-scoped aggregate, independent of list pagination", async () => {
    const c = client({ booked_date: "2026-12-08", balance: 29147.68 });
    expect(await latestStatementBalance(c.sb)).toEqual({ asOf: "2026-12-08", balance: 29147.68, orderUncertain: false });
    const params = c.requests[0]?.searchParams;
    expect(c.requests[0]?.pathname).toBe("/rest/v1/rpc/latest_bank_statement_balance");
    expect(params?.has("order")).toBe(false);
    expect(params?.has("limit")).toBe(false);
    expect(params?.has("booked_date")).toBe(false);
    expect(params?.has("balance")).toBe(false);
  });
  test("zero is a real balance", async () => {
    expect(await latestStatementBalance(client({ booked_date: "2026-12-08", balance: 0 }).sb))
      .toEqual({ asOf: "2026-12-08", balance: 0, orderUncertain: false });
  });
  test("does not replace a missing latest balance with an older balance", async () => {
    expect(await latestStatementBalance(client({ booked_date: "2026-12-08", balance: null }).sb))
      .toEqual({ asOf: "2026-12-08", balance: null, orderUncertain: false });
  });
  test("unknown same-day order is separate from a missing balance", async () => {
    expect(await latestStatementBalance(client({ booked_date: "2026-12-08", balance: null, order_uncertain: true }).sb))
      .toEqual({ asOf: "2026-12-08", balance: null, orderUncertain: true });
  });
  test("no statement is not a zero balance", async () => {
    expect(await latestStatementBalance(client(null).sb)).toBeNull();
  });
  test("read errors are surfaced instead of displaying zero", async () => {
    await expect(latestStatementBalance(client(null, true).sb)).rejects.toThrow("Read failed");
  });
});