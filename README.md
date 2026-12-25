# Founder Life OS

Standalone 3-founder daily habit tracker, skills roadmap, and life planner built with React 19, TypeScript, Tailwind CSS v4, Supabase (Auth, Postgres 17 RLS, Realtime), and Railway.

## Features
- **9 Strict-Threshold Habits + Volume-Weighted Scoring:** Water (`>= 3.0 L`), Proper Nutrition, Gym Workout (with collapsible splits), Sleep (`>= 6.0 h` via 360° 24h moon dial), Reading (`>= 10 pg`, synced with Library), College Study (`>= 1h`), Extra Learning (`>= 3h`, linked to Skills), Meditation (`>= 10m`, loggable from Breathe timer), Phone Usage (`<= 1h` inverse cap), plus Day Rating, Daily Tasks, Custom Habits, and 10-step `60s Night Check-In`.
- **Expanded Life Modules:** Weekly `Calendar` time-blocking, `Skills` roadmap, `Goals` (Q1–Q4 + annual bucket list), 3-tab `Progress` (Status & WoW diagnostics, clickable 1–31 Monthly Matrix, Habit Boxes & SVG graphs), illustrated `Library` bookshelf, privacy-gated `Money` (spending, illustrated Savings Jars, No-Spend Days), privacy-gated `Journal`, `Sunday Reset`, `Year-in-Review`, `3-Founder Squad` hub, and `Settings & Backup` (v4 & legacy Gemini v3 `.json` import).
- **4 Switchable Themes:** `Meadow`, `Blush`, `Summit`, and `Plum & Gold`.
- **Database-Enforced Security:** Postgres Row-Level Security (RLS) restricts all writes to `auth.uid() = user_id`, enforces a maximum of 3 members per squad atomically via `join_squad()`, and keeps `Journal` and `Money` private by default unless enabled per user.

## One-Time Supabase Auth Setup (Google Sign-In & Instant Email Login)

1. **Instant Email + Password (no SMTP needed):**
   - Open `https://supabase.com/dashboard/project/ynmmtqlcxvbzjfqwimnt/auth/providers`
   - Click **Email** → turn **Confirm email** OFF → click **Save**.
2. **One-Click "Continue with Google" (optional ~3 minutes):**
   - In [Google Cloud Console → Credentials](https://console.cloud.google.com/apis/credentials), create an **OAuth 2.0 Client ID** (Web application).
   - Add this **Authorized redirect URI**:
     `https://ynmmtqlcxvbzjfqwimnt.supabase.co/auth/v1/callback`
   - Paste the generated **Client ID** and **Client Secret** into **Supabase Dashboard → Authentication → Providers → Google**, toggle **Enable**, and save.
3. **Site URL & Redirect URLs:**
   - Open `https://supabase.com/dashboard/project/ynmmtqlcxvbzjfqwimnt/auth/url-configuration`
   - Set **Site URL** to your deployed Railway HTTPS URL and add it to **Redirect URLs**.

## Local Development

```powershell
npm install
npm run dev
npm test
npm run typecheck
npm run build
```
