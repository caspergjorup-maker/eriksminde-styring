import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Eye, EyeOff, Pencil, Plus, Check, X } from "lucide-react";
import { toast } from "sonner";

import { FINANCE_CATEGORIES } from "@/lib/finance-categories";
import {
  createFinanceSubcategory,
  listFinanceSubcategories,
  updateFinanceSubcategory,
  type FinanceSubcategory,
} from "@/lib/finance-subcategories.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/_authenticated/underkategorier")({
  head: () => ({
    meta: [
      { title: "Underkategorier — Eriksminde" },
      { name: "description", content: "Opret, omdøb og skjul underkategorier for økonomioversigter og kontoudtog." },
      { property: "og:title", content: "Underkategorier — Eriksminde" },
      { property: "og:description", content: "Opret, omdøb og skjul underkategorier for økonomioversigter og kontoudtog." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: SubcategoriesPage,
});

const KIND_TEXT: Record<string, string> = {
  income: "Indtægt",
  expense: "Udgift",
  capital: "Kapital",
};

function SubcategoriesPage() {
  const qc = useQueryClient();
  const listFn = useServerFn(listFinanceSubcategories);
  const createFn = useServerFn(createFinanceSubcategory);
  const updateFn = useServerFn(updateFinanceSubcategory);

  const q = useQuery({ queryKey: ["finance-subcategories"], queryFn: () => listFn() });
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");

  const invalidate = () => qc.invalidateQueries({ queryKey: ["finance-subcategories"] });

  const createMut = useMutation({
    mutationFn: (vars: { category_key: string; name: string }) => createFn({ data: vars }),
    onSuccess: (created) => {
      setDrafts((d) => ({ ...d, [created.category_key]: "" }));
      toast.success(`"${created.name}" er tilføjet`);
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const updateMut = useMutation({
    mutationFn: (vars: { id: string; name?: string; archived?: boolean }) => updateFn({ data: vars }),
    onSuccess: (updated, vars) => {
      if (vars.name !== undefined) {
        setEditingId(null);
        toast.success(`Omdøbt til "${updated.name}"`);
      } else if (vars.archived !== undefined) {
        toast.success(updated.archived ? `"${updated.name}" er skjult` : `"${updated.name}" er synlig igen`);
      }
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const all = q.data ?? [];
  const byCat = (key: string) => all.filter((s) => s.category_key === key);

  const startEdit = (sub: FinanceSubcategory) => {
    setEditingId(sub.id);
    setEditName(sub.name);
  };

  const submitCreate = (categoryKey: string) => {
    const name = (drafts[categoryKey] ?? "").trim();
    if (!name) return;
    createMut.mutate({ category_key: categoryKey, name });
  };

  return (
    <div className="px-6 py-6 max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-[var(--brand-900)]">Underkategorier</h1>
        <p className="text-sm text-muted-foreground mt-0.5">
          Samme liste bruges på Budget, Kontoudtog, Faktisk, Difference, Prognose og Likviditet. Skjulte underkategorier
          bliver stående på gamle poster, men vises ikke som valg til nye.
        </p>
      </div>

      {q.error && <p className="text-sm text-destructive">Underkategorierne kunne ikke hentes.</p>}
      {q.isLoading && <p className="text-sm text-muted-foreground">Henter underkategorier…</p>}

      {!q.isLoading && (
        <div className="space-y-4">
          {FINANCE_CATEGORIES.map((cat) => {
            const items = byCat(cat.key);
            const draft = drafts[cat.key] ?? "";
            return (
              <section key={cat.key} className="bg-card border border-border rounded-xl p-4 space-y-3">
                <div className="flex items-baseline justify-between gap-2">
                  <h2 className="font-semibold text-[var(--brand-900)]">{cat.label}</h2>
                  <span className="text-xs text-muted-foreground">
                    {cat.kinds.map((k) => KIND_TEXT[k] ?? k).join(" · ")}
                  </span>
                </div>

                {items.length > 0 ? (
                  <ul className="divide-y divide-border">
                    {items.map((sub) => (
                      <li key={sub.id} className="flex items-center justify-between gap-2 py-2">
                        {editingId === sub.id ? (
                          <form
                            className="flex items-center gap-2 flex-1"
                            onSubmit={(e) => {
                              e.preventDefault();
                              const trimmed = editName.trim();
                              if (trimmed) updateMut.mutate({ id: sub.id, name: trimmed });
                            }}
                          >
                            <Input
                              value={editName}
                              onChange={(e) => setEditName(e.target.value)}
                              aria-label="Nyt navn på underkategori"
                              className="h-8 max-w-xs"
                              autoFocus
                            />
                            <Button type="submit" size="sm" variant="outline" disabled={!editName.trim() || updateMut.isPending}>
                              <Check className="h-3.5 w-3.5" />
                            </Button>
                            <Button type="button" size="sm" variant="ghost" onClick={() => setEditingId(null)}>
                              <X className="h-3.5 w-3.5" />
                            </Button>
                          </form>
                        ) : (
                          <span className={`text-sm ${sub.archived ? "line-through text-muted-foreground" : ""}`}>
                            {sub.name}
                            {sub.archived && <span className="ml-2 text-xs no-underline">(skjult)</span>}
                          </span>
                        )}
                        {editingId !== sub.id && (
                          <div className="flex items-center gap-1">
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              aria-label={`Omdøb ${sub.name}`}
                              onClick={() => startEdit(sub)}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              aria-label={sub.archived ? `Vis ${sub.name} igen` : `Skjul ${sub.name}`}
                              onClick={() => updateMut.mutate({ id: sub.id, archived: !sub.archived })}
                              disabled={updateMut.isPending}
                            >
                              {sub.archived ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                            </Button>
                          </div>
                        )}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-muted-foreground">Ingen underkategorier endnu.</p>
                )}

                <form
                  className="flex items-center gap-2 pt-1"
                  onSubmit={(e) => {
                    e.preventDefault();
                    submitCreate(cat.key);
                  }}
                >
                  <Input
                    value={draft}
                    onChange={(e) => setDrafts((d) => ({ ...d, [cat.key]: e.target.value }))}
                    placeholder={`Ny underkategori under ${cat.label}…`}
                    aria-label={`Ny underkategori under ${cat.label}`}
                    className="h-8 max-w-xs text-sm"
                  />
                  <Button type="submit" size="sm" variant="outline" disabled={!draft.trim() || createMut.isPending}>
                    <Plus className="h-3.5 w-3.5 mr-1" /> Tilføj
                  </Button>
                </form>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}