-- Harden RPC grants against anon and add covering FK indexes
REVOKE ALL ON FUNCTION public.create_squad() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.join_squad(text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.leave_squad() FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.create_squad() TO authenticated;
GRANT EXECUTE ON FUNCTION public.join_squad(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.leave_squad() TO authenticated;

CREATE INDEX IF NOT EXISTS idx_daily_logs_extra_skill_id ON public.daily_logs(extra_skill_id) WHERE extra_skill_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_squads_owner_id ON public.squads(owner_id);
