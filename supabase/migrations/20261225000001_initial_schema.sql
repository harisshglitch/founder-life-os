-- Founder Life OS — Initial Schema, Private-Schema RLS, and Squad RPCs
-- Postgres 17 / Supabase

-- ============================================================================
-- 1. PRIVATE SCHEMA FOR INTERNAL RLS HELPERS (NEVER EXPOSED TO POSTGREST)
-- ============================================================================
CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC;
GRANT USAGE ON SCHEMA private TO authenticated;

-- ============================================================================
-- 2. CORE IDENTITY & 3-FOUNDER SQUAD TABLES
-- ============================================================================
CREATE TABLE public.profiles (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name text NOT NULL DEFAULT 'Founder' CHECK (length(trim(display_name)) > 0),
  username text UNIQUE,
  avatar_url text,
  theme text NOT NULL DEFAULT 'meadow' CHECK (theme IN ('meadow', 'blush', 'summit', 'plum-gold')),
  currency text NOT NULL DEFAULT '₹' CHECK (length(currency) BETWEEN 1 AND 4),
  sound_muted boolean NOT NULL DEFAULT false,
  share_journal boolean NOT NULL DEFAULT false,
  share_money boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.squads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text UNIQUE NOT NULL CHECK (code ~ '^[A-Z2-9]{6}$'),
  owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.squad_members (
  squad_id uuid NOT NULL REFERENCES public.squads(id) ON DELETE CASCADE,
  user_id uuid UNIQUE NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'member' CHECK (role IN ('owner', 'member')),
  joined_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (squad_id, user_id)
);

CREATE INDEX idx_squad_members_squad_id ON public.squad_members(squad_id);
CREATE INDEX idx_squad_members_user_id ON public.squad_members(user_id);

-- ============================================================================
-- 3. SHARED TRACKER & PLANNER TABLES (READ-ONLY FOR SQUADMATES)
-- ============================================================================
CREATE TABLE public.skills (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (length(trim(name)) > 0),
  category text NOT NULL DEFAULT 'Core',
  target_date text CHECK (target_date IS NULL OR target_date ~ '^\d{4}-\d{2}-\d{2}$'),
  notes text NOT NULL DEFAULT '',
  completed boolean NOT NULL DEFAULT false,
  completed_at text CHECK (completed_at IS NULL OR completed_at ~ '^\d{4}-\d{2}-\d{2}$'),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_skills_user_id ON public.skills(user_id);

CREATE TABLE public.daily_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  log_date text NOT NULL CHECK (log_date ~ '^\d{4}-\d{2}-\d{2}$'),
  water_l numeric(4,2) NOT NULL DEFAULT 0 CHECK (water_l >= 0),
  nutrition_done boolean NOT NULL DEFAULT false,
  nutrition_note text NOT NULL DEFAULT '',
  gym_done boolean NOT NULL DEFAULT false,
  gym_split text NOT NULL DEFAULT '',
  gym_note text NOT NULL DEFAULT '',
  sleep_hours numeric(4,2) NOT NULL DEFAULT 0 CHECK (sleep_hours >= 0 AND sleep_hours <= 24),
  reading_pages integer NOT NULL DEFAULT 0 CHECK (reading_pages >= 0),
  college_min integer NOT NULL DEFAULT 0 CHECK (college_min >= 0),
  college_note text NOT NULL DEFAULT '',
  extra_min integer NOT NULL DEFAULT 0 CHECK (extra_min >= 0),
  extra_skill_id uuid REFERENCES public.skills(id) ON DELETE SET NULL,
  extra_note text NOT NULL DEFAULT '',
  meditation_min integer NOT NULL DEFAULT 0 CHECK (meditation_min >= 0),
  phone_min integer NOT NULL DEFAULT 0 CHECK (phone_min >= 0),
  phone_logged boolean NOT NULL DEFAULT false,
  day_rating smallint NOT NULL DEFAULT 0 CHECK (day_rating BETWEEN 0 AND 5),
  mood text NOT NULL DEFAULT '',
  day_note text NOT NULL DEFAULT '',
  tasks jsonb NOT NULL DEFAULT '[]'::jsonb,
  custom_habit_values jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, log_date)
);
CREATE INDEX idx_daily_logs_user_date ON public.daily_logs(user_id, log_date DESC);

