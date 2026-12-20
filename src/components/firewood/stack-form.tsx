import { useEffect, useRef, useState } from 'react';
import { Camera, Images, X } from 'lucide-react';
import { toast } from 'sonner';
import { discardUploadedPhoto, uploadPhotoFile } from '@/components/asset-photos/photo-upload';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { validatePhotoFile } from '@/lib/asset-photos';
import { STACK_STATUSES, STATUS_LABEL, WOOD_LABEL, WOOD_TYPES, formatRm, isStackStatus, isWoodType, parseVolume, parseYear, type StackCreateInput, type StackStatus, type StackUpdateInput, type WoodType } from '@/lib/firewood';
import type { FirewoodStack } from '@/lib/firewood.functions';

export const firewoodKey = ['firewood-stacks'] as const;
export type BuildingOption = { id: string; name: string };

const NO_BUILDING = 'none';

/** What the form holds while typing; amounts and years stay text until saved. */
export type StackDraft = {
  name: string; buildingId: string; location: string; wood: WoodType; volume: string;
  status: StackStatus; year: string; note: string; file: File | null;
};

export const emptyDraft = (): StackDraft => ({ name: '', buildingId: NO_BUILDING, location: '', wood: 'blandet', volume: '', status: 'toerrer', year: '', note: '', file: null });

export const draftFromStack = (s: FirewoodStack): StackDraft => ({
  name: s.name, buildingId: s.building_id ?? NO_BUILDING, location: s.location_note,
  wood: isWoodType(s.wood_type) ? s.wood_type : 'andet', volume: s.volume_rm === null ? '' : formatRm(s.volume_rm).replace(/\./g, ''),
  status: isStackStatus(s.status) ? s.status : 'toerrer', year: s.split_year === null ? '' : String(s.split_year), note: s.note, file: null,
});

type CreateFn = (args: { data: StackCreateInput }) => Promise<unknown>;
type UpdateFn = (args: { data: StackUpdateInput }) => Promise<unknown>;

/** Saves the form as a new stack or onto an existing one; the picture is uploaded first and cleared again if saving fails. */
export async function saveStackDraft(draft: StackDraft, target: { create: CreateFn } | { update: UpdateFn; id: string }) {
  const values = {
    name: draft.name, building_id: draft.buildingId === NO_BUILDING ? null : draft.buildingId, location_note: draft.location,
    wood_type: draft.wood, volume_rm: parseVolume(draft.volume), status: draft.status, split_year: parseYear(draft.year), note: draft.note,
  };
  const photo = draft.file ? await uploadPhotoFile(draft.file) : null;
  try {
    if ('create' in target) await target.create({ data: { ...values, photo } });
    else await target.update({ data: { id: target.id, ...values, ...(photo ? { photo } : {}) } });
  } catch (e) {
    if (photo) await discardUploadedPhoto(photo.file_path);
    throw e;
  }
}

