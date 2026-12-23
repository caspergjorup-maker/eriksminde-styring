import { useRef, useState } from 'react';
import { createFileRoute, Link } from '@tanstack/react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Check, FileText, ImageOff, Loader2, Plus, Trash2, Undo2 } from 'lucide-react';
import { toast } from 'sonner';

import { KpiCards } from '@/components/finance/finance-shell';
import { receiptsKey, uploadReceipt } from '@/components/receipts/receipt-upload';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { formatDate, formatDKK } from '@/lib/format';
import { createReceipt, deleteReceipt, listReceipts, updateReceipt, type Receipt } from '@/lib/receipts.functions';
import { formatAmount, parseAmount, receiptSummary, todayLocal } from '@/lib/receipts';

const VIEWS = [
  { key: 'mangler', label: 'Mangler i Dinero' },
  { key: 'uploadet', label: 'Uploadet til Dinero' },
  { key: 'alle', label: 'Alle' },
] as const;
type View = (typeof VIEWS)[number]['key'];

export const Route = createFileRoute('/_authenticated/kvitteringer')({
  validateSearch: (search: Record<string, unknown>): { vis?: View } => {
    const v = search['vis'];
    return v === 'uploadet' || v === 'alle' ? { vis: v } : {};
  },
  head: () => ({
    meta: [
      { title: 'Kvitteringer — Eriksminde' },
      { name: 'description', content: 'Scannede kvitteringer og om de er uploadet til Dinero.' },
      { property: 'og:title', content: 'Kvitteringer — Eriksminde' },
      { property: 'og:description', content: 'Scannede kvitteringer og om de er uploadet til Dinero.' },
      { property: 'og:type', content: 'website' },
      { name: 'twitter:card', content: 'summary' },
    ],
  }),
  component: Page,
});

