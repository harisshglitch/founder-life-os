-- Harden cross-user FK isolation on daily_logs.extra_skill_id, enforce book page bounds,
-- and serialize concurrent squad leaves/switches with deterministic FOR UPDATE lock ordering.

-- 1. Composite unique key on skills(id, user_id) and composite FK on daily_logs
ALTER TABLE public.skills
  DROP CONSTRAINT IF EXISTS skills_id_user_id_key;
ALTER TABLE public.skills
  ADD CONSTRAINT skills_id_user_id_key UNIQUE (id, user_id);

UPDATE public.daily_logs dl
SET extra_skill_id = NULL
WHERE extra_skill_id IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM public.skills s
    WHERE s.id = dl.extra_skill_id AND s.user_id = dl.user_id
  );

ALTER TABLE public.daily_logs
  DROP CONSTRAINT IF EXISTS daily_logs_extra_skill_id_fkey;
ALTER TABLE public.daily_logs
  DROP CONSTRAINT IF EXISTS daily_logs_extra_skill_user_fkey;
ALTER TABLE public.daily_logs
  ADD CONSTRAINT daily_logs_extra_skill_user_fkey
  FOREIGN KEY (extra_skill_id, user_id)
  REFERENCES public.skills (id, user_id)
  ON DELETE SET NULL (extra_skill_id);

DROP INDEX IF EXISTS public.idx_daily_logs_extra_skill_id;
CREATE INDEX IF NOT EXISTS idx_daily_logs_extra_skill_user
  ON public.daily_logs(extra_skill_id, user_id)
  WHERE extra_skill_id IS NOT NULL;

-- 2. Enforce books.current_pages <= books.total_pages
UPDATE public.books
SET current_pages = total_pages
WHERE current_pages > total_pages;

ALTER TABLE public.books
  DROP CONSTRAINT IF EXISTS books_current_le_total;
ALTER TABLE public.books
  ADD CONSTRAINT books_current_le_total CHECK (current_pages <= total_pages);

-- 3. Serialize leave_squad() and use deterministic squad lock ordering in join_squad()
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

  SELECT squad_id INTO v_squad_id
  FROM public.squad_members
  WHERE user_id = v_uid;

  IF v_squad_id IS NULL THEN
    RETURN;
  END IF;

  -- Lock parent squad row to serialize concurrent leaves, joins, and ownership handoff
  PERFORM 1 FROM public.squads WHERE id = v_squad_id FOR UPDATE;

  SELECT squad_id, role INTO v_squad_id, v_role
  FROM public.squad_members
  WHERE user_id = v_uid AND squad_id = v_squad_id
  FOR UPDATE;

  IF NOT FOUND THEN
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

  IF length(v_norm_code) <> 6 THEN
    RAISE EXCEPTION 'Squad code must be 6 characters';
  END IF;

  SELECT id INTO v_target_id
  FROM public.squads
  WHERE code = v_norm_code;

  IF v_target_id IS NULL THEN
    RAISE EXCEPTION 'Squad code not found';
  END IF;

  SELECT squad_id INTO v_current_squad_id
  FROM public.squad_members
  WHERE user_id = v_uid;

  -- Lock involved squad row(s) in deterministic UUID order to prevent deadlocks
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

REVOKE ALL ON FUNCTION public.join_squad(text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.leave_squad() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.join_squad(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.leave_squad() TO authenticated;
