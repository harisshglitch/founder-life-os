-- Allow the Cobalt 3D Glass theme alongside Meadow, Blush, Summit, and Plum & Gold
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_theme_check;
ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_theme_check
  CHECK (theme IN ('cobalt', 'meadow', 'blush', 'summit', 'plum-gold'));
