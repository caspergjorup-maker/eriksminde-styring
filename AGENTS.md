## Budget calculations
- Keep shared line and loan month eligibility in `src/lib/budget-math.ts` (`lineMonthly` and `loanMonthly`) and use it for annual totals, monthly results, liquidity, MCP overviews, and loan-dialog estimates so all views agree.
- Budget, Faktisk, Prognose and Likviditet share `src/lib/finance-view.ts` and `src/components/finance/` (see its AGENTS.md) so the four pages look and count alike.
- Budget monthly tables share one column definition, including reserved category and action columns, so months and totals align across all sections.

## Authentication
- Return broker OAuth to the public `/auth` page, verify the session after an in-place login, and navigate to `/overblik` only afterward so both popup and full-page logins reach the protected app.
- Keep one root identity-change subscription and defer router/cache invalidation outside its callback so session updates stay current without re-entering the auth lock or refetching on sign-out.
- Username logins use `usernameToEmail` (`src/lib/access.ts`); only an admin creates them (`mobile-access.server.ts`), so public sign-up is never needed.
- The `mobil` role is phone-only: `is_member` excludes it, policies for what `/mobil` uses check `has_mobile_access`, and the `_authenticated` guard sends it to `/mobil`.
- Server functions that bypass row-level security (Dinero, admin file access) use `requireMember`: signed in is not a member.

## Cadastral data
- Use `useMapFullscreen` for in-place map expansion to preserve drawings and allow portaled menus.
- Load official parcel boundaries from Datafordeler Matriklen2 WFS as CRS84 GML, parsed with fast-xml-parser; DAWA jordstykker is retired and user-drawn geometry must never replace parcel boundaries.
- Both parcel tables and the map use the shared bearer-authenticated request helper; the server verifies the caller and reads app metadata with the user's RLS-scoped client rather than admin access.
- The field map (`matrikel-map.tsx`, model in `src/lib/map-fields.ts`) draws a field only from its own saved `fields.geometry`; undrawn fields are listed for drawing and a parcel outline is only an editable starting point, so a parcel shared by several fields never fakes their shapes.
- Aerial tiles come from Datafordeler GeoDanmark Ortofoto through the bearer-authenticated `/api/ortofoto` proxy (`createOrtofotoLayer`) so the Datafordeler key stays server-side; Esri imagery and OSM are the keyless alternatives.
- Field drawing uses leaflet-geoman with the map's own undo history; saving refreshes the `matrikel-data` queries, not the page.
- Validate `fields` ids (and ids that may point at a field, such as document links) with `looseId` from `src/lib/ids.ts`, not zod's strict `uuid()`: the first fields have hand-made ids that strict validation rejects.
## Dinero
- All Dinero calls go through `src/lib/dinero.server.ts` (personal-integration token, org resolved from `/organizations`, never from a stored org id) so auth and error surfacing stay in one place.
- Bogførte P&L figures come from Dinero `/entries` per accounting year: accounts below 50000 are P&L (negative = income); deposit accounts give bank balances.

## Budget via MCP
- MCP budget tools validate line splits with `splitMismatch` and carry new lines forward with `carryOverride` (both in `budget-math.ts`), so Claude's writes follow the same rules as the Budget page; budgets, lines and loans are never deleted from MCP.
- MCP `finance_overview` builds its figures with `financeReport` (`src/lib/finance-report.ts`), which only calls `finance-view.ts`, and loads rows page by page (`pageAll`), so Claude and the finance pages never disagree and no row cap drops older postings.

## Budget years
- New budget lines carry into all later budget years by default, and a later year offers to import lines missing from the previous year (matched by kind + label); one-off monthly splits keep their month, others are spread evenly, so partial ownership years don't zero out full years.

## Farm guides
- Store guide metadata in `farm_guides` and media in the private `farm-guides` bucket; use member-scoped access and signed playback links so farm knowledge is not public.
- Upload guide media directly from the browser with shared file validation, and keep AI processing opt-in rather than automatic to avoid unexpected usage.
- Guide AI transcription runs only from the explicit "Lav instruktion med AI" button (gpt-transcribe + gpt-6-astra in `guide-transcribe.server.ts`, 25 MB cap) and fills editable notes; never auto-run.
- MCP guide tools use the caller-scoped client, upload to the caller's own `farm-guides` folder, and never delete guides.

## Mobile
- `/mobil` is the phone-first page (full-screen, no sidebar; the `_authenticated` layout skips its chrome for `/mobil*`) and the installed home-screen app's start page via `public/manifest.webmanifest`; keep it manifest-only, no service worker, so previews never serve stale code.
- `/mobil` is a front page of tiles with one screen per task in the `vis` search param, so the phone's back button returns to it.

## Contracts
- Store all agreement types in `public.contracts`; manage them through `/aftaler`, and keep legacy DTO adapters for maps and hunting reports so one register serves every view.
- Keep the annual contract amount authoritative; payment frequency describes installments, not automatic budget writes or invoice creation, so contract administration never duplicates planned income.
- MCP contract writes reuse `contractSchema`, validate the merged record on partial updates, and write only supplied fields with a version check so omitted values and concurrent edits are preserved.
- Use `isActiveContract` for the agreement register's active totals; it follows status alone (contract dates are reserved for a later budget link), so draft statuses never count and an active status always does.
- Use `fixedAnnualAmount` for contract income projections; usage billing preserves any stored annual amount but contributes no fixed income.
- Store multiple building links in `contracts.building_ids`, synchronize the legacy primary `building_id` on writes, and validate buildings and units through `contracts-relations.ts`; one contract must remain one income row.

## Forest
- `forest_parcels.field_id` links a parcel to a `fields` row with `use_type = 'skov'` (one parcel per field); the `fields_sync_forest_parcel` database trigger creates, relinks, mirrors geometry/area and unlinks, so no app or MCP write path duplicates that logic.
- Manual links (MCP `field_id`) validate through `resolveForestFieldLink` in `src/lib/forest-relations.ts`; forest constants live in client-safe `src/lib/forest.ts`, and `tree_species` is the parcel's main species, so no second species column is added.
