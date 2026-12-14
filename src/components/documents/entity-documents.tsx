import { useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ExternalLink, FilePlus, FileText, Loader2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  CATEGORY_LABELS,
  DOCUMENT_CATEGORIES,
  createEntityDocument,
  getSignedDownloadUrl,
  getUploadUrl,
  listEntityDocuments,
  type DocumentCategory,
  type EntityType,
} from "@/lib/documents.functions";

const MAX_BYTES = 25 * 1024 * 1024;

/** The documents linked to one record, with upload straight onto that record. */
export function EntityDocuments({
  entityType,
  entityId,
  name,
  defaultCategory = "bbr",
}: {
  entityType: EntityType;
  entityId: string;
  name: string;
  defaultCategory?: DocumentCategory;
}) {
  const qc = useQueryClient();
  const list = useServerFn(listEntityDocuments);
  const uploadUrl = useServerFn(getUploadUrl);
  const create = useServerFn(createEntityDocument);
  const downloadUrl = useServerFn(getSignedDownloadUrl);
  const input = useRef<HTMLInputElement>(null);
  const [category, setCategory] = useState<DocumentCategory>(defaultCategory);
  const [adding, setAdding] = useState(false);
  const [opening, setOpening] = useState<string | null>(null);
  const key = ["entity-documents", entityType, entityId] as const;
  const docs = useQuery({ queryKey: key, queryFn: () => list({ data: { entity_type: entityType, entity_id: entityId } }) });

  async function add(file: File | undefined) {
    if (!file) return;
    if (file.size > MAX_BYTES) {
      toast.error("Filen er for stor – højst 25 MB.");
      return;
    }
    setAdding(true);
    try {
      const { path, signedUrl } = await uploadUrl({ data: { filename: file.name, contentType: file.type } });
      const res = await fetch(signedUrl, { method: "PUT", body: file, headers: { "Content-Type": file.type || "application/octet-stream" } });
      if (!res.ok) throw new Error("Filen kunne ikke uploades. Prøv igen.");
      await create({
        data: {
          entity_type: entityType,
          entity_id: entityId,
          name: file.name.replace(/\.[^/.]+$/, "").slice(0, 200) || "Dokument",
          category,
          file_path: path,
        },
      });
      toast.success("Dokumentet er gemt");
      void qc.invalidateQueries({ queryKey: key });
      void qc.invalidateQueries({ queryKey: ["documents"] });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Dokumentet kunne ikke gemmes");
    } finally {
      setAdding(false);
    }
  }

  async function open(id: string) {
    setOpening(id);
    try {
      const { url } = await downloadUrl({ data: { documentId: id } });
      window.open(url, "_blank", "noopener,noreferrer");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Dokumentet kunne ikke åbnes");
    } finally {
      setOpening(null);
    }
  }

  const items = docs.data ?? [];
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-3">
        <div className="space-y-1.5 min-w-0">
          <Label>Type af dokument</Label>
          <Select value={category} onValueChange={(v) => setCategory(v as DocumentCategory)}>
            <SelectTrigger aria-label="Type af dokument"><SelectValue /></SelectTrigger>
            <SelectContent>
              {DOCUMENT_CATEGORIES.map((c) => <SelectItem key={c} value={c}>{CATEGORY_LABELS[c]}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <Button type="button" disabled={adding} onClick={() => input.current?.click()}>
          {adding ? <Loader2 className="size-4 animate-spin" /> : <FilePlus className="size-4" />}
          {adding ? "Gemmer…" : "Tilføj dokument"}
        </Button>
        <input
          ref={input}
          type="file"
          className="hidden"
          aria-label={`Tilføj dokument til ${name}`}
          onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ""; void add(file); }}
        />
      </div>

      {docs.isPending ? (
        <div className="h-20 flex items-center justify-center text-muted-foreground"><Loader2 className="size-5 animate-spin" /></div>
      ) : docs.isError ? (
        <div className="py-6 text-center space-y-2">
          <p className="text-sm text-muted-foreground">Dokumenterne kunne ikke hentes.</p>
          <Button variant="outline" size="sm" onClick={() => void docs.refetch()}>Prøv igen</Button>
        </div>
      ) : items.length === 0 ? (
        <p className="rounded-lg border border-dashed border-border py-8 text-center text-sm text-muted-foreground">
          Ingen dokumenter for {name} endnu.
        </p>
      ) : (
        <ul className="divide-y divide-border rounded-lg border border-border">
          {items.map((d) => (
            <li key={d.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-3 py-2.5">
              <div className="min-w-0 flex items-center gap-2">
                <FileText className="size-4 shrink-0 text-muted-foreground" />
                <div className="min-w-0">
                  <p className="font-medium truncate">{d.name}</p>
                  <p className="text-xs text-muted-foreground truncate">
                    {d.category ? CATEGORY_LABELS[d.category] : "Uden type"}
                    {d.upload_date ? ` · ${new Date(d.upload_date).toLocaleDateString("da-DK")}` : ""}
                  </p>
                </div>
              </div>
              <Button variant="outline" size="sm" disabled={!d.file_url || opening === d.id} onClick={() => void open(d.id)} aria-label={`Åbn ${d.name}`}>
                {opening === d.id ? <Loader2 className="size-4 animate-spin" /> : <ExternalLink className="size-4" />}
                Åbn
              </Button>
            </li>
          ))}
        </ul>
      )}

      <p className="text-xs text-muted-foreground">
        Navn, noter og tilknytninger rettes under{" "}
        <Link to="/dokumenter" className="underline underline-offset-2 hover:text-foreground">Dokumenter</Link>.
      </p>
    </div>
  );
}