CREATE TABLE public.custom_habits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (length(trim(name)) > 0),
  habit_type text NOT NULL DEFAULT 'check' CHECK (habit_type IN ('check', 'counter')),
  unit text NOT NULL DEFAULT '',
  target integer NOT NULL DEFAULT 1 CHECK (target >= 1),
  sort_order integer NOT NULL DEFAULT 0,
  archived boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_custom_habits_user_id ON public.custom_habits(user_id);

CREATE TABLE public.weekly_tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  week_key text NOT NULL CHECK (week_key ~ '^\d{4}-W\d{2}$'),
  text text NOT NULL CHECK (length(trim(text)) > 0),
  done boolean NOT NULL DEFAULT false,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_weekly_tasks_user_week ON public.weekly_tasks(user_id, week_key);

CREATE TABLE public.books (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title text NOT NULL CHECK (length(trim(title)) > 0),
  author text NOT NULL DEFAULT '',
  total_pages integer NOT NULL CHECK (total_pages > 0),
  current_pages integer NOT NULL DEFAULT 0 CHECK (current_pages >= 0),
  status text NOT NULL DEFAULT 'reading' CHECK (status IN ('want', 'reading', 'finished')),
  spine_idx smallint NOT NULL DEFAULT 0 CHECK (spine_idx BETWEEN 0 AND 5),
  rating smallint NOT NULL DEFAULT 0 CHECK (rating BETWEEN 0 AND 5),
  takeaway text NOT NULL DEFAULT '',
  finished_at text CHECK (finished_at IS NULL OR finished_at ~ '^\d{4}-\d{2}-\d{2}$'),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_books_user_id ON public.books(user_id);

CREATE TABLE public.calendar_blocks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  block_date text NOT NULL CHECK (block_date ~ '^\d{4}-\d{2}-\d{2}$'),
  start_min integer NOT NULL CHECK (start_min >= 0 AND start_min < 1440),
  end_min integer NOT NULL CHECK (end_min > start_min AND end_min <= 1440),
  title text NOT NULL CHECK (length(trim(title)) > 0),
  category text NOT NULL DEFAULT 'deep_work' CHECK (category IN ('college', 'extra', 'gym', 'deep_work', 'personal', 'rest')),
  done boolean NOT NULL DEFAULT false,
  notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_calendar_blocks_user_date ON public.calendar_blocks(user_id, block_date);

CREATE TABLE public.goals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  year integer NOT NULL CHECK (year BETWEEN 2020 AND 2100),
  quarter smallint NOT NULL CHECK (quarter BETWEEN 1 AND 4),
  title text NOT NULL CHECK (length(trim(title)) > 0),
  category text NOT NULL DEFAULT 'Personal',
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed', 'paused')),
  progress_pct smallint NOT NULL DEFAULT 0 CHECK (progress_pct BETWEEN 0 AND 100),
  next_steps jsonb NOT NULL DEFAULT '[]'::jsonb,
  notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_goals_user_year ON public.goals(user_id, year, quarter);

CREATE TABLE public.bucket_list_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  year integer NOT NULL CHECK (year BETWEEN 2020 AND 2100),
  position smallint NOT NULL CHECK (position >= 1),
  title text NOT NULL CHECK (length(trim(title)) > 0),
  completed boolean NOT NULL DEFAULT false,
  completed_at text CHECK (completed_at IS NULL OR completed_at ~ '^\d{4}-\d{2}-\d{2}$'),
  memory_note text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, year, position)
);
CREATE INDEX idx_bucket_list_user_year ON public.bucket_list_items(user_id, year);

CREATE TABLE public.sunday_resets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  week_key text NOT NULL CHECK (week_key ~ '^\d{4}-W\d{2}$'),
  wins text NOT NULL DEFAULT '',
  slipped text NOT NULL DEFAULT '',
  adjustments text NOT NULL DEFAULT '',
  top_priorities jsonb NOT NULL DEFAULT '[]'::jsonb,
  completed_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, week_key)
);
CREATE INDEX idx_sunday_resets_user_week ON public.sunday_resets(user_id, week_key);

