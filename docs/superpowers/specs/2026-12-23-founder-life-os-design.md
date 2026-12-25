# Founder Life OS — Design Specification

**Date:** 2026-12-23
**Status:** Ready for User Approval
**Target Project Path:** `C:\Users\User\.gemini\antigravity\scratch\founder-life-os`

---

## 1. Intent and Why

The user built an initial single-file React habit tracker prototype (`Founder Life Balance` / `3-Founder OS`) inside Gemini Canvas for themselves and two friends/co-founders, inspired by two short-form planner videos ("SoftHour" illustrated desktop life planner and "Amber's Year Planner" multi-theme journal/year planner).

Gemini Canvas blocks real day-to-day multi-user use: it requires Gemini sandbox globals for Firebase, writes account hashes and user documents under a shared `/public/data/` path, cannot be accessed cleanly on a standalone HTTPS URL across devices without Google-hosted Canvas framing, and lacks the warm, calm, tactile feel and broader life-planning modules shown in the inspiration reels.

The goal of this project is to build a standalone, production-grade web application (installable as a PWA) where three friends each sign in with their own Google or email account, run their own daily habit, skill, and life-planning workspace in their preferred visual theme, and view each other's trackers in real time in strict read-only mode—with database-enforced privacy and write protection.

---

## 2. Goals, Non-Goals, and Anti-Goals

### Goals
1. **Individual accounts with real authentication:** Each of the 3 friends logs in via **Google Sign-In** (`Continue with Google` OAuth, activated once the user pastes their Google Cloud OAuth Client ID & Secret into Supabase) or **Email + Password** (immediately usable on day 1 with Supabase **Confirm Email** disabled so no custom SMTP server is required). Magic Link and automated password-reset email UI remain hidden unless custom SMTP is configured later.
2. **Database-enforced 3-person read-only squad visibility:** Friends form a squad (max 3 members) via a 6-character Squad Code. Members can inspect each other's full dashboards live without any possibility of modifying another member's data, enforced via Postgres Row-Level Security (RLS).
3. **Granular per-person privacy for sensitive modules:** `Journal` and `Money` default to private per user; each member can independently toggle read-only squad visibility for `Journal` and/or `Money` in Settings, enforced at the Postgres RLS layer.
4. **Full preservation of Founder OS discipline mechanics:** Keep all 9 strict-threshold core habits, volume-weighted scoring (rewarding output beyond minimums), 60s Night Check-In wizard, dedicated Skills roadmap, Progress diagnostics (Week-over-Week deltas, lagging/strong brackets, 1–31 Monthly Matrix, contribution heatmaps, streaks), and local-timezone date handling.
5. **Reel-level tactile craft and switchable themes:** Provide 4 distinct switchable visual themes (`Meadow`, `Blush`, `Summit`, `Plum & Gold`) with a time-of-day living banner, tactile widgets (water glass, 360° 24h sleep moon dial, visual bookshelf, savings mason jars, Focus Tree, Breathe circle), and uncluttered navigation.
6. **Expanded life modules (Option A):** Add `Calendar` (weekly time-blocking), `Goals` (Q1–Q4 timeline + annual bucket list), `Money` (monthly spend + savings jars + no-spend days), `Sunday Reset`, `Breathe` / `Focus Tree`, and `Year-in-Review`.
7. **Multi-year durability and migration:** Multi-year Postgres storage, fast local IndexedDB cache, full JSON backup export/import (including backward-compatible import of backups exported from the Gemini v3 prototype).

### Non-Goals
- **Excluded reel modules (explicitly out of Option A):** `Vision board`, standalone `Notes` notebook, and `Expeditions` travel/packing planner are not in v1.
- **Public social network features:** No public profiles, discovery feeds, global leaderboards, comments, chat/DM, or squads larger than 3 people.
- **Native mobile store binaries:** Responsive web + installable PWA only (no React Native / App Store / Play Store packaging).
- **Automated bank/wearable integrations:** No Plaid/bank feeds, Apple Health, or Google Fit sync; all tracking is manual/tactile with fast inputs.
- **AI coaching or generated fake squadmates:** Zero AI-generated fake teammates; analytics and "#1 Focus for Tomorrow" are 100% deterministic formulas over real logged data.

