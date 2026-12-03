# TableTap: QR restaurant ordering SaaS

Status: **Modules 0, 1 and 2** (foundation, database, security, GST engine, staff login, roles, onboarding, payment and GST settings).

## What you need installed
1. **Node.js 20+** (`node -v`)
2. **Docker Desktop** (Supabase runs a local database inside Docker)
3. Nothing else: the Supabase CLI is installed by `npm install`.

## Run it locally (about 10 minutes)

```bash
# 1. Install packages
npm install

# 2. Start the local Supabase stack (first run downloads images, be patient)
npx supabase init          # only the first time; keep existing files if asked
npm run db:start           # prints API URL, anon key and service_role key

# 3. Configure environment
cp .env.example .env.local
#   paste the printed anon key and service_role key into .env.local
#   set DEMO_USER_PASSWORD to any password of 12+ characters

# 4. Create tables, security rules and demo data
npm run db:reset           # runs supabase/migrations/*.sql then supabase/seed.sql

# 5. Create demo staff logins (owner, manager, kitchen, waiter)
npm run seed:users

# 6. Start the app
npm run dev                # http://localhost:3000
```

Check it works: open <http://localhost:3000/api/health>. You should see `{"ok":true,...}`.
Supabase Studio (browse tables): <http://127.0.0.1:54323>.

## Run the tests

```bash
npm run typecheck   # TypeScript, strict mode
npm test            # tax maths, GSTIN, invoice PDF, env, roles, validation (Vitest)
npm run db:test     # database security + GST + settings rules (pgTAP). Needs `npm run db:start` running
npm run test:e2e    # browser tests (Playwright). See "End-to-end tests" below
```

## Where things are

| Path | What it does |
|---|---|
| `supabase/migrations/` | Database, in order: 0001 types, 0002 tenancy, 0003 GST config, 0004 menu/tables/stock, 0005 orders, 0006 invoices, 0007 functions, 0008 security (RLS) |
| `supabase/seed.sql` | Demo restaurants (one GST-registered, one not). Local only |
| `supabase/tests/database/` | Security and GST tests |
| `src/lib/gst/calc.ts` | Item-wise GST calculator (no rates hardcoded) |
| `src/lib/gst/gstin.ts` | GSTIN format and checksum validation |
| `src/lib/invoice/pdf.ts` | PDF invoice / bill of supply generator |
| `src/lib/supabase/` | Browser, server and admin (service-role) clients |
| `src/lib/env.ts` | Validates environment variables at startup |

## How GST works here (plain language)
- Each restaurant creates its **own tax rates** (name + percent). Nothing is built in.
- Each menu item can point to a rate and carry an HSN/SAC code. No rate = the restaurant's default rate.
- **Tax settings** (owner only): scheme (regular / composition / unregistered), GSTIN, legal name, address, FSSAI, whether menu prices include tax, round-off to rupee, invoice prefix.
- Tax is calculated **per item**, then added up. Dine-in splits into CGST + SGST. A B2B buyer from another state gets IGST.
- Registered restaurants get a **Tax Invoice**; others get a **Bill of Supply** with no tax.
- Invoice numbers are consecutive per financial year (e.g. `DB/2627/000042`, max 16 chars) and **cannot be edited or deleted** once issued.
- `tax_summary_report()` gives tax collected per rate, from issued invoices.

## Payment mode
Default is **pay at counter**. Owner/manager can switch to *online* or *both* (`restaurant_settings.payment_mode`); the dashboard toggle arrives with Module 2/3.

## Known limits (honest list)
- PDF uses a built-in font: amounts print as "Rs." and Hindi names as "?". Embedding a Unicode font is planned.
- Restaurants with orders cannot be deleted (financial records are kept). Deactivate them instead.
- Restaurant slug is permanent (it is printed in QR codes).
- GST state code list and HSN/SAC codes in the seed are sample data: verify with your accountant before going live.


---

# Module 2: login, roles, onboarding, settings

## Try it (after the setup steps above)

```bash
npm run dev
```
Log in at <http://localhost:3000/login> with the demo users (password = your `DEMO_USER_PASSWORD`):

| Email | Role | Lands on | Can do |
|---|---|---|---|
| `owner@demo-bistro.test` | owner | `/admin/demo-bistro` | everything, incl. GST settings and tax rates |
| `manager@demo-bistro.test` | manager | `/admin/demo-bistro` | payment settings; can *view* GST settings |
| `kitchen@demo-bistro.test` | kitchen | `/kitchen/demo-bistro` | kitchen screen only |
| `waiter@demo-bistro.test` | waiter | `/kitchen/demo-bistro` | kitchen screen only |
| `owner@spice-lane.test` | owner of a different restaurant | `/admin/spice-lane` | cannot see Demo Bistro at all |

**New owner flow:** `/signup` creates an account, then `/onboarding` asks for the restaurant name (and optional web address) and creates the restaurant. GST starts as "not registered" (no tax) until the owner completes GST settings.

**Payment mode** (Admin > Payments): default is *Pay at counter*. *Pay online* and *Guest chooses* are greyed out until Razorpay keys exist on the server (Module 7), so guests can never hit a broken checkout. Locally, to try them, set all three Razorpay variables in `.env.local` to any non-empty placeholder values.

**GST settings** (Admin > GST and invoices): create tax rates first, then choose the scheme, GSTIN, state, address, default rate and invoice options. The form checks the GSTIN check character, that the GSTIN state matches the chosen state, that regular GST businesses have a default rate, and that unregistered businesses have no GSTIN.

## How access is protected (three layers)

1. **Middleware**: no login, no entry to `/admin`, `/kitchen`, `/onboarding` (redirects to login and back).
2. **Server code**: every page and every action re-checks the user's *role for that specific restaurant*. The restaurant always comes from the user's own membership row, never from a URL or form field by itself. Non-members get a 404, so other restaurants' existence is not revealed.
3. **Database (RLS + column grants + triggers)**: even if layers 1 and 2 had a bug, Postgres refuses cross-restaurant access and role violations.

Other checks: tokens are validated with `getUser()` (not the forgeable cookie), one generic login error (no account enumeration), `?next=` redirects only to our own staff pages, all input validated with Zod, database errors are translated (never shown raw), every update confirms a row actually changed (RLS blocks silently), and Next.js server actions reject cross-site form posts by default.

## End-to-end tests

```bash
npm run db:reset && npm run seed:users          # fresh data
export DEMO_USER_PASSWORD='the-same-password-you-used'
npx playwright install chromium                  # first time only
npm run test:e2e
```
They cover: login redirect and return, generic error on bad credentials, open-redirect attempts, each role's landing page, manager read-only GST, cross-restaurant 404, GSTIN validation, and rate add/delete/protection.

## Production checklist (Supabase dashboard, not code)
- Authentication > Providers > Email: **enable "Confirm email"**; set **minimum password length to 10**; enable leaked-password protection if your plan offers it.
- Authentication > Rate limits: keep sign-in and sign-up limits on (Supabase enforces these; the app does not add its own). Consider enabling CAPTCHA.
- Authentication > URL configuration: set **Site URL** to your real domain and list only your domains under **Redirect URLs**.
- Never expose `SUPABASE_SERVICE_ROLE_KEY` as a `NEXT_PUBLIC_*` variable.

## Not in Module 2 (so you are not surprised)
- **Inviting staff by email** (owner adding kitchen/waiter/manager accounts from the dashboard) and **password reset**. For now staff accounts are created with `seed:users` or in Supabase Studio plus a `memberships` row. Team management is a good first item for the next module.
- Deactivating a restaurant, and a UI for QR tables, menu and stock: Modules 3 and 4.