-- ============================================================================
-- 4. PRIVACY-GATED TABLES (PRIVATE BY DEFAULT; RLS-GATED BY PROFILE TOGGLES)
-- ============================================================================
CREATE TABLE public.journal_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  entry_date text NOT NULL CHECK (entry_date ~ '^\d{4}-\d{2}-\d{2}$'),
  mood text NOT NULL DEFAULT '',
  needle text NOT NULL DEFAULT '',
  lesson text NOT NULL DEFAULT '',
  priority text NOT NULL DEFAULT '',
  three_good_things jsonb NOT NULL DEFAULT '[]'::jsonb,
  free_text text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, entry_date)
);
CREATE INDEX idx_journal_entries_user_date ON public.journal_entries(user_id, entry_date DESC);

CREATE TABLE public.money_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  entry_date text NOT NULL CHECK (entry_date ~ '^\d{4}-\d{2}-\d{2}$'),
  entry_type text NOT NULL CHECK (entry_type IN ('expense', 'income')),
  amount numeric(12,2) NOT NULL CHECK (amount >= 0),
  category text NOT NULL DEFAULT 'Other',
  note text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_money_entries_user_date ON public.money_entries(user_id, entry_date DESC);

CREATE TABLE public.savings_jars (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (length(trim(name)) > 0),
  target_amount numeric(12,2) NOT NULL CHECK (target_amount > 0),
  current_amount numeric(12,2) NOT NULL DEFAULT 0 CHECK (current_amount >= 0),
  color text NOT NULL DEFAULT '#4da87a',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_savings_jars_user_id ON public.savings_jars(user_id);

CREATE TABLE public.money_no_spend_days (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  log_date text NOT NULL CHECK (log_date ~ '^\d{4}-\d{2}-\d{2}$'),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, log_date)
);
CREATE INDEX idx_money_no_spend_user_date ON public.money_no_spend_days(user_id, log_date DESC);

-- ============================================================================
-- 5. PRIVATE RLS HELPER FUNCTIONS (SECURITY DEFINER, NON-EXPOSED SCHEMA)
-- ============================================================================
CREATE OR REPLACE FUNCTION private.is_same_squad(target_uid uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.squad_members me
    JOIN public.squad_members peer ON peer.squad_id = me.squad_id
    WHERE me.user_id = (SELECT auth.uid())
      AND peer.user_id = target_uid
  );
$$;

CREATE OR REPLACE FUNCTION private.is_squad_member(target_squad_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.squad_members sm
    WHERE sm.squad_id = target_squad_id
      AND sm.user_id = (SELECT auth.uid())
  );
$$;

