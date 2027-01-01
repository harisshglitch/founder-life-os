-- Ensure public.squads is included in supabase_realtime so squad code/ownership updates propagate live alongside the other 15 tables.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'squads'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.squads;
  END IF;
END $$;
