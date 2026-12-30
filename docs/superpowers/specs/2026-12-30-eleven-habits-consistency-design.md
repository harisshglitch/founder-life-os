# Founder Life OS — 11 Core Habits & Anti-Inconsistency Loop Design

**Date:** 2026-12-30  
**Status:** Approved (Approach A)

## Intent & Bottleneck
The 3 co-founders are balancing college plus startup building, and the #1 bottleneck is day-to-day inconsistency across the trio. This release promotes **Cold Shower** and **New Language** to full first-class core habits (`9 → 11` core habits, strictly 7 days/week) and pairs them with a zero-clutter **Never-Miss-Twice + Slip Reason + Bottleneck Insights** feedback loop across Today, Tracking, and Squad.

## Approaches Considered
- **Approach A (Chosen):** Add dedicated typed columns (`cold_shower_done`, `language_min`, `language_note`, `slip_reason`) with Postgres `CHECK` constraints to `public.daily_logs` via Migration 6. Preserves RLS read-only squad isolation, Realtime sync, and v4 backup/restore parity.
- **Approach B (Rejected):** Store inside `custom_habit_values` JSONB — loses DB validation, mixes core and bonus habits, and complicates notes/enum tags.

## Design Summary
1. **11 Core Habits (`CORE_HABITS_META`):**
   - Existing 9: Water (`Min 3.0 L`), Nutrition (`Done`), Fitness (`Done`), Sleep (`Min 6.0 h`), Reading (`Min 10 pg`), College Study (`Min 1h`), Extra Learning (`Min 3h`), Meditation (`Min 10m`), Phone Limit (`Max 1h`).
   - Added 2:
     - **Cold Shower** (`coldShower`, toggle Done / Not Done, Life Balance `Body` pillar -> `5`).
     - **New Language** (`language`, `Min 15m`, `- 5m +` stepper, volume-weighted beyond 15m, optional `languageNote`, Life Balance `Growth` pillar -> `2`).
   - Replace all hardcoded `/9` and `>= 7` literals with dynamic `CORE_HABITS_META.length` (`11`) and `STRONG_DAY_MIN_MET = 8`.
2. **Never-Miss-Twice Cues & 1-Tap Slip Reason (Today + Night Check-In):**
   - On Today, any habit missed yesterday and still unmet today shows a calm inline amber `2nd day` badge (only when at least 1 active prior day exists so blank accounts stay uncluttered).
   - Inside `How do you feel?` (and final Night Check-In screen), 6 optional 1-tap friction chips (`College load`, `Low sleep`, `Phone`, `Low energy`, `Over-scoped`, `Travel / Sick`).
3. **Consistency & Bottleneck Insights (Tracking → Status & Focus + Squad):**
   - **30D Never-Miss-Twice Rate (%):** Percentage of habit-days without 2 consecutive misses + worst repeat-miss habit.
   - **Top Slip Reasons (30D):** Ranked counts of tagged off-day blockers.
   - **Keystone Habit & Cross-Metric Patterns:** Deterministic average-habits-met lift (met vs. missed per habit), honestly gated behind `>= 14` active logged days to avoid small-sample noise.
   - **Squad Comparison:** Compares all 11 habits and shows each founder's 30D Never-Miss-Twice Consistency %.
