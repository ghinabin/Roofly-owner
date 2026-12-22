# Roofly

Rent records for landlords in Nepal. A mobile-first web app: open it in the phone's browser, or add it to the home screen.

**Stack (all on free plans):** Next.js 16 + TypeScript, Supabase (database + sign-in), Vercel (hosting).

## What's in this version (steps 1–3)

- Sign in with Google, or with your email (a 6-digit code or a link).
- Setup: language (Nepali / English), a 3-screen introduction, your name and calendar (B.S. / A.D.), then your first property and its units.
- **Home:** what you've collected this month, who owes, vacant units and rent coming up.
- **Rentals:** every property and unit, with filters for owes, vacant and past tenants, plus search.
- **Move in:** a 3-step form covering the tenant, the rent terms, and money and meter.
- **Tenant page:** balance, next payment, details and month-by-month history.
- **Record payment:** extra money always counts toward future rent, and receipt numbers run per owner per year (e.g. `2083-0001`).
- **Remind:** opens WhatsApp, Viber or SMS on your phone with the message filled in.
- **Money:** payments by month and by method.
- **More:** language, calendar, sign out, and **Add / Remove sample data**: a sample house with 3 tenants, so you can try everything straight after signing in.

Coming next: Close the month (meter readings and photos), Move out and settlement, tenant link pages, family roles, editing and deleting payments.

## How the money logic works

Rent and fixed monthly charges are **not stored**. They are worked out from each tenant's terms: rent (with any rent changes), due day, move-in date and move-out. Only real events are stored as ledger entries: payments, electricity, adjustments and deductions. So rent can never be charged twice, and the history can always be rebuilt. The logic lives in `src/lib/ledger.ts` and is tested in `tests/ledger.test.ts`.

Dates use Bikram Sambat. They are stored as text `YYYY-MM-DD` (B.S.), and months are stored as `year * 12 + (month - 1)`. Conversion uses the `nepali-date-converter` library, and "today" is always worked out in Nepal time.

## Demo mode (no sign-in)

On the sign-in screen, tap **Try the demo, no sign-in**. The app then runs exactly as it does with the real database, but keeps everything in this browser (localStorage), and no data is sent anywhere. Use **Try with sample data** on Home to fill it with a sample house and 3 tenants. **More → Leave demo** deletes the demo data and goes back to sign-in. The demo stand-in is in `src/lib/demo-client.ts`.

## Run it on your computer

```bash
npm install
cp .env.example .env.local   # already points at the "roofly" Supabase project
npm run dev                  # http://localhost:3000
npm test                     # money logic tests
```

## Supabase (already set up)

- Project **roofly** in your ghinabin organisation, region Mumbai (`ap-south-1`, closest to Nepal), on the free plan.
- The schema in `supabase/migrations/` has already been applied.
- Every table has row-level security, so each owner only ever sees their own data.

### Three settings to finish in the Supabase dashboard

These need your login, so they can't be done from code.

1. **Authentication → URL Configuration**
   - Site URL: your Vercel address, e.g. `https://roofly.vercel.app`
   - Redirect URLs: add `https://roofly.vercel.app/auth/callback` and `http://localhost:3000/auth/callback`
2. **Authentication → Emails → Magic Link template.** Add the code to the email body, for example: `Your Roofly code is {{ .Token }}`. Without this, people get a sign-in link only. The link still works, but the code is easier on a phone.
3. **Google sign-in** (free):
   1. In Google Cloud Console, go to APIs & Services → Credentials → Create OAuth client ID (Web application).
   2. Under Authorised redirect URIs, add: `https://qhvdjwtnmbvzwuhwnmfs.supabase.co/auth/v1/callback`
   3. Paste the Client ID and Client secret into Supabase → Authentication → Providers → Google, and turn it on.

Free-plan notes:
- Supabase's built-in email sender only allows a few emails per hour. That's enough for a small pilot. When you need more, connect a free SMTP service such as Resend under Authentication → SMTP.
- A free project pauses after a week with no activity. Open the dashboard and press Restore if that happens.

## Put it online (GitHub + Vercel)

```bash
git init && git add . && git commit -m "Roofly steps 1-3"
git branch -M main
git remote add origin https://github.com/<you>/roofly.git
git push -u origin main
```

Then in Vercel:
1. Choose Add New → Project and import the `roofly` repo. Vercel detects Next.js by itself.
2. Under Environment Variables, add both values from `.env.example`:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
3. Deploy, then put the Vercel address into the Supabase URL settings above.

The publishable key is safe in the browser: the security rules in the database protect the data.

## Project layout

```
src/app/            screens (login, welcome, home, rentals, tenant/[id], move-in, property/new, money, more)
src/app/auth/       sign-in callback
src/components/     app shell, forms, payment and reminder sheets
src/lib/bs.ts       Bikram Sambat calendar helpers
src/lib/ledger.ts   rent, balance, paid-ahead and next-payment logic
src/lib/strings*.json  Nepali and English text
src/proxy.ts        keeps the session fresh and sends signed-out visitors to /login
supabase/migrations SQL for the database
```
