-- Founder Life OS — Migration 5: Database-Enforced 3-Founder & 3-Squadmate Caps,
-- Energy Level Column, Squad Ownership Handoff, Date/Size Validation, and RLS Hardening

-- 1. Separate daily energy_level (0..5) from day_rating (0..5 stars) to resolve CONTRA-1
ALTER TABLE public.daily_logs
  ADD COLUMN IF NOT EXISTS energy_level smallint NOT NULL DEFAULT 0
  CHECK (energy_level BETWEEN 0 AND 5);

-- 2. Align profiles.theme constraint with the 4 supported frontend themes (CONTRA-7)
UPDATE public.profiles
SET theme = 'summit'
WHERE theme NOT IN ('meadow', 'blush', 'summit', 'plum-gold');

ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_theme_check;
ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_theme_check
  CHECK (theme IN ('meadow', 'blush', 'summit', 'plum-gold'));

-- 3. Drop profiles_delete policy so users cannot delete their profile row to spoof open seats (SEC-H4)
DROP POLICY IF EXISTS profiles_delete ON public.profiles;

-- 4. Strict calendar date & ISO-week validators + reasonable column size caps (SEC-M5)
CREATE OR REPLACE FUNCTION private.is_valid_iso_date(p_val text)
RETURNS boolean
LANGUAGE plpgsql
IMMUTABLE
SET search_path = ''
AS $$
DECLARE
  v_dt date;
BEGIN
  IF p_val IS NULL OR p_val !~ '^\d{4}-\d{2}-\d{2}$' THEN
    RETURN false;
  END IF;
  v_dt := to_date(p_val, 'YYYY-MM-DD');
  RETURN to_char(v_dt, 'YYYY-MM-DD') = p_val;
EXCEPTION
  WHEN OTHERS THEN
    RETURN false;
END;
$$;

CREATE OR REPLACE FUNCTION private.is_valid_iso_week(p_val text)
RETURNS boolean
LANGUAGE plpgsql
IMMUTABLE
SET search_path = ''
AS $$
DECLARE
  v_week integer;
BEGIN
  IF p_val IS NULL OR p_val !~ '^\d{4}-W\d{2}$' THEN
    RETURN false;
  END IF;
  v_week := substr(p_val, 7, 2)::integer;
  RETURN v_week BETWEEN 1 AND 53;
EXCEPTION
  WHEN OTHERS THEN
    RETURN false;
END;
$$;

