# Founder Life OS Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build and deploy **Founder Life OS**, a standalone multi-theme React/TypeScript PWA with Supabase Auth (Google Sign-In + Email/Password), Postgres Row-Level Security (RLS), Realtime 3-founder read-only squad visibility, full Gemini v3 habit/analytics parity, and Option A life-planning modules hosted on Railway.

**Architecture:** Modular React 19 + Vite + TypeScript SPA/PWA communicating directly with Supabase Postgres 17 via `@supabase/supabase-js` publishable key. Every write restriction (`auth.uid() = user_id`), 3-member squad cap (`join_squad` RPC with `FOR UPDATE` row lock), and per-user `Journal`/`Money` privacy toggle is enforced inside Postgres RLS using `private`-schema `SECURITY DEFINER` helpers, while IndexedDB caches user state locally and Supabase Realtime pushes live squad updates.

**Tech Stack:** React 19, Vite, TypeScript (strict), Tailwind CSS v4, `lucide-react`, `vite-plugin-pwa`, `@supabase/supabase-js`, Vitest, React Testing Library, Supabase (Auth, Postgres 17, Realtime), Railway.

**Spec:** `docs/superpowers/specs/2026-12-23-founder-life-os-design.md`

## Global Constraints

- Strict TypeScript (`"strict": true`), zero `any` leaks on domain models, zero `service_role` or secret keys in browser code (publishable `VITE_SUPABASE_ANON_KEY` only).
- All calendar dates stored and queried as local `YYYY-MM-DD` strings (validated by Postgres `CHECK (col ~ '^\d{4}-\d{2}-\d{2}$')`); never use `toISOString().slice(0, 10)` for local dates.
- Uniform 9 core habit thresholds across squad: `waterL >= 3.0`, `nutritionDone === true`, `gymDone === true`, `sleepHours >= 6.0`, `readingPages >= 10`, `collegeMin >= 60`, `extraMin >= 180`, `meditationMin >= 10`, `phoneLogged && phoneMin <= 60`.
- Exact Gemini v3 volume-weighted scoring, rolling 7D vs prior 7D WoW math, Lagging (`<60%`) / Building (`60–79%`) / Strong (`>=80%`) brackets, and `#1 Focus for Tomorrow` canonical tie-breaking.
- All 16 Postgres tables have RLS enabled, `TO authenticated`, `(select auth.uid()) = user_id` on writes (with both `USING` and `WITH CHECK` on `UPDATE`), and internal `SECURITY DEFINER` RLS helper functions isolated in a non-exposed `private` schema.
- `Journal` (`journal_entries`) and `Money` (`money_entries`, `savings_jars`, `money_no_spend_days`) default to strictly private (`share_journal = false`, `share_money = false`) and never leak via `daily_logs`.
- Auth supports Email + Password on day 1 (Confirm Email disabled in Supabase Auth; Magic Link / reset emails hidden) plus wired Google Sign-In (`signInWithOAuth({ provider: 'google' })`) with graceful configuration message if clicked before Google Cloud OAuth credentials are pasted.
- 4 switchable per-user themes (`meadow`, `blush`, `summit`, `plum-gold`) via CSS custom properties (`data-theme`), WCAG AA contrast, calm uncluttered `Today` landing view, responsive desktop + mobile.
- Windows PowerShell 5.1 shell conventions for local commands (`;` + `$LASTEXITCODE`, never `&&` / `||`).

## Review Focus

1. **Midnight / IST (`UTC+05:30`) date rollover:** Logging habits at `00:15` local time must produce today's local `YYYY-MM-DD`, never yesterday's UTC date (pinned in Task 2 `src/lib/__tests__/dates.test.ts`).
2. **Book page clamping vs. daily reading delta:** Applying `+10` to a book at `196/200` must clamp the book at `200` and add only `+4` (not `+10`) to `daily_logs.reading_pages`; negative deltas clamp cleanly at `0` (pinned in Task 7 `src/features/library/__tests__/libraryDelta.test.ts`).
3. **Database-level RLS isolation for `Money`, `Journal`, and cross-user writes:** A squadmate querying `journal_entries`, `money_entries`, `savings_jars`, or `money_no_spend_days` when `share_journal`/`share_money` is `false` must receive 0 rows, and any `INSERT`/`UPDATE`/`DELETE` on another user's `daily_logs` must fail at Postgres (pinned in Task 3 `supabase/verify_rls.mjs`).
4. **3-member squad cap and data preservation on leave/switch:** A 4th user calling `join_squad` on a full 3-member squad must receive a clean error; leaving or switching squads must leave all personal logs, skills, books, and journal entries intact (pinned in Task 3 `supabase/verify_rls.mjs`).
5. **Corrupt or partial Gemini v3 JSON backup imports:** Importing v3 JSON with missing optional keys, dangling `extraSkillId` references, or invalid syntax must either sanitize/remap (`extra_skill_id -> null`) or reject with a clean validation error without mutating existing state (pinned in Task 2 `src/lib/__tests__/backup.test.ts`).

---

## File Structure Overview

- `package.json`, `vite.config.ts`, `tsconfig.json`, `eslint.config.js`, `index.html`, `railway.json`, `server.mjs`
- `supabase/migrations/20261225000001_initial_schema.sql`, `supabase/verify_rls.mjs`
- `src/types/domain.ts` — All canonical domain interfaces (`Profile`, `DailyLog`, `Skill`, `Book`, `CalendarBlock`, `Goal`, `BucketListItem`, `SundayReset`, `JournalEntry`, `MoneyEntry`, `SavingsJar`, `SquadMemberSummary`, `BackupV4`, `BackupV3`)
- `src/lib/` — Pure logic & infrastructure (`constants.ts`, `dates.ts`, `scoring.ts`, `backup.ts`, `audio.ts`, `supabase.ts`, `idbCache.ts`)
- `src/context/` — `AuthContext.tsx`, `WorkspaceContext.tsx`
- `src/styles/themes.css`, `src/index.css`
- `src/components/` — `AppShell.tsx`, `AuthGate.tsx`, `LivingHeroBanner.tsx`, `SurfaceCard.tsx`, `ProgressRing.tsx`, `ConfirmDialog.tsx`, `Toast.tsx`, `PrivacyLockedCard.tsx`
- `src/features/today/` — `TodayView.tsx`, `WaterGlassCard.tsx`, `SleepDial24.tsx`, `FocusTreeCard.tsx`, `BreatheWidget.tsx`, `NightCheckInModal.tsx`
- `src/features/skills/SkillsView.tsx`
- `src/features/progress/` — `ProgressView.tsx`, `StatusSubTab.tsx`, `MonthlyMatrixSubTab.tsx`, `HabitBoxesSubTab.tsx`
- `src/features/library/` — `LibraryView.tsx`, `libraryDelta.ts`
- `src/features/calendar/CalendarView.tsx`
- `src/features/goals/GoalsView.tsx`
- `src/features/reset/SundayResetView.tsx`
- `src/features/money/MoneyView.tsx`
- `src/features/journal/JournalView.tsx`
- `src/features/review/YearInReviewView.tsx`
- `src/features/squad/SquadView.tsx`
- `src/features/settings/SettingsView.tsx`

