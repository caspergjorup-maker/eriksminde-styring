import { useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { ImageOff, ImagePlus, Loader2, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { createAssetPhoto, deleteAssetPhoto, listAssetPhotos, type AssetPhoto } from '@/lib/asset-photos.functions';
import type { PhotoTarget } from '@/lib/asset-photos';
import { uploadAssetPhoto } from './photo-upload';

export const assetPhotosKey = (target: PhotoTarget) => ['asset-photos', target.kind, target.id] as const;

const when = (iso: string) => new Date(iso).toLocaleString('da-DK', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

/** All photos of one building or machine, newest first, with a full-size viewer. */
export function AssetPhotoGallery({ target, name, allowAdd = true }: { target: PhotoTarget; name: string; allowAdd?: boolean }) {
  const qc = useQueryClient();
  const list = useServerFn(listAssetPhotos);
  const create = useServerFn(createAssetPhoto);
  const remove = useServerFn(deleteAssetPhoto);
  const input = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState<AssetPhoto | null>(null);
  const [adding, setAdding] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const photos = useQuery({ queryKey: assetPhotosKey(target), queryFn: () => list({ data: target }), staleTime: 30 * 60 * 1000 });

  async function add(files: File[]) {
    if (files.length === 0) return;
    setAdding(true);
    let saved = 0;
    try {
      for (const f of files) { await uploadAssetPhoto(f, target, '', create); saved += 1; }
      toast.success(saved === 1 ? 'Billedet er gemt' : `${saved} billeder er gemt`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Billedet kunne ikke gemmes');
    } finally {
      setAdding(false);
      if (saved > 0) void qc.invalidateQueries({ queryKey: assetPhotosKey(target) });
    }
  }
  async function del(photo: AssetPhoto) {
    setDeleting(true);
    try {
      await remove({ data: { id: photo.id } });
      toast.success('Billedet er slettet');
      setOpen(null);
      void qc.invalidateQueries({ queryKey: assetPhotosKey(target) });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Billedet kunne ikke slettes');
    } finally { setDeleting(false); setConfirming(false); }
  }

  const items = photos.data ?? [];
  return <div className="space-y-3">
    {allowAdd && <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
      <p className="text-sm text-muted-foreground min-w-0">{photos.isPending ? 'Henter billeder…' : items.length === 1 ? '1 billede' : `${items.length} billeder`}</p>
      <Button type="button" variant="outline" size="sm" disabled={adding} onClick={() => input.current?.click()}>{adding ? <Loader2 className="size-4 animate-spin"/> : <ImagePlus className="size-4"/>}{adding ? 'Gemmer…' : 'Tilføj billeder'}</Button>
      <input ref={input} type="file" multiple accept="image/*" aria-label={`Tilføj billeder til ${name}`} className="hidden" onChange={e => { const files = Array.from(e.target.files ?? []); e.target.value = ''; void add(files); }}/>
    </div>}
    {photos.isPending ? <div className="h-24 flex items-center justify-center text-muted-foreground"><Loader2 className="size-5 animate-spin"/></div>
    : photos.isError ? <div className="py-6 text-center space-y-2"><p className="text-sm text-muted-foreground">Billederne kunne ikke hentes.</p><Button variant="outline" size="sm" onClick={() => void photos.refetch()}>Prøv igen</Button></div>
    : items.length === 0 ? <p className="rounded-lg border border-dashed border-border py-8 text-center text-sm text-muted-foreground">Ingen billeder af {name} endnu.</p>
    : <ul className="grid grid-cols-3 sm:grid-cols-4 gap-2">{items.map(p => <li key={p.id}>
        <button type="button" onClick={() => { setConfirming(false); setOpen(p); }} aria-label={`Åbn billede fra ${when(p.created_at)}${p.note ? `: ${p.note}` : ''}`} className="group relative block w-full aspect-square overflow-hidden rounded-md bg-muted focus-visible:ring-3 focus-visible:ring-ring outline-hidden">
          <Thumb url={p.url}/>
          {p.note && <span className="absolute inset-x-0 bottom-0 bg-foreground/70 text-background text-[11px] leading-tight px-1.5 py-1 truncate text-left">{p.note}</span>}
        </button>
      </li>)}</ul>}

    <Dialog open={open !== null} onOpenChange={o => { if (!o && !deleting) setOpen(null); }}>
      {open && <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader><DialogTitle>{name}</DialogTitle><DialogDescription>{when(open.created_at)}{open.creator_name ? ` · ${open.creator_name}` : ''}</DialogDescription></DialogHeader>
        {open.url ? <img src={open.url} alt={open.note || `Billede af ${name}`} className="w-full max-h-[62dvh] object-contain rounded-md bg-muted"/> : <div className="aspect-video rounded-md bg-muted flex items-center justify-center text-muted-foreground"><ImageOff className="size-8"/></div>}
        {open.note && <p className="whitespace-pre-wrap break-words">{open.note}</p>}
        <div className="flex flex-wrap justify-between gap-2">
          {confirming
            ? <div className="flex gap-2"><Button variant="destructive" size="sm" disabled={deleting} onClick={() => void del(open)}>{deleting && <Loader2 className="size-4 animate-spin"/>}Ja, slet billedet</Button><Button variant="outline" size="sm" disabled={deleting} onClick={() => setConfirming(false)}>Fortryd</Button></div>
            : <Button variant="ghost" size="sm" className="text-destructive hover:text-destructive" onClick={() => setConfirming(true)}><Trash2 className="size-4"/>Slet</Button>}
          {open.url && <Button variant="outline" size="sm" asChild><a href={open.url} target="_blank" rel="noreferrer">Åbn i fuld størrelse</a></Button>}
        </div>
      </DialogContent>}
    </Dialog>
  </div>;
}

function Thumb({ url }: { url: string | null }) {
  const [failed, setFailed] = useState(false);
  if (!url || failed) return <span className="size-full flex items-center justify-center text-muted-foreground"><ImageOff className="size-6"/></span>;
  return <img src={url} alt="" loading="lazy" className="size-full object-cover" onError={() => setFailed(true)}/>;
}