### Anti-Goals (Failure Modes to Prevent)
- **UI-only read-only protection:** Disabling buttons in React while leaving database writes open to other squad members is a hard failure. Every write restriction and privacy toggle must be enforced by Postgres RLS.
- **Cluttered or slow daily logging:** Adding 6 new modules must not bury or slow down the core daily habit check-in. Opening the app must land directly on a calm, readable `Today` screen where logging any habit takes 1–2 taps.
- **UTC date-shift bugs:** Logging at 12:30 AM IST (`UTC+05:30`) must never shift habits onto the previous day. All calendar dates are stored and queried as local `YYYY-MM-DD` strings.
- **Silent data loss when switching squads or going briefly offline:** Leaving or joining a squad must preserve 100% of a user's personal records; temporary network drops must queue/cache locally and sync cleanly once reconnected.
- **Double-counting reading pages:** Updating pages in `Library` and editing `Reading Books` on `Today` must stay consistent without inflating totals.

---

## 3. Constraints

- **Hosting & Infrastructure (Verified Available):**
  - Supabase organization `dtrtjidhlmagkitjrgkr` (`ap-south-1` Mumbai region, closest to India users) for Auth, Postgres, and Realtime.
  - Railway (`@harisshglitch`) for HTTPS web hosting.
- **Google Sign-In & Email Delivery Constraint:** Per Supabase official Auth documentation, Supabase's built-in email sender only delivers to Supabase org team members (`email_address_not_authorized` for other recipients) and caps sends per hour while Confirm Email is enabled. Accordingly (user chose Option A):
  - **Email + Password** works immediately on day 1 for all 3 friends by turning **Confirm email** off in Supabase Auth (with Magic Link and automated reset-email flows hidden until custom SMTP is added).
  - **Google Sign-In** (`supabase.auth.signInWithOAuth({ provider: 'google', ... })`) is wired in the UI and auth callback route, ready to activate as soon as the user pastes a Google Cloud OAuth 2.0 Client ID & Secret into Supabase Auth (the builder will provide the exact Supabase callback URL and step-by-step instructions on deploy). If clicked before Google OAuth credentials are configured in Supabase, the UI surfaces a clear setup notice instead of a cryptic provider error.
