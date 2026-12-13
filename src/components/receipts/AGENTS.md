# Receipts
- Receipts live in `public.receipts` with files in the private `receipts` bucket (own-folder upload, row deleted before file); rules and amount parsing sit in client-safe `src/lib/receipts.ts`, and every upload goes through `uploadReceipt` so phone pictures are shrunk the same way everywhere.
- Only the file is required on a receipt; the Dinero status is a manual yes/no set on `/kvitteringer`, never written by the phone flow, because the person scanning has no Dinero access.
