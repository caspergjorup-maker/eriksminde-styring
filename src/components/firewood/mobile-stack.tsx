import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Flame, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { MobileHeader } from '@/components/asset-photos/mobile-photos';
import { Button } from '@/components/ui/button';
import { formatRm, stackTitle, stackTotals } from '@/lib/firewood';
import { createFirewoodStack, listFirewoodStacks } from '@/lib/firewood.functions';
import { StackFields, StatusChip, emptyDraft, firewoodKey, saveStackDraft, type BuildingOption, type StackDraft } from './stack-form';

/** Phone screen for a new firewood stack: picture, building and amount, then one tap to save. */
export function MobileStackScreen({ buildings, onBack }: { buildings: BuildingOption[]; onBack: () => void }) {
  const qc = useQueryClient();
  const create = useServerFn(createFirewoodStack);
  const list = useServerFn(listFirewoodStacks);
  const stacks = useQuery({ queryKey: firewoodKey, queryFn: () => list() });
  const [draft, setDraft] = useState<StackDraft>(emptyDraft);
  const [busy, setBusy] = useState(false);
  const onHand = (stacks.data ?? []).filter(s => s.status !== 'opbrugt');
  const totals = stackTotals(stacks.data ?? []);

  async function save() {
    setBusy(true);
    try {
      await saveStackDraft(draft, { create });
      toast.success('Stablen er gemt');
      // The building is kept, since several stacks are often registered at the same place.
      setDraft({ ...emptyDraft(), buildingId: draft.buildingId });
      await qc.invalidateQueries({ queryKey: firewoodKey });
      window.scrollTo({ top: 0 });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Stablen kunne ikke gemmes');
    } finally { setBusy(false); }
  }

  return <div className="min-h-dvh bg-background pb-[env(safe-area-inset-bottom)]">
    <MobileHeader title="Ny brændestabel" onBack={onBack}/>
    <div className="p-4 space-y-6">
      <form className="space-y-4" onSubmit={e => { e.preventDefault(); void save(); }}>
        <StackFields draft={draft} onChange={p => setDraft(d => ({ ...d, ...p }))} buildings={buildings} disabled={busy} large full={false}/>
        <Button type="submit" className="w-full h-16 text-lg" disabled={busy}>{busy && <Loader2 className="size-5 animate-spin"/>}{busy ? 'Gemmer…' : 'Gem stabel'}</Button>
        <p className="text-xs text-muted-foreground text-center">Alle felter er valgfrie. Resten kan rettes på computeren.</p>
      </form>
      <section className="space-y-2">
        <h2 className="text-lg font-semibold">Stabler på lager{totals.stacks > 0 ? ` · ${formatRm(totals.onHand)} rm` : ''}</h2>
        {stacks.isPending ? <div className="py-6 grid place-items-center text-muted-foreground"><Loader2 className="size-5 animate-spin"/></div>
        : stacks.isError ? <p className="text-sm text-muted-foreground py-4 text-center">Stablerne kunne ikke hentes.</p>
        : onHand.length === 0 ? <p className="text-sm text-muted-foreground py-4 text-center">Ingen stabler endnu.</p>
        : <ul className="space-y-2">{onHand.map(s => <li key={s.id} data-testid="mobile-stack" className="grid grid-cols-[4rem_minmax(0,1fr)_auto] items-center gap-3 rounded-lg border border-border bg-card p-2">
            <div className="size-16 rounded-md overflow-hidden bg-muted grid place-items-center text-muted-foreground">{s.url ? <img src={s.url} alt="" loading="lazy" className="size-full object-cover"/> : <Flame className="size-6"/>}</div>
            <div className="min-w-0"><p className="font-medium truncate">{stackTitle(s)}</p><p className="text-xs text-muted-foreground truncate">{[s.building_name, s.location_note].filter(Boolean).join(' · ') || 'Ingen placering'}</p><p className="text-sm tabular-nums">{s.volume_rm === null ? 'Mængde ikke angivet' : `${formatRm(s.volume_rm)} rm`}</p></div>
            <StatusChip status={s.status}/>
          </li>)}</ul>}
      </section>
    </div>
  </div>;
}