- **Security Hygiene:** No service-role keys, secrets, or hardcoded user emails in client code. Only `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (publishable key) are exposed to the browser; all authorization rests on Supabase Auth JWTs + Postgres RLS.
- **Squad Cap:** Strictly maximum 3 members per squad, enforced atomically in Postgres (`SELECT ... FOR UPDATE` inside a `SECURITY DEFINER` RPC), not just client-side checks.
- **Environment:** Windows workstation (`node` / `npm` verified available), deployed on Linux container via Railway.

---

## 4. Approaches Considered

| Approach | Summary | Trade-offs | Decision |
|---|---|---|---|
| **1. React + Vite + TypeScript PWA + Supabase (Auth, Postgres RLS, Realtime) on Railway** | Modular SPA/PWA hosted on Railway talking directly to Supabase. Postgres RLS enforces per-user ownership, read-only squad viewing, and `Journal`/`Money` privacy toggles. Supabase Realtime pushes live squad changes; IndexedDB caches locally. | Strongest read-only & privacy guarantees with minimal custom backend code; both Supabase (`ap-south-1`) and Railway are already connected. Uses two platforms; Supabase free tier pauses after 7 days of zero activity (avoided by daily use). | **Selected** |
| **2. Next.js Full-Stack + Railway Postgres + Auth.js** | Single Next.js server and Postgres database on Railway with custom API routes checking squad permissions. | Single hosting platform, but read-only authorization and privacy toggles must be hand-checked in every API route, and Realtime requires custom WebSocket/polling infrastructure. | Rejected |
| **3. Local-First Browser App (No Cloud)** | Pure IndexedDB SPA with manual JSON export/import. | Zero cloud dependency, but cannot satisfy multi-device Google/email login or live read-only 3-friend viewing. | Rejected |

---

## 5. Architecture and Core Decisions

### 5.1 Tech Stack (Builder/Selected Choices)
- **Frontend:** React 19, Vite, TypeScript (strict mode), Tailwind CSS v4, `lucide-react` icons, `vite-plugin-pwa` for installable PWA manifest & offline asset caching.
- **State & Local Cache:** React context + typed custom hooks (`useAuth`, `useWorkspaceData`, `useSquad`, `useTheme`) backed by an IndexedDB write-through cache (`founder_life_os_cache_v4`) and debounced (600ms + `visibilitychange` flush) Supabase mutations.
- **Backend:** Supabase Auth + Supabase Postgres 17 + Supabase Realtime (`postgres_changes`).
- **Testing & Quality:** Vitest + React Testing Library for unit/integration tests (especially scoring formulas, date math, migration parser, and read-only guardrails), TypeScript `tsc --noEmit`, ESLint, production `vite build`, and live Supabase RLS policy verification tests (testing actual user A vs user B read/write/privacy enforcement).

### 5.2 Database Schema and Row-Level Security (Supabase Postgres)

Every date field uses `text` (`YYYY-MM-DD`, validated by check constraint `~ '^\d{4}-\d{2}-\d{2}$'`) so timezone conversions never shift dates. Every user-owned table has `user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE`.

#### Core Tables
1. **`profiles`** (`user_id uuid PK`, `display_name text NOT NULL`, `username text UNIQUE`, `avatar_url text`, `theme text NOT NULL DEFAULT 'meadow'` [`meadow` | `blush` | `summit` | `plum-gold`], `currency text NOT NULL DEFAULT '₹'`, `sound_muted boolean NOT NULL DEFAULT false`, `share_journal boolean NOT NULL DEFAULT false`, `share_money boolean NOT NULL DEFAULT false`, `created_at timestamptz`, `updated_at timestamptz`)
   - Auto-created via trigger `on_auth_user_created` when a user signs up via Google or Email.
   - *(Builder call)* The 9 core habit thresholds remain uniform across all squad members in v1 (matching the Gemini v3 prototype) so cross-founder scores are directly comparable without historical threshold snapshotting.
2. **`squads`** (`id uuid PK`, `code text UNIQUE NOT NULL` [6 chars from `ABCDEFGHJKLMNPQRSTUVWXYZ23456789`], `owner_id uuid NOT NULL REFERENCES auth.users(id)`, `created_at timestamptz`)
3. **`squad_members`** (`squad_id uuid NOT NULL REFERENCES squads(id) ON DELETE CASCADE`, `user_id uuid UNIQUE NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE`, `role text NOT NULL DEFAULT 'member'` [`owner` | `member`], `joined_at timestamptz`, `PK(squad_id, user_id)`)
4. **`daily_logs`** (`id uuid PK`, `user_id uuid NOT NULL`, `log_date text NOT NULL`, `water_l numeric(4,2) DEFAULT 0`, `nutrition_done boolean DEFAULT false`, `nutrition_note text DEFAULT ''`, `gym_done boolean DEFAULT false`, `gym_split text DEFAULT ''`, `gym_note text DEFAULT ''`, `sleep_hours numeric(4,2) DEFAULT 0`, `reading_pages integer DEFAULT 0`, `college_min integer DEFAULT 0`, `college_note text DEFAULT ''`, `extra_min integer DEFAULT 0`, `extra_skill_id uuid NULL REFERENCES skills(id) ON DELETE SET NULL`, `extra_note text DEFAULT ''`, `meditation_min integer DEFAULT 0`, `phone_min integer DEFAULT 0`, `phone_logged boolean DEFAULT false`, `day_rating smallint DEFAULT 0`, `mood text DEFAULT ''`, `day_note text DEFAULT ''`, `tasks jsonb DEFAULT '[]'`, `custom_habit_values jsonb DEFAULT '{}'`, `updated_at timestamptz`, `UNIQUE(user_id, log_date)`)
   - **Privacy boundary:** `daily_logs.mood` and `daily_logs.day_note` (1-line Today reflection, shared with squad just like Gemini v3) are strictly independent from `journal_entries` (private unless `share_journal = true`). Writing to `Journal` never auto-copies into `daily_logs`. `No-Spend Days` are stored in their own `share_money`-gated table (`money_no_spend_days`), never on `daily_logs`.
5. **`custom_habits`** (`id uuid PK`, `user_id uuid NOT NULL`, `name text NOT NULL`, `habit_type text NOT NULL` [`check` | `counter`], `unit text DEFAULT ''`, `target integer NOT NULL DEFAULT 1`, `sort_order integer DEFAULT 0`, `archived boolean DEFAULT false`, `created_at timestamptz`)
6. **`weekly_tasks`** (`id uuid PK`, `user_id uuid NOT NULL`, `week_key text NOT NULL` [ISO `YYYY-Www`], `text text NOT NULL`, `done boolean DEFAULT false`, `sort_order integer DEFAULT 0`, `created_at timestamptz`)
7. **`skills`** (`id uuid PK`, `user_id uuid NOT NULL`, `name text NOT NULL`, `category text NOT NULL`, `target_date text`, `notes text DEFAULT ''`, `completed boolean DEFAULT false`, `completed_at text`, `created_at timestamptz`, `updated_at timestamptz`)
8. **`books`** (`id uuid PK`, `user_id uuid NOT NULL`, `title text NOT NULL`, `author text DEFAULT ''`, `total_pages integer NOT NULL CHECK (total_pages > 0)`, `current_pages integer NOT NULL DEFAULT 0 CHECK (current_pages >= 0)`, `status text NOT NULL DEFAULT 'reading'` [`want` | `reading` | `finished`], `spine_idx smallint DEFAULT 0`, `rating smallint DEFAULT 0`, `takeaway text DEFAULT ''`, `finished_at text`, `created_at timestamptz`, `updated_at timestamptz`)
9. **`calendar_blocks`** (`id uuid PK`, `user_id uuid NOT NULL`, `block_date text NOT NULL`, `start_min integer NOT NULL CHECK (start_min >= 0 AND start_min < 1440)`, `end_min integer NOT NULL CHECK (end_min > start_min AND end_min <= 1440)`, `title text NOT NULL`, `category text NOT NULL` [`college` | `extra` | `gym` | `deep_work` | `personal` | `rest`], `done boolean DEFAULT false`, `notes text DEFAULT ''`, `created_at timestamptz`)
10. **`goals`** (`id uuid PK`, `user_id uuid NOT NULL`, `year integer NOT NULL`, `quarter smallint CHECK (quarter BETWEEN 1 AND 4)`, `title text NOT NULL`, `category text DEFAULT 'Personal'`, `status text NOT NULL DEFAULT 'active'` [`active` | `completed` | `paused`], `progress_pct smallint NOT NULL DEFAULT 0 CHECK (progress_pct BETWEEN 0 AND 100)`, `next_steps jsonb DEFAULT '[]'` [array of `{id, text, done}`], `notes text DEFAULT ''`, `created_at timestamptz`, `updated_at timestamptz`)
11. **`bucket_list_items`** (`id uuid PK`, `user_id uuid NOT NULL`, `year integer NOT NULL`, `position smallint NOT NULL`, `title text NOT NULL`, `completed boolean DEFAULT false`, `completed_at text`, `memory_note text DEFAULT ''`, `created_at timestamptz`, `UNIQUE(user_id, year, position)`)
12. **`sunday_resets`** (`id uuid PK`, `user_id uuid NOT NULL`, `week_key text NOT NULL`, `wins text DEFAULT ''`, `slipped text DEFAULT ''`, `adjustments text DEFAULT ''`, `top_priorities jsonb DEFAULT '[]'`, `completed_at timestamptz`, `updated_at timestamptz`, `UNIQUE(user_id, week_key)`)
13. **`journal_entries`** *(Privacy-gated)* (`id uuid PK`, `user_id uuid NOT NULL`, `entry_date text NOT NULL`, `mood text DEFAULT ''`, `needle text DEFAULT ''`, `lesson text DEFAULT ''`, `priority text DEFAULT ''`, `three_good_things jsonb DEFAULT '[]'`, `free_text text DEFAULT ''`, `updated_at timestamptz`, `UNIQUE(user_id, entry_date)`)
14. **`money_entries`** *(Privacy-gated)* (`id uuid PK`, `user_id uuid NOT NULL`, `entry_date text NOT NULL`, `entry_type text NOT NULL` [`expense` | `income`], `amount numeric(12,2) NOT NULL CHECK (amount >= 0)`, `category text NOT NULL`, `note text DEFAULT ''`, `created_at timestamptz`)
15. **`savings_jars`** *(Privacy-gated)* (`id uuid PK`, `user_id uuid NOT NULL`, `name text NOT NULL`, `target_amount numeric(12,2) NOT NULL CHECK (target_amount > 0)`, `current_amount numeric(12,2) NOT NULL DEFAULT 0 CHECK (current_amount >= 0)`, `color text DEFAULT '#7CC49E'`, `created_at timestamptz`, `updated_at timestamptz`)
16. **`money_no_spend_days`** *(Privacy-gated)* (`user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE`, `log_date text NOT NULL`, `created_at timestamptz`, `PRIMARY KEY(user_id, log_date)`)

#### RLS Helper Functions (`SECURITY DEFINER`, `SET search_path = public`, `STABLE`)
- `is_same_squad(target_uid uuid) -> boolean`: Returns `true` iff `auth.uid()` and `target_uid` exist in `squad_members` with the same `squad_id`.
- `user_shares_journal(target_uid uuid) -> boolean`: Returns `COALESCE((SELECT share_journal FROM profiles WHERE user_id = target_uid), false)`.
- `user_shares_money(target_uid uuid) -> boolean`: Returns `COALESCE((SELECT share_money FROM profiles WHERE user_id = target_uid), false)`.

#### RLS Policy Matrix
- **All write operations (`INSERT`, `UPDATE`, `DELETE`) on every user-owned table (tables 1, 4–16):** `auth.uid() = user_id` strictly. No squad member can ever modify another member's data.
- **`SELECT` on `profiles`:** `auth.uid() = user_id OR is_same_squad(user_id)`.
- **`SELECT` on standard shared tables (4–12):** `auth.uid() = user_id OR is_same_squad(user_id)`.
- **`SELECT` on `journal_entries` (13):** `auth.uid() = user_id OR (is_same_squad(user_id) AND user_shares_journal(user_id))`.
- **`SELECT` on `money_entries`, `savings_jars`, & `money_no_spend_days` (14–16):** `auth.uid() = user_id OR (is_same_squad(user_id) AND user_shares_money(user_id))`.
- **`squads` & `squad_members`:** Direct `INSERT`/`UPDATE`/`DELETE` disabled for clients; all mutations go through three transactional `SECURITY DEFINER` RPCs:
  - `create_squad()`: Leaves any existing empty squad or errors if already in a squad with others unless `leave_squad()` called first, generates unique 6-char code, inserts `squads` + `squad_members(owner)`.
  - `join_squad(p_code text)`: Locks target `squads` row `FOR UPDATE`, validates member count `< 3` (excluding caller), moves caller cleanly into target squad without touching any personal tracker tables, returns squad info.
  - `leave_squad()`: Removes caller from `squad_members`, transfers ownership to earliest remaining member if needed, deletes `squads` row if 0 members remain. Preserves 100% of personal data.
  - `SELECT` on `squads` and `squad_members`: restricted to members of the caller's own `squad_id` (strangers cannot list squad codes).

---

## 6. Modules, Scoring Rules, and User Experience

### 6.1 Visual Worlds (4 Switchable Per-User Themes)
Stored on `profiles.theme` so each friend experiences the app in their own chosen theme—even while viewing a co-founder's data:
1. **`Meadow` (Default — Reel 1 & 2 daylight garden):** Warm cream background, botanical sage & sky accents, illustrated time-of-day SVG sky + rolling meadow where 9 distinct wildflowers bloom as today's core habits hit their threshold.
2. **`Blush` (Reel 2 paper bullet journal):** Warm rose-cream paper surface with subtle perforated/notebook styling, editorial serif italic headings, burgundy ink accents, wax-seal stamp animations on bucket-list & goal completions.
3. **`Summit` (Reel 2 dark alpine night):** Deep slate-indigo night sky, starlight & mountain silhouettes, glowing amber "trail beacons" that light up as habits complete.
4. **`Plum & Gold` (User's Gemini Founder OS aesthetic):** Deep plum-espresso gradient (`#1a1118` / `#2c1d28`), champagne gold (`#E6D3B3`), frosted glass cards with subtle specular hover glow.

