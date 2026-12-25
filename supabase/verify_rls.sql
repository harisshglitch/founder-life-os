-- Reproducible RLS, Privacy Toggle, and 3-Member Squad Cap Verification (always rolled back)
BEGIN;
DO $$
DECLARE
  uid_a uuid := '11111111-1111-4111-8111-111111111111';
  uid_b uuid := '22222222-2222-4222-8222-222222222222';
  uid_c uuid := '33333333-3333-4333-8333-333333333333';
  uid_d uuid := '44444444-4444-4444-8444-444444444444';
  v_squad jsonb;
  v_code text;
  v_cnt integer;
  v_err text;
BEGIN
  INSERT INTO auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  VALUES
    (uid_a, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'a@test.local', 'x', now(), '{}', '{"display_name":"Founder A"}', now(), now()),
    (uid_b, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'b@test.local', 'x', now(), '{}', '{"display_name":"Founder B"}', now(), now()),
    (uid_c, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'c@test.local', 'x', now(), '{}', '{"display_name":"Founder C"}', now(), now()),
    (uid_d, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'd@test.local', 'x', now(), '{}', '{"display_name":"Outsider D"}', now(), now());

  SET LOCAL ROLE authenticated;
  PERFORM set_config('request.jwt.claim.sub', uid_a::text, true);

  v_squad := public.create_squad();
  v_code := v_squad->>'code';
  IF length(v_code) <> 6 THEN RAISE EXCEPTION 'Expected 6-char squad code'; END IF;

  INSERT INTO public.daily_logs (user_id, log_date, water_l, gym_done) VALUES (uid_a, '2026-12-25', 3.5, true);
  INSERT INTO public.skills (user_id, name, category) VALUES (uid_a, 'Postgres RLS', 'Tech & Engineering');
  INSERT INTO public.books (user_id, title, total_pages, current_pages) VALUES (uid_a, 'DDIA', 500, 120);
  INSERT INTO public.journal_entries (user_id, entry_date, free_text) VALUES (uid_a, '2026-12-25', 'Secret thoughts');
  INSERT INTO public.money_entries (user_id, entry_date, entry_type, amount, category) VALUES (uid_a, '2026-12-25', 'expense', 500, 'Food & Dining');
  INSERT INTO public.savings_jars (user_id, name, target_amount, current_amount) VALUES (uid_a, 'Emergency', 10000, 2500);
  INSERT INTO public.money_no_spend_days (user_id, log_date) VALUES (uid_a, '2026-12-24');

  PERFORM set_config('request.jwt.claim.sub', uid_b::text, true);
  PERFORM public.join_squad(v_code);
  INSERT INTO public.daily_logs (user_id, log_date, water_l) VALUES (uid_b, '2026-12-25', 3.0);
  INSERT INTO public.journal_entries (user_id, entry_date, free_text) VALUES (uid_b, '2026-12-25', 'B private note');

  PERFORM set_config('request.jwt.claim.sub', uid_c::text, true);
  PERFORM public.join_squad(v_code);

  PERFORM set_config('request.jwt.claim.sub', uid_d::text, true);
  BEGIN
    PERFORM public.join_squad(v_code);
    RAISE EXCEPTION 'FAIL: 4th user should have been blocked';
  EXCEPTION WHEN OTHERS THEN
    v_err := SQLERRM;
    IF v_err NOT LIKE '%max 3 members%' THEN RAISE EXCEPTION 'Unexpected error: %', v_err; END IF;
  END;

  SELECT count(*) INTO v_cnt FROM public.daily_logs WHERE user_id = uid_a;
  IF v_cnt <> 0 THEN RAISE EXCEPTION 'FAIL: Outsider saw daily_logs'; END IF;
  SELECT count(*) INTO v_cnt FROM public.squads;
  IF v_cnt <> 0 THEN RAISE EXCEPTION 'FAIL: Outsider saw squads'; END IF;

  PERFORM set_config('request.jwt.claim.sub', uid_b::text, true);
  SELECT count(*) INTO v_cnt FROM public.daily_logs WHERE user_id = uid_a;
  IF v_cnt <> 1 THEN RAISE EXCEPTION 'FAIL: Squadmate B did not see A daily_logs'; END IF;
  SELECT count(*) INTO v_cnt FROM public.journal_entries WHERE user_id = uid_a;
  IF v_cnt <> 0 THEN RAISE EXCEPTION 'FAIL: Squadmate B saw private journal_entries'; END IF;
  SELECT count(*) INTO v_cnt FROM public.money_entries WHERE user_id = uid_a;
  IF v_cnt <> 0 THEN RAISE EXCEPTION 'FAIL: Squadmate B saw private money_entries'; END IF;
  SELECT count(*) INTO v_cnt FROM public.savings_jars WHERE user_id = uid_a;
  IF v_cnt <> 0 THEN RAISE EXCEPTION 'FAIL: Squadmate B saw private savings_jars'; END IF;
  SELECT count(*) INTO v_cnt FROM public.money_no_spend_days WHERE user_id = uid_a;
  IF v_cnt <> 0 THEN RAISE EXCEPTION 'FAIL: Squadmate B saw private money_no_spend_days'; END IF;

  UPDATE public.daily_logs SET water_l = 0 WHERE user_id = uid_a;
  GET DIAGNOSTICS v_cnt = ROW_COUNT;
  IF v_cnt <> 0 THEN RAISE EXCEPTION 'FAIL: Squadmate B updated User A daily_logs'; END IF;
  DELETE FROM public.daily_logs WHERE user_id = uid_a;
  GET DIAGNOSTICS v_cnt = ROW_COUNT;
  IF v_cnt <> 0 THEN RAISE EXCEPTION 'FAIL: Squadmate B deleted User A daily_logs'; END IF;

  PERFORM set_config('request.jwt.claim.sub', uid_a::text, true);
  UPDATE public.profiles SET share_journal = true, share_money = true WHERE user_id = uid_a;

  PERFORM set_config('request.jwt.claim.sub', uid_b::text, true);
  SELECT count(*) INTO v_cnt FROM public.journal_entries WHERE user_id = uid_a;
  IF v_cnt <> 1 THEN RAISE EXCEPTION 'FAIL: Squadmate B did not see shared journal_entries'; END IF;
  SELECT count(*) INTO v_cnt FROM public.money_no_spend_days WHERE user_id = uid_a;
  IF v_cnt <> 1 THEN RAISE EXCEPTION 'FAIL: Squadmate B did not see shared money_no_spend_days'; END IF;

  PERFORM public.leave_squad();
  SELECT count(*) INTO v_cnt FROM public.daily_logs WHERE user_id = uid_b;
  IF v_cnt <> 1 THEN RAISE EXCEPTION 'FAIL: B lost own daily_logs on leave_squad'; END IF;
  SELECT count(*) INTO v_cnt FROM public.daily_logs WHERE user_id = uid_a;
  IF v_cnt <> 0 THEN RAISE EXCEPTION 'FAIL: B still saw A after leave_squad'; END IF;
END
$$;
ROLLBACK;
