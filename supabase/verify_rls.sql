-- Comprehensive RLS, Privacy Toggle, Cross-Tenant FK, Anon Denial, and Squad Ownership Verification
-- Always executed inside a rolled-back transaction (zero persistent test rows).
-- Run via Supabase SQL Editor or MCP execute_sql after migrations.
BEGIN;
DO $$
DECLARE
  uid_a uuid := '11111111-1111-4111-8111-111111111111';
  uid_b uuid := '22222222-2222-4222-8222-222222222222';
  uid_c uuid := '33333333-3333-4333-8333-333333333333';
  uid_d uuid := '44444444-4444-4444-8444-444444444444';
  v_squad jsonb;
  v_squad_id uuid;
  v_code text;
  v_skill_a uuid;
  v_owner uuid;
  v_cnt integer;
  v_err text;
BEGIN
  INSERT INTO auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  VALUES
    (uid_a, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'a@test.local', 'x', now(), '{}', '{"display_name":"Founder A"}', now(), now()),
    (uid_b, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'b@test.local', 'x', now(), '{}', '{"display_name":"Founder B"}', now(), now()),
    (uid_c, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'c@test.local', 'x', now(), '{}', '{"display_name":"Founder C"}', now(), now()),
    (uid_d, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'd@test.local', 'x', now(), '{}', '{"display_name":"Outsider D"}', now(), now());

  -- 1. User A creates squad and inserts personal + private data
  SET LOCAL ROLE authenticated;
  PERFORM set_config('request.jwt.claim.sub', uid_a::text, true);

  v_squad := public.create_squad();
  v_squad_id := (v_squad->>'id')::uuid;
  v_code := v_squad->>'code';
  IF length(v_code) <> 6 THEN RAISE EXCEPTION 'Expected 6-char squad code'; END IF;

  INSERT INTO public.skills (user_id, name, category)
  VALUES (uid_a, 'Postgres RLS', 'Tech & Engineering')
  RETURNING id INTO v_skill_a;

  INSERT INTO public.daily_logs (user_id, log_date, water_l, gym_done, extra_skill_id)
  VALUES (uid_a, '2026-12-25', 3.5, true, v_skill_a);
  INSERT INTO public.books (user_id, title, total_pages, current_pages)
  VALUES (uid_a, 'DDIA', 500, 120);
  INSERT INTO public.journal_entries (user_id, entry_date, free_text)
  VALUES (uid_a, '2026-12-25', 'Secret thoughts');
  INSERT INTO public.money_entries (user_id, entry_date, entry_type, amount, category)
  VALUES (uid_a, '2026-12-25', 'expense', 500, 'Food & Dining');
  INSERT INTO public.savings_jars (user_id, name, target_amount, current_amount)
  VALUES (uid_a, 'Emergency', 10000, 2500);
  INSERT INTO public.money_no_spend_days (user_id, log_date)
  VALUES (uid_a, '2026-12-24');

  -- 1b. Book upper-bound check rejects current_pages > total_pages
  BEGIN
    INSERT INTO public.books (user_id, title, total_pages, current_pages)
    VALUES (uid_a, 'Bad Pages', 100, 120);
    RAISE EXCEPTION 'FAIL: books_current_le_total should have rejected current_pages > total_pages';
  EXCEPTION WHEN check_violation THEN
    NULL;
  END;

  -- 2. User B and User C join squad (3/3 full)
  PERFORM set_config('request.jwt.claim.sub', uid_b::text, true);
  PERFORM public.join_squad(v_code);
  INSERT INTO public.daily_logs (user_id, log_date, water_l) VALUES (uid_b, '2026-12-25', 3.0);
  INSERT INTO public.journal_entries (user_id, entry_date, free_text) VALUES (uid_b, '2026-12-25', 'B private note');

  -- 2b. Cross-user extra_skill_id FK must be rejected even within the same squad
  BEGIN
    INSERT INTO public.daily_logs (user_id, log_date, extra_skill_id)
    VALUES (uid_b, '2026-12-26', v_skill_a);
    RAISE EXCEPTION 'FAIL: Cross-user extra_skill_id FK should have been rejected';
  EXCEPTION WHEN foreign_key_violation THEN
    NULL;
  END;

  -- 2c. Cross-user INSERT on daily_logs must be rejected by RLS WITH CHECK
  BEGIN
    INSERT INTO public.daily_logs (user_id, log_date, water_l)
    VALUES (uid_a, '2026-12-26', 1.0);
    RAISE EXCEPTION 'FAIL: Cross-user INSERT into daily_logs should have been rejected';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL;
  END;

  PERFORM set_config('request.jwt.claim.sub', uid_c::text, true);
  PERFORM public.join_squad(v_code);

  -- 3. 4th user D blocked atomically + cannot read squad or A rows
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

  -- 4. Squadmate B reads shared tables, gets 0 rows on private Journal & Money, cannot mutate A rows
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

  -- 5. User A enables share_journal + share_money: B reads all 4 tables, still CANNOT mutate any
  PERFORM set_config('request.jwt.claim.sub', uid_a::text, true);
  UPDATE public.profiles SET share_journal = true, share_money = true WHERE user_id = uid_a;

  PERFORM set_config('request.jwt.claim.sub', uid_b::text, true);
  SELECT count(*) INTO v_cnt FROM public.journal_entries WHERE user_id = uid_a;
  IF v_cnt <> 1 THEN RAISE EXCEPTION 'FAIL: Squadmate B did not see shared journal_entries'; END IF;
  SELECT count(*) INTO v_cnt FROM public.money_entries WHERE user_id = uid_a;
  IF v_cnt <> 1 THEN RAISE EXCEPTION 'FAIL: Squadmate B did not see shared money_entries'; END IF;
  SELECT count(*) INTO v_cnt FROM public.savings_jars WHERE user_id = uid_a;
  IF v_cnt <> 1 THEN RAISE EXCEPTION 'FAIL: Squadmate B did not see shared savings_jars'; END IF;
  SELECT count(*) INTO v_cnt FROM public.money_no_spend_days WHERE user_id = uid_a;
  IF v_cnt <> 1 THEN RAISE EXCEPTION 'FAIL: Squadmate B did not see shared money_no_spend_days'; END IF;

  UPDATE public.journal_entries SET free_text = 'tampered' WHERE user_id = uid_a;
  GET DIAGNOSTICS v_cnt = ROW_COUNT;
  IF v_cnt <> 0 THEN RAISE EXCEPTION 'FAIL: Squadmate B updated shared journal_entries'; END IF;
  DELETE FROM public.journal_entries WHERE user_id = uid_a;
  GET DIAGNOSTICS v_cnt = ROW_COUNT;
  IF v_cnt <> 0 THEN RAISE EXCEPTION 'FAIL: Squadmate B deleted shared journal_entries'; END IF;

  UPDATE public.money_entries SET amount = 0 WHERE user_id = uid_a;
  GET DIAGNOSTICS v_cnt = ROW_COUNT;
  IF v_cnt <> 0 THEN RAISE EXCEPTION 'FAIL: Squadmate B updated shared money_entries'; END IF;
  DELETE FROM public.money_entries WHERE user_id = uid_a;
  GET DIAGNOSTICS v_cnt = ROW_COUNT;
  IF v_cnt <> 0 THEN RAISE EXCEPTION 'FAIL: Squadmate B deleted shared money_entries'; END IF;

  UPDATE public.savings_jars SET current_amount = 0 WHERE user_id = uid_a;
  GET DIAGNOSTICS v_cnt = ROW_COUNT;
  IF v_cnt <> 0 THEN RAISE EXCEPTION 'FAIL: Squadmate B updated shared savings_jars'; END IF;
  DELETE FROM public.savings_jars WHERE user_id = uid_a;
  GET DIAGNOSTICS v_cnt = ROW_COUNT;
  IF v_cnt <> 0 THEN RAISE EXCEPTION 'FAIL: Squadmate B deleted shared savings_jars'; END IF;

  -- 6. Owner A leaves squad -> ownership transfers cleanly to B, A retains own data and loses B visibility
  PERFORM set_config('request.jwt.claim.sub', uid_a::text, true);
  PERFORM public.leave_squad();
  SELECT count(*) INTO v_cnt FROM public.daily_logs WHERE user_id = uid_a;
  IF v_cnt <> 1 THEN RAISE EXCEPTION 'FAIL: A lost own daily_logs on leave_squad'; END IF;
  SELECT count(*) INTO v_cnt FROM public.daily_logs WHERE user_id = uid_b;
  IF v_cnt <> 0 THEN RAISE EXCEPTION 'FAIL: A still saw B after leave_squad'; END IF;

  PERFORM set_config('request.jwt.claim.sub', uid_b::text, true);
  SELECT owner_id INTO v_owner FROM public.squads WHERE id = v_squad_id;
  IF v_owner <> uid_b THEN RAISE EXCEPTION 'FAIL: Expected owner_id to transfer to uid_b, got %', v_owner; END IF;
END
$$;

-- 7. anon role denied on tables and all 3 squad RPCs
RESET ROLE;
SET LOCAL ROLE anon;
DO $$
DECLARE
  v_cnt integer;
BEGIN
  PERFORM set_config('request.jwt.claim.sub', '', true);

  SELECT count(*) INTO v_cnt FROM public.daily_logs;
  IF v_cnt <> 0 THEN RAISE EXCEPTION 'FAIL: anon saw daily_logs rows'; END IF;

  BEGIN
    PERFORM public.create_squad();
    RAISE EXCEPTION 'FAIL: anon executed create_squad';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL;
  END;

  BEGIN
    PERFORM public.join_squad('ABCDEF');
    RAISE EXCEPTION 'FAIL: anon executed join_squad';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL;
  END;

  BEGIN
    PERFORM public.leave_squad();
    RAISE EXCEPTION 'FAIL: anon executed leave_squad';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL;
  END;
END
$$;
ROLLBACK;