---

### Task 1: Project Scaffolding, Strict TypeScript, Tailwind v4, PWA & Domain Contracts

**Files:**
- Create: `package.json`, `vite.config.ts`, `tsconfig.json`, `tsconfig.app.json`, `index.html`, `.gitignore`, `.env.example`, `src/main.tsx`, `src/App.tsx`, `src/index.css`, `src/types/domain.ts`, `src/lib/constants.ts`, `src/test/setup.ts`
- Test: `src/lib/__tests__/constants.test.ts`

**Interfaces:**
- Produces:
  - `ThemeId = 'meadow' | 'blush' | 'summit' | 'plum-gold'`
  - `CoreHabitId = 'water' | 'nutrition' | 'gym' | 'sleep' | 'reading' | 'college' | 'extra' | 'meditation' | 'phone'`
  - `THRESHOLDS`, `CORE_HABITS_META`, `GYM_SPLITS`, `SKILL_CATEGORIES`, `BOOK_SPINES`, `CALENDAR_CATEGORIES`, `MONEY_CATEGORIES`, `MONTH_NAMES`
  - All interfaces in `src/types/domain.ts`: `Profile`, `Squad`, `SquadMember`, `DailyLog`, `TaskItem`, `CustomHabit`, `WeeklyTask`, `Skill`, `Book`, `CalendarBlock`, `Goal`, `GoalStep`, `BucketListItem`, `SundayReset`, `JournalEntry`, `MoneyEntry`, `SavingsJar`, `WorkspaceSnapshot`, `BackupV4`, `BackupV3`
  - `createBlankDayLog(dateStr: string): DailyLog`

- [ ] **Step 1: Initialize git repo and scaffold Vite + React 19 + TypeScript + Tailwind v4 + Vitest + PWA**
  Initialize git inside `C:\Users\User\.gemini\antigravity\scratch\founder-life-os` (preserving `docs/`), create `package.json` with pinned dependencies (`react`, `react-dom`, `lucide-react`, `@supabase/supabase-js`, `tailwindcss`, `@tailwindcss/vite`, `vite`, `@vitejs/plugin-react`, `vite-plugin-pwa`, `typescript`, `vitest`, `jsdom`, `@testing-library/react`, `@testing-library/jest-dom`, `@testing-library/user-event`), create `.gitignore` (ignoring `node_modules`, `dist`, `.env`, `.env.local`, `.superpowers`), `.env.example`, `tsconfig.json`, `vite.config.ts` (including Vitest `jsdom` config and PWA manifest for `Founder Life OS`), `index.html` (Google Fonts: `Playfair Display`, `Plus Jakarta Sans`, `JetBrains Mono`), and install dependencies via `npm install`.

- [ ] **Step 2: Write the failing test in `src/lib/__tests__/constants.test.ts`**
```ts
import { describe, it, expect } from 'vitest';
import { CORE_HABITS_META, THRESHOLDS, createBlankDayLog } from '../constants';

describe('domain constants', () => {
  it('defines all 9 core habits in canonical Gemini v3 order', () => {
    expect(CORE_HABITS_META.map((h) => h.id)).toEqual([
      'water', 'nutrition', 'gym', 'sleep', 'reading',
      'college', 'extra', 'meditation', 'phone',
    ]);
  });

  it('pins exact strict thresholds from spec', () => {
    expect(THRESHOLDS).toEqual({
      waterL: 3.0,
      sleepHours: 6.0,
      readingPages: 10,
      collegeMin: 60,
      extraMin: 180,
      meditationMin: 10,
      phoneMaxMin: 60,
    });
  });

  it('creates a zeroed blank day log for a local date', () => {
    const log = createBlankDayLog('2026-12-25');
    expect(log.logDate).toBe('2026-12-25');
    expect(log.waterL).toBe(0);
    expect(log.phoneLogged).toBe(false);
    expect(log.tasks).toEqual([]);
  });
});
```

- [ ] **Step 3: Run test to verify it fails**
  Run: `npx vitest run src/lib/__tests__/constants.test.ts`
  Expected: FAIL (`Cannot find module '../constants'`).

- [ ] **Step 4: Implement `src/types/domain.ts`, `src/lib/constants.ts`, `src/test/setup.ts`, minimal `src/main.tsx`, `src/App.tsx`, `src/index.css`**
  Define all canonical TypeScript interfaces matching the 16 Postgres tables (camelCase in app state with clear DB mappers later) and export `THRESHOLDS`, `CORE_HABITS_META`, `GYM_SPLITS`, `SKILL_CATEGORIES`, `BOOK_SPINES`, `CALENDAR_CATEGORIES`, `MONEY_CATEGORIES`, `MONTH_NAMES`, `THEMES_META`, and `createBlankDayLog(logDate: string): DailyLog`.

- [ ] **Step 5: Run test and typecheck to verify pass**
  Run: `npx vitest run src/lib/__tests__/constants.test.ts; npx tsc --noEmit`
  Expected: PASS (3/3 tests, 0 TypeScript errors).

- [ ] **Step 6: Commit**
  `git add -A; git commit -m "chore: scaffold Vite React TS PWA project and domain contracts"`

---

### Task 2: Local-Timezone Dates, Volume-Weighted Scoring, Analytics Engine & v3/v4 Backup Importer

**Files:**
- Create: `src/lib/dates.ts`, `src/lib/scoring.ts`, `src/lib/backup.ts`, `src/lib/audio.ts`
- Test: `src/lib/__tests__/dates.test.ts`, `src/lib/__tests__/scoring.test.ts`, `src/lib/__tests__/backup.test.ts`