function Page() {
  const view: View = Route.useSearch().vis ?? 'mangler';
  const qc = useQueryClient();
  const list = useServerFn(listReceipts);
  const create = useServerFn(createReceipt);
  const update = useServerFn(updateReceipt);
  const remove = useServerFn(deleteReceipt);
  const q = useQuery({ queryKey: receiptsKey, queryFn: () => list() });
  const input = useRef<HTMLInputElement>(null);
  const [adding, setAdding] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [marking, setMarking] = useState<string | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const all = q.data ?? [];
  const s = receiptSummary(all);
  const rows = all.filter(r => view === 'alle' || (view === 'uploadet') === r.in_dinero);
  const open = all.find(r => r.id === openId) ?? null;
  const deleting = all.find(r => r.id === deleteId) ?? null;
  const refresh = () => qc.invalidateQueries({ queryKey: receiptsKey });
  const deletion = useMutation({
    mutationFn: (id: string) => remove({ data: { id } }),
    onSuccess: async () => {
      setDeleteId(null);
      await refresh();
      toast.success('Kvitteringen er slettet');
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : 'Kvitteringen kunne ikke slettes'),
  });

  async function add(files: File[]) {
    if (files.length === 0) return;
    setAdding(true);
    let saved = 0;
    try {
      for (const f of files) { await uploadReceipt(f, { receipt_date: todayLocal() }, create); saved += 1; }
      toast.success(saved === 1 ? 'Kvitteringen er gemt' : `${saved} kvitteringer er gemt`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Kvitteringen kunne ikke gemmes');
    } finally {
      setAdding(false);
      if (saved > 0) void refresh();
    }
  }
  async function mark(r: Receipt, inDinero: boolean) {
    setMarking(r.id);
    try {
      await update({ data: { id: r.id, in_dinero: inDinero } });
      await refresh();
      toast.success(inDinero ? 'Markeret som uploadet til Dinero' : 'Sat tilbage til mangler i Dinero');
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Status kunne ikke ændres');
    } finally { setMarking(null); }
  }

  return (
    <div className="px-6 py-6 w-full mx-auto space-y-6">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold text-[var(--brand-900)]">Kvitteringer</h1>
          <p className="text-sm text-muted-foreground mt-0.5">Kvitteringer scannet på telefonen. Markér dem, når de er lagt ind i Dinero.</p>
        </div>
        <Button disabled={adding} onClick={() => input.current?.click()}>{adding ? <Loader2 className="size-4 animate-spin"/> : <Plus className="size-4"/>}{adding ? 'Gemmer…' : 'Tilføj kvittering'}</Button>
        <input ref={input} type="file" multiple accept="image/*,application/pdf" aria-label="Vælg kvitteringer at tilføje" className="hidden" onChange={e => { const files = Array.from(e.target.files ?? []); e.target.value = ''; void add(files); }}/>
      </div>

      <KpiCards items={[
        { label: 'Mangler i Dinero', value: String(s.missing), tone: s.missing > 0 ? 'bad' : 'good', emphasise: true },
        { label: 'Beløb der mangler', value: formatDKK(s.missingAmount), ...(s.missingWithoutAmount > 0 ? { hint: `${s.missingWithoutAmount} uden beløb` } : {}) },
        { label: 'Uploadet til Dinero', value: String(s.done) },
        { label: 'Kvitteringer i alt', value: String(s.total) },
      ]}/>

      <nav aria-label="Vis kvitteringer" className="flex gap-1 border-b border-border overflow-x-auto">
        {VIEWS.map(v => (
          <Link key={v.key} to="/kvitteringer" search={v.key === 'mangler' ? {} : { vis: v.key }} aria-current={v.key === view ? 'page' : undefined}
            className={`-mb-px shrink-0 border-b-2 px-4 py-2 text-sm ${v.key === view ? 'border-[var(--brand-500)] font-semibold text-[var(--brand-900)]' : 'border-transparent text-muted-foreground hover:text-foreground'}`}>
            {v.label}{v.key === 'mangler' && s.missing > 0 ? ` (${s.missing})` : ''}
          </Link>
        ))}
      </nav>

      {q.isPending ? <div className="h-32 grid place-items-center text-muted-foreground"><Loader2 className="size-5 animate-spin"/></div>
      : q.isError ? <div className="py-10 text-center space-y-2"><p className="text-sm text-muted-foreground">Kvitteringerne kunne ikke hentes.</p><Button variant="outline" size="sm" onClick={() => void q.refetch()}>Prøv igen</Button></div>
      : rows.length === 0 ? <p className="rounded-xl border border-dashed border-border py-12 text-center text-sm text-muted-foreground">
          {view === 'mangler' ? (s.total === 0 ? 'Ingen kvitteringer endnu. Scan den første fra telefonen, eller tilføj en her.' : 'Alt er lagt ind i Dinero.') : view === 'uploadet' ? 'Ingen kvitteringer er markeret som uploadet endnu.' : 'Ingen kvitteringer endnu.'}
        </p>
      : <div className="rounded-xl border border-border bg-card overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="text-left text-xs text-muted-foreground border-b border-border">
              <th className="px-3 py-2 font-medium w-16"><span className="sr-only">Billede</span></th>
              <th className="px-3 py-2 font-medium">Dato</th>
              <th className="px-3 py-2 font-medium">Butik</th>
              <th className="px-3 py-2 font-medium text-right">Beløb</th>
              <th className="px-3 py-2 font-medium">Taget af</th>
              <th className="px-3 py-2 font-medium">Uploadet til Dinero</th>
              <th className="px-3 py-2 font-medium text-right"><span className="sr-only">Handling</span></th>
            </tr></thead>
            <tbody>{rows.map(r => (
              <tr key={r.id} data-testid="receipt-row" className="border-b border-border last:border-0 align-middle">
                <td className="px-3 py-2"><button type="button" onClick={() => setOpenId(r.id)} aria-label={`Åbn kvittering fra ${formatDate(r.receipt_date)}${r.merchant ? `, ${r.merchant}` : ''}`} className="block size-12 overflow-hidden rounded-md bg-muted focus-visible:ring-3 focus-visible:ring-ring outline-hidden"><Thumb receipt={r}/></button></td>
                <td className="px-3 py-2 whitespace-nowrap tabular-nums">{formatDate(r.receipt_date)}</td>
                <td className="px-3 py-2 max-w-64"><div className="truncate">{r.merchant || <span className="text-muted-foreground">Ikke udfyldt</span>}</div>{r.note && <div className="text-xs text-muted-foreground truncate">{r.note}</div>}</td>
                <td className="px-3 py-2 text-right tabular-nums whitespace-nowrap">{formatAmount(r.amount)}</td>
                <td className="px-3 py-2 text-muted-foreground max-w-48 truncate">{r.creator_name ?? '—'}</td>
                <td className="px-3 py-2">{r.in_dinero
                  ? <span className="inline-flex items-center gap-1 rounded-full bg-accent px-2.5 py-0.5 text-xs font-medium text-brand-700"><Check className="size-3.5"/>Ja</span>
                  : <span className="inline-flex items-center rounded-full border border-dashed border-border px-2.5 py-0.5 text-xs font-medium text-muted-foreground">Nej</span>}</td>
                <td className="px-3 py-2 text-right whitespace-nowrap"><div className="flex items-center justify-end gap-2">{r.in_dinero
                  ? <Button variant="ghost" size="sm" disabled={marking === r.id} onClick={() => void mark(r, false)}><Undo2 className="size-4"/>Fortryd</Button>
                  : <Button variant="outline" size="sm" disabled={marking === r.id} onClick={() => void mark(r, true)}>{marking === r.id ? <Loader2 className="size-4 animate-spin"/> : <Check className="size-4"/>}Markér som uploadet</Button>}
                  <Button variant="ghost" size="sm" className="text-destructive hover:text-destructive" disabled={marking === r.id || deletion.isPending} onClick={() => setDeleteId(r.id)}><Trash2 className="size-4"/>Slet</Button>
                </div></td>
              </tr>
            ))}</tbody>
          </table>
        </div>}

      <Dialog open={open !== null} onOpenChange={o => { if (!o) setOpenId(null); }}>
        {open && <ReceiptDialog key={open.id} receipt={open} onClose={() => setOpenId(null)} onChanged={refresh}/>}
      </Dialog>
      <Dialog open={deleting !== null} onOpenChange={o => { if (!o && !deletion.isPending) setDeleteId(null); }}>
        {deleting && <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Slet kvittering?</DialogTitle>
            <DialogDescription>Kvitteringen fra {formatDate(deleting.receipt_date)}{deleting.merchant ? `, ${deleting.merchant}` : ''} og den tilhørende fil slettes. Det kan ikke fortrydes.</DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-2">
            <Button variant="outline" disabled={deletion.isPending} onClick={() => setDeleteId(null)}>Fortryd</Button>
            <Button variant="destructive" disabled={deletion.isPending} onClick={() => deletion.mutate(deleting.id)}>{deletion.isPending && <Loader2 className="size-4 animate-spin"/>}Ja, slet kvitteringen</Button>
          </div>
        </DialogContent>}
      </Dialog>
    </div>
  );
}

function Thumb({ receipt }: { receipt: Receipt }) {
  const [failed, setFailed] = useState(false);
  if (receipt.mime_type === 'application/pdf') return <span className="size-full grid place-items-center text-muted-foreground"><FileText className="size-5"/></span>;
  if (!receipt.url || failed) return <span className="size-full grid place-items-center text-muted-foreground"><ImageOff className="size-5"/></span>;
  return <img src={receipt.url} alt="" loading="lazy" className="size-full object-cover" onError={() => setFailed(true)}/>;
}

function ReceiptDialog({ receipt, onClose, onChanged }: { receipt: Receipt; onClose: () => void; onChanged: () => Promise<void> }) {
  const update = useServerFn(updateReceipt);
  const remove = useServerFn(deleteReceipt);
  const [date, setDate] = useState(receipt.receipt_date);
  const [merchant, setMerchant] = useState(receipt.merchant);
  const [amount, setAmount] = useState(receipt.amount === null ? '' : formatAmount(receipt.amount));
  const [note, setNote] = useState(receipt.note);
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);

  async function save(inDinero?: boolean) {
    let parsed: number | null;
    try { parsed = parseAmount(amount); }
    catch (e) { toast.error(e instanceof Error ? e.message : 'Ugyldigt beløb'); return; }
    if (!date) { toast.error('Vælg en dato'); return; }
    setBusy(true);
    try {
      await update({ data: { id: receipt.id, receipt_date: date, amount: parsed, merchant, note, ...(inDinero === undefined ? {} : { in_dinero: inDinero }) } });
      await onChanged();
      toast.success(inDinero === true ? 'Markeret som uploadet til Dinero' : inDinero === false ? 'Sat tilbage til mangler i Dinero' : 'Kvitteringen er gemt');
      onClose();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Kvitteringen kunne ikke gemmes');
    } finally { setBusy(false); }
  }
  async function del() {
    setBusy(true);
    try {
      await remove({ data: { id: receipt.id } });
      await onChanged();
      toast.success('Kvitteringen er slettet');
      onClose();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Kvitteringen kunne ikke slettes');
      setConfirming(false);
    } finally { setBusy(false); }
  }

  const isPdf = receipt.mime_type === 'application/pdf';
  return (
    <DialogContent className="max-h-[94dvh] overflow-y-auto sm:max-w-5xl">
      <DialogHeader>
        <DialogTitle>Kvittering</DialogTitle>
        <DialogDescription>Tilføjet {new Date(receipt.created_at).toLocaleString('da-DK', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}{receipt.creator_name ? ` af ${receipt.creator_name}` : ''}</DialogDescription>
      </DialogHeader>
      <div className="grid gap-6 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="space-y-2 min-w-0">
          {!receipt.url ? <div className="aspect-[3/4] rounded-md bg-muted grid place-items-center text-muted-foreground"><ImageOff className="size-8"/></div>
            : isPdf ? <iframe src={receipt.url} title="Kvittering som PDF" className="w-full h-[70dvh] rounded-md border border-border bg-muted"/>
            : <img src={receipt.url} alt={`Kvittering${receipt.merchant ? ` fra ${receipt.merchant}` : ''}`} className="w-full max-h-[74dvh] object-contain rounded-md bg-muted"/>}
          {receipt.url && <Button variant="outline" size="sm" asChild><a href={receipt.url} target="_blank" rel="noreferrer">Åbn i fuld størrelse</a></Button>}
        </div>
        <form className="space-y-4 min-w-0" onSubmit={e => { e.preventDefault(); void save(); }}>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5 min-w-0"><Label htmlFor="r-date">Dato</Label><Input id="r-date" type="date" value={date} onChange={e => setDate(e.target.value)} disabled={busy}/></div>
            <div className="space-y-1.5 min-w-0"><Label htmlFor="r-amount">Beløb</Label><Input id="r-amount" inputMode="decimal" value={amount} onChange={e => setAmount(e.target.value)} disabled={busy} placeholder="fx 449,95"/></div>
          </div>
          <div className="space-y-1.5"><Label htmlFor="r-merchant">Butik</Label><Input id="r-merchant" value={merchant} maxLength={200} onChange={e => setMerchant(e.target.value)} disabled={busy} placeholder="fx Stark"/></div>
          <div className="space-y-1.5"><Label htmlFor="r-note">Bemærkning</Label><Textarea id="r-note" rows={3} maxLength={2000} value={note} onChange={e => setNote(e.target.value)} disabled={busy}/></div>
          <div className="rounded-lg border border-border p-3 space-y-2">
            <p className="text-sm">Uploadet til Dinero: <strong>{receipt.in_dinero ? 'Ja' : 'Nej'}</strong>{receipt.in_dinero && receipt.dinero_marked_at ? <span className="text-muted-foreground"> · {formatDate(receipt.dinero_marked_at)}</span> : null}</p>
            {receipt.in_dinero
              ? <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => void save(false)}><Undo2 className="size-4"/>Sæt tilbage til Nej</Button>
              : <Button type="button" className="w-full" disabled={busy} onClick={() => void save(true)}><Check className="size-4"/>Markér som uploadet til Dinero</Button>}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            {confirming
              ? <div className="flex gap-2"><Button type="button" variant="destructive" size="sm" disabled={busy} onClick={() => void del()}>Ja, slet kvitteringen</Button><Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => setConfirming(false)}>Fortryd</Button></div>
              : <Button type="button" variant="ghost" size="sm" className="text-destructive hover:text-destructive" disabled={busy} onClick={() => setConfirming(true)}><Trash2 className="size-4"/>Slet</Button>}
            <Button type="submit" variant={receipt.in_dinero ? 'default' : 'outline'} disabled={busy}>{busy && <Loader2 className="size-4 animate-spin"/>}Gem ændringer</Button>
          </div>
        </form>
      </div>
    </DialogContent>
  );
}
