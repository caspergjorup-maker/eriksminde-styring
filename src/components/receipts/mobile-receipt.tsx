import { useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Camera, CheckCircle2, FileText, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { MobileHeader } from '@/components/asset-photos/mobile-photos';
import { createReceipt } from '@/lib/receipts.functions';
import { parseAmount, todayLocal, validateReceiptFile } from '@/lib/receipts';
import { receiptsKey, uploadReceipt } from './receipt-upload';

/** Hidden camera input for receipts; `onFile` gets a file that has already been checked. */
export function ReceiptCameraInput({ inputRef, label, capture, onFile }: { inputRef: React.RefObject<HTMLInputElement | null>; label: string; capture: boolean; onFile: (f: File) => void }) {
  return <input ref={inputRef} type="file" aria-label={label} accept={capture ? 'image/*' : 'image/*,application/pdf'} {...(capture ? { capture: 'environment' as const } : {})} className="hidden" onChange={e => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    try { validateReceiptFile(f); onFile(f); }
    catch (err) { toast.error(err instanceof Error ? err.message : 'Billedet kunne ikke vælges'); }
  }}/>;
}

/** Phone flow for one receipt: the picture is enough, amount and shop are optional, then a clear confirmation. */
export function ReceiptCapture({ initialFile, onClose }: { initialFile: File; onClose: () => void }) {
  const qc = useQueryClient();
  const create = useServerFn(createReceipt);
  const camera = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(initialFile);
  const [preview, setPreview] = useState<string | null>(null);
  const [amount, setAmount] = useState('');
  const [merchant, setMerchant] = useState('');
  const [busy, setBusy] = useState(false);
  const [savedCount, setSavedCount] = useState(0);

  useEffect(() => {
    if (!file || file.type === 'application/pdf') { setPreview(null); return; }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  async function save() {
    if (!file) return;
    let parsed: number | null;
    try { parsed = parseAmount(amount); }
    catch (e) { toast.error(e instanceof Error ? e.message : 'Ugyldigt beløb'); return; }
    setBusy(true);
    try {
      await uploadReceipt(file, { receipt_date: todayLocal(), amount: parsed, merchant: merchant.trim() }, create);
      setFile(null); setAmount(''); setMerchant('');
      setSavedCount(n => n + 1);
      void qc.invalidateQueries({ queryKey: receiptsKey });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Kvitteringen kunne ikke gemmes. Prøv igen.');
    } finally { setBusy(false); }
  }

  return <div className="min-h-dvh bg-background flex flex-col">
    <MobileHeader title="Kvittering" onBack={onClose}/>
    <ReceiptCameraInput inputRef={camera} label="Tag billede af kvittering" capture onFile={setFile}/>
    {file ? <>
      <div className="flex-1 p-4 space-y-4">
        {preview ? <img src={preview} alt="Den valgte kvittering" className="w-full max-h-[42dvh] object-contain rounded-md bg-muted"/>
          : <div className="h-32 rounded-md bg-muted grid place-items-center text-muted-foreground"><div className="text-center"><FileText className="size-8 mx-auto"/><p className="text-sm mt-1 break-all px-3">{file.name}</p></div></div>}
        <div className="space-y-3">
          <p className="text-sm text-muted-foreground">Du kan gemme med det samme. Beløb og butik er valgfrit.</p>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5 min-w-0"><Label htmlFor="receipt-amount">Beløb</Label><Input id="receipt-amount" inputMode="decimal" value={amount} onChange={e => setAmount(e.target.value)} disabled={busy} placeholder="fx 449,95" className="h-12 text-base"/></div>
            <div className="space-y-1.5 min-w-0"><Label htmlFor="receipt-merchant">Butik</Label><Input id="receipt-merchant" value={merchant} maxLength={200} onChange={e => setMerchant(e.target.value)} disabled={busy} placeholder="fx Stark" className="h-12 text-base"/></div>
          </div>
        </div>
      </div>
      <div className="sticky bottom-0 bg-background border-t border-border p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] space-y-2">
        <Button className="w-full h-16 text-lg" disabled={busy} onClick={() => void save()}>{busy && <Loader2 className="size-5 animate-spin"/>}{busy ? 'Gemmer…' : 'Gem kvittering'}</Button>
        <div className="grid grid-cols-2 gap-2">
          <Button variant="outline" className="h-12" disabled={busy} onClick={() => camera.current?.click()}><Camera className="size-4"/>Tag billedet om</Button>
          <Button variant="ghost" className="h-12" disabled={busy} onClick={onClose}>Kassér</Button>
        </div>
      </div>
    </> : <div className="flex-1 p-4 flex flex-col justify-center gap-6 pb-[calc(1rem+env(safe-area-inset-bottom))]">
      <div role="status" className="rounded-xl border border-brand-500 bg-accent/40 p-6 text-center space-y-2">
        <CheckCircle2 className="size-14 mx-auto text-brand-700"/>
        <p className="text-xl font-semibold">Kvittering gemt</p>
        <p className="text-sm text-muted-foreground">{savedCount > 1 ? `${savedCount} kvitteringer er gemt. ` : ''}Du behøver ikke gøre mere.</p>
      </div>
      <div className="space-y-3">
        <Button className="w-full h-16 text-lg" onClick={() => camera.current?.click()}><Camera className="size-6"/>Scan en til</Button>
        <Button variant="outline" className="w-full h-14 text-base" onClick={onClose}>Færdig</Button>
      </div>
    </div>}
  </div>;
}
