import { useEffect, useRef, useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { Camera, Video, Images, Loader2, X, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { supabase } from '@/integrations/supabase/client';
import { createFarmGuide, updateFarmGuide, listFarmGuides, transcribeFarmGuide } from '@/lib/farm-guides.functions';
import { GUIDE_CATEGORIES, guideMetadataSchema, validateGuideFile, type GuideMetadata } from '@/lib/farm-guides';

type Library = Awaited<ReturnType<typeof listFarmGuides>>;
export type Guide = Library['guides'][number];
export function GuideEditor({ guide, library, onClose, onSaved, initialFile }: { guide: Guide | null; library: Library; onClose: () => void; onSaved: () => void; initialFile?: File }) {
  const [title, setTitle] = useState(guide?.title ?? '');
  const [category, setCategory] = useState<GuideMetadata['category']>((guide?.category as GuideMetadata['category']) ?? 'generelt');
  const [notes, setNotes] = useState(guide?.notes ?? '');
  const [tags, setTags] = useState(guide?.tags.join(', ') ?? '');
  const [entity, setEntity] = useState(guide?.building_id ? `building:${guide.building_id}` : guide?.machine_id ? `machine:${guide.machine_id}` : 'none');
  const [file, setFile] = useState<File | null>(initialFile ?? null);
  const [preview, setPreview] = useState('');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const videoInput = useRef<HTMLInputElement>(null);
  const photoInput = useRef<HTMLInputElement>(null);
  const galleryInput = useRef<HTMLInputElement>(null);
  const [uploadedPath, setUploadedPath] = useState<string | null>(null);
  const [aiBusy, setAiBusy] = useState(false);
  const transcribe = useServerFn(transcribeFarmGuide);
  const create = useServerFn(createFarmGuide);
  const update = useServerFn(updateFarmGuide);
  useEffect(() => {
    if (!file) { setPreview(''); return; }
    const url = URL.createObjectURL(file); setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  async function discardUpload() {
    if (uploadedPath) { await supabase.storage.from('farm-guides').remove([uploadedPath]); setUploadedPath(null); }
  }
  function close() { void discardUpload(); onClose(); }
  async function upload(f: File) {
    if (uploadedPath) return uploadedPath;
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) throw new Error('Log ind igen for at gemme.');
    const extensions: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/heic': 'heic', 'image/heif': 'heif', 'video/mp4': 'mp4', 'video/quicktime': 'mov', 'video/webm': 'webm' };
    const p = `${data.user.id}/${crypto.randomUUID()}.${extensions[f.type] ?? 'mp4'}`;
    const { error: uploadError } = await supabase.storage.from('farm-guides').upload(p, f, { contentType: f.type, upsert: false });
    if (uploadError) throw new Error(`Upload mislykkedes: ${uploadError.message}`);
    setUploadedPath(p);
    return p;
  }
  const isVideo = guide ? guide.media_type === 'video' : !!file?.type.startsWith('video/');
  async function runAi() {
    setAiBusy(true);
    try {
      let p = guide?.file_path ?? null;
      if (!guide) { if (!file) throw new Error('Optag eller vælg en video først.'); setStatus('Uploader…'); p = await upload(file); }
      if (!p) throw new Error('Ingen optagelse fundet.');
      setStatus('AI lytter og skriver…');
      const res = await transcribe({ data: { file_path: p } });
      const text = `${res.guide}\n\n--- Ordret transskription ---\n${res.transcript}`;
      setNotes(prev => (prev.trim() ? `${prev.trim()}\n\n${text}` : text).slice(0, 30000));
      toast.success('Instruktionen er skrevet – læs den igennem og ret til før du gemmer');
    } catch (e) { toast.error(e instanceof Error ? e.message : 'AI-transskriptionen mislykkedes'); }
    finally { setAiBusy(false); setStatus(''); }
  }
  function choose(f: File | undefined) {
    if (!f) return;
    try { validateGuideFile(f); void discardUpload(); setFile(f); } catch (e) { toast.error(e instanceof Error ? e.message : 'Filen kunne ikke vælges'); }
  }
  async function save() {
    let path: string | null = null;
    let recorded = false;
    setBusy(true);
    try {
      const values = guideMetadataSchema.parse({ title, category, notes, tags: tags.split(',').map(t => t.trim()).filter(Boolean), building_id: entity.startsWith('building:') ? entity.slice(9) : null, machine_id: entity.startsWith('machine:') ? entity.slice(8) : null });
      if (guide) { await update({ data: { id: guide.id, ...values } }); }
      else if (!file) {
        setStatus('Gemmer…');
        await create({ data: { ...values, file_path: null, media_type: null, mime_type: null, file_size: null } });
      } else {
        validateGuideFile(file);
        setStatus('Uploader…');
        path = await upload(file);
        setStatus('Gemmer…');
        await create({ data: { ...values, file_path: path, media_type: file.type.startsWith('video/') ? 'video' : 'image', mime_type: file.type, file_size: file.size } });
        recorded = true;
      }
      toast.success('Vejledningen er gemt'); onSaved(); onClose();
    } catch (e) {
      if (path && !recorded) { await supabase.storage.from('farm-guides').remove([path]); setUploadedPath(null); }
      toast.error(e instanceof Error ? e.message : 'Kunne ikke gemme vejledningen');
    } finally { setBusy(false); setStatus(''); }
  }
  return <Dialog open onOpenChange={open => { if (!open && !busy && !aiBusy) close(); }}><DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl" onInteractOutside={e => { if (busy || aiBusy) e.preventDefault(); }}><DialogHeader><DialogTitle>{guide ? 'Rediger vejledning' : 'Ny vejledning'}</DialogTitle></DialogHeader>
    <form className="space-y-4" onSubmit={e => { e.preventDefault(); void save(); }}>
      {!guide && <><div className="grid grid-cols-3 gap-2">
        <Button type="button" variant="outline" className="h-20 flex-col gap-2" disabled={busy} onClick={() => videoInput.current?.click()}><Video className="size-5"/>Optag video</Button>
        <Button type="button" variant="outline" className="h-20 flex-col gap-2" disabled={busy} onClick={() => photoInput.current?.click()}><Camera className="size-5"/>Tag foto</Button>
        <Button type="button" variant="outline" className="h-20 flex-col gap-2" disabled={busy} onClick={() => galleryInput.current?.click()}><Images className="size-5"/>Galleri</Button>
      </div>
      <input ref={videoInput} type="file" aria-label="Optag video" accept="video/mp4,video/quicktime,video/webm" capture="environment" className="hidden" onChange={e => { choose(e.target.files?.[0]); e.target.value = ''; }}/>
      <input ref={photoInput} type="file" aria-label="Tag foto" accept="image/*" capture="environment" className="hidden" onChange={e => { choose(e.target.files?.[0]); e.target.value = ''; }}/>
      <input ref={galleryInput} type="file" aria-label="Vælg fra galleri" accept="image/*,video/*" className="hidden" onChange={e => { choose(e.target.files?.[0]); e.target.value = ''; }}/>
      {file && <div className="space-y-2">{file.type.startsWith('video/') ? <video src={preview} controls playsInline className="w-full max-h-56 rounded-md bg-muted"/> : <img src={preview} alt="Valgt foto" className="w-full max-h-56 object-contain rounded-md bg-muted"/>}<div className="flex items-center gap-2 text-sm"><span className="min-w-0 flex-1 break-all">{file.name} · {(file.size / 1048576).toFixed(1)} MB</span><Button type="button" variant="ghost" size="icon" aria-label="Fjern valgt fil" disabled={busy || aiBusy} onClick={() => { void discardUpload(); setFile(null); }}><X className="size-4"/></Button></div></div>}
      <p className="text-xs text-muted-foreground">Foto og video er valgfrit · Maks. 50 MB pr. fil</p></>}
      <div className="space-y-2"><Label htmlFor="guide-title">Titel</Label><Input id="guide-title" required maxLength={200} value={title} onChange={e => setTitle(e.target.value)} disabled={busy}/></div>
      <div className="space-y-2"><Label>Kategori</Label><Select value={category} onValueChange={v => setCategory(guideMetadataSchema.shape.category.parse(v))} disabled={busy}><SelectTrigger><SelectValue/></SelectTrigger><SelectContent>{Object.entries(GUIDE_CATEGORIES).map(([key, label]) => <SelectItem key={key} value={key}>{label}</SelectItem>)}</SelectContent></Select></div>
      <div className="space-y-2"><Label>Tilknytning</Label><Select value={entity} onValueChange={setEntity} disabled={busy}><SelectTrigger><SelectValue/></SelectTrigger><SelectContent><SelectItem value="none">Ingen tilknytning</SelectItem>{library.buildings.map(b => <SelectItem key={b.id} value={`building:${b.id}`}>Bygning · {b.name}</SelectItem>)}{library.machines.map(m => <SelectItem key={m.id} value={`machine:${m.id}`}>Maskine · {m.name}</SelectItem>)}</SelectContent></Select></div>
      {isVideo && <div className="rounded-md border border-dashed p-3 space-y-2"><Button type="button" variant="secondary" className="w-full" disabled={busy || aiBusy} onClick={() => void runAi()}>{aiBusy ? <Loader2 className="size-4 animate-spin"/> : <Sparkles className="size-4"/>}{aiBusy ? status || 'Arbejder…' : 'Lav instruktion med AI'}</Button><p className="text-xs text-muted-foreground">Valgfrit. AI lytter til videoen og skriver en trin-for-trin guide plus ordret transskription i feltet nedenfor. Bruger AI-credits. Maks. 25 MB.</p></div>}
      <div className="space-y-2"><Label htmlFor="guide-notes">Instruktion / tjekliste</Label><Textarea id="guide-notes" rows={6} maxLength={30000} value={notes} onChange={e => setNotes(e.target.value)} disabled={busy}/></div>
      <div className="space-y-2"><Label htmlFor="guide-tags">Tags (adskilt med komma)</Label><Input id="guide-tags" value={tags} onChange={e => setTags(e.target.value)} disabled={busy}/></div>
      <div className="flex justify-end gap-2"><Button type="button" variant="outline" disabled={busy || aiBusy} onClick={close}>Annuller</Button><Button type="submit" disabled={busy || aiBusy}>{busy && <Loader2 className="size-4 animate-spin"/>}{busy ? status || 'Gemmer…' : 'Gem vejledning'}</Button></div>
    </form></DialogContent></Dialog>;
}
