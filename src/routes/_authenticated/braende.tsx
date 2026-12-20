import { useState } from 'react';
import { createFileRoute, Link } from '@tanstack/react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Check, Flame, Loader2, Pencil, Plus, Trash2, Undo2 } from 'lucide-react';
import { toast } from 'sonner';

import { KpiCards } from '@/components/finance/finance-shell';
import { StackFields, StatusChip, draftFromStack, emptyDraft, firewoodKey, saveStackDraft, type BuildingOption, type StackDraft } from '@/components/firewood/stack-form';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { listBuildings } from '@/lib/buildings.functions';
import { WOOD_LABEL, formatRm, isWoodType, stackTitle, stackTotals, type StackStatus } from '@/lib/firewood';
import { createFirewoodStack, deleteFirewoodStack, listFirewoodStacks, updateFirewoodStack, type FirewoodStack } from '@/lib/firewood.functions';

const VIEWS = [
  { key: 'lager', label: 'På lager' },
  { key: 'opbrugt', label: 'Opbrugt' },
  { key: 'alle', label: 'Alle' },
] as const;
type View = (typeof VIEWS)[number]['key'];
const DESCRIPTION = 'Overblik over brændestabler på Eriksminde: placering, træsort, mængde og tørring.';

export const Route = createFileRoute('/_authenticated/braende')({
  validateSearch: (search: Record<string, unknown>): { vis?: View } => {
    const v = search['vis'];
    return v === 'opbrugt' || v === 'alle' ? { vis: v } : {};
  },
  head: () => ({
    meta: [
      { title: 'Brænde — Eriksminde' },
      { name: 'description', content: DESCRIPTION },
      { property: 'og:title', content: 'Brænde — Eriksminde' },
      { property: 'og:description', content: DESCRIPTION },
      { property: 'og:type', content: 'website' },
      { name: 'twitter:card', content: 'summary' },
    ],
  }),
  component: Page,
});

/** The one-tap step from a stack's current status: drying → ready → used up → back in stock. */
const NEXT: Record<string, { to: StackStatus; label: string; done: string }> = {
  toerrer: { to: 'klar', label: 'Markér klar', done: 'Stablen er klar til brug' },
  klar: { to: 'opbrugt', label: 'Markér opbrugt', done: 'Stablen er markeret som opbrugt' },
  opbrugt: { to: 'klar', label: 'Tilbage på lager', done: 'Stablen er tilbage på lager' },
};

function Page() {
  const view: View = Route.useSearch().vis ?? 'lager';
  const qc = useQueryClient();
  const list = useServerFn(listFirewoodStacks);
  const loadBuildings = useServerFn(listBuildings);
  const update = useServerFn(updateFirewoodStack);
  const q = useQuery({ queryKey: firewoodKey, queryFn: () => list() });
  const b = useQuery({ queryKey: ['buildings'], queryFn: () => loadBuildings(), staleTime: 5 * 60_000 });
  const [editing, setEditing] = useState<FirewoodStack | 'new' | null>(null);
  const [moving, setMoving] = useState<string | null>(null);

  const all = q.data ?? [];
  const t = stackTotals(all);
  const rows = all.filter(s => view === 'alle' || (view === 'opbrugt') === (s.status === 'opbrugt'));
  const buildings: BuildingOption[] = (b.data ?? []).map(x => ({ id: x.id, name: x.name }));
  const refresh = () => qc.invalidateQueries({ queryKey: firewoodKey });

  async function step(s: FirewoodStack) {
    const next = NEXT[s.status];
    if (!next) return;
    setMoving(s.id);
    try {
      await update({ data: { id: s.id, status: next.to } });
      await refresh();
      toast.success(next.done);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Status kunne ikke ændres');
    } finally { setMoving(null); }
  }

  return (
    <div className="px-6 py-6 w-full mx-auto space-y-6">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold text-[var(--brand-900)]">Brænde</h1>
          <p className="text-sm text-muted-foreground mt-0.5">Overblik over stablerne: hvor de står, hvor meget der er, og om det er tørt.</p>
        </div>
        <Button onClick={() => setEditing('new')}><Plus className="size-4"/>Ny stabel</Button>
      </div>

      <KpiCards items={[
        { label: 'På lager i alt', value: `${formatRm(t.onHand)} rm`, emphasise: true, ...(t.withoutVolume > 0 ? { hint: `${t.withoutVolume} uden mængde` } : {}) },
        { label: 'Klar til brug', value: `${formatRm(t.ready)} rm`, tone: t.ready > 0 ? 'good' : 'neutral' },
        { label: 'Tørrer', value: `${formatRm(t.drying)} rm` },
        { label: 'Stabler på lager', value: String(t.stacks) },
      ]}/>

      <nav aria-label="Vis stabler" className="flex gap-1 border-b border-border overflow-x-auto">
        {VIEWS.map(v => (
          <Link key={v.key} to="/braende" search={v.key === 'lager' ? {} : { vis: v.key }} aria-current={v.key === view ? 'page' : undefined}
            className={`-mb-px shrink-0 border-b-2 px-4 py-2 text-sm ${v.key === view ? 'border-[var(--brand-500)] font-semibold text-[var(--brand-900)]' : 'border-transparent text-muted-foreground hover:text-foreground'}`}>
            {v.label}{v.key === 'opbrugt' && t.usedUp > 0 ? ` (${t.usedUp})` : ''}
          </Link>
        ))}
      </nav>

      {q.isPending ? <div className="h-32 grid place-items-center text-muted-foreground"><Loader2 className="size-5 animate-spin"/></div>
      : q.isError ? <div className="py-10 text-center space-y-2"><p className="text-sm text-muted-foreground">Stablerne kunne ikke hentes.</p><Button variant="outline" size="sm" onClick={() => void q.refetch()}>Prøv igen</Button></div>
      : rows.length === 0 ? <p className="rounded-xl border border-dashed border-border py-12 text-center text-sm text-muted-foreground">
          {view === 'opbrugt' ? 'Ingen stabler er markeret som opbrugt.' : all.length === 0 ? 'Ingen stabler endnu. Opret den første her, eller tag et billede fra telefonen.' : 'Ingen stabler på lager.'}
        </p>
      : <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">{rows.map(s => {
          const next = NEXT[s.status];
          const title = stackTitle(s);
          return <li key={s.id} data-testid="stack-card" className="flex flex-col overflow-hidden rounded-xl border border-border bg-card">
            <div className="aspect-[4/3] bg-muted grid place-items-center text-muted-foreground">{s.url ? <img src={s.url} alt={`Billede af ${title}`} loading="lazy" className="size-full object-cover"/> : <Flame className="size-10"/>}</div>
            <div className="flex-1 p-4 space-y-3">
              <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
                <div className="min-w-0"><h2 className="font-semibold truncate">{title}</h2><p className="text-sm text-muted-foreground truncate">{[s.building_name, s.location_note].filter(Boolean).join(' · ') || 'Ingen placering'}</p></div>
                <StatusChip status={s.status}/>
              </div>
              <p className="text-2xl font-semibold tabular-nums">{s.volume_rm === null ? <span className="text-base font-normal text-muted-foreground">Mængde ikke angivet</span> : <>{formatRm(s.volume_rm)} <span className="text-sm font-normal text-muted-foreground">rm</span></>}</p>
              <p className="text-sm text-muted-foreground">{[isWoodType(s.wood_type) ? WOOD_LABEL[s.wood_type] : s.wood_type, s.split_year ? `kløvet ${s.split_year}` : null].filter(Boolean).join(' · ')}</p>
              {s.note && <p className="text-sm break-words line-clamp-3">{s.note}</p>}
            </div>
            <div className="flex flex-wrap gap-2 border-t border-border p-3">
              {next && <Button variant="outline" size="sm" disabled={moving === s.id} onClick={() => void step(s)}>{moving === s.id ? <Loader2 className="size-4 animate-spin"/> : s.status === 'opbrugt' ? <Undo2 className="size-4"/> : <Check className="size-4"/>}{next.label}</Button>}
              <Button variant="ghost" size="sm" aria-label={`Ret ${title}`} onClick={() => setEditing(s)}><Pencil className="size-4"/>Ret</Button>
            </div>
          </li>;
        })}</ul>}

      <Dialog open={editing !== null} onOpenChange={o => { if (!o) setEditing(null); }}>
        {editing && <StackDialog key={editing === 'new' ? 'new' : editing.id} stack={editing === 'new' ? null : editing} buildings={buildings} onClose={() => setEditing(null)} onChanged={refresh}/>}
      </Dialog>
    </div>
  );
}

