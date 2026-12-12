import { useRef, useState } from 'react';
import { createFileRoute, Link } from '@tanstack/react-router';
import { queryOptions, useSuspenseQuery, useQueryClient } from '@tanstack/react-query';
import { Video, Camera, Images, Search, Monitor, Film, ChevronLeft } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { GuideEditor, type Guide } from '@/components/farm-guides/guide-editor';
import { GuideMedia } from '@/components/farm-guides/guide-media';
import { listFarmGuides } from '@/lib/farm-guides.functions';
import { validateGuideFile } from '@/lib/farm-guides';
import { PhotoTargetPicker, PhotoTargetScreen, TargetIcon, useRecentTargets, type NamedTarget } from '@/components/asset-photos/mobile-photos';

const libraryOptions = queryOptions({ queryKey: ['farm-guides'], queryFn: () => listFarmGuides() });

export const Route = createFileRoute('/_authenticated/mobil')({
  loader: ({ context }) => context.queryClient.ensureQueryData(libraryOptions),
  head: () => ({ meta: [
    { title: 'Eriksminde mobil' },
    { name: 'description', content: 'Tag billeder af bygninger og maskiner og optag vejledninger direkte fra telefonen.' },
    { property: 'og:title', content: 'Eriksminde mobil' },
    { property: 'og:description', content: 'Tag billeder af bygninger og maskiner og optag vejledninger direkte fra telefonen.' },
    { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary' },
  ] }),
  component: MobilePage,
});

function MobilePage() {
  const { data } = useSuspenseQuery(libraryOptions);
  const qc = useQueryClient();
  const [file, setFile] = useState<File | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<Guide | null>(null);
  const [picking, setPicking] = useState(false);
  const [photoTarget, setPhotoTarget] = useState<NamedTarget | null>(null);
  const { recent, remember } = useRecentTargets(data.buildings, data.machines);
  const videoInput = useRef<HTMLInputElement>(null);
  const photoInput = useRef<HTMLInputElement>(null);
  const galleryInput = useRef<HTMLInputElement>(null);

  function choose(f: File | undefined) {
    if (!f) return;
    try { validateGuideFile(f); setFile(f); setEditorOpen(true); }
    catch (e) { toast.error(e instanceof Error ? e.message : 'Filen kunne ikke vælges'); }
  }
  const q = search.trim().toLocaleLowerCase('da');
  const guides = data.guides.filter(g => !q || [g.title, g.notes, g.tags.join(' '), g.buildings?.name, g.machines?.name].filter(Boolean).join(' ').toLocaleLowerCase('da').includes(q)).slice(0, q ? 50 : 8);

  if (photoTarget) return <PhotoTargetScreen target={photoTarget} onBack={() => setPhotoTarget(null)} onSaved={() => remember(photoTarget)}/>;
  if (picking) return <PhotoTargetPicker buildings={data.buildings} machines={data.machines} onBack={() => setPicking(false)} onPick={t => { setPicking(false); setPhotoTarget(t); }}/>;

  if (selected) return <div className="min-h-dvh bg-background pb-[env(safe-area-inset-bottom)]">
    <header className="sticky top-0 z-10 bg-card border-b border-border px-2 pt-[env(safe-area-inset-top)] h-auto"><div className="h-14 flex items-center gap-2"><Button variant="ghost" size="icon" aria-label="Tilbage" onClick={() => setSelected(null)}><ChevronLeft className="size-6"/></Button><h1 className="font-semibold truncate min-w-0">{selected.title}</h1></div></header>
    <div className="p-4 space-y-4"><GuideMedia guide={selected}/>{selected.notes && <p className="whitespace-pre-wrap break-words leading-relaxed">{selected.notes}</p>}</div>
  </div>;

  return <div className="min-h-dvh bg-background flex flex-col pb-[env(safe-area-inset-bottom)]">
    <header className="bg-primary text-primary-foreground px-4 pt-[env(safe-area-inset-top)]"><div className="h-16 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2"><div className="min-w-0"><p className="font-serif tracking-[0.2em] text-sm truncate">ERIKSMINDE</p><p className="text-xs opacity-80">Mobil</p></div><Button asChild variant="ghost" size="sm" className="text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground"><Link to="/overblik"><Monitor className="size-4"/>Fuld app</Link></Button></div></header>

    <main className="flex-1 p-4 space-y-6">
      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Foto af bygning eller maskine</h2>
        <Button className="w-full h-24 text-lg flex-col gap-2" onClick={() => setPicking(true)}><Camera className="size-8"/>Vælg og tag foto</Button>
        {recent.length > 0 && <div className="space-y-2">
          <p className="text-xs text-muted-foreground">Senest brugt</p>
          <ul className="grid grid-cols-2 gap-2">{recent.map(t => <li key={`${t.kind}:${t.id}`}><button type="button" onClick={() => setPhotoTarget(t)} className="w-full min-h-12 grid grid-cols-[auto_minmax(0,1fr)] items-center gap-2 rounded-lg border border-border bg-card px-3 text-left active:bg-muted"><TargetIcon kind={t.kind} className="size-4 text-primary"/><span className="text-sm font-medium truncate">{t.name}</span></button></li>)}</ul>
        </div>}
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Ny vejledning</h2>
        <Button variant="outline" className="w-full h-24 text-lg flex-col gap-2" onClick={() => videoInput.current?.click()}><Video className="size-8"/>Optag video</Button>
        <div className="grid grid-cols-2 gap-3">
          <Button variant="outline" className="h-24 text-base flex-col gap-2" onClick={() => photoInput.current?.click()}><Camera className="size-7"/>Tag foto</Button>
          <Button variant="outline" className="h-24 text-base flex-col gap-2" onClick={() => galleryInput.current?.click()}><Images className="size-7"/>Fra galleri</Button>
        </div>
        <input ref={videoInput} type="file" aria-label="Optag video med kamera" accept="video/mp4,video/quicktime,video/webm" capture="environment" className="hidden" onChange={e => { choose(e.target.files?.[0]); e.target.value = ''; }}/>
        <input ref={photoInput} type="file" aria-label="Tag foto med kamera" accept="image/*" capture="environment" className="hidden" onChange={e => { choose(e.target.files?.[0]); e.target.value = ''; }}/>
        <input ref={galleryInput} type="file" aria-label="Vælg fil fra galleri" accept="image/*,video/*" className="hidden" onChange={e => { choose(e.target.files?.[0]); e.target.value = ''; }}/>
        <p className="text-xs text-muted-foreground">Tip: Tryk på mikrofonen på tastaturet for at indtale instruktionen.</p>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">{q ? 'Søgeresultater' : 'Seneste vejledninger'}</h2>
        <div className="relative"><Search className="absolute left-3 top-3.5 size-5 text-muted-foreground"/><Input aria-label="Søg vejledning" value={search} onChange={e => setSearch(e.target.value)} placeholder="Søg, fx vandmåler…" className="pl-11 h-12 text-base"/></div>
        {guides.length === 0 ? <p className="text-sm text-muted-foreground py-6 text-center">{q ? 'Ingen vejledninger matcher.' : 'Ingen vejledninger endnu.'}</p> :
        <ul className="space-y-2">{guides.map(g => <li key={g.id}><button type="button" onClick={() => setSelected(g)} className="w-full grid grid-cols-[4rem_minmax(0,1fr)] gap-3 items-center text-left rounded-lg border border-border bg-card p-2">
          <div className="size-16 rounded-md overflow-hidden bg-muted">{g.media_type === 'video' ? <div className="size-full flex items-center justify-center bg-secondary text-secondary-foreground"><Film className="size-6"/></div> : <GuideMedia guide={g} thumbnail/>}</div>
          <div className="min-w-0"><p className="font-medium truncate">{g.title}</p><p className="text-xs text-muted-foreground truncate">{g.buildings?.name ?? g.machines?.name ?? new Date(g.created_at).toLocaleDateString('da-DK')}</p></div>
        </button></li>)}</ul>}
      </section>
    </main>

    {editorOpen && <GuideEditor guide={null} library={data} {...(file ? { initialFile: file } : {})} onClose={() => { setEditorOpen(false); setFile(null); }} onSaved={() => void qc.invalidateQueries({ queryKey: ['farm-guides'] })}/>}
  </div>;
}
