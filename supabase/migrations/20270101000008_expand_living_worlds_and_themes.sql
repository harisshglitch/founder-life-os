-- Expand Living Worlds (6 switchable scenes) and Room Color Themes (6 curated palettes)
ALTER TABLE public.profiles
  DROP CONSTRAINT IF EXISTS profiles_world_scene_check,
  DROP CONSTRAINT IF EXISTS profiles_theme_check;

ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_world_scene_check
    CHECK (world_scene IN ('fuji', 'night_sky', 'meadow', 'koi', 'aurora', 'rain')),
  ADD CONSTRAINT profiles_theme_check
    CHECK (theme IN ('meadow', 'mocha', 'blush', 'summit', 'plum-gold', 'midnight'));