function StackDialog({ stack, buildings, onClose, onChanged }: { stack: FirewoodStack | null; buildings: BuildingOption[]; onClose: () => void; onChanged: () => Promise<void> }) {
  const create = useServerFn(createFirewoodStack);
  const update = useServerFn(updateFirewoodStack);
  const remove = useServerFn(deleteFirewoodStack);
  const [draft, setDraft] = useState<StackDraft>(() => (stack ? draftFromStack(stack) : emptyDraft()));
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);

  async function save() {
    setBusy(true);
    try {
      await saveStackDraft(draft, stack ? { update, id: stack.id } : { create });
      await onChanged();
      toast.success('Stablen er gemt');
      onClose();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Stablen kunne ikke gemmes');
    } finally { setBusy(false); }
  }
  async function del() {
    if (!stack) return;
    setBusy(true);
    try {
      await remove({ data: { id: stack.id } });
      await onChanged();
      toast.success('Stablen er slettet');
      onClose();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Stablen kunne ikke slettes');
      setConfirming(false);
    } finally { setBusy(false); }
  }

  return (
    <DialogContent className="max-h-[94dvh] overflow-y-auto sm:max-w-lg">
      <DialogHeader>
        <DialogTitle>{stack ? 'Ret stabel' : 'Ny stabel'}</DialogTitle>
        <DialogDescription>{stack ? `Oprettet ${new Date(stack.created_at).toLocaleDateString('da-DK', { day: 'numeric', month: 'short', year: 'numeric' })}${stack.creator_name ? ` af ${stack.creator_name}` : ''}` : 'Alle felter er valgfrie.'}</DialogDescription>
      </DialogHeader>
      <form className="space-y-4" onSubmit={e => { e.preventDefault(); void save(); }}>
        <StackFields draft={draft} onChange={p => setDraft(d => ({ ...d, ...p }))} buildings={buildings} currentUrl={stack?.url ?? null} disabled={busy}/>
        <div className="flex flex-wrap items-center justify-between gap-2">
          {!stack ? <span/> : confirming
            ? <div className="flex gap-2"><Button type="button" variant="destructive" size="sm" disabled={busy} onClick={() => void del()}>Ja, slet stablen</Button><Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => setConfirming(false)}>Fortryd</Button></div>
            : <Button type="button" variant="ghost" size="sm" className="text-destructive hover:text-destructive" disabled={busy} onClick={() => setConfirming(true)}><Trash2 className="size-4"/>Slet</Button>}
          <Button type="submit" disabled={busy}>{busy && <Loader2 className="size-4 animate-spin"/>}{stack ? 'Gem ændringer' : 'Gem stabel'}</Button>
        </div>
      </form>
    </DialogContent>
  );
}
