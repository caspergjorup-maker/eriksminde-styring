import { useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Camera, ChevronLeft, ChevronRight, Images, Loader2, Search, Tractor, Warehouse, X } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { createAssetPhoto } from '@/lib/asset-photos.functions';
import { PHOTO_KIND_LABEL, validatePhotoFile, type PhotoTarget } from '@/lib/asset-photos';
import { AssetPhotoGallery, assetPhotosKey } from './asset-photo-gallery';
import { uploadAssetPhoto } from './photo-upload';

export type NamedTarget = PhotoTarget & { name: string };
type Named = { id: string; name: string };

const RECENT_KEY = 'eriksminde.photo-targets';

/** The buildings and machines last photographed on this phone, newest first. */
export function useRecentTargets(buildings: Named[], machines: Named[]) {
  const [stored, setStored] = useState<PhotoTarget[]>([]);
  useEffect(() => {
    try {
      const raw: unknown = JSON.parse(window.localStorage.getItem(RECENT_KEY) ?? '[]');
      if (Array.isArray(raw)) setStored(raw.filter((r): r is PhotoTarget => !!r && typeof r === 'object' && typeof r.id === 'string' && (r.kind === 'building' || r.kind === 'machine')));
    } catch { /* nothing remembered */ }
  }, []);
  function remember(t: PhotoTarget) {
    setStored(prev => {
      const next = [{ kind: t.kind, id: t.id }, ...prev.filter(p => !(p.kind === t.kind && p.id === t.id))].slice(0, 4);
      try { window.localStorage.setItem(RECENT_KEY, JSON.stringify(next)); } catch { /* private mode */ }
      return next;
    });
  }
  const recent = stored.flatMap((t): NamedTarget[] => {
    const match = (t.kind === 'building' ? buildings : machines).find(x => x.id === t.id);
    return match ? [{ ...t, name: match.name }] : [];
  });
  return { recent, remember };
}

export function TargetIcon({ kind, className }: { kind: PhotoTarget['kind']; className?: string }) {
  return kind === 'building' ? <Warehouse className={className}/> : <Tractor className={className}/>;
}

export function MobileHeader({ title, subtitle, onBack }: { title: string; subtitle?: string; onBack: () => void }) {
  return <header className="sticky top-0 z-10 bg-card border-b border-border px-2 pt-[env(safe-area-inset-top)]"><div className="h-14 grid grid-cols-[auto_minmax(0,1fr)] items-center gap-2"><Button variant="ghost" size="icon" aria-label="Tilbage" onClick={onBack}><ChevronLeft className="size-6"/></Button><div className="min-w-0"><h1 className="font-semibold truncate">{title}</h1>{subtitle && <p className="text-xs text-muted-foreground truncate">{subtitle}</p>}</div></div></header>;
}

/** Full-screen list for choosing the building or machine to photograph. */
export function PhotoTargetPicker({ buildings, machines, recent = [], onPick, onBack }: { buildings: Named[]; machines: Named[]; recent?: NamedTarget[]; onPick: (t: NamedTarget) => void; onBack: () => void }) {
  const [search, setSearch] = useState('');
  const q = search.trim().toLocaleLowerCase('da');
  const groups = ([['building', buildings], ['machine', machines]] as const).map(([kind, list]) => ({ kind, list: list.filter(x => !q || x.name.toLocaleLowerCase('da').includes(q)) }));
  return <div className="min-h-dvh bg-background pb-[env(safe-area-inset-bottom)]">
    <MobileHeader title="Vælg bygning eller maskine" onBack={onBack}/>
    <div className="p-4 space-y-5">
      <div className="relative"><Search className="absolute left-3 top-3.5 size-5 text-muted-foreground"/><Input aria-label="Søg bygning eller maskine" value={search} onChange={e => setSearch(e.target.value)} placeholder="Søg…" className="pl-11 h-12 text-base"/></div>
      {!q && recent.length > 0 && <section className="space-y-2">
        <h2 className="text-sm font-semibold text-muted-foreground">Senest brugt</h2>
        <ul className="grid grid-cols-2 gap-2">{recent.map(t => <li key={`${t.kind}:${t.id}`}><button type="button" onClick={() => onPick(t)} className="w-full min-h-12 grid grid-cols-[auto_minmax(0,1fr)] items-center gap-2 rounded-lg border border-border bg-card px-3 text-left active:bg-muted"><TargetIcon kind={t.kind} className="size-4 text-primary"/><span className="text-sm font-medium truncate">{t.name}</span></button></li>)}</ul>
      </section>}
      {groups.every(g => g.list.length === 0) && <p className="text-sm text-muted-foreground text-center py-6">{q ? 'Ingen bygninger eller maskiner matcher.' : 'Der er ikke oprettet bygninger eller maskiner endnu.'}</p>}
      {groups.map(g => g.list.length > 0 && <section key={g.kind} className="space-y-2">
        <h2 className="text-sm font-semibold text-muted-foreground">{g.kind === 'building' ? 'Bygninger' : 'Maskiner'}</h2>
        <ul className="space-y-2">{g.list.map(x => <li key={x.id}><button type="button" onClick={() => onPick({ kind: g.kind, id: x.id, name: x.name })} className="w-full min-h-14 grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-lg border border-border bg-card px-3 text-left active:bg-muted">
          <TargetIcon kind={g.kind} className="size-5 text-primary"/><span className="font-medium truncate">{x.name}</span><ChevronRight className="size-5 text-muted-foreground"/>
        </button></li>)}</ul>
      </section>)}
    </div>
  </div>;
}