### 6.2 Navigation Structure (Calm, Low-Clutter)
Desktop left sidebar (collapsible sections) + mobile bottom bar (`Today`, `Calendar`, `Progress`, `Skills`, `More` drawer):
- **Primary Daily:** `Today`, `Calendar`, `Skills`, `Goals`
- **Review & Reflection:** `Progress`, `Sunday Reset`, `Year-in-Review`
- **Life & Reference:** `Library`, `Money`, `Journal`
- **Bottom Squad Block:** `Squad (N/3)` showing 3 member slots (live Today Core % badge per member; click any friend to toggle Read-Only viewing; empty slots open Invite/Join modal) + `Settings & Backup` + `Log Out`.

### 6.3 Core Discipline & Scoring Engine (Exact Parity with Gemini App)
- **Default Strict Thresholds:**
  - `Water`: `>= 3.0 L` (animated liquid glass with dashed 3L waterline, `±0.5L` + numeric input)
  - `Nutrition`: `Done / Not Done` + collapsible note
  - `Gym`: `Done / Not Done` + collapsible split pills (`Push`, `Pull`, `Legs`, `Upper`, `Lower`, `Cardio`, `Full Body`) + note
  - `Sleep`: `>= 6.0 h` (interactive 360° draggable 24-hour moon dial + `±0.5h` + numeric input)
  - `Reading`: `>= 10 pages` (bidirectionally synced delta with `Library` book page increments; direct edits on `Today` adjust `reading_pages` independently without corrupting book progress)
  - `College Study`: `>= 60 min` (h/m + `±15m` + `Beyond Min` badge + collapsible note)
  - `Extra Learning`: `>= 180 min` (h/m + `±15m` + `Beyond Min` badge + optional link to an active `Skill` + collapsible note)
  - `Meditation`: `>= 10 min` (`±1m` / `±5m` + optional auto-log from the `Breathe` widget)
  - `Phone Usage`: `logged AND <= 60 min` (inverse limit; warning highlight + subtle warn chime when `> 60 min`; quick `"Confirm Under 1h (0m)"` action)