CREATE OR REPLACE FUNCTION private.user_shares_journal(target_uid uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT COALESCE(
    (SELECT p.share_journal FROM public.profiles p WHERE p.user_id = target_uid),
    false
  );
$$;

CREATE OR REPLACE FUNCTION private.user_shares_money(target_uid uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT COALESCE(
    (SELECT p.share_money FROM public.profiles p WHERE p.user_id = target_uid),
    false
  );
$$;

REVOKE ALL ON FUNCTION private.is_same_squad(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION private.is_squad_member(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION private.user_shares_journal(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION private.user_shares_money(uuid) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION private.is_same_squad(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.is_squad_member(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.user_shares_journal(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.user_shares_money(uuid) TO authenticated;

-- ============================================================================
-- 6. ENABLE ROW-LEVEL SECURITY ON ALL 16 TABLES
-- ============================================================================
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.squads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.squad_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.skills ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.custom_habits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.weekly_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.books ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.calendar_blocks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.goals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bucket_list_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sunday_resets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.journal_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.money_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.savings_jars ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.money_no_spend_days ENABLE ROW LEVEL SECURITY;

-- Profiles policies
CREATE POLICY profiles_select ON public.profiles FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id OR private.is_same_squad(user_id));
CREATE POLICY profiles_insert ON public.profiles FOR INSERT TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY profiles_update ON public.profiles FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY profiles_delete ON public.profiles FOR DELETE TO authenticated
  USING ((SELECT auth.uid()) = user_id);

-- Squads & squad_members: SELECT only for own squad; writes strictly via RPCs
CREATE POLICY squads_select ON public.squads FOR SELECT TO authenticated
  USING (private.is_squad_member(id));
CREATE POLICY squad_members_select ON public.squad_members FOR SELECT TO authenticated
  USING (private.is_squad_member(squad_id));

-- Shared tables (SELECT own + squad, WRITE strictly own)
DO $$
DECLARE
  tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'skills',
    'daily_logs',
    'custom_habits',
    'weekly_tasks',
    'books',
    'calendar_blocks',
    'goals',
    'bucket_list_items',
    'sunday_resets'
  ]
  LOOP
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR SELECT TO authenticated USING ((SELECT auth.uid()) = user_id OR private.is_same_squad(user_id))',
      tbl || '_select', tbl
    );
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR INSERT TO authenticated WITH CHECK ((SELECT auth.uid()) = user_id)',
      tbl || '_insert', tbl
    );
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR UPDATE TO authenticated USING ((SELECT auth.uid()) = user_id) WITH CHECK ((SELECT auth.uid()) = user_id)',
      tbl || '_update', tbl
    );
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR DELETE TO authenticated USING ((SELECT auth.uid()) = user_id)',
      tbl || '_delete', tbl
    );
  END LOOP;
END
$$;

-- Journal (privacy-gated SELECT, WRITE strictly own)
CREATE POLICY journal_entries_select ON public.journal_entries FOR SELECT TO authenticated
  USING (
    (SELECT auth.uid()) = user_id
    OR (private.is_same_squad(user_id) AND private.user_shares_journal(user_id))
  );
CREATE POLICY journal_entries_insert ON public.journal_entries FOR INSERT TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY journal_entries_update ON public.journal_entries FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY journal_entries_delete ON public.journal_entries FOR DELETE TO authenticated
  USING ((SELECT auth.uid()) = user_id);

-- Money tables (privacy-gated SELECT, WRITE strictly own)
DO $$
DECLARE
  tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'money_entries',
    'savings_jars',
    'money_no_spend_days'
  ]
  LOOP
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR SELECT TO authenticated USING ((SELECT auth.uid()) = user_id OR (private.is_same_squad(user_id) AND private.user_shares_money(user_id)))',
      tbl || '_select', tbl
    );
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR INSERT TO authenticated WITH CHECK ((SELECT auth.uid()) = user_id)',
      tbl || '_insert', tbl
    );
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR UPDATE TO authenticated USING ((SELECT auth.uid()) = user_id) WITH CHECK ((SELECT auth.uid()) = user_id)',
      tbl || '_update', tbl
    );
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR DELETE TO authenticated USING ((SELECT auth.uid()) = user_id)',
      tbl || '_delete', tbl
    );
  END LOOP;
END
$$;

-- ============================================================================
-- 7. TRANSACTIONAL SQUAD RPCS (ATOMIC 3-MEMBER CAP, PRESERVES PERSONAL DATA)
-- ============================================================================
CREATE OR REPLACE FUNCTION private.generate_squad_code()
RETURNS text
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  chars CONSTANT text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  candidate text;
  i integer;
BEGIN
  LOOP
    candidate := '';
    FOR i IN 1..6 LOOP
      candidate := candidate || substr(chars, 1 + floor(random() * length(chars))::int, 1);
    END LOOP;
    EXIT WHEN NOT EXISTS (SELECT 1 FROM public.squads WHERE code = candidate);
  END LOOP;
  RETURN candidate;
END;
$$;

REVOKE ALL ON FUNCTION private.generate_squad_code() FROM PUBLIC;