REVOKE ALL ON FUNCTION private.is_valid_iso_date(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION private.is_valid_iso_week(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION private.is_valid_iso_date(text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.is_valid_iso_week(text) TO authenticated, service_role;

ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_display_name_len_check;
ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_display_name_len_check
  CHECK (length(display_name) <= 80);

ALTER TABLE public.daily_logs DROP CONSTRAINT IF EXISTS daily_logs_valid_date_check;
ALTER TABLE public.daily_logs
  ADD CONSTRAINT daily_logs_valid_date_check
  CHECK (private.is_valid_iso_date(log_date));

ALTER TABLE public.daily_logs DROP CONSTRAINT IF EXISTS daily_logs_jsonb_size_check;
ALTER TABLE public.daily_logs
  ADD CONSTRAINT daily_logs_jsonb_size_check
  CHECK (pg_column_size(tasks) <= 65536 AND pg_column_size(custom_habit_values) <= 32768);

ALTER TABLE public.calendar_blocks DROP CONSTRAINT IF EXISTS calendar_blocks_valid_date_check;
ALTER TABLE public.calendar_blocks
  ADD CONSTRAINT calendar_blocks_valid_date_check
  CHECK (private.is_valid_iso_date(block_date));

ALTER TABLE public.journal_entries DROP CONSTRAINT IF EXISTS journal_entries_valid_date_check;
ALTER TABLE public.journal_entries
  ADD CONSTRAINT journal_entries_valid_date_check
  CHECK (private.is_valid_iso_date(entry_date));

ALTER TABLE public.money_entries DROP CONSTRAINT IF EXISTS money_entries_valid_date_check;
ALTER TABLE public.money_entries
  ADD CONSTRAINT money_entries_valid_date_check
  CHECK (private.is_valid_iso_date(entry_date));

ALTER TABLE public.money_no_spend_days DROP CONSTRAINT IF EXISTS money_no_spend_valid_date_check;
ALTER TABLE public.money_no_spend_days
  ADD CONSTRAINT money_no_spend_valid_date_check
  CHECK (private.is_valid_iso_date(log_date));

ALTER TABLE public.weekly_tasks DROP CONSTRAINT IF EXISTS weekly_tasks_valid_week_check;
ALTER TABLE public.weekly_tasks
  ADD CONSTRAINT weekly_tasks_valid_week_check
  CHECK (private.is_valid_iso_week(week_key));

ALTER TABLE public.sunday_resets DROP CONSTRAINT IF EXISTS sunday_resets_valid_week_check;
ALTER TABLE public.sunday_resets
  ADD CONSTRAINT sunday_resets_valid_week_check
  CHECK (private.is_valid_iso_week(week_key));

ALTER TABLE public.goals DROP CONSTRAINT IF EXISTS goals_jsonb_size_check;
ALTER TABLE public.goals
  ADD CONSTRAINT goals_jsonb_size_check
  CHECK (pg_column_size(next_steps) <= 65536);

-- 5. Unbypassable Postgres 3-Founder Global Seat Cap & Direct-Signup Block (SEC-C1 & SEC-C2)
-- Blocks any uninvited direct GoTrue /auth/v1/signup call (only register-founder service_role sets app_metadata.founder_verified = true)
CREATE OR REPLACE FUNCTION private.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_name text;
BEGIN
  IF COALESCE((NEW.raw_app_meta_data->>'founder_verified')::boolean, false) IS NOT TRUE THEN
    RAISE EXCEPTION 'Invite required: open your co-founder''s 6-character Squad Invite Link to create an account';
  END IF;

  v_name := left(
    COALESCE(
      NULLIF(trim(NEW.raw_user_meta_data->>'full_name'), ''),
      NULLIF(trim(NEW.raw_user_meta_data->>'name'), ''),
      NULLIF(trim(NEW.raw_user_meta_data->>'display_name'), ''),
      NULLIF(split_part(COALESCE(NEW.email, ''), '@', 1), ''),
      'Founder'
    ),
    80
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

REVOKE ALL ON FUNCTION private.handle_new_user() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION private.enforce_max_three_founders()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_count integer;
BEGIN
  PERFORM pg_advisory_xact_lock(90421001);
  IF EXISTS (SELECT 1 FROM public.profiles WHERE user_id = NEW.user_id) THEN
    RETURN NEW;
  END IF;
  SELECT count(*) INTO v_count FROM public.profiles;
  IF v_count >= 3 THEN
    RAISE EXCEPTION 'All 3 founder seats are already taken';
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION private.enforce_max_three_founders() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_enforce_max_three_founders ON public.profiles;
CREATE TRIGGER trg_enforce_max_three_founders
  BEFORE INSERT ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION private.enforce_max_three_founders();

-- 6. Unbypassable Postgres 3-Member Squad Cap Trigger (SEC-C2)
CREATE OR REPLACE FUNCTION private.enforce_max_three_squad_members()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_other_count integer;
BEGIN
  PERFORM 1 FROM public.squads WHERE id = NEW.squad_id FOR UPDATE;
  SELECT count(*) INTO v_other_count
  FROM public.squad_members
  WHERE squad_id = NEW.squad_id AND user_id <> NEW.user_id;

  IF v_other_count >= 3 THEN
    RAISE EXCEPTION 'Squad is full (max 3 members)';
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION private.enforce_max_three_squad_members() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_enforce_max_three_squad_members ON public.squad_members;
CREATE TRIGGER trg_enforce_max_three_squad_members
  BEFORE INSERT OR UPDATE OF squad_id, user_id ON public.squad_members
  FOR EACH ROW EXECUTE FUNCTION private.enforce_max_three_squad_members();

-- 7. Survive Owner Account Deletion Without Destroying Surviving Squadmates' Squad (SEC-M4)
ALTER TABLE public.squads ALTER COLUMN owner_id DROP NOT NULL;
ALTER TABLE public.squads DROP CONSTRAINT IF EXISTS squads_owner_id_fkey;
ALTER TABLE public.squads
  ADD CONSTRAINT squads_owner_id_fkey
  FOREIGN KEY (owner_id) REFERENCES auth.users(id) ON DELETE SET NULL;

CREATE OR REPLACE FUNCTION private.heal_squad_owner_after_member_delete()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_next_owner uuid;
  v_cur_owner uuid;
BEGIN
  SELECT owner_id INTO v_cur_owner FROM public.squads WHERE id = OLD.squad_id;
  IF NOT FOUND THEN
    RETURN OLD;
  END IF;

  SELECT user_id INTO v_next_owner
  FROM public.squad_members
  WHERE squad_id = OLD.squad_id
  ORDER BY joined_at ASC
  LIMIT 1;

  IF v_next_owner IS NULL THEN
    DELETE FROM public.squads WHERE id = OLD.squad_id;
  ELSIF v_cur_owner IS NULL OR v_cur_owner = OLD.user_id THEN
    UPDATE public.squad_members
    SET role = 'owner'
    WHERE squad_id = OLD.squad_id AND user_id = v_next_owner;
    UPDATE public.squads
    SET owner_id = v_next_owner
    WHERE id = OLD.squad_id;
  END IF;
  RETURN OLD;
END;
$$;

REVOKE ALL ON FUNCTION private.heal_squad_owner_after_member_delete() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_heal_squad_owner ON public.squad_members;
CREATE TRIGGER trg_heal_squad_owner
  AFTER DELETE ON public.squad_members
  FOR EACH ROW EXECUTE FUNCTION private.heal_squad_owner_after_member_delete();

-- 8. CSPRNG Squad Code Generator with Bounded Retries & User-Serialized Deadlock-Free RPCs (SEC-M4)
CREATE OR REPLACE FUNCTION private.generate_squad_code()
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  chars CONSTANT text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  raw_bytes bytea;
  candidate text;
  attempt integer;
  i integer;
BEGIN
  FOR attempt IN 1..32 LOOP
    raw_bytes := extensions.gen_random_bytes(6);
    candidate := '';
    FOR i IN 0..5 LOOP
      candidate := candidate || substr(chars, 1 + (get_byte(raw_bytes, i) % 32), 1);
    END LOOP;
    IF NOT EXISTS (SELECT 1 FROM public.squads WHERE code = candidate) THEN
      RETURN candidate;
    END IF;
  END LOOP;
  RAISE EXCEPTION 'Could not allocate unique squad code';
END;
$$;

REVOKE ALL ON FUNCTION private.generate_squad_code() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.leave_squad()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_squad_id uuid;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  PERFORM pg_advisory_xact_lock(90421002, hashtext(v_uid::text));

  SELECT squad_id INTO v_squad_id
  FROM public.squad_members
  WHERE user_id = v_uid;

  IF v_squad_id IS NULL THEN
    RETURN;
  END IF;

  PERFORM 1 FROM public.squads WHERE id = v_squad_id FOR UPDATE;

  DELETE FROM public.squad_members
  WHERE squad_id = v_squad_id AND user_id = v_uid;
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
  v_target_id uuid;
  v_target public.squads%ROWTYPE;
  v_other_count integer;
  v_current_squad_id uuid;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF v_norm_code !~ '^[A-Z2-9]{6}$' THEN
    RAISE EXCEPTION 'Enter a valid 6-character Squad Code';
  END IF;

  PERFORM pg_advisory_xact_lock(90421002, hashtext(v_uid::text));

  SELECT id INTO v_target_id
  FROM public.squads
  WHERE code = v_norm_code;

  IF v_target_id IS NULL THEN
    RAISE EXCEPTION 'Squad code not found';
  END IF;

  SELECT squad_id INTO v_current_squad_id
  FROM public.squad_members
  WHERE user_id = v_uid;

  PERFORM 1
  FROM public.squads
  WHERE id IN (v_target_id, COALESCE(v_current_squad_id, v_target_id))
  ORDER BY id ASC
  FOR UPDATE;

  SELECT * INTO v_target
  FROM public.squads
  WHERE id = v_target_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Squad code not found';
  END IF;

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
    DELETE FROM public.squad_members
    WHERE squad_id = v_current_squad_id AND user_id = v_uid;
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

REVOKE ALL ON FUNCTION public.create_squad() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.join_squad(text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.leave_squad() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_squad() TO authenticated;
GRANT EXECUTE ON FUNCTION public.join_squad(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.leave_squad() TO authenticated;