/** Camera, optional note and earlier photos for one building or machine. */
export function PhotoTargetScreen({ target, onBack, onSaved }: { target: NamedTarget; onBack: () => void; onSaved: () => void }) {
  const qc = useQueryClient();
  const create = useServerFn(createAssetPhoto);
  const camera = useRef<HTMLInputElement>(null);
  const gallery = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const plain: PhotoTarget = { kind: target.kind, id: target.id };

  useEffect(() => {
    const urls = files.map(f => URL.createObjectURL(f));
    setPreviews(urls);
    return () => urls.forEach(u => URL.revokeObjectURL(u));
  }, [files]);

  function choose(list: FileList | null) {
    const chosen = Array.from(list ?? []);
    if (chosen.length === 0) return;
    try { chosen.forEach(validatePhotoFile); setFiles(prev => [...prev, ...chosen].slice(0, 10)); }
    catch (e) { toast.error(e instanceof Error ? e.message : 'Billedet kunne ikke vælges'); }
  }
  async function save() {
    setBusy(true);
    let saved = 0;
    try {
      for (const f of files) { await uploadAssetPhoto(f, plain, note, create); saved += 1; }
      toast.success(saved === 1 ? `Foto gemt på ${target.name}` : `${saved} fotos gemt på ${target.name}`);
      setFiles([]); setNote(''); onSaved();
    } catch (e) {
      setFiles(prev => prev.slice(saved));
      toast.error(e instanceof Error ? e.message : 'Billedet kunne ikke gemmes');
    } finally {
      setBusy(false);
      if (saved > 0) void qc.invalidateQueries({ queryKey: assetPhotosKey(plain) });
    }
  }

  return <div className="min-h-dvh bg-background pb-[env(safe-area-inset-bottom)]">
    <MobileHeader title={target.name} subtitle={PHOTO_KIND_LABEL[target.kind]} onBack={onBack}/>
    <div className="p-4 space-y-6">
      <input ref={camera} type="file" aria-label="Tag foto med kamera" accept="image/*" capture="environment" className="hidden" onChange={e => { choose(e.target.files); e.target.value = ''; }}/>
      <input ref={gallery} type="file" multiple aria-label="Vælg fotos fra galleri" accept="image/*" className="hidden" onChange={e => { choose(e.target.files); e.target.value = ''; }}/>
      {files.length === 0 ? <section className="space-y-3">
        <Button className="w-full h-28 text-lg flex-col gap-2" onClick={() => camera.current?.click()}><Camera className="size-8"/>Tag foto</Button>
        <Button variant="outline" className="w-full h-14 text-base" onClick={() => gallery.current?.click()}><Images className="size-5"/>Vælg fra galleri</Button>
      </section> : <section className="space-y-3">
        <ul className={files.length === 1 ? '' : 'grid grid-cols-3 gap-2'}>{previews.map((src, i) => <li key={src} className="relative">
          <img src={src} alt={`Valgt foto ${i + 1}`} className={files.length === 1 ? 'w-full max-h-[45dvh] object-contain rounded-md bg-muted' : 'aspect-square w-full object-cover rounded-md bg-muted'}/>
          <Button type="button" variant="secondary" size="icon" aria-label={`Fjern foto ${i + 1}`} disabled={busy} className="absolute top-1.5 right-1.5 size-8 rounded-full" onClick={() => setFiles(prev => prev.filter((_, j) => j !== i))}><X className="size-4"/></Button>
        </li>)}</ul>
        <Textarea aria-label="Bemærkning" rows={2} maxLength={2000} value={note} onChange={e => setNote(e.target.value)} disabled={busy} placeholder="Bemærkning (valgfrit) – tryk på mikrofonen for at indtale" className="text-base"/>
        <Button className="w-full h-16 text-lg" disabled={busy} onClick={() => void save()}>{busy && <Loader2 className="size-5 animate-spin"/>}{busy ? 'Gemmer…' : files.length === 1 ? 'Gem foto' : `Gem ${files.length} fotos`}</Button>
        <div className="grid grid-cols-2 gap-3">
          <Button variant="outline" className="h-12" disabled={busy || files.length >= 10} onClick={() => camera.current?.click()}><Camera className="size-4"/>Et foto mere</Button>
          <Button variant="ghost" className="h-12" disabled={busy} onClick={() => { setFiles([]); setNote(''); }}>Kassér</Button>
        </div>
      </section>}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Tidligere billeder</h2>
        <AssetPhotoGallery target={plain} name={target.name} allowAdd={false}/>
      </section>
    </div>
  </div>;
}