**Interfaces:**
- Consumes: `DailyLog`, `CoreHabitId`, `Skill`, `Book`, `WeeklyTask`, `CustomHabit`, `JournalEntry`, `WorkspaceSnapshot`, `BackupV3`, `BackupV4`, `THRESHOLDS`, `CORE_HABITS_META`, `createBlankDayLog` from Task 1.
- Produces:
  - `src/lib/dates.ts`: `toDateStr(d: Date): string`, `parseDateStr(str: string): Date`, `shiftDateStr(str: string, deltaDays: number): string`, `formatHumanDate(str: string): string`, `getISOWeekKey(dateStr: string): string`, `getNextISOWeekKey(weekKey: string): string`, `getMonthDates(year: number, month0: number): string[]`, `getLastNDates(anchorStr: string, n: number, offsetDays?: number): string[]`, `getWeekDatesMonSun(anchorStr: string): string[]`, `getTimeOfDayBucket(d?: Date): 'morning' | 'afternoon' | 'evening' | 'night'`
  - `src/lib/scoring.ts`: `isCoreHabitMet(log: DailyLog, habitId: CoreHabitId): boolean`, `scoreThresholdVolume(actual: number, min: number): number`, `getHabitVolumeScore(log: DailyLog, habitId: CoreHabitId): number`, `evaluateDay(log: DailyLog): DayEvaluation`, `calcDeltaPct(current: number, previous: number): DeltaResult`, `formatMinsToHm(mins: number): string`, `computeWeeklyAnalytics(logsByDate: Record<string, DailyLog>, selectedDate: string): WeeklyAnalytics`, `computeMonthStats(logsByDate: Record<string, DailyLog>, year: number, month0: number): MonthStats`, `computeHabitStreaks(logsByDate: Record<string, DailyLog>, habitId: CoreHabitId, anchorDate: string, windowDays?: number): { currentStreak: number; bestStreak: number }`, `computeYearInReview(snapshot: WorkspaceSnapshot, year: number, includeMoney: boolean): YearInReviewStats`
  - `src/lib/backup.ts`: `exportV4Backup(snapshot: WorkspaceSnapshot): BackupV4`, `parseBackupJson(rawText: string): ParsedBackupResult` (validates v3 or v4, remaps legacy `sk_*` IDs to deterministic UUIDs, nulls unmatched `extraSkillId`, returns typed normalized payload + summary counts or structured error).
  - `src/lib/audio.ts`: `playChime(type: 'tick' | 'celebrate' | 'warn', muted: boolean): void`, `copyTextReliably(text: string): Promise<boolean>`

- [ ] **Step 1: Write failing tests (`dates.test.ts`, `scoring.test.ts`, `backup.test.ts`)**
  - `dates.test.ts`: Test Review Focus #1 — local `new Date(2026, 11, 25, 0, 15, 0)` formats as `'2026-12-25'` regardless of UTC offset; test `shiftDateStr` across month/leap-year boundaries (`2028-02-28` + 1 -> `2028-02-29`); test `getISOWeekKey` & `getNextISOWeekKey` across year rollover (`2026-12-31`); test `getWeekDatesMonSun` starts Monday and ends Sunday.
  - `scoring.test.ts`: Test exact `scoreThresholdVolume` (`0 -> 0`, `1.5/3 -> 0.425`, `3/3 -> 1.0`, `6/3 -> 1.45`, `100/3 -> 2.0` cap); test `Phone Usage` (`!phoneLogged -> 0`, `30m -> 1.15`, `60m -> 1.0`, `90m -> 0.5`, `150m -> 0`, `isCoreHabitMet` false when `> 60` or `!phoneLogged`); test `evaluateDay` exact `corePct` and `volumeScore`; test `computeWeeklyAnalytics` rolling 7D vs prior 7D, bracket cutoffs (`<60`, `60..79`, `>=80`), and `#1 Focus` canonical tie-breaking; test `computeHabitStreaks` and `computeYearInReview` (`Active Days Logged` vs `Strong Day Streak >= 7/9`, and `includeMoney=false` omitting money metrics).
  - `backup.test.ts`: Test Review Focus #5 — valid Gemini v3 payload with `sk_123` linked in `extraSkillId` remaps to a valid UUID consistently across `skills` and `dailyLogs`; dangling `extraSkillId` becomes `null`; missing optional fields default cleanly; valid v4 round-trip (`exportV4Backup` -> `parseBackupJson`); malformed JSON / wrong version returns `{ ok: false, error }`.

- [ ] **Step 2: Run tests to verify they fail**
  Run: `npx vitest run src/lib/__tests__`
  Expected: FAIL (`Cannot find module`).

- [ ] **Step 3: Implement `dates.ts`, `scoring.ts`, `backup.ts`, and `audio.ts`**
  Match every formula in Spec Section 6.3 and 6.4 verbatim. Use `crypto.randomUUID()` with safe deterministic fallback for legacy ID remapping.

- [ ] **Step 4: Run all `src/lib` tests and typecheck**
  Run: `npx vitest run src/lib/__tests__; npx tsc --noEmit`
  Expected: PASS (all assertions green, 0 TS errors).

- [ ] **Step 5: Commit**
  `git add src/lib; git commit -m "feat: add local dates, Gemini-parity volume scoring, analytics, and v3/v4 backup parser"`

---

### Task 3: Supabase Project Provisioning, Postgres 17 Schema, Private-Schema RLS & Live RLS Verification

**Files:**
- Create: `supabase/migrations/20261225000001_initial_schema.sql`, `supabase/verify_rls.mjs`, `.env.local` (gitignored, populated with live project URL & publishable key)

**Interfaces:**
- Consumes: Exact 16-table schema, RLS matrix, and 3 RPCs (`create_squad`, `join_squad`, `leave_squad`) from Spec Section 5.2.
- Produces:
  - Live Supabase project in org `dtrtjidhlmagkitjrgkr`, region `ap-south-1`.
  - All 16 tables in `public` with RLS enabled + `TO authenticated` policies + supporting B-tree indexes on `user_id` and `(user_id, log_date)` / `(squad_id, user_id)`.
  - Non-exposed `private` schema holding `private.is_same_squad(uuid)`, `private.user_shares_journal(uuid)`, `private.user_shares_money(uuid)` (`SECURITY DEFINER`, `SET search_path = ''`, `STABLE`, `REVOKE ALL FROM PUBLIC`, `GRANT EXECUTE TO authenticated`).
  - Public RPCs `public.create_squad()`, `public.join_squad(p_code text)`, `public.leave_squad()` (`SECURITY DEFINER`, `SET search_path = ''`, `REVOKE ALL FROM PUBLIC`, `GRANT EXECUTE TO authenticated`, `auth.uid()` validated, row-locked `FOR UPDATE` 3-member cap).
  - Trigger `on_auth_user_created` creating default `profiles` row (`theme = 'meadow'`, `share_journal = false`, `share_money = false`).
  - `supabase_realtime` publication enabled for shared tables (`profiles`, `squad_members`, `daily_logs`, `skills`, `books`, `custom_habits`, `weekly_tasks`, `calendar_blocks`, `goals`, `bucket_list_items`, `sunday_resets`).

