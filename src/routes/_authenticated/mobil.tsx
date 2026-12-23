import { useRef, useState, type ReactNode } from 'react';
import { createFileRoute, Link } from '@tanstack/react-router';
import { queryOptions, useQuery, useSuspenseQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Video, Camera, Images, Search, Monitor, Film, ChevronLeft, ChevronRight, ReceiptText, BookOpen, FileText, Flame, KeyRound } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { GuideEditor, type Guide } from '@/components/farm-guides/guide-editor';
import { GuideMedia } from '@/components/farm-guides/guide-media';
import { listFarmGuides } from '@/lib/farm-guides.functions';
import { validateGuideFile } from '@/lib/farm-guides';
import { MobileHeader, PhotoTargetPicker, PhotoTargetScreen, useRecentTargets, type NamedTarget } from '@/components/asset-photos/mobile-photos';
import { MobileStackScreen } from '@/components/firewood/mobile-stack';
import { ReceiptCameraInput, ReceiptCapture } from '@/components/receipts/mobile-receipt';
import { receiptsKey } from '@/components/receipts/receipt-upload';
import { MobileLoginDialog } from '@/components/mobile-login-dialog';
import { listReceipts } from '@/lib/receipts.functions';
import { formatAmount } from '@/lib/receipts';
import { formatDate } from '@/lib/format';

const libraryOptions = queryOptions({ queryKey: ['farm-guides'], queryFn: () => listFarmGuides() });

/** The front page is a short menu; each task opens as its own screen so the phone's back button returns to it. */
type MobileView = 'foto' | 'braende' | 'vejledning' | 'vidensbank';
const DESCRIPTION = 'Scan kvitteringer, tag billeder af bygninger og maskiner, registrér brændestabler og optag vejledninger direkte fra telefonen.';