CREATE OR REPLACE FUNCTION public.leave_squad()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_squad_id uuid;
  v_role text;
  v_next_owner uuid;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT squad_id, role INTO v_squad_id, v_role
  FROM public.squad_members
  WHERE user_id = v_uid;

  IF v_squad_id IS NULL THEN
    RETURN;
  END IF;

  DELETE FROM public.squad_members
  WHERE squad_id = v_squad_id AND user_id = v_uid;

  SELECT user_id INTO v_next_owner
  FROM public.squad_members
  WHERE squad_id = v_squad_id
  ORDER BY joined_at ASC
  LIMIT 1;

  IF v_next_owner IS NULL THEN
    DELETE FROM public.squads WHERE id = v_squad_id;
  ELSIF v_role = 'owner' THEN
    UPDATE public.squad_members SET role = 'owner'
    WHERE squad_id = v_squad_id AND user_id = v_next_owner;
    UPDATE public.squads SET owner_id = v_next_owner WHERE id = v_squad_id;
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.create_squad()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_existing_squad_id uuid;
  v_new_squad public.squads%ROWTYPE;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT squad_id INTO v_existing_squad_id
  FROM public.squad_members
  WHERE user_id = v_uid;

  IF v_existing_squad_id IS NOT NULL THEN
    PERFORM public.leave_squad();
  END IF;

  INSERT INTO public.squads (code, owner_id)
  VALUES (private.generate_squad_code(), v_uid)
  RETURNING * INTO v_new_squad;

  INSERT INTO public.squad_members (squad_id, user_id, role)
  VALUES (v_new_squad.id, v_uid, 'owner');

  RETURN jsonb_build_object(
    'id', v_new_squad.id,
    'code', v_new_squad.code,
    'owner_id', v_new_squad.owner_id,
    'created_at', v_new_squad.created_at
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.join_squad(p_code text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_norm_code text := upper(trim(COALESCE(p_code, '')));
  v_target public.squads%ROWTYPE;
  v_other_count integer;
  v_current_squad_id uuid;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF length(v_norm_code) <> 6 THEN
    RAISE EXCEPTION 'Squad code must be 6 characters';
  END IF;

  SELECT * INTO v_target
  FROM public.squads
  WHERE code = v_norm_code
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Squad code not found';
  END IF;

  SELECT squad_id INTO v_current_squad_id
  FROM public.squad_members
  WHERE user_id = v_uid;

  IF v_current_squad_id = v_target.id THEN
    RETURN jsonb_build_object(
      'id', v_target.id,
      'code', v_target.code,
      'owner_id', v_target.owner_id,
      'created_at', v_target.created_at
    );
  END IF;

  SELECT count(*) INTO v_other_count
  FROM public.squad_members
  WHERE squad_id = v_target.id AND user_id <> v_uid;

  IF v_other_count >= 3 THEN
    RAISE EXCEPTION 'Squad is full (max 3 members)';
  END IF;

  IF v_current_squad_id IS NOT NULL THEN
    PERFORM public.leave_squad();
  END IF;

  INSERT INTO public.squad_members (squad_id, user_id, role)
  VALUES (v_target.id, v_uid, 'member')
  ON CONFLICT (squad_id, user_id) DO NOTHING;

  RETURN jsonb_build_object(
    'id', v_target.id,
    'code', v_target.code,
    'owner_id', v_target.owner_id,
    'created_at', v_target.created_at
  );
END;
$$;

REVOKE ALL ON FUNCTION public.create_squad() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.join_squad(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.leave_squad() FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.create_squad() TO authenticated;
GRANT EXECUTE ON FUNCTION public.join_squad(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.leave_squad() TO authenticated;

-- ============================================================================
-- 8. AUTO-CREATE PROFILE ON AUTH SIGNUP
-- ============================================================================
CREATE OR REPLACE FUNCTION private.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_name text;
BEGIN
  v_name := COALESCE(
    NULLIF(trim(NEW.raw_user_meta_data->>'full_name'), ''),
    NULLIF(trim(NEW.raw_user_meta_data->>'name'), ''),
    NULLIF(trim(NEW.raw_user_meta_data->>'display_name'), ''),
    NULLIF(split_part(COALESCE(NEW.email, ''), '@', 1), ''),
    'Founder'
  );

  INSERT INTO public.profiles (user_id, display_name, avatar_url)
  VALUES (
    NEW.id,
    v_name,
    NULLIF(trim(COALESCE(NEW.raw_user_meta_data->>'avatar_url', NEW.raw_user_meta_data->>'picture', '')), '')
  )
  ON CONFLICT (user_id) DO NOTHING;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION private.handle_new_user() FROM PUBLIC;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION private.handle_new_user();

-- ============================================================================
-- 9. REALTIME PUBLICATION FOR LIVE SQUAD SYNC (RLS ENFORCED BY SUPABASE)
-- ============================================================================
DO $$
DECLARE
  tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'profiles',
    'squad_members',
    'daily_logs',
    'skills',
    'books',
    'custom_habits',
    'weekly_tasks',
    'calendar_blocks',
    'goals',
    'bucket_list_items',
    'sunday_resets',
    'journal_entries',
    'money_entries',
    'savings_jars',
    'money_no_spend_days'
  ]
  LOOP
    IF NOT EXISTS (
      SELECT 1
      FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime'
        AND schemaname = 'public'
        AND tablename = tbl
    ) THEN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', tbl);
    END IF;
  END LOOP;
END
$$;
