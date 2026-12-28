import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { bankPattern, matchRule, parseBankCsv, type BankKind, type BankRule } from "@/lib/bank-csv";
import { isCategoryFor } from "@/lib/finance-categories";
import { latestStatementBalance } from "./bank-balance.server";
import { orderStatementRows } from "./bank-statement-order";

export const getBankStatementBalance = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(({ context }) => latestStatementBalance(context.supabase));

export type BankTx = {
  id: string; booked_date: string; text: string; amount: number; balance: number | null;
  kind: BankKind | null; category: string | null; subcategory_id: string | null;
};

export const importBankCsv = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ csv: z.string().min(1).max(2_000_000) }).parse(d))
  .handler(async ({ data, context }) => {
    const rows = orderStatementRows(parseBankCsv(data.csv));
    if (rows.length === 0) throw new Error("Filen indeholder ingen genkendelige posteringer");
    const rulesRes = await context.supabase.from("bank_rules").select("pattern, kind, category, subcategory_id");
    if (rulesRes.error) throw new Error(rulesRes.error.message);
    const rules = (rulesRes.data ?? []) as BankRule[];
    const ins = rows.map((r) => {
      const m = matchRule(r.text, rules);
      return {
        ...r,
        kind: m?.kind ?? null,
        category: m?.category ?? null,
        subcategory_id: m?.subcategory_id ?? null,
      };
    });
    const res = await context.supabase.rpc("import_bank_statement", { p_rows: ins }).single();
    if (res.error) throw new Error(res.error.message);
    return res.data;
  });

export const listBankTransactions = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<BankTx[]> => {
    const { data, error } = await context.supabase.from("bank_transactions")
      .select("id, booked_date, text, amount, balance, kind, category, subcategory_id, created_at")
      .order("booked_date", { ascending: false })
      .order("statement_imported_at", { ascending: false, nullsFirst: false })
      .order("statement_order", { ascending: false, nullsFirst: false })
      .order("id", { ascending: false });
    if (error) throw new Error(error.message);
    return (data ?? []).map((r) => ({
      id: r.id, booked_date: r.booked_date, text: r.text, amount: Number(r.amount),
      balance: r.balance != null ? Number(r.balance) : null,
      kind: (r.kind as BankKind | null) ?? null, category: r.category ?? null,
      subcategory_id: r.subcategory_id ?? null,
    }));
  });

export const categorizeBankTransaction = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({
    id: z.string().uuid(),
    kind: z.enum(["income", "expense", "capital"]),
    category: z.string().trim().min(1).max(80),
    subcategory_id: z.string().uuid().nullable().optional(),
    remember: z.boolean().default(true),
  }).refine((v) => isCategoryFor(v.kind, v.category), { message: "Kategorien passer ikke til typen", path: ["category"] }).parse(d))
  .handler(async ({ data, context }) => {
    const subcategoryId = data.subcategory_id ?? null;
    if (subcategoryId) {
      const sub = await context.supabase
        .from("finance_subcategories")
        .select("category_key")
        .eq("id", subcategoryId)
        .maybeSingle();
      if (sub.error) throw new Error(sub.error.message);
      if (!sub.data || sub.data.category_key !== data.category) {
        throw new Error("Underkategorien hører ikke til den valgte kategori");
      }
    }
    const tx = await context.supabase.from("bank_transactions").select("text").eq("id", data.id).single();
    if (tx.error) throw new Error(tx.error.message);
    const up = await context.supabase.from("bank_transactions")
      .update({ kind: data.kind, category: data.category, subcategory_id: subcategoryId }).eq("id", data.id);
    if (up.error) throw new Error(up.error.message);
    let alsoUpdated = 0;
    if (data.remember) {
      const pattern = bankPattern(tx.data.text);
      if (pattern) {
        const r = await context.supabase.from("bank_rules")
          .upsert(
            { pattern, kind: data.kind, category: data.category, subcategory_id: subcategoryId },
            { onConflict: "pattern" },
          );
        if (r.error) throw new Error(r.error.message);
        // Brug hele regelsættet via matchRule, så overlappende regler vælger på samme måde som ved CSV-import.
        const [rulesRes, openRes] = await Promise.all([
          context.supabase.from("bank_rules").select("pattern, kind, category, subcategory_id"),
          context.supabase.from("bank_transactions").select("id, text").is("kind", null),
        ]);
        if (rulesRes.error) throw new Error(rulesRes.error.message);
        if (openRes.error) throw new Error(openRes.error.message);
        const allRules = (rulesRes.data ?? []) as BankRule[];
        const matchedIds = (openRes.data ?? [])
          .filter((o) => matchRule(o.text, allRules)?.pattern === pattern)
          .map((o) => o.id);
        if (matchedIds.length) {
          const u = await context.supabase
            .from("bank_transactions")
            .update({ kind: data.kind, category: data.category, subcategory_id: subcategoryId })
            .in("id", matchedIds);
          if (u.error) throw new Error(u.error.message);
          alsoUpdated = matchedIds.length;
        }
      }
    }
    return { ok: true, alsoUpdated };
  });