- [ ] **Step 1: Provision Supabase project in `ap-south-1`**
  Use `supabase_mcp:create_project` (org `dtrtjidhlmagkitjrgkr`, region `ap-south-1`, name `founder-life-os`), wait until healthy, retrieve `project_url` and publishable key via `get_project_url` & `get_publishable_keys`, and write local `.env.local` (gitignored). Note: Supabase MCP does not expose Auth provider toggles, so record the exact Supabase Dashboard URLs for turning off `Confirm email`, adding Google OAuth Client ID/Secret, and setting Site URL / Redirect URLs for the user's final 3-minute activation checklist.

- [ ] **Step 2: Author `supabase/migrations/20261225000001_initial_schema.sql`**
  Include:
  - All 16 tables with `CHECK` constraints on `YYYY-MM-DD` dates, enums, non-negative numbers, and `ON DELETE CASCADE` foreign keys.
  - Explicit indexes for every RLS and query path (`squad_members(squad_id, user_id)`, `daily_logs(user_id, log_date)`, `journal_entries(user_id, entry_date)`, `money_entries(user_id, entry_date)`, `calendar_blocks(user_id, block_date)`, `goals(user_id, year, quarter)`, `weekly_tasks(user_id, week_key)`, `skills(user_id)`, `books(user_id)`, `savings_jars(user_id)`, `bucket_list_items(user_id, year)`, `sunday_resets(user_id, week_key)`).
  - `private` schema helper functions (`is_same_squad`, `user_shares_journal`, `user_shares_money`).
  - Strict RLS policies on all 16 tables using `TO authenticated`, `(select auth.uid()) = user_id` for `INSERT`/`UPDATE` (with `WITH CHECK`)/`DELETE`, and exact `SELECT` gates per Spec Section 5.2.
  - `create_squad()`, `join_squad(p_code)`, `leave_squad()` transactional RPCs (blocking a 4th member atomically, preserving all personal data on leave/switch).
  - `handle_new_user()` trigger on `auth.users`.
  - Realtime publication additions.

- [ ] **Step 3: Apply migration to live Supabase project and check Security & Performance Advisors**
  Apply via `supabase_mcp:apply_migration`, then call `supabase_mcp:get_advisors` (`type: "security"` and `type: "performance"`). Fix any advisor warning before proceeding.