- **Volume-Weighted Scoring Formula (Exact Gemini v3 Parity):**
  - Canonical habit order (`CORE_HABITS_META`): `water`, `nutrition`, `gym`, `sleep`, `reading`, `college`, `extra`, `meditation`, `phone`.
  - Threshold numeric habits (`Water`, `Sleep`, `Reading`, `College`, `Extra`, `Meditation`):
    - `actual <= 0` → `0`
    - `0 < actual < min` → `min(0.85, (actual / min) * 0.85)`
    - `actual >= min` → `min(2.0, 1.0 + 0.45 * log2(actual / min))`
  - Binary habits (`Nutrition`, `Gym`): `1.0` if done, `0` otherwise.
  - `Phone Usage`: `0` if not logged; `1.15` if `<= 30m`; `1.0` if `31–60m`; `max(0, 1.0 - (min - 60) / 60)` if `> 60m`.
  - Daily Core `%` = `round((metCount / 9) * 100)`; `volumeScore` = rounded sum to 2 decimals.
  - **Custom Habits boundary:** Custom habits (created/toggled/stepped/deleted inside the `Today's Tasks` card, matching Gemini v3) are strictly excluded from the 9-habit `Daily Core %`, `volumeScore`, Monthly Matrix, Night Check-In, and Squad scoring comparisons, while remaining visible read-only on a squadmate's `Today` tab.