export const Route = createFileRoute('/_authenticated/mobil')({
  validateSearch: (search: Record<string, unknown>): { vis?: MobileView } => {
    const v = search['vis'];
    return v === 'foto' || v === 'braende' || v === 'vejledning' || v === 'vidensbank' ? { vis: v } : {};
  },
  loader: ({ context }) => context.queryClient.ensureQueryData(libraryOptions),
  head: () => ({ meta: [
    { title: 'Eriksminde mobil' },
    { name: 'description', content: DESCRIPTION },
    { property: 'og:title', content: 'Eriksminde mobil' },
    { property: 'og:description', content: DESCRIPTION },
    { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary' },
  ] }),
  component: MobilePage,
});

function Tile({ icon, title, text, to }: { icon: ReactNode; title: string; text: string; to: MobileView }) {
  return <Link to="/mobil" search={{ vis: to }} className="min-h-20 grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-4 rounded-xl border border-border bg-card px-4 py-3 active:bg-muted">
    <span className="size-12 rounded-full bg-accent grid place-items-center text-primary">{icon}</span>
    <span className="min-w-0"><span className="block text-base font-semibold">{title}</span><span className="block text-sm text-muted-foreground">{text}</span></span>
    <ChevronRight className="size-5 text-muted-foreground"/>
  </Link>;
}

function MobilePage() {
  const { data } = useSuspenseQuery(libraryOptions);
  const { vis } = Route.useSearch();
  const { mobileOnly, isAdmin } = Route.useRouteContext();
  const navigate = Route.useNavigate();
  const qc = useQueryClient();
  const [file, setFile] = useState<File | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<Guide | null>(null);
  const [photoTarget, setPhotoTarget] = useState<NamedTarget | null>(null);
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const { recent, remember } = useRecentTargets(data.buildings, data.machines);
  const loadReceipts = useServerFn(listReceipts);
  const receipts = useQuery({ queryKey: receiptsKey, queryFn: () => loadReceipts(), enabled: vis === undefined });
  const videoInput = useRef<HTMLInputElement>(null);
  const photoInput = useRef<HTMLInputElement>(null);
  const galleryInput = useRef<HTMLInputElement>(null);
  const receiptCamera = useRef<HTMLInputElement>(null);
  const receiptGallery = useRef<HTMLInputElement>(null);
  const home = () => void navigate({ to: '.', search: {}, replace: true });

  function choose(f: File | undefined) {
    if (!f) return;
    try { validateGuideFile(f); setFile(f); setEditorOpen(true); }
    catch (e) { toast.error(e instanceof Error ? e.message : 'Filen kunne ikke vælges'); }
  }
  const q = search.trim().toLocaleLowerCase('da');
  const guides = data.guides.filter(g => !q || [g.title, g.notes, g.tags.join(' '), g.buildings?.name, g.machines?.name].filter(Boolean).join(' ').toLocaleLowerCase('da').includes(q)).slice(0, q ? 50 : 8);
  const editor = editorOpen && <GuideEditor guide={null} library={data} {...(file ? { initialFile: file } : {})} onClose={() => { setEditorOpen(false); setFile(null); }} onSaved={() => void qc.invalidateQueries({ queryKey: ['farm-guides'] })}/>;

  if (receiptFile) return <ReceiptCapture initialFile={receiptFile} onClose={() => setReceiptFile(null)}/>;
  if (photoTarget) return <PhotoTargetScreen target={photoTarget} onBack={() => setPhotoTarget(null)} onSaved={() => remember(photoTarget)}/>;
  if (vis === 'foto') return <PhotoTargetPicker buildings={data.buildings} machines={data.machines} recent={recent} onBack={home} onPick={setPhotoTarget}/>;

  if (vis === 'braende') return <MobileStackScreen buildings={data.buildings} onBack={home}/>;

  if (selected) return <div className="min-h-dvh bg-background pb-[env(safe-area-inset-bottom)]">
    <MobileHeader title={selected.title} onBack={() => setSelected(null)}/>
    <div className="p-4 space-y-4"><GuideMedia guide={selected}/>{selected.notes && <p className="whitespace-pre-wrap break-words leading-relaxed">{selected.notes}</p>}</div>
  </div>;

  if (vis === 'vejledning') return <div className="min-h-dvh bg-background pb-[env(safe-area-inset-bottom)]">
    <MobileHeader title="Ny vejledning" onBack={home}/>
    <div className="p-4 space-y-3">
      <Button className="w-full h-24 text-lg flex-col gap-2" onClick={() => videoInput.current?.click()}><Video className="size-8"/>Optag video</Button>
      <div className="grid grid-cols-2 gap-3">
        <Button variant="outline" className="h-24 text-base flex-col gap-2" onClick={() => photoInput.current?.click()}><Camera className="size-7"/>Tag foto</Button>
        <Button variant="outline" className="h-24 text-base flex-col gap-2" onClick={() => galleryInput.current?.click()}><Images className="size-7"/>Fra galleri</Button>
      </div>
      <input ref={videoInput} type="file" aria-label="Optag video med kamera" accept="video/mp4,video/quicktime,video/webm" capture="environment" className="hidden" onChange={e => { choose(e.target.files?.[0]); e.target.value = ''; }}/>
      <input ref={photoInput} type="file" aria-label="Tag foto med kamera" accept="image/*" capture="environment" className="hidden" onChange={e => { choose(e.target.files?.[0]); e.target.value = ''; }}/>
      <input ref={galleryInput} type="file" aria-label="Vælg fil fra galleri" accept="image/*,video/*" className="hidden" onChange={e => { choose(e.target.files?.[0]); e.target.value = ''; }}/>
      <p className="text-xs text-muted-foreground">Tip: Tryk på mikrofonen på tastaturet for at indtale instruktionen.</p>
    </div>
    {editor}
  </div>;

  if (vis === 'vidensbank') return <div className="min-h-dvh bg-background pb-[env(safe-area-inset-bottom)]">
    <MobileHeader title="Vidensbank" onBack={home}/>
    <div className="p-4 space-y-3">
      <div className="relative"><Search className="absolute left-3 top-3.5 size-5 text-muted-foreground"/><Input aria-label="Søg vejledning" value={search} onChange={e => setSearch(e.target.value)} placeholder="Søg, fx vandmåler…" className="pl-11 h-12 text-base"/></div>
      <h2 className="text-sm font-semibold text-muted-foreground">{q ? 'Søgeresultater' : 'Seneste vejledninger'}</h2>
      {guides.length === 0 ? <p className="text-sm text-muted-foreground py-6 text-center">{q ? 'Ingen vejledninger matcher.' : 'Ingen vejledninger endnu.'}</p> :
      <ul className="space-y-2">{guides.map(g => <li key={g.id}><button type="button" onClick={() => setSelected(g)} className="w-full grid grid-cols-[4rem_minmax(0,1fr)] gap-3 items-center text-left rounded-lg border border-border bg-card p-2">
        <div className="size-16 rounded-md overflow-hidden bg-muted">{g.media_type === 'video' ? <div className="size-full flex items-center justify-center bg-secondary text-secondary-foreground"><Film className="size-6"/></div> : <GuideMedia guide={g} thumbnail/>}</div>
        <div className="min-w-0"><p className="font-medium truncate">{g.title}</p><p className="text-xs text-muted-foreground truncate">{g.buildings?.name ?? g.machines?.name ?? new Date(g.created_at).toLocaleDateString('da-DK')}</p></div>
      </button></li>)}</ul>}
    </div>
  </div>;

  const latest = (receipts.data ?? []).slice().sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 3);
  return <div className="min-h-dvh bg-background flex flex-col pb-[env(safe-area-inset-bottom)]">
    <header className="bg-primary text-primary-foreground px-4 pt-[env(safe-area-inset-top)]"><div className="h-16 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2"><div className="min-w-0"><p className="font-serif tracking-[0.2em] text-sm truncate">ERIKSMINDE</p><p className="text-xs opacity-80">Mobil</p></div>{mobileOnly ? <span/> : <div className="flex items-center gap-1">{isAdmin && <MobileLoginDialog trigger={<Button variant="ghost" size="sm" className="text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground"><KeyRound className="size-4"/>Mobil-login</Button>}/>}<Button asChild variant="ghost" size="sm" className="text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground"><Link to="/overblik"><Monitor className="size-4"/>Fuld app</Link></Button></div>}</div></header>

    <main className="flex-1 p-4 space-y-6">
      <section className="space-y-2">
        <h1 className="sr-only">Eriksminde mobil</h1>
        <Button className="w-full h-32 text-xl flex-col gap-3 [&_svg]:size-10" onClick={() => receiptCamera.current?.click()}><ReceiptText className="size-10"/>Scan kvittering</Button>
        <Button variant="ghost" className="w-full h-11 text-muted-foreground" onClick={() => receiptGallery.current?.click()}>eller vælg et billede fra telefonen</Button>
        <ReceiptCameraInput inputRef={receiptCamera} label="Tag billede af kvittering" capture onFile={setReceiptFile}/>
        <ReceiptCameraInput inputRef={receiptGallery} label="Vælg kvittering fra telefonen" capture={false} onFile={setReceiptFile}/>
      </section>

      <nav aria-label="Andre opgaver" className="grid gap-3">
        <Tile to="foto" icon={<Camera className="size-6"/>} title="Foto af bygning eller maskine" text="Vælg, tag billede, gem"/>
        <Tile to="braende" icon={<Flame className="size-6"/>} title="Brændestabel" text="Billede, bygning og rummeter"/>
        <Tile to="vejledning" icon={<Video className="size-6"/>} title="Ny vejledning" text="Optag video eller tag foto"/>
        <Tile to="vidensbank" icon={<BookOpen className="size-6"/>} title="Vidensbank" text="Find en vejledning"/>
      </nav>

      {latest.length > 0 && <section className="space-y-2">
        <h2 className="text-sm font-semibold text-muted-foreground">Senest gemte kvitteringer</h2>
        <ul className="space-y-2">{latest.map(r => <li key={r.id} className="grid grid-cols-[3rem_minmax(0,1fr)_auto] items-center gap-3 rounded-lg border border-border bg-card p-2">
          <div className="size-12 rounded-md overflow-hidden bg-muted grid place-items-center text-muted-foreground">{r.url && r.mime_type !== 'application/pdf' ? <img src={r.url} alt="" loading="lazy" className="size-full object-cover"/> : <FileText className="size-5"/>}</div>
          <div className="min-w-0"><p className="font-medium truncate">{r.merchant || 'Kvittering'}</p><p className="text-xs text-muted-foreground truncate">{formatDate(r.receipt_date)}</p></div>
          <p className="text-sm tabular-nums pr-1">{r.amount === null ? '' : formatAmount(r.amount)}</p>
        </li>)}</ul>
      </section>}
    </main>
  </div>;
}