- [ ] **Step 4: Run live RLS & Squad RPC verification (Review Focus #3 and #4)**
  Run an automated SQL transaction test (rolled back cleanly after assertions, using `SET LOCAL role = authenticated` and `SET LOCAL request.jwt.claim.sub = '<uuid>'` for 4 test users A, B, C, D) via `supabase_mcp:execute_sql` AND save reproducible verification script `supabase/verify_rls.mjs`, asserting:
  1. User A creates squad; User B and User C join via `join_squad(code)` (succeeds, 3/3 members); User D calls `join_squad(code)` -> **raises error** (`Squad is full (max 3 members)`).
  2. User B `SELECT`s User A's `daily_logs`, `skills`, `books`, `calendar_blocks`, `goals` -> returns rows; User B `UPDATE`/`DELETE`/`INSERT` on User A's `daily_logs` -> **0 rows affected / RLS violation**.
  3. With `share_journal = false` and `share_money = false`, User B `SELECT`s User A's `journal_entries`, `money_entries`, `savings_jars`, `money_no_spend_days` -> **0 rows**.
  4. User A flips `share_journal = true` and `share_money = true` -> User B now sees User A's rows on those 4 tables, and still fails on any `UPDATE`/`DELETE`.
  5. Outsider User D `SELECT`s all 16 tables -> **0 rows** of User A's data and **0 rows** from `squads` / `squad_members`.
  6. User B calls `leave_squad()` -> User B's `daily_logs`, `skills`, `books`, `journal_entries` remain **100% intact**, and User B immediately loses `SELECT` visibility of User A's data.
  Expected: All 6 security assertions PASS with 0 residual test rows.

- [ ] **Step 5: Commit**
  `git add supabase; git commit -m "feat: add 16-table Postgres schema, private-schema RLS, and squad RPCs"`

---

### Task 4: Supabase Client, IndexedDB Cache, Auth Context & Read-Only-Guarded Workspace Sync Engine

**Files:**
- Create: `src/lib/supabase.ts`, `src/lib/idbCache.ts`, `src/lib/dbMappers.ts`, `src/context/AuthContext.tsx`, `src/context/WorkspaceContext.tsx`
- Test: `src/context/__tests__/readOnlyGuard.test.tsx`, `src/lib/__tests__/dbMappers.test.ts`

**Interfaces:**
- Consumes: Domain types (Task 1), `createBlankDayLog` (Task 1), `parseBackupJson` (Task 2), Supabase tables & RPCs (Task 3).
- Produces:
  - `src/lib/supabase.ts`: `supabase` client + `isSupabaseConfigured: boolean`
  - `src/lib/idbCache.ts`: `idbRead<T>(key: string): Promise<T | null>`, `idbWrite<T>(key: string, val: T): Promise<void>`, `idbDelete(key: string): Promise<void>`
  - `src/lib/dbMappers.ts`: bidirectional snake_case <-> camelCase mappers for all 16 tables.
  - `src/context/AuthContext.tsx`: `AuthProvider`, `useAuth()` returning `{ user, session, loading, signInWithEmail, signUpWithEmail, signInWithGoogle, signOut, authError, clearAuthError }`
  - `src/context/WorkspaceContext.tsx`: `WorkspaceProvider`, `useWorkspace()` returning `{ myProfile, activeProfile, activeData, squad, squadMembers, viewingUserId, setViewingUserId, isReadOnly, syncStatus, selectedDate, setSelectedDate, updateProfile, updateDayLog, addCustomHabit, deleteCustomHabit, addWeeklyTask, toggleWeeklyTask, deleteWeeklyTask, upsertSkill, toggleSkill, deleteSkill, upsertBook, adjustBookPages, deleteBook, upsertCalendarBlock, deleteCalendarBlock, upsertGoal, deleteGoal, upsertBucketItem, deleteBucketItem, saveSundayReset, saveJournalEntry, addMoneyEntry, deleteMoneyEntry, upsertSavingsJar, deleteSavingsJar, toggleNoSpendDay, createSquad, joinSquad, leaveSquad, importBackupData, refreshAll }`

- [ ] **Step 1: Write failing tests (`dbMappers.test.ts` and `readOnlyGuard.test.tsx`)**
  - `dbMappers.test.ts`: Round-trip mapping for `daily_logs`, `profiles`, `skills`, `books`, `calendar_blocks`, `goals`, `money_entries`, `journal_entries` ensuring numeric fields stay numbers and `null` stays `null` (never `undefined`).
  - `readOnlyGuard.test.tsx`: Mount `WorkspaceProvider` with `viewingUserId !== currentUserId` (`isReadOnly === true`), call `updateDayLog`, `toggleSkill`, `adjustBookPages`, `saveJournalEntry`, `toggleNoSpendDay`, and assert zero local mutations and zero Supabase write calls occur.

- [ ] **Step 2: Run tests to verify failure**
  Run: `npx vitest run src/lib/__tests__/dbMappers.test.ts src/context/__tests__/readOnlyGuard.test.tsx`
  Expected: FAIL (`Cannot find module`).

- [ ] **Step 3: Implement `supabase.ts`, `idbCache.ts`, `dbMappers.ts`, `AuthContext.tsx`, and `WorkspaceContext.tsx`**
  - `AuthContext`: supports Email + Password signup/login (`display_name` passed in options for profile trigger), Google OAuth (`signInWithOAuth({ provider: 'google', options: { redirectTo: window.location.origin } })`), maps provider-disabled errors (`Unsupported provider` / `provider is not enabled`) and `email_address_not_authorized` / unconfirmed-email responses to clear human setup guidance instead of raw API errors.
  - `WorkspaceContext`: loads IndexedDB snapshot immediately for instant render, hydrates fresh rows from Supabase for own account + squadmates, subscribes to `supabase_realtime` for active squad members' changes, debounces writes (`600ms`) with `visibilitychange` + `pagehide` flush, tracks `syncStatus` (`'Cloud Synced' | 'Syncing...' | 'Offline Cached'`), and enforces `if (isReadOnly) return;` at the entry of every mutator.

- [ ] **Step 4: Run tests and typecheck**
  Run: `npx vitest run src/lib/__tests__/dbMappers.test.ts src/context/__tests__/readOnlyGuard.test.tsx; npx tsc --noEmit`
  Expected: PASS.

- [ ] **Step 5: Commit**
  `git add src/lib src/context; git commit -m "feat: add Supabase client, IndexedDB cache, AuthContext, and read-only-guarded WorkspaceContext"`

---

### Task 5: 4 Switchable Themes (`Meadow`, `Blush`, `Summit`, `Plum & Gold`), Living Hero Banner, App Shell & Auth Gate

**Files:**
- Create: `src/styles/themes.css`, `src/components/SurfaceCard.tsx`, `src/components/ProgressRing.tsx`, `src/components/ConfirmDialog.tsx`, `src/components/Toast.tsx`, `src/components/PrivacyLockedCard.tsx`, `src/components/LivingHeroBanner.tsx`, `src/components/AuthGate.tsx`, `src/components/AppShell.tsx`
- Modify: `src/index.css`, `src/App.tsx`
- Test: `src/components/__tests__/AppShell.test.tsx`, `src/components/__tests__/AuthGate.test.tsx`

**Interfaces:**
- Consumes: `useAuth`, `useWorkspace`, `ThemeId`, `getTimeOfDayBucket`, `formatHumanDate`, `evaluateDay`.
- Produces:
  - `NavTab = 'today' | 'calendar' | 'skills' | 'goals' | 'progress' | 'reset' | 'review' | 'library' | 'money' | 'journal' | 'squad' | 'settings'`
  - Shared UI primitives (`SurfaceCard`, `ProgressRing`, `ConfirmDialog`, `Toast`, `PrivacyLockedCard`, `LivingHeroBanner`, `AuthGate`, `AppShell`).

- [ ] **Step 1: Consult `modern-web-guidance` for native `<dialog>` and color-scheme / CSS theme tokens**
  Run `npx.cmd -y modern-web-guidance@latest search "modal dialog"` and `"color scheme dark mode"`, retrieve matching guides, and apply Baseline-supported native `<dialog>` (`showModal()` / backdrop / Esc handling) and `color-scheme` tokens.

- [ ] **Step 2: Write failing tests (`AuthGate.test.tsx` and `AppShell.test.tsx`)**
  - `AuthGate.test.tsx`: Renders `"Continue with Google"` button and Email/Password Sign In & Create Account tabs; validates password mismatch on Create Account; displays graceful notice when Google OAuth returns provider-disabled error.
  - `AppShell.test.tsx`: Applies `data-theme` on root element for each of `meadow`, `blush`, `summit`, `plum-gold`; shows `Squad (N/3)` member switcher; shows persistent `"Viewing <Name>'s Dashboard (Read-Only)"` banner with `"Back to Mine"` button when `isReadOnly === true`.

- [ ] **Step 3: Run tests to verify failure**
  Run: `npx vitest run src/components/__tests__`
  Expected: FAIL.

- [ ] **Step 4: Implement `themes.css`, shared UI primitives, `LivingHeroBanner.tsx`, `AuthGate.tsx`, `AppShell.tsx`, and wire `App.tsx`**
  - `themes.css`: 4 cohesive token palettes (`--bg-canvas`, `--bg-surface`, `--bg-elevated`, `--border-subtle`, `--text-primary`, `--text-muted`, `--accent`, `--accent-ink`, `--success`, `--warning`, `--danger`, `--font-display`, `--font-sans`, `--shadow-card`) for `meadow` (warm cream + sage daylight), `blush` (rose-cream notebook paper + serif italics + burgundy ink), `summit` (deep alpine night + glowing amber), and `plum-gold` (deep plum-espresso glass + champagne gold).
  - `LivingHeroBanner.tsx`: Renders time-of-day greeting (`Good morning / afternoon / evening, <Name>`), theme-tailored SVG scene reacting live to `metCount` (`0..9` blooming wildflowers in Meadow, wax-seal botanical ribbon in Blush, `0..9` lit alpine beacons under stars in Summit, warm ambient constellation arc in Plum & Gold), today's `ProgressRing`, Day-over-Day delta badge, and `60s Night Check-In` button (hidden in Read-Only mode).
  - `AppShell.tsx`: Clean desktop sidebar (grouped: Primary Daily, Review & Reflection, Life & Reference, plus bottom `Squad (N/3)` switcher + `Settings & Backup` + `Log Out`), mobile bottom navigation bar with `More` sheet, date switcher bar, mute chimes toggle, sync status pill, and Read-Only banner.

- [ ] **Step 5: Run tests and typecheck**
  Run: `npx vitest run src/components/__tests__; npx tsc --noEmit`
  Expected: PASS.

- [ ] **Step 6: Commit**
  `git add src/styles src/components src/index.css src/App.tsx; git commit -m "feat: add 4 switchable themes, living time-of-day hero, auth gate, and app shell"`

---

### Task 6: `Today` Dashboard, Tactile Habit Widgets (Water Glass, 360° Sleep Dial, Focus Tree, Breathe) & 60s Night Check-In

**Files:**
- Create: `src/features/today/WaterGlassCard.tsx`, `src/features/today/SleepDial24.tsx`, `src/features/today/FocusTreeCard.tsx`, `src/features/today/BreatheWidget.tsx`, `src/features/today/NightCheckInModal.tsx`, `src/features/today/TodayView.tsx`
- Modify: `src/App.tsx`
- Test: `src/features/today/__tests__/TodayView.test.tsx`

**Interfaces:**
- Consumes: `useWorkspace`, `CORE_HABITS_META`, `THRESHOLDS`, `GYM_SPLITS`, `SKILL_CATEGORIES`, `evaluateDay`, `isCoreHabitMet`, `formatMinsToHm`, `playChime`, `LivingHeroBanner`, `SurfaceCard`, `ProgressRing`.
- Produces: `TodayView`, `NightCheckInModal` (also triggerable from `LivingHeroBanner` / top bar).

- [ ] **Step 1: Write failing tests in `src/features/today/__tests__/TodayView.test.tsx`**
  - Verify all 9 core habit cards render with exact threshold subtitles (`Min 3.0 L`, `Min 6.0 h`, `Min 10 pg`, `Min 1h`, `Min 3h`, `Min 10m`, `Max 1h`, `Gym`, `Proper Nutrition`).
  - Clicking `+0.5L` water updates log; logging `75m` phone triggers `"Limit Exceeded"` warning state; clicking `"Log to Meditation"` from `BreatheWidget` increments `meditationMin`.
  - When `isReadOnly === true`, habit steppers, toggles, task input, custom habit form, and quick-add skill form are disabled/hidden while values remain readable.
  - `NightCheckInModal` walks Steps 1→10 via `ArrowRight` / `Next` and closes on `Escape`.

- [ ] **Step 2: Run test to verify failure**
  Run: `npx vitest run src/features/today/__tests__/TodayView.test.tsx`
  Expected: FAIL.

- [ ] **Step 3: Implement all 6 files in `src/features/today/` and wire into `App.tsx`**
  - `WaterGlassCard`: Animated liquid SVG glass with dashed `3.0 L` waterline, `-0.5L`, numeric input, `+0.5L` `"Pour"` button.
  - `SleepDial24`: Complete 360° draggable SVG moon dial (mouse + touch) with `0h/6h/12h/18h` labels, `6h` minimum dot, and `±0.5h`/numeric controls.
  - `FocusTreeCard`: 5-stage illustrated botanical tree evolving from rolling 7D consistency (`seedling -> sprout -> sapling -> blooming -> canopy`), caption `"Consistency, not intensity"`.
  - `BreatheWidget`: Animated breathing circle (`4-4-4-4 Box` / `4-7-8 Calm`, 1–10 min timer, start/pause/reset, `"Log +Nm to Meditation"`).
  - `TodayView`: 8-col daily habits + Day Rating (1–5 stars + 5 mood faces + 1-line note) + Today's Tasks + Custom Habits (`check` / `counter`); 4-col right rail with dedicated `Skills` quick column (mastery ring, quick add, 1-tap complete) + `FocusTreeCard` + `BreatheWidget`.
  - `NightCheckInModal`: 10-step keyboard-navigable (`←`, `→`, `Enter`, `Esc`) guided modal on native `<dialog>`.

- [ ] **Step 4: Run tests and typecheck**
  Run: `npx vitest run src/features/today/__tests__/TodayView.test.tsx; npx tsc --noEmit`
  Expected: PASS.

- [ ] **Step 5: Commit**
  `git add src/features/today src/App.tsx; git commit -m "feat: implement Today dashboard, tactile habit widgets, Focus Tree, Breathe, and 60s Night Check-In"`

---

### Task 7: `Skills` Roadmap, `Progress` Diagnostics (Status, Monthly Matrix, Habit Boxes & Graphs) & `Library` Bookshelf

**Files:**
- Create: `src/features/skills/SkillsView.tsx`, `src/features/progress/StatusSubTab.tsx`, `src/features/progress/MonthlyMatrixSubTab.tsx`, `src/features/progress/HabitBoxesSubTab.tsx`, `src/features/progress/ProgressView.tsx`, `src/features/library/libraryDelta.ts`, `src/features/library/LibraryView.tsx`
- Modify: `src/App.tsx`
- Test: `src/features/library/__tests__/libraryDelta.test.ts`, `src/features/progress/__tests__/ProgressView.test.tsx`

**Interfaces:**
- Consumes: `useWorkspace`, `computeWeeklyAnalytics`, `computeMonthStats`, `computeHabitStreaks`, `CORE_HABITS_META`, `BOOK_SPINES`, `SKILL_CATEGORIES`, `ProgressRing`, `SurfaceCard`.
- Produces:
  - `applyBookPageDelta(currentPages: number, totalPages: number, requestedDelta: number, currentDailyReadingPages: number): { nextBookPages: number; nextDailyReadingPages: number; actualDelta: number; newlyFinished: boolean }`
  - `SkillsView`, `ProgressView`, `LibraryView`.

- [ ] **Step 1: Write failing tests (`libraryDelta.test.ts` and `ProgressView.test.tsx`)**
  - `libraryDelta.test.ts` (Review Focus #2): `applyBookPageDelta(196, 200, 10, 5)` returns `{ nextBookPages: 200, nextDailyReadingPages: 9, actualDelta: 4, newlyFinished: true }`; `applyBookPageDelta(2, 200, -10, 1)` clamps both to `0` (`actualDelta: -2`, `nextDailyReadingPages: 0`); jumping to exact page computes exact delta cleanly without double-counting.
  - `ProgressView.test.tsx`: Renders all 3 sub-tabs (`Status & Improvement`, `Monthly Matrix`, `Habit Boxes & Graphs`), displays 4 summary rings, `#1 Focus for Tomorrow`, clickable 1–31 matrix cells (disabled in Read-Only mode), and opens deep-dive streak drawer on habit box click.

- [ ] **Step 2: Run tests to verify failure**
  Run: `npx vitest run src/features/library/__tests__ src/features/progress/__tests__`
  Expected: FAIL.

- [ ] **Step 3: Implement `SkillsView`, `ProgressView` (all 3 sub-tabs + 7 monthly numeric SVG charts), `libraryDelta.ts`, and `LibraryView`, then wire into `App.tsx`**
  - `SkillsView`: Full CRUD, target date, notes, `All / Learning / Mastered` filter, automatically aggregates linked `Extra Learning` hours per skill from `logsByDate`.
  - `ProgressView`: Exact Gemini v3 parity for `Status & Improvement` (4 rings, WoW table, `#1 Focus`, Lagging/Building/Strong brackets, Weekly Tasks), `Monthly Matrix` (1–31 clickable grid, SVG daily curve, 5 weekly donut gauges), and `Habit Boxes & Graphs` (16w/Month/Year boxes, streak drawer, and monthly SVG line/bar charts for Sleep, Water, College+Extra Study, Reading, Meditation, Phone, Day Rating).
  - `LibraryView`: Illustrated wooden bookshelf grouped into `Currently Reading`, `Finished`, and `Want to Read` shelves with styled spines (`BOOK_SPINES`), quick `+1 / +5 / +10` & jump-to-page controls using `applyBookPageDelta`, star rating, and book takeaway note.

- [ ] **Step 4: Run tests and typecheck**
  Run: `npx vitest run src/features/library/__tests__ src/features/progress/__tests__; npx tsc --noEmit`
  Expected: PASS.

- [ ] **Step 5: Commit**
  `git add src/features/skills src/features/progress src/features/library src/App.tsx; git commit -m "feat: add Skills roadmap, 3-tab Progress diagnostics, and illustrated Library bookshelf"`

---

### Task 8: `Calendar` Time-Blocking, `Goals` (Q1–Q4 + Annual Bucket List) & `Sunday Reset`

**Files:**
- Create: `src/features/calendar/CalendarView.tsx`, `src/features/goals/GoalsView.tsx`, `src/features/reset/SundayResetView.tsx`
- Modify: `src/App.tsx`
- Test: `src/features/calendar/__tests__/CalendarView.test.tsx`, `src/features/goals/__tests__/GoalsView.test.tsx`, `src/features/reset/__tests__/SundayResetView.test.tsx`

**Interfaces:**
- Consumes: `useWorkspace`, `getWeekDatesMonSun`, `getISOWeekKey`, `getNextISOWeekKey`, `evaluateDay`, `CALENDAR_CATEGORIES`, `ConfirmDialog`, `SurfaceCard`.
- Produces: `CalendarView`, `GoalsView`, `SundayResetView`.

- [ ] **Step 1: Write failing tests for `CalendarView`, `GoalsView`, and `SundayResetView`**
  - `CalendarView.test.tsx`: Renders Mon–Sun week grid with per-day habit completion pill; rejects invalid time block where `endMin <= startMin`; hides add/edit/delete in Read-Only mode.
  - `GoalsView.test.tsx`: Filters goals by `Q1`–`Q4`, updates progress from `next_steps` checklist, renders `<YY> Things for <YYYY>` bucket list grid and stamp completion dialog on check-off.
  - `SundayResetView.test.tsx`: Displays computed current-week metrics and pushes entered Top 3 Priorities into `getNextISOWeekKey(currentWeekKey)`'s `weekly_tasks`.

- [ ] **Step 2: Run tests to verify failure**
  Run: `npx vitest run src/features/calendar/__tests__ src/features/goals/__tests__ src/features/reset/__tests__`
  Expected: FAIL.

- [ ] **Step 3: Implement `CalendarView.tsx`, `GoalsView.tsx`, `SundayResetView.tsx` and wire into `App.tsx`**
  - `CalendarView`: 7-day weekly time-blocking schedule (`05:00–24:00`), previous/next/today week controls, category color coding (`College`, `Extra Learning`, `Gym`, `Deep Work`, `Personal`, `Rest`), click-to-add/edit/toggle-done/delete block, current-time line.
  - `GoalsView`: Quarter-by-quarter (`Q1–Q4`) timeline with goal cards, status badges, progress slider & interactive `Next small steps` list; below it, the annual bucket list (`27 Things for 2027`, dynamically named for selected year) with numbered stamp cards and celebratory wax-seal/stamp completion modal.
  - `SundayResetView`: ISO-week selector, auto-computed weekly recap card (core average, volume delta, study hours, pages read, tasks done), reflection prompts (`Wins`, `What slipped`, `Adjustments`), and `Next Week's Top 3 Priorities` with one-click push to next week's `weekly_tasks`.

- [ ] **Step 4: Run tests and typecheck**
  Run: `npx vitest run src/features/calendar/__tests__ src/features/goals/__tests__ src/features/reset/__tests__; npx tsc --noEmit`
  Expected: PASS.

- [ ] **Step 5: Commit**
  `git add src/features/calendar src/features/goals src/features/reset src/App.tsx; git commit -m "feat: add weekly Calendar time-blocking, Q1-Q4 Goals + bucket list, and Sunday Reset"`

---

### Task 9: Privacy-Gated `Money` & `Journal`, `Year-in-Review`, `Squad` Hub & `Settings & Backup`

**Files:**
- Create: `src/features/money/MoneyView.tsx`, `src/features/journal/JournalView.tsx`, `src/features/review/YearInReviewView.tsx`, `src/features/squad/SquadView.tsx`, `src/features/settings/SettingsView.tsx`
- Modify: `src/App.tsx`
- Test: `src/features/money/__tests__/MoneyPrivacy.test.tsx`, `src/features/settings/__tests__/SettingsView.test.tsx`

**Interfaces:**
- Consumes: `useWorkspace`, `useAuth`, `computeYearInReview`, `exportV4Backup`, `parseBackupJson`, `copyTextReliably`, `PrivacyLockedCard`, `ConfirmDialog`, `ProgressRing`, `SurfaceCard`.
- Produces: `MoneyView`, `JournalView`, `YearInReviewView`, `SquadView`, `SettingsView`.

- [ ] **Step 1: Write failing tests (`MoneyPrivacy.test.tsx` and `SettingsView.test.tsx`)**
  - `MoneyPrivacy.test.tsx`: When `isReadOnly === true` and `activeProfile.shareMoney === false`, `MoneyView` renders `PrivacyLockedCard` (`<Name> keeps Money private`) and zero financial entries; similarly `JournalView` renders `PrivacyLockedCard` when `activeProfile.shareJournal === false`; when `shareMoney === true`, renders entries strictly read-only with no add/delete/deposit controls.
  - `SettingsView.test.tsx`: Switching theme calls `updateProfile({ theme })`; toggling `Share Journal` / `Share Money` calls `updateProfile({ shareJournal / shareMoney })`; selecting a valid v3 JSON backup displays item counts in a `ConfirmDialog` before calling `importBackupData`.

- [ ] **Step 2: Run tests to verify failure**
  Run: `npx vitest run src/features/money/__tests__ src/features/settings/__tests__`
  Expected: FAIL.

- [ ] **Step 3: Implement `MoneyView`, `JournalView`, `YearInReviewView`, `SquadView`, `SettingsView` and complete `App.tsx`**
  - `MoneyView`: Privacy badge (`Private` / `Shared Read-Only`), month picker, quick expense/income entry, monthly spend total & category bar breakdown, illustrated filling `Savings Jars` with `+Deposit` / `-Withdraw` controls, and monthly `No-Spend Days` calendar grid + streak (backed by `money_no_spend_days`).
  - `JournalView`: Privacy badge, date picker, mood selector, founder prompts (`What moved the needle?`, `Key lesson`, `Tomorrow's #1 priority`, `Three good things`), free-form reflection, and searchable past entries list.
  - `YearInReviewView`: Selectable year (`2025`–`2030`) summary deck with `"Play Your Year"` slide-by-slide walkthrough and full overview grid (Active Days, Strong Day Streak, water, gym, sleep avg, study/extra hours, pages & books finished, mastered skills, bucket list stamps, optional no-spend count when Money visible, monthly consistency curve).
  - `SquadView`: 3-founder live side-by-side comparison cards (`Today Core %`, `7D Volume & WoW %`, `Skills Mastered`, best active streak), 1-click `"View Dashboard (Read-Only)"` button, 6-char Squad Code copy, WhatsApp invite message using `window.location.origin`, Join Squad form, Leave Squad with confirmation.
  - `SettingsView`: Profile display name / currency / chime mute, 4 visual theme preview cards (`Meadow`, `Blush`, `Summit`, `Plum & Gold`), `Share Journal` & `Share Money` RLS privacy switches with plain-language explanation, sync status card, `Download Full Backup (.json)`, and `Restore Backup (.json)` (v4 & Gemini v3) with preview confirmation dialog.

- [ ] **Step 4: Run full Vitest suite and typecheck**
  Run: `npx vitest run; npx tsc --noEmit`
  Expected: PASS (all unit & component tests green, 0 TS errors).

- [ ] **Step 5: Commit**
  `git add src/features/money src/features/journal src/features/review src/features/squad src/features/settings src/App.tsx; git commit -m "feat: add privacy-gated Money and Journal, Year-in-Review, Squad hub, and Settings/Backup"`

---

### Task 10: Production Build, Railway Deployment, Security Audit & Live Browser Verification

**Files:**
- Create: `server.mjs` (minimal Node HTTP static server for `dist/` with SPA fallback to `index.html`, gzip/cache headers, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY`), `railway.json`, `README.md` (including exact 3-minute Google Cloud OAuth setup instructions)
- Modify: `package.json` (`"start": "node server.mjs"`)

**Interfaces:**
- Consumes: Completed app (`npm run build` -> `dist/`), live Supabase URL & publishable key from Task 3.
- Produces: Live HTTPS Railway deployment URL verified end-to-end in a real browser.

- [ ] **Step 1: Add `server.mjs`, `railway.json`, and `README.md`**
  Configure `server.mjs` to bind `0.0.0.0` on `process.env.PORT || 3000`, serve hashed assets in `dist/assets/` with immutable caching, serve `index.html` with `no-cache` for SPA client routes, block path traversal outside `dist/`, and attach security headers.

- [ ] **Step 2: Run full quality gate locally**
  Run: `npx vitest run; npx tsc --noEmit; npm run build`
  Expected: All Vitest tests PASS, 0 TypeScript errors, clean Vite production build in `dist/` (PWA manifest + service worker emitted).

- [ ] **Step 3: Smoke-test production `server.mjs` locally**
  Start `node server.mjs` briefly on an ephemeral port, verify `GET /` returns HTTP `200` with `<title>Founder Life OS</title>` and security headers, verify unknown SPA path `/progress` falls back to `index.html` with HTTP `200`, and verify path traversal `/../package.json` does not leak files, then stop the local test server.

- [ ] **Step 4: Deploy to Railway and verify live `SUCCESS` status**
  Create/deploy Railway project `founder-life-os` with `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` build/runtime env vars, generate a Railway HTTPS domain, poll deployment status until `SUCCESS` is explicitly observed, and update Supabase Auth Site URL / Redirect URLs documentation in `README.md` with the live Railway domain + exact Supabase OAuth callback URL (`https://<project-ref>.supabase.co/auth/v1/callback`).

- [ ] **Step 5: Verify live deployed HTTPS app in browser**
  Open the live Railway URL via the `browser` subagent: verify clean load with zero console/network errors, verify AuthGate renders Google Sign-In + Email/Password tabs, test responsive desktop & mobile viewports, and confirm no secrets or broken assets.

- [ ] **Step 6: Commit final deployment config and docs**
  `git add server.mjs railway.json package.json README.md; git commit -m "chore: add Railway production server, deployment config, and setup guide"`