- **Exact Analytics Formulas (Gemini v3 Parity):**
  - **Delta calculation (`calcDeltaPct(current, previous)`):** `0%` (`flat`) when both `<= 0`; `+100%` (`up`) when `previous <= 0 && current > 0`; otherwise `round(((current - previous) / previous) * 100)`.
  - **Day-over-Day Delta:** `calcDeltaPct(selectedDate.volumeScore, yesterday.volumeScore)`.
  - **Week-over-Week (WoW) Window:** Rolling 7 days ending on `selectedDate` (`[selectedDate - 6d .. selectedDate]`) compared against the immediately preceding 7 days (`[selectedDate - 13d .. selectedDate - 7d]`).
  - **4 Summary Rings (`Progress -> Status & Improvement`):**
    1. `Today Core`: `todayEval.corePct` (`metCount/9 met`).
    2. `7D Volume vs Last Wk`: headline `wowDelta.pct` (`thisVol vs prevVol pts`), ring fill = rolling 7D `avgCorePct`.
    3. `Selected Month`: `monthStats.monthAvg` (average of `corePct` across all days in selected `matrixMonth`/`matrixYear`).
    4. `Skills Mastery`: `round((masteredSkills / totalSkills) * 100)` (or `0%` if no skills).
  - **Lagging / Building / Strong Brackets:** Over the rolling 7D window, each habit's hit rate `pct = round((hits / 7) * 100)`: `Needs Attention` (`pct < 60`, sorted ascending by `pct`, tie-broken by canonical `CORE_HABITS_META` order), `Building` (`60 <= pct < 80`, canonical order), `Strong` (`pct >= 80`, canonical order).
  - **`#1 Focus for Tomorrow`:** Deterministic pick `needsAttention[0] ?? building[0] ?? null`. When `null`, show a calm "All 9 core habits strong (≥80%)" banner.
  - **Streaks:**
    - *Per-habit Current Streak:* consecutive days walking backwards from `selectedDate` (up to 365d) where `isCoreHabitMet(log, habitId)` is `true`.
    - *Per-habit Best Streak:* longest contiguous run in the 365d window (or selected calendar year in `Year-in-Review`).
    - *(Builder call)* *Overall Metrics in Year-in-Review:* Track both `Active Days Logged` (days with `volumeScore > 0`) and `Strong Day Streak` (consecutive days with `>= 7/9` core habits met).
