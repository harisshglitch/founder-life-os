-- Migration 7: Add SoftHour living world, sky mode, and pinned milestone countdown fields on public.profiles
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS world_scene text NOT NULL DEFAULT 'fuji',
  ADD COLUMN IF NOT EXISTS sky_mode text NOT NULL DEFAULT 'auto',
  ADD COLUMN IF NOT EXISTS countdown_title text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS countdown_date text NOT NULL DEFAULT '';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'profiles_world_scene_check'
      AND conrelid = 'public.profiles'::regclass
  ) THEN
    ALTER TABLE public.profiles
      ADD CONSTRAINT profiles_world_scene_check CHECK (world_scene IN ('fuji', 'koi', 'night_sky', 'meadow'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'profiles_sky_mode_check'
      AND conrelid = 'public.profiles'::regclass
  ) THEN
    ALTER TABLE public.profiles
      ADD CONSTRAINT profiles_sky_mode_check CHECK (sky_mode IN ('auto', 'sunrise', 'daytime', 'sunset', 'night'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'profiles_countdown_title_len_check'
      AND conrelid = 'public.profiles'::regclass
  ) THEN
    ALTER TABLE public.profiles
      ADD CONSTRAINT profiles_countdown_title_len_check CHECK (char_length(countdown_title) <= 80);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'profiles_countdown_date_check'
      AND conrelid = 'public.profiles'::regclass
  ) THEN
    ALTER TABLE public.profiles
      ADD CONSTRAINT profiles_countdown_date_check CHECK (
        countdown_date = '' OR private.is_valid_iso_date(countdown_date)
      );
  END IF;
END $$;