export function StatusChip({ status }: { status: string }) {
  const cls = status === 'klar' ? 'bg-accent text-brand-700' : status === 'opbrugt' ? 'border border-dashed border-border text-muted-foreground' : 'bg-warning/25 text-warning-foreground';
  return <span className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${cls}`}>{isStackStatus(status) ? STATUS_LABEL[status] : status}</span>;
}

/** Picture and fields of a stack, shared by the Brænde page and the phone screen; `large` gives thumb-sized controls. */
export function StackFields({ draft, onChange, buildings, currentUrl = null, disabled = false, large = false, full = true }: {
  draft: StackDraft; onChange: (patch: Partial<StackDraft>) => void; buildings: BuildingOption[];
  currentUrl?: string | null; disabled?: boolean; large?: boolean; full?: boolean;
}) {
  const camera = useRef<HTMLInputElement>(null);
  const gallery = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  useEffect(() => {
    if (!draft.file) { setPreview(null); return; }
    const url = URL.createObjectURL(draft.file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [draft.file]);

  function choose(f: File | undefined) {
    if (!f) return;
    try { validatePhotoFile(f); onChange({ file: f }); }
    catch (e) { toast.error(e instanceof Error ? e.message : 'Billedet kunne ikke vælges'); }
  }
  const shown = preview ?? currentUrl;
  const control = large ? 'h-12 text-base' : '';

  return <div className="space-y-4">
    <input ref={camera} type="file" aria-label="Tag billede af stablen" accept="image/*" capture="environment" className="hidden" onChange={e => { choose(e.target.files?.[0]); e.target.value = ''; }}/>
    <input ref={gallery} type="file" aria-label="Vælg billede af stablen" accept="image/*" className="hidden" onChange={e => { choose(e.target.files?.[0]); e.target.value = ''; }}/>
    {shown ? <div className="space-y-2">
      <div className="relative">
        <img src={shown} alt="Billede af stablen" className="w-full max-h-[40dvh] object-contain rounded-md bg-muted"/>
        {draft.file && <Button type="button" variant="secondary" size="icon" aria-label="Fjern det valgte billede" disabled={disabled} className="absolute top-1.5 right-1.5 size-8 rounded-full" onClick={() => onChange({ file: null })}><X className="size-4"/></Button>}
      </div>
      <Button type="button" variant="outline" size={large ? 'default' : 'sm'} className={large ? 'w-full h-12' : ''} disabled={disabled} onClick={() => (large ? camera : gallery).current?.click()}><Camera className="size-4"/>{large ? 'Tag et nyt billede' : 'Skift billede'}</Button>
    </div> : large ? <div className="space-y-2">
      <Button type="button" className="w-full h-28 text-lg flex-col gap-2" disabled={disabled} onClick={() => camera.current?.click()}><Camera className="size-8"/>Tag billede af stablen</Button>
      <Button type="button" variant="ghost" className="w-full h-11 text-muted-foreground" disabled={disabled} onClick={() => gallery.current?.click()}><Images className="size-4"/>eller vælg et billede fra telefonen</Button>
    </div> : <Button type="button" variant="outline" className="w-full h-24 flex-col gap-2 border-dashed" disabled={disabled} onClick={() => gallery.current?.click()}><Images className="size-6"/>Tilføj billede</Button>}

    <div className="space-y-1.5">
      <Label htmlFor="stack-building">Bygning</Label>
      <Select value={draft.buildingId} onValueChange={v => onChange({ buildingId: v })} disabled={disabled}>
        <SelectTrigger id="stack-building" className={`w-full ${control}`}><SelectValue/></SelectTrigger>
        <SelectContent>
          <SelectItem value={NO_BUILDING}>Ingen bygning</SelectItem>
          {buildings.map(b => <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>)}
        </SelectContent>
      </Select>
    </div>
    <div className="space-y-1.5"><Label htmlFor="stack-location">Nærmere placering</Label><Input id="stack-location" className={control} value={draft.location} maxLength={200} disabled={disabled} onChange={e => onChange({ location: e.target.value })} placeholder="fx sydgavlen"/></div>
    <div className="grid grid-cols-2 gap-3">
      <div className="space-y-1.5 min-w-0">
        <Label htmlFor="stack-wood">Træsort</Label>
        <Select value={draft.wood} onValueChange={v => { if (isWoodType(v)) onChange({ wood: v }); }} disabled={disabled}>
          <SelectTrigger id="stack-wood" className={`w-full ${control}`}><SelectValue/></SelectTrigger>
          <SelectContent>{WOOD_TYPES.map(w => <SelectItem key={w} value={w}>{WOOD_LABEL[w]}</SelectItem>)}</SelectContent>
        </Select>
      </div>
      <div className="space-y-1.5 min-w-0"><Label htmlFor="stack-volume">Rummeter</Label><Input id="stack-volume" className={control} inputMode="decimal" value={draft.volume} disabled={disabled} onChange={e => onChange({ volume: e.target.value })} placeholder="fx 12,5"/></div>
    </div>
    <div className="space-y-1.5">
      <Label id="stack-status-label">Status</Label>
      <div role="radiogroup" aria-labelledby="stack-status-label" className="grid grid-flow-col auto-cols-fr gap-2">
        {STACK_STATUSES.filter(s => full || s !== 'opbrugt').map(s => <button key={s} type="button" role="radio" aria-checked={draft.status === s} disabled={disabled} onClick={() => onChange({ status: s })}
          className={`rounded-md border px-3 text-sm ${large ? 'h-12 text-base' : 'h-9'} ${draft.status === s ? 'border-primary bg-accent font-semibold text-accent-foreground' : 'border-border bg-card text-muted-foreground'}`}>{STATUS_LABEL[s]}</button>)}
      </div>
    </div>
    {full && <>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5 min-w-0"><Label htmlFor="stack-name">Navn</Label><Input id="stack-name" value={draft.name} maxLength={120} disabled={disabled} onChange={e => onChange({ name: e.target.value })} placeholder="Valgfrit"/></div>
        <div className="space-y-1.5 min-w-0"><Label htmlFor="stack-year">Kløvet år</Label><Input id="stack-year" inputMode="numeric" value={draft.year} maxLength={4} disabled={disabled} onChange={e => onChange({ year: e.target.value })} placeholder="fx 2026"/></div>
      </div>
      <div className="space-y-1.5"><Label htmlFor="stack-note">Bemærkning</Label><Textarea id="stack-note" rows={2} maxLength={2000} value={draft.note} disabled={disabled} onChange={e => onChange({ note: e.target.value })}/></div>
    </>}
  </div>;
}
