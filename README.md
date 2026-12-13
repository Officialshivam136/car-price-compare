# Car Quote Compare

Buyers request on-road car quotes; dealers fill in one standard itemised form; buyers compare
by all-in total. The plan is in `Car Quote Compare phase-by-phase build.pdf`.

## Live demo

- **App:** https://car-price-compare.vercel.app
- **GitHub Pages link:** https://officialshivam136.github.io/car-price-compare/ (forwards to the app;
  Pages cannot run the app itself)

It is a public demo with **fake dealers and made-up prices**. Do not enter real personal details.
No email is sent: after submitting a request, confirm it on the **Test links** page.

**Current state:** the software for Phases 1 to 3 is built. **No phase gate has been passed** and
no real email has been sent. See [docs/launch-checklist.md](docs/launch-checklist.md).

## Deployment

Vercel builds `main` on every push (functions in Mumbai, see `vercel.json`); the database is
Supabase Postgres with row-level security on and no policies, so only the app's own connection can
read it. `ENABLE_TEST_LINKS=true` keeps demo mode on: remove it, and the fake dealers, before real
buyers use the site.

## Run locally

Needs Node 24 and pnpm. No database install: an embedded Postgres is created in `./.data`.

```powershell
pnpm install
```

```powershell
pnpm dev
```

- Buyer: http://localhost:3000
- Fake dealers' quote links: http://localhost:3000/test/links
- Admin: http://localhost:3000/admin, using `ADMIN_PASSWORD` from your `.env.local`
  (copy `.env.example` if you have none)

If port 3000 is busy, Next.js prints the port it used.

## Test

```powershell
pnpm typecheck
```

```powershell
pnpm test
```

```powershell
pnpm test:e2e
```

The end-to-end tests run on a mobile viewport using the installed Microsoft Edge, against a
throwaway database with email switched off.

## Deploy to Vercel

1. Create a Postgres database (for example Neon, from the Vercel Marketplace).
2. Create the tables from your machine. Set the variable in the terminal rather than in
   `.env.local`, so local development never touches the live database:

   ```powershell
   $env:DATABASE_URL = "<connection string>"
   ```

   ```powershell
   pnpm db:migrate
   ```

   Run `pnpm db:seed` only for a test deployment: it adds the fake dealers. Close the terminal
   afterwards.
3. In the Vercel project, set `DATABASE_URL`, `ADMIN_PASSWORD`, `ADMIN_SESSION_SECRET` and
   `APP_URL`.
4. For email, verify a sending domain in Resend, then set `RESEND_API_KEY` and `EMAIL_FROM`.
5. Deploy:

   ```powershell
   vercel --prod
   ```

6. Sign in at `/admin` and add the dealers.

After changing `src/db/schema.ts`, run `pnpm db:generate`, then `pnpm db:migrate` against the
live database before deploying.

## Rules the code enforces

- Chassis number, manufacturing date and a future validity date are required.
- The all-in total is recalculated on the server; a different submitted total is rejected.
- A submitted quote cannot be edited.
- A quote is valid through its validity date (India time), then shown as expired and unranked.
- Stale quotes are unranked; the admin can restore them.
- Dealers see the car spec and the buyer's first name only.
- Each dealer gets at most one request email per buyer request, and the buyer one per quote.
  A failed one can be retried from the admin request page.
- Admin sign-in allows 5 tries per connection (50 in total) per 15 minutes.
- Buyer requests are limited per connection per hour.

## Choices not spelled out in the plan (please confirm)

- Dealers keep a price list on a private link (shown in admin on the dealer's page). Buyers see it
  at `/prices` as indicative ex-showroom prices; it never changes a submitted quote. The fake
  dealers' prices are made up and are hidden when `ENABLE_TEST_LINKS` is off in production.

- Dealers must tick a "binding until validity date" box.
- The itemised lines are the ones in [docs/quote-form.md](docs/quote-form.md). Ex-showroom is
  required; blank road tax, insurance, TCS, FASTag or handling is shown to the buyer as missing.
- A quote with missing lines is still ranked by its total, with a warning.
- Brand and model come from `src/lib/catalogue.ts`; variants are listed in
  `src/lib/variants.ts` (unverified) with an "Other" option; colour is free text. Fuel and gearbox are
  required, so dealers quote the same version. Each dealer entry sells one brand; add a dealership twice if it sells both.
- Buyers confirm by email (link valid 7 days) before dealers are contacted. The admin can confirm
  for them after checking another way.
- A correction keeps the old quote in history, and gives the dealer a new link.
- "Authorised" is a label the admin sets and buyers see. It does not change who gets requests.
- Dealers are switched off with "Receives new requests", not deleted.
- Buyer requests are rate limited, because each one sends email.

## Not built

- A finished privacy notice: fill in `src/lib/business.ts` and have the text legally checked.
- Automatic deletion after a set period. The admin deletes requests one at a time.
- Terms of service covering what a "binding" quote means.
- Mobile number verification. Only the email address is confirmed.

## Home page photo

Put a landscape car photo you have the right to use at `public/hero.jpg`. It replaces the lettering
in the large block on the home page; no code change is needed.