- **60s Night Check-In:** 10-step keyboard-navigable modal (`←`, `→`, `Enter`, `Esc`) stepping through all 9 habits + Day Rating (1–5 stars + mood faces) + closing summary ring.

### 6.4 Module Specifications (Option A Additions & Upgrades)
- **Today Sidebar Widgets (alongside Skills Quick Column):**
  - `Focus Tree`: Botanical tree illustration evolving through 5 visual stages driven by 7-day average consistency (caption: `"Consistency, not intensity"`).
  - `Breathe`: Interactive animated breathing ring (`4-4-4-4 Box` or `4-7-8 Calm`, 1–10 min selector) with `"Log to Meditation"` button upon completion.
- **`Calendar`:** 7-day weekly time-blocking view (Mon–Sun) with color-coded category blocks, quick add/edit/complete/delete, current-time indicator, and per-day habit completion pill at each column header.
- **`Goals`:**
  - Top view: Quarter-by-quarter (`Q1`–`Q4`) goal cards with progress bar/slider and clickable `Next small steps` checklist.
  - Annual Bucket List section (`<YY> Things for <YYYY>`, e.g., `27 Things for 2027`—user-editable count/entries) with visual stamp grid and stamp completion dialog.
- **`Progress`:** Retains all 3 sub-tabs (`Status & Improvement` with 4 rings, WoW table, `#1 Focus for Tomorrow`, Lagging/Building/Strong brackets, Weekly Tasks; `Monthly Matrix` with clickable 1–31 table, SVG curve, 5 weekly donuts; `Habit Boxes & Graphs` with 16w/Month/Year heatmaps, streak drawer, and monthly SVG line/bar charts for Sleep, Water, Study, Reading, Meditation, Phone, Rating).
- **`Library`:** Illustrated wooden bookshelf showing spines grouped by `Currently Reading`, `Finished`, and `Want to Read`; quick page delta buttons (`+1`, `+5`, `+10`, jump to page) automatically add the positive/negative delta to today's `reading_pages` so daily reading stays in sync.
- **`Money`:** Month selector, expense/income quick entry, category spending breakdown chart, illustrated filling `Savings Jars` with deposit/withdraw controls, and monthly `No-Spend Days` calendar grid + streak (stored in `money_no_spend_days`, strictly gated by `share_money`). Shows a clear privacy badge (`Private` vs `Shared Read-Only with Squad`).
- **`Journal`:** Date picker, mood check-in, structured founder prompts (`What moved the needle?`, `Key lesson`, `Tomorrow's #1 priority`, `Three good things`) + free-form notes + searchable recent entries list. Shows a clear privacy badge (`Private` vs `Shared Read-Only with Squad`).
- **`Sunday Reset`:** ISO-week ritual pulling real stats from the current week, reflection inputs (`Wins`, `What slipped`, `Adjustments`), and `Next Week's Top Priorities` which write directly into next week's `weekly_tasks`.
- **`Year-in-Review`:** Selectable year summary playable as interactive slides or overview cards aggregating all logged habits, streaks, books finished, study/extra hours, mastered skills, bucket list stamps, and monthly consistency curve.
- **`Squad`:** Live 3-founder comparison table/cards (Today Core %, 7D Volume & WoW %, Skills Mastered, top streaks), 1-click Read-Only Dashboard switcher, 6-char Squad Code copy, WhatsApp invite message using the actual deployed origin URL, Join/Leave squad actions.
- **`Settings & Backup`:** Profile editor, 4-theme visual selector, `Share Journal` / `Share Money` RLS privacy toggles, sound chime mute toggle, currency picker, `Download JSON Backup`, and `Import Backup` (supports both v4 JSON and legacy Gemini v3 JSON format).
  - **Legacy Gemini v3 Backup Schema Contract (verified from user's Gemini source):**
    ```json
    {
      "version": 3,
      "exportedAt": "ISO-8601",
      "userData": {
        "accountId": "string",
        "displayName": "string",
        "username": "string",
        "squadCode": "string",
        "updatedAt": 0,
        "logsByDate": {
          "YYYY-MM-DD": {
            "waterL": 0, "nutritionDone": false, "nutritionNote": "",
            "gymDone": false, "gymSplit": "", "gymNote": "",
            "sleepHours": 0, "readingPages": 0,
            "collegeMin": 0, "collegeNote": "",
            "extraMin": 0, "extraSkillId": "", "extraNote": "",
            "meditationMin": 0, "phoneMin": 0, "phoneLogged": false,
            "dayRating": 0, "dayNote": "",
            "tasks": [{ "id": "string", "text": "string", "done": false }],
            "customHabitValues": { "habitId": 0 }
          }
        },
        "weeklyTasks": { "YYYY-Www": [{ "id": "string", "text": "string", "done": false }] },
        "skills": [{ "id": "string", "name": "string", "category": "string", "targetDate": "", "notes": "", "completed": false, "completedAt": null, "createdAt": 0 }],
        "books": [{ "id": "string", "title": "string", "author": "", "totalPages": 100, "currentPage": 0, "spineIdx": 0 }],
        "customHabits": [{ "id": "string", "name": "string", "type": "check|counter", "unit": "", "target": 1 }]
      },
      "journalMap": {
        "YYYY-MM-DD": { "text": "", "needle": "", "lesson": "", "priority": "", "updatedAt": 0 }
      }
    }
    ```
  - *(Builder call)* **Import Conflict Semantics (v3 & v4):** Non-destructive merge/upsert matching Gemini v3's `handleImportBackup`—imported records upsert by natural key (`log_date`, `entry_date`, `week_key`) overwriting conflicting dates while preserving non-overlapping existing rows; legacy `skills` IDs (`sk_...`) are deterministically remapped to new UUIDs before importing `daily_logs.extra_skill_id`; UI shows an import summary count and requires explicit confirmation before applying.

### 6.5 Read-Only Mode Specification
When `viewingUserId !== currentUser.id`:
- A persistent banner appears at the top: `Viewing <Name>'s Dashboard (Read-Only)` + `Back to Mine` button.
- Every edit control (habit steppers, toggles, task add/delete, matrix checkboxes, library page buttons, calendar add/edit, goal edits, skills add/check, check-in button) is hidden or disabled at the UI layer, AND rejected by Postgres RLS at the API layer.
- `Journal` and `Money` display a calm privacy card (`<Name> keeps Journal private`) unless that user enabled sharing (in which case Postgres returns their entries read-only).
- `Settings & Backup` switches back to the signed-in user's own settings (never exposes another user's private backup or settings controls).

