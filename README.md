# JobSeeky

A small web app to track your job applications, interviews and daily progress.
It works on your laptop and your phone, and the data is saved in a free online database.

**Cost: free.** It uses the free plans of Supabase (database and login) and Vercel (hosting).

## What it does

- **Dashboard**: how many jobs you applied for today against your daily target, your streak, and numbers for this week and this month. It also shows your reply rate and interview rate.
- **To-do lists**: follow-ups that are due, applications with no reply after 14 days, upcoming interviews, and saved jobs whose deadline is close.
- **What works**: which job sites and which CV get the most replies.
- **Applications**: everything from your Excel sheet, plus applied time, closing date, recruiter contact, job details, salary, priority and cover letter.
- **Interviews**: each round with its date, result and the questions asked. Adding an interview can also update the application's status.
- **Daily log**: applications per day, follow-ups done, and notes.
- **Excel**: import your current `Job_Application_Tracker.xlsx`, and export everything back to Excel as a backup.

---

## Setup: about 15 minutes, one time only

### Step 1: Create the free database (Supabase)

1. Go to <https://supabase.com> and sign up. Signing in with GitHub or Google is fine.
2. Click **New project**.
   - Name: `jobseeky`
   - Database password: click **Generate** and save it somewhere safe.
   - Region: **South Asia (Mumbai)** or **Southeast Asia (Singapore)**, the closest to Sri Lanka.
   - Click **Create new project** and wait about 1 minute.
3. In the left menu open **SQL Editor** and click **New query**.
4. Open the file [`supabase/schema.sql`](supabase/schema.sql) from this project, copy all of it, paste it into the editor and click **Run**.
   You should see "Success. No rows returned".
5. Turn off email confirmation, so you can log in straight away:
   left menu **Authentication** → **Sign In / Providers** → **Email** → turn off **Confirm email** → **Save**.
6. Copy your keys: click **Connect** at the top of the page, or go to **Project Settings** → **API Keys**. You need two values:
   - **Project URL**, which looks like `https://abcdefgh.supabase.co`
   - **Publishable key**, which starts with `sb_publishable_...`. Older projects call it the **anon public** key; either one works.

> These two values are safe to put in the website. Your data is protected by the login and by the security rules in `schema.sql`.

### Step 2: Run it on your computer (optional, to test)

1. In this folder, copy `.env.example` to a new file called `.env.local`.
2. Paste your two values into `.env.local`:
   ```
   NEXT_PUBLIC_SUPABASE_URL=https://abcdefgh.supabase.co
   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
   ```
3. Open a terminal in this folder and run:
   ```
   npm install
   npm run dev
   ```
4. Open <http://localhost:3000>, click **Create an account**, and use your email and a password.

### Step 3: Put it online with Vercel (free)

**Option A: with GitHub (recommended, because it updates automatically)**

1. Create a **private** repository on <https://github.com/new>, for example `jobseeky`.
2. In this folder run:
   ```
   git add -A
   git commit -m "Job tracker"
   git branch -M main
   git remote add origin https://github.com/YOUR-USERNAME/jobseeky.git
   git push -u origin main
   ```
3. Go to <https://vercel.com>, sign up with GitHub, click **Add New → Project**, and import `jobseeky`.
4. Before you click Deploy, open **Environment Variables** and add both:
   - `NEXT_PUBLIC_SUPABASE_URL` = your Project URL
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` = your publishable key
5. Click **Deploy**. After about a minute you get a link like `https://jobseeky.vercel.app` (or `jobseeky-xxxx.vercel.app` if the name is taken).

**Option B: with the Vercel command line, without GitHub**

```
npx vercel login
npx vercel link
npx vercel env add NEXT_PUBLIC_SUPABASE_URL production
npx vercel env add NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY production
npx vercel --prod
```

### Step 4: Finish in Supabase

1. **Authentication** → **URL Configuration** → set **Site URL** to your Vercel link → **Save**.
2. After you have created **your** account, stop other people from signing up:
   **Authentication** → **Sign In / Providers** → turn off **Allow new users to sign up** → **Save**.

### Step 5: Import your Excel file

Open the app, go to **Settings** → **Import from Excel**, and choose `Job_Application_Tracker.xlsx`.
If you import the same file twice, rows that are already in the app are skipped.

### Already set up before "My links" was added?

Run this once in the Supabase **SQL Editor**, so your portfolio, LinkedIn and GitHub links can be saved:

```sql
alter table public.settings add column if not exists portfolio_url text;
alter table public.settings add column if not exists linkedin_url  text;
alter table public.settings add column if not exists github_url    text;
```

### Put it on your phone's home screen

Open your Vercel link in Chrome on your phone, tap **⋮** and then **Add to Home screen**. It then opens like an app.

---

## Good to know

- **Supabase free plan:** if nobody opens the app for **7 days**, the project is paused. Open the Supabase dashboard and click **Restore** to start it again; your data is kept. If you use the app every day, this will not happen.
- **Backup:** use **Settings → Download Excel** about once a week.
- **Change your daily target** (default 10) in **Settings**.
- **"No reply" list:** applications still marked "Applied" after 14 days. You can change the number of days in Settings.
- **What counts as a "reply":** HR Screening, any interview, an offer, Selected or Rejected. Rejected counts because the company did answer you.

## For developers

- Next.js 16 (App Router), React 19, Tailwind CSS 4, `@supabase/supabase-js`, SheetJS for Excel.
- All data access happens in the browser with Supabase Row Level Security, so there is no server code to maintain.
- Main files:
  - `src/components/DataProvider.tsx`: login check, data loading, saving
  - `src/lib/stats.ts`: dashboard numbers
  - `src/lib/excel.ts`: import and export
  - `supabase/schema.sql`: database tables and security rules
