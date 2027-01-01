import { useMemo, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  Eye,
  Link2,
  LogOut,
  Minus,
  Share2,
  TrendingDown,
  TrendingUp,
  UserPlus,
  Users,
} from 'lucide-react';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { ProgressRing } from '../../components/ProgressRing';
import { SurfaceCard } from '../../components/SurfaceCard';
import { useWorkspace } from '../../context/WorkspaceContext';
import { copyTextReliably, playChime } from '../../lib/audio';
import { CORE_HABITS_META } from '../../lib/constants';
import { buildSquadInviteUrl } from '../../lib/inviteLinks';
import {
  computeSquadComparison,
  type SquadComparisonRange,
} from '../../lib/scoring';
import { SquadCurveChart } from './SquadCurveChart';

interface SquadViewProps {
  onViewToday: () => void;
}

export function SquadView({ onViewToday }: SquadViewProps) {
  const {
    currentUserId,
    myProfile,
    squad,
    squadMembers,
    datasetsByUser,
    selectedDate,
    setViewingUserId,
    createSquad,
    joinSquad,
    leaveSquad,
    showToast,
  } = useWorkspace();

  const [days, setDays] = useState<SquadComparisonRange>(7);
  const [joinCode, setJoinCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const inviteInfo = useMemo(
    () => (squad ? buildSquadInviteUrl(squad.code) : null),
    [squad]
  );

  const memberIds = useMemo(() => {
    const others = squadMembers
      .map((m) => m.userId)
      .filter((uid) => uid !== currentUserId)
      .slice(0, 2);
    return [currentUserId, ...others];
  }, [currentUserId, squadMembers]);

  const comparison = useMemo(() => {
    const members = memberIds
      .map((uid) => {
        const ds = datasetsByUser[uid];
        if (!ds) return null;
        return {
          userId: uid,
          displayName: ds.profile.displayName || 'Founder',
          dataset: ds,
        };
      })
      .filter((m): m is NonNullable<typeof m> => m !== null);
    return computeSquadComparison(members, selectedDate, days);
  }, [memberIds, datasetsByUser, selectedDate, days]);

  const handleCreate = async () => {
    setError(null);
    setBusy(true);
    const res = await createSquad();
    setBusy(false);
    if (!res.ok) setError(res.error || 'Could not create squad.');
    else playChime('celebrate', myProfile.soundMuted);
  };

  const handleJoin = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (joinCode.trim().length !== 6) {
      setError('Enter a 6-character Squad Code.');
      return;
    }
    setBusy(true);
    const res = await joinSquad(joinCode);
    setBusy(false);
    if (!res.ok) setError(res.error || 'Could not join squad.');
    else {
      setJoinCode('');
      playChime('celebrate', myProfile.soundMuted);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.18em]" style={{ color: 'var(--accent)' }}>
            Real-Time Accountability · {memberIds.length}/3 Founders Linked · Read-Only Isolation
          </p>
          <h1 className="font-editorial text-3xl font-semibold">3-Founder Squad</h1>
        </div>
        {squad && (
          <button
            type="button"
            onClick={() => setConfirmLeave(true)}
            className="px-3.5 py-2 rounded-xl text-xs font-semibold border flex items-center gap-1.5"
            style={{ borderColor: 'var(--border-subtle)', color: 'var(--danger)' }}
          >
            <LogOut className="w-3.5 h-3.5" /> Leave Squad
          </button>
        )}
      </div>

      {error && (
        <div
          role="alert"
          className="p-3 rounded-xl border text-xs font-semibold"
          style={{ borderColor: 'var(--danger)', color: 'var(--danger)', background: 'rgba(197, 48, 48, 0.08)' }}
        >
          {error}
        </div>
      )}

      {/* 1. 3-PERSON PERFORMANCE CURVE (IMPROVING VS. DECLINING) */}
      <SquadCurveChart
        dates={comparison.dates}
        days={days}
        onChangeDays={setDays}
        series={comparison.series}
      />

      {/* 2. SIDE-BY-SIDE 3-FOUNDER STATUS & UPGRADE CARDS */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[0, 1, 2].map((slotIdx) => {
          const item = comparison.series[slotIdx];
          if (!item) {
            return (
              <SurfaceCard
                key={slotIdx}
                className="p-6 flex flex-col items-center justify-center text-center gap-2 min-h-[240px]"
              >
                <UserPlus className="w-6 h-6" style={{ color: 'var(--text-muted)' }} />
                <p className="text-xs font-semibold">Open Founder Seat ({slotIdx + 1}/3)</p>
                <p className="text-[11px] max-w-[220px]" style={{ color: 'var(--text-muted)' }}>
                  Once your co-founder creates a Username + Password account, they auto-link here in real time.
                </p>
              </SurfaceCard>
            );
          }

          const ds = datasetsByUser[item.userId];
          const isMe = item.userId === currentUserId;
          const trendColor =
            item.trendLabel === 'Improving'
              ? 'var(--success)'
              : item.trendLabel === 'Declining'
                ? 'var(--danger)'
                : 'var(--text-muted)';
          const deltaLabel =
            item.trendDelta.pct > 0 ? `+${item.trendDelta.pct}%` : `${item.trendDelta.pct}%`;

          return (
            <SurfaceCard key={item.userId} bento tileIndex={slotIdx} className="p-4 flex flex-col justify-between gap-3">
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: item.color }} />
                      <p className="text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--accent)' }}>
                        {isMe ? 'Your Workspace' : 'Squadmate · Read-Only'}
                      </p>
                    </div>
                    <h3 className="font-editorial text-2xl font-semibold mt-0.5">{item.displayName}</h3>
                  </div>
                  <ProgressRing pct={item.todayEval.corePct} size={58} stroke={5} color={item.color} />
                </div>

                {/* Improving / Declining / Steady pill */}
                <div
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border tabular-nums"
                  style={{
                    color: trendColor,
                    borderColor: 'var(--border-subtle)',
                    background: 'var(--bg-elevated)',
                  }}
                >
                  {item.trendLabel === 'Improving' ? (
                    <TrendingUp className="w-3.5 h-3.5" />
                  ) : item.trendLabel === 'Declining' ? (
                    <TrendingDown className="w-3.5 h-3.5" />
                  ) : (
                    <Minus className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {item.trendLabel} ({deltaLabel} vs prior {days}D)
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="p-2.5 rounded-xl" style={{ background: 'var(--bg-elevated)' }}>
                    <p className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                      Today Core
                    </p>
                    <p className="font-bold tabular-nums">
                      {item.todayEval.metCount}/{item.todayEval.totalCore} ({item.todayEval.volumeScore} pts)
                    </p>
                  </div>
                  <div className="p-2.5 rounded-xl" style={{ background: 'var(--bg-elevated)' }}>
                    <p className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                      {days}D Avg · 30D Steady
                    </p>
                    <p className="font-bold tabular-nums" title="30-day Never-Miss-Twice consistency">
                      {item.currentAvgCorePct}% · {item.consistencyPct30d !== null ? `${item.consistencyPct30d}%` : '--'}
                    </p>
                  </div>
                  <div className="p-2.5 rounded-xl" style={{ background: 'var(--bg-elevated)' }}>
                    <p className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                      Streak · Skills
                    </p>
                    <p className="font-bold tabular-nums">
                      {item.strongStreak}d · {item.skillsMastered}/{item.skillsTotal}
                    </p>
                  </div>
                  <div className="p-2.5 rounded-xl" style={{ background: 'var(--bg-elevated)' }}>
                    <p className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                      Books · Sharing
                    </p>
                    <p className="font-bold tabular-nums">
                      {item.booksFinished}/{item.booksTotal} ·{' '}
                      {ds?.profile.shareJournal || ds?.profile.shareMoney
                        ? `${ds.profile.shareJournal ? 'J' : ''}${ds.profile.shareMoney ? 'M' : ''}`
                        : 'Core'}
                    </p>
                  </div>
                </div>

                {/* Best upgrade & Needs focus callouts */}
                <div className="space-y-1 text-[11px]">
                  <p style={{ color: 'var(--text-muted)' }}>
                    <span className="font-semibold" style={{ color: 'var(--success)' }}>
                      Upgrading:
                    </span>{' '}
                    {item.bestUpgradeHabit
                      ? `${item.bestUpgradeHabit.label} (+${item.bestUpgradeHabit.deltaPct}%)`
                      : 'Log 2+ days to detect upgrades'}
                  </p>
                  <p style={{ color: 'var(--text-muted)' }}>
                    <span className="font-semibold" style={{ color: 'var(--warning)' }}>
                      Needs Focus:
                    </span>{' '}
                    {item.topSlipHabit
                      ? `${item.topSlipHabit.label} (${item.topSlipHabit.pct}% 7D)`
                      : 'All habits on track'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setViewingUserId(item.userId);
                  onViewToday();
                }}
                className="w-full py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5"
                style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
              >
                <Eye className="w-3.5 h-3.5" />{' '}
                {isMe ? 'Open My Dashboard' : `View ${item.displayName} (Read-Only)`}
              </button>
            </SurfaceCard>
          );
        })}
      </div>

      {/* 3. ALL 3 FOUNDERS · 9 CORE HABITS SIDE-BY-SIDE MATRIX */}
      <SurfaceCard className="p-5 sm:p-6 space-y-3">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.18em]" style={{ color: 'var(--accent)' }}>
            Everything Listed · Today &amp; Last 7 Days
          </p>
          <h2 className="font-editorial text-2xl font-semibold">
            All 3 Founders · {CORE_HABITS_META.length} Core Habits
          </h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs min-w-[540px]">
            <thead>
              <tr className="border-b" style={{ borderColor: 'var(--border-subtle)' }}>
                <th className="py-2.5 pr-3 font-semibold" style={{ color: 'var(--text-muted)' }}>
                  Habit (Rule)
                </th>
                {[0, 1, 2].map((slotIdx) => {
                  const s = comparison.series[slotIdx];
                  return (
                    <th key={slotIdx} className="py-2.5 px-3 font-semibold">
                      {s ? (
                        <span className="inline-flex items-center gap-1.5">
                          <span className="w-2 h-2 rounded-full" style={{ background: s.color }} />
                          <span>{s.displayName}</span>
                        </span>
                      ) : (
                        <span style={{ color: 'var(--text-muted)' }}>Seat {slotIdx + 1}</span>
                      )}
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {CORE_HABITS_META.map((h) => (
                <tr key={h.id} className="border-b last:border-b-0" style={{ borderColor: 'var(--border-subtle)' }}>
                  <td className="py-2.5 pr-3">
                    <p className="font-semibold">{h.label}</p>
                    <p className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                      {h.rule}
                    </p>
                  </td>
                  {[0, 1, 2].map((slotIdx) => {
                    const s = comparison.series[slotIdx];
                    if (!s) {
                      return (
                        <td key={slotIdx} className="py-2.5 px-3" style={{ color: 'var(--text-muted)' }}>
                          —
                        </td>
                      );
                    }
                    const cell = s.todayHabitValues[h.id];
                    const hits = s.weekHabitHits[h.id];
                    return (
                      <td key={s.userId} className="py-2.5 px-3 tabular-nums">
                        <div className="flex items-center gap-2">
                          <span
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold"
                            style={
                              cell.met
                                ? { background: 'var(--accent-soft)', color: 'var(--success)' }
                                : { background: 'var(--bg-elevated)', color: 'var(--text-muted)' }
                            }
                          >
                            {cell.met && <Check className="w-3 h-3" />}
                            {cell.display}
                          </span>
                          <span className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                            {hits}/7d
                          </span>
                        </div>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </SurfaceCard>

      {/* 4. SQUAD CODE & INVITE PANEL */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <SurfaceCard className="p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4" style={{ color: 'var(--accent)' }} />
            <h2 className="font-editorial text-xl font-semibold">Your Squad Code</h2>
          </div>

          {squad && inviteInfo ? (
            <>
              <div
                className="p-4 rounded-2xl text-center space-y-2 border"
                style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-strong)' }}
              >
                <p className="font-mono-num text-2xl font-bold tracking-[0.26em]" style={{ color: 'var(--accent)' }}>
                  {squad.code}
                </p>
                <p
                  data-testid="squad-invite-url"
                  className="text-[11px] font-mono-num break-all px-2.5 py-1.5 rounded-lg border"
                  style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
                >
                  {inviteInfo.url}
                </p>
                <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  {memberIds.length} / 3 seats filled · Opening this link auto-links your friend into an open seat
                </p>
              </div>

              {inviteInfo.isLocalOnly && (
                <div
                  role="note"
                  className="p-3 rounded-xl border text-[11px] flex items-start gap-2 leading-relaxed"
                  style={{
                    background: 'color-mix(in srgb, var(--warning) 10%, var(--bg-elevated))',
                    borderColor: 'color-mix(in srgb, var(--warning) 40%, var(--border-subtle))',
                    color: 'var(--text-primary)',
                  }}
                >
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--warning)' }} />
                  <span>
                    Currently running on <strong>localhost</strong>, which only opens on this computer. Publish online (Netlify or GitHub Pages) to get a public HTTPS link your friends can open on any laptop or phone.
                  </span>
                </div>
              )}

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    const ok = await copyTextReliably(inviteInfo.url);
                    if (!ok) {
                      showToast(`Could not copy automatically. Share this link: ${inviteInfo.url}`);
                      return;
                    }
                    playChime('tick', myProfile.soundMuted);
                    setCopiedLink(true);
                    window.setTimeout(() => setCopiedLink(false), 2200);
                    showToast(
                      inviteInfo.isLocalOnly
                        ? 'Copied localhost link — deploy online so friends can open it.'
                        : 'Invite link copied. Send it to your friends.'
                    );
                  }}
                  className="flex-1 min-w-[140px] py-2.5 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5"
                  style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
                >
                  {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Link2 className="w-3.5 h-3.5" />}
                  {copiedLink ? 'Link Copied' : 'Copy Invite Link'}
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    const ok = await copyTextReliably(squad.code);
                    showToast(ok ? `Copied Squad Code ${squad.code}` : `Squad Code: ${squad.code}`);
                  }}
                  className="py-2.5 px-3 rounded-xl text-xs font-semibold border flex items-center justify-center gap-1.5"
                  style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
                >
                  <Copy className="w-3.5 h-3.5" /> Copy Code
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const msg = inviteInfo.isLocalOnly
                      ? `Join our 3-Founder Life OS squad! Enter Squad Code: ${squad.code}`
                      : `Join our 3-Founder Life OS squad on laptop or phone: ${inviteInfo.url} (Squad Code: ${squad.code})`;
                    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');
                  }}
                  className="flex-1 min-w-[140px] py-2.5 px-3 rounded-xl text-xs font-semibold border flex items-center justify-center gap-1.5"
                  style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
                >
                  <Share2 className="w-3.5 h-3.5" /> Share via WhatsApp
                </button>
              </div>

              {memberIds.length < 3 && (
                <div
                  className="p-3 rounded-xl border text-[11px] space-y-1 leading-relaxed"
                  style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
                >
                  <p className="font-semibold" style={{ color: 'var(--text-primary)' }}>
                    How your {3 - memberIds.length} {3 - memberIds.length === 1 ? 'friend joins' : 'friends join'} (30 seconds)
                  </p>
                  <p>1. Send them the link above on WhatsApp or DM (works on any phone or laptop).</p>
                  <p>2. They open it, pick a Display Name, Username, and Password — code <strong className="font-mono-num" style={{ color: 'var(--text-primary)' }}>{squad.code}</strong> is already filled in.</p>
                  <p>3. They auto-link into an open seat here with read-only squad comparison enforced by Postgres.</p>
                </div>
              )}
            </>
          ) : (
            <div className="space-y-3">
              <p className="text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                Create a squad to generate a 6-character code for your 2 friends, or join their existing code on the right.
              </p>
              <button
                type="button"
                disabled={busy}
                onClick={handleCreate}
                className="w-full py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-60"
                style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
              >
                <UserPlus className="w-3.5 h-3.5" /> Create 3-Founder Squad
              </button>
            </div>
          )}
        </SurfaceCard>

        <SurfaceCard className="p-5 flex flex-col justify-between gap-3">
          <div className="space-y-2">
            <h2 className="font-editorial text-xl font-semibold">Join Existing Squad</h2>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
              Enter a friend&apos;s 6-character code if switching squads. Switching keeps 100% of your personal habits, skills, books, and journal entries intact.
            </p>
          </div>
          <form onSubmit={handleJoin} className="flex gap-2">
            <input
              maxLength={6}
              placeholder="6-CHAR CODE"
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
              className="flex-1 px-3.5 py-2.5 rounded-xl border text-xs font-mono-num uppercase tracking-[0.2em] outline-none"
              style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
            />
            <button
              type="submit"
              disabled={busy}
              className="px-5 py-2.5 rounded-xl text-xs font-bold disabled:opacity-60"
              style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
            >
              Join
            </button>
          </form>
        </SurfaceCard>
      </div>

      <ConfirmDialog
        open={confirmLeave}
        title="Leave this squad?"
        description="You will lose read-only visibility of your squadmates, and they will no longer see your dashboard. 100% of your personal data stays untouched."
        confirmLabel="Leave Squad"
        destructive
        onConfirm={() => void leaveSquad()}
        onClose={() => setConfirmLeave(false)}
      />
    </div>
  );
}