---

## 7. What Is Left to the Builder

The builder may make sensible engineering decisions on the following without re-asking:
- Exact folder/file structure under `src/` (modularized by domain: `lib/`, `hooks/`, `components/`, `features/`, `themes/`).
- Exact SVG artwork paths for the 4 theme banners (`Meadow` hills/flowers, `Blush` paper/stamps, `Summit` mountains/beacons, `Plum & Gold` ambient glow), wooden bookshelf, Focus Tree stages, and Savings Jars.
- Exact typography pairings per theme (e.g., `Playfair Display` + `Plus Jakarta Sans` + `JetBrains Mono` for tabular numbers).
- Exact chart rendering (lightweight bespoke SVG components vs. minimal charting library) provided graphs are crisp, responsive, and theme-aware.
- Exact IndexedDB wrapper implementation and Realtime subscription batching/reconnection backoff.
- Exact Railway deployment configuration (e.g., Vite production build served by a minimal static server or `serve`/nginx container with SPA fallback routing to `index.html`).

---

## 8. Verification Plan

Before claiming completion, the builder must verify:
1. **Unit & Integration Tests (Vitest):** Volume-weighted scoring math, strict min/max thresholds (including Phone inverse rule), local-timezone date helpers, ISO week calculations, Gemini v3 JSON backup importer, and read-only UI guardrails.
2. **Database & RLS Verification:** Apply Supabase migrations, inspect Supabase security advisors (`get_advisors`), and run automated SQL/client verification proving:
   - User A can read/write own rows across all 16 tables.
   - User B in the same squad can `SELECT` User A's shared tables, gets `0` rows on `journal_entries`, `money_entries`, `savings_jars`, and `money_no_spend_days` while privacy toggles are `false`, receives rows read-only when User A sets toggles to `true`, and gets **denied** on every `INSERT`/`UPDATE`/`DELETE` against User A's rows.
   - User C outside the squad gets `0` rows on all of User A's tables.
   - `join_squad` atomically blocks a 4th user from joining a 3-member squad.
3. **Build & Live Browser Verification:** Zero TypeScript errors (`tsc --noEmit`), clean production build (`npm run build`), live deployment to Railway, and real browser verification across all 4 themes, responsive desktop/mobile layouts, and live auth + sync flows.
