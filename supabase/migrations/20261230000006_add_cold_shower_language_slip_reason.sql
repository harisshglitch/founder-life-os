-- Migration 6: Add Cold Shower, New Language (min 15m), and 1-tap Slip Reason columns to public.daily_logs
ALTER TABLE public.daily_logs
  ADD COLUMN IF NOT EXISTS cold_shower_done boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS language_min smallint NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS language_note text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS slip_reason text NOT NULL DEFAULT '';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'daily_logs_language_min_check'
      AND conrelid = 'public.daily_logs'::regclass
  ) THEN
    ALTER TABLE public.daily_logs
      ADD CONSTRAINT daily_logs_language_min_check CHECK (language_min BETWEEN 0 AND 1440);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'daily_logs_language_note_len_check'
      AND conrelid = 'public.daily_logs'::regclass
  ) THEN
    ALTER TABLE public.daily_logs
      ADD CONSTRAINT daily_logs_language_note_len_check CHECK (char_length(language_note) <= 500);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'daily_logs_slip_reason_check'
      AND conrelid = 'public.daily_logs'::regclass
  ) THEN
    ALTER TABLE public.daily_logs
      ADD CONSTRAINT daily_logs_slip_reason_check CHECK (
        slip_reason IN ('', 'college_load', 'low_sleep', 'phone', 'low_energy', 'over_scoped', 'external')
      );
  END IF;
END $$;
