import { useState } from 'react';
import { createFileRoute } from '@tanstack/react-router';
import { queryOptions, useSuspenseQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Search, BookOpen, BookOpenText, Pencil, Film, Camera } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { GuideEditor, type Guide } from '@/components/farm-guides/guide-editor';
import { GuideMedia } from '@/components/farm-guides/guide-media';
import { listFarmGuides } from '@/lib/farm-guides.functions';
import { GUIDE_CATEGORIES } from '@/lib/farm-guides';
const libraryOptions = queryOptions({ queryKey: ['farm-guides'], queryFn: () => listFarmGuides() });
export const Route = createFileRoute('/_authenticated/vidensbank')({
  loader: ({ context }) => context.queryClient.ensureQueryData(libraryOptions),
  head: () => ({ meta: [
    { title: 'Vidensbank — Eriksminde' },
    { name: 'description', content: 'Gårdens praktiske vejledninger med video, fotos og instruktioner.' },
    { property: 'og:title', content: 'Vidensbank — Eriksminde' },
    { property: 'og:description', content: 'Gårdens praktiske vejledninger med video, fotos og instruktioner.' },
    { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary' },
  ] }),
  component: Page,
});
function Page() {
  const { data } = useSuspenseQuery(libraryOptions);
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editing, setEditing] = useState<Guide | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const selected = data.guides.find(g => g.id === selectedId);
  const filtered = data.guides.filter(g => (category === 'all' || g.category === category) && [g.title, g.notes, g.tags.join(' '), g.buildings?.name, g.machines?.name].filter(Boolean).join(' ').toLocaleLowerCase('da').includes(search.toLocaleLowerCase('da')));
  function categoryLabel(value: string) { return Object.entries(GUIDE_CATEGORIES).find(([key]) => key === value)?.[1] ?? value; }
  function newGuide() { setEditing(null); setEditorOpen(true); }
  return <div className="w-full p-4 sm:p-6 space-y-6">
    <div className="flex flex-wrap justify-between items-center gap-4"><div><h1 className="text-2xl font-semibold text-brand-900">Vidensbank</h1><p className="text-sm text-muted-foreground mt-1">Gårdens vejledninger · {data.total} {data.total === 1 ? 'vejledning' : 'vejledninger'}</p></div><Button onClick={newGuide}><Plus className="size-4"/>Ny vejledning</Button></div>
    <div className="flex flex-col sm:flex-row gap-3"><div className="relative flex-1"><Search className="absolute left-3 top-3 size-4 text-muted-foreground"/><Input aria-label="Søg i vidensbanken" value={search} onChange={e => setSearch(e.target.value)} placeholder="Søg i vejledninger…" className="pl-9"/></div><Select value={category} onValueChange={setCategory}><SelectTrigger className="w-full sm:w-64" aria-label="Filtrer kategori"><SelectValue/></SelectTrigger><SelectContent><SelectItem value="all">Alle kategorier</SelectItem>{Object.entries(GUIDE_CATEGORIES).map(([key, label]) => <SelectItem key={key} value={key}>{label}</SelectItem>)}</SelectContent></Select></div>
    {data.total > 500 && <p className="text-sm text-muted-foreground">De 500 seneste vejledninger vises.</p>}
    {filtered.length === 0 ? <div className="py-20 flex flex-col items-center text-center gap-4"><BookOpen className="size-12 text-primary"/><h2 className="text-lg font-medium">{data.guides.length ? 'Ingen vejledninger matcher' : 'Ingen vejledninger endnu'}</h2>{!data.guides.length && <Button variant="outline" onClick={newGuide}><Plus className="size-4"/>Ny vejledning</Button>}</div> : <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-5">{filtered.map(g => <article key={g.id} className="border border-border rounded-lg overflow-hidden bg-card"><Button variant="ghost" className="h-auto p-0 w-full rounded-none block" aria-label={`Åbn ${g.title}`} onClick={() => setSelectedId(g.id)}><GuideMedia guide={g} thumbnail/></Button><div className="p-4 space-y-3"><div className="flex items-center gap-2 text-xs text-muted-foreground">{g.media_type === 'video' ? <Film className="size-3.5"/> : g.media_type === 'image' ? <Camera className="size-3.5"/> : <BookOpenText className="size-3.5"/>}<span>{categoryLabel(g.category)}</span></div><Button variant="link" className="h-auto p-0 text-left whitespace-normal break-words justify-start text-foreground text-base font-semibold" onClick={() => setSelectedId(g.id)}>{g.title}</Button>{(g.buildings || g.machines) && <p className="text-sm text-muted-foreground break-words">{g.buildings?.name ?? g.machines?.name}</p>}<div className="flex flex-wrap gap-1.5">{g.tags.map(t => <Badge key={t} variant="secondary" className="max-w-full break-all whitespace-normal">{t}</Badge>)}</div><p className="text-xs text-muted-foreground">{new Date(g.created_at).toLocaleDateString('da-DK')}{g.creator_name ? ` · ${g.creator_name}` : ''}</p></div></article>)}</div>}
    {editorOpen && <GuideEditor guide={editing} library={data} onClose={() => setEditorOpen(false)} onSaved={() => void qc.invalidateQueries({ queryKey: ['farm-guides'] })}/>}
    <Dialog open={Boolean(selected)} onOpenChange={open => { if (!open) setSelectedId(null); }}><DialogContent className="sm:max-w-3xl max-h-[90dvh] overflow-y-auto">{selected && <><DialogHeader><DialogTitle className="break-words pr-6">{selected.title}</DialogTitle></DialogHeader><div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground"><Badge variant="secondary">{categoryLabel(selected.category)}</Badge><span>{selected.buildings?.name ?? selected.machines?.name}</span><Button variant="outline" size="sm" className="ml-auto" onClick={() => { setEditing(selected); setSelectedId(null); setEditorOpen(true); }}><Pencil className="size-4"/>Rediger</Button></div><GuideMedia guide={selected}/>{selected.notes && <section className="space-y-2"><h2 className="font-semibold">Instruktion / tjekliste</h2><p className="whitespace-pre-wrap break-words text-sm leading-relaxed">{selected.notes}</p></section>}<div className="flex flex-wrap gap-2">{selected.tags.map(t => <Badge variant="outline" key={t}>{t}</Badge>)}</div><p className="text-xs text-muted-foreground">Oprettet {new Date(selected.created_at).toLocaleDateString('da-DK')}{selected.creator_name ? ` af ${selected.creator_name}` : ''}</p></>}</DialogContent></Dialog>
  </div>;
}
