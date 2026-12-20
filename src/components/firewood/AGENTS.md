# Firewood
- Stacks live in `public.firewood_stacks` (optional building, amount in rummeter, status tørrer/klar/opbrugt, one optional picture in the private `farm-guides` bucket); rules sit in client-safe `src/lib/firewood.ts`, and stock totals come only from `stackTotals` so the page and the phone agree.
- The Brænde page and the `/mobil` screen share `StackFields` and `saveStackDraft` (`stack-form.tsx`); nothing is required on a stack, so the phone can save with only a picture.
- Brænde is an overview, not a sales module: no customers, prices or invoices here.
