import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { FINANCE_CATEGORIES } from "@/lib/finance-categories";

export type FinanceSubcategory = {
  id: string;
  category_key: string;
  name: string;
  sort_order: number;
  archived: boolean;
};

const VALID_CATEGORY_KEYS = new Set(FINANCE_CATEGORIES.map((c) => c.key));

const createInput = z.object({
  category_key: z.string().trim().refine((k) => VALID_CATEGORY_KEYS.has(k), "Ukendt kategori"),
  name: z.string().trim().min(1, "Skriv et navn").max(80, "Navnet er for langt"),
});

const updateInput = z.object({
  id: z.string().uuid(),
  name: z.string().trim().min(1, "Skriv et navn").max(80, "Navnet er for langt").optional(),
  archived: z.boolean().optional(),
  sort_order: z.number().int().optional(),
});

export const listFinanceSubcategories = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<FinanceSubcategory[]> => {
    const { data, error } = await context.supabase
      .from("finance_subcategories")
      .select("id, category_key, name, sort_order, archived")
      .order("sort_order")
      .order("name");
    if (error) throw new Error(error.message);
    return (data ?? []) as FinanceSubcategory[];
  });

export const createFinanceSubcategory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => createInput.parse(d))
  .handler(async ({ data, context }): Promise<FinanceSubcategory> => {
    const last = await context.supabase
      .from("finance_subcategories")
      .select("sort_order")
      .eq("category_key", data.category_key)
      .order("sort_order", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (last.error) throw new Error(last.error.message);
    const sortOrder = last.data ? last.data.sort_order + 10 : 10;
    const { data: inserted, error } = await context.supabase
      .from("finance_subcategories")
      .insert({ category_key: data.category_key, name: data.name, sort_order: sortOrder })
      .select("id, category_key, name, sort_order, archived")
      .single();
    if (error) {
      if (error.code === "23505") throw new Error("Der findes allerede en underkategori med det navn");
      throw new Error(error.message);
    }
    return inserted as FinanceSubcategory;
  });

export const updateFinanceSubcategory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => updateInput.parse(d))
  .handler(async ({ data, context }): Promise<FinanceSubcategory> => {
    const { id, ...patch } = data;
    const { data: updated, error } = await context.supabase
      .from("finance_subcategories")
      .update(patch)
      .eq("id", id)
      .select("id, category_key, name, sort_order, archived")
      .single();
    if (error) {
      if (error.code === "23505") throw new Error("Der findes allerede en underkategori med det navn");
      throw new Error(error.message);
    }
    return updated as FinanceSubcategory;
  });