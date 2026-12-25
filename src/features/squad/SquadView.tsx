import { useState, type FormEvent } from 'react';
import { Copy, Eye, LogOut, Share2, UserPlus, Users } from 'lucide-react';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { ProgressRing } from '../../components/ProgressRing';
import { SurfaceCard } from '../../components/SurfaceCard';
import { useWorkspace } from '../../context/WorkspaceContext';
import { copyTextReliably, playChime } from '../../lib/audio';
import { computeWeeklyAnalytics, evaluateDay, getDayLogSafe } from '../../lib/scoring';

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

  const [joinCode, setJoinCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmLeave, setConfirmLeave] = useState(false);

  const memberIds = (() => {
    const others = squadMembers
      .map((m) => m.userId)
      .filter((uid) => uid !== currentUserId)
      .slice(0, 2);
    return [currentUserId, ...others];
  })();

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
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.18em]" style={{ color: 'var(--accent)' }}>
            Real-Time Accountability · Max 3 Founders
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

      {/* Squad Code + Join Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <SurfaceCard className="p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4" style={{ color: 'var(--accent)' }} />
            <h2 className="font-editorial text-xl font-semibold">Your Squad Code</h2>
          </div>

          {squad ? (
            <>
              <div
                className="p-4 rounded-2xl text-center space-y-2 border"
                style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-strong)' }}
              >
                <p className="font-mono-num text-3xl font-bold tracking-[0.26em]" style={{ color: 'var(--accent)' }}>
                  {squad.code}
                </p>
                <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  {memberIds.length} / 3 seats filled · Read-only viewing enforced in Postgres RLS
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    await copyTextReliably(squad.code);
                    showToast(`Copied Squad Code ${squad.code}`);
                  }}
                  className="flex-1 py-2.5 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5"
                  style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
                >
                  <Copy className="w-3.5 h-3.5" /> Copy Code
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const url = typeof window !== 'undefined' ? window.location.origin : '';
                    const msg = `Join our 3-Founder Life OS squad! Open ${url} and enter Squad Code: ${squad.code}`;
                    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank', 'noopener');
                  }}
                  className="flex-1 py-2.5 px-3 rounded-xl text-xs font-semibold border flex items-center justify-center gap-1.5"
                  style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
                >
                  <Share2 className="w-3.5 h-3.5" /> Invite via WhatsApp
                </button>
              </div>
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
              Enter a friend&apos;s 6-character code. Switching squads keeps 100% of your personal habits, skills, books, and journal entries intact.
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

      {/* Live Side-by-Side 3-Founder Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[0, 1, 2].map((slotIdx) => {
          const uid = memberIds[slotIdx];
          if (!uid) {
            return (
              <SurfaceCard key={slotIdx} className="p-6 flex flex-col items-center justify-center text-center gap-2 min-h-[220px]">
                <UserPlus className="w-6 h-6" style={{ color: 'var(--text-muted)' }} />
                <p className="text-xs font-semibold">Open Founder Seat ({slotIdx + 1}/3)</p>
                <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  Share your Squad Code so your co-founder appears here live.
                </p>
              </SurfaceCard>
            );
          }

          const ds = datasetsByUser[uid];
          if (!ds) return null;
          const ev = evaluateDay(getDayLogSafe(ds.logsByDate, selectedDate));
          const wk = computeWeeklyAnalytics(ds.logsByDate, selectedDate);
          const mastered = ds.skills.filter((s) => s.completed).length;
          const isMe = uid === currentUserId;

          return (
            <SurfaceCard key={uid} className="p-5 flex flex-col justify-between gap-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--accent)' }}>
                    {isMe ? 'Your Workspace' : 'Squadmate · Read-Only'}
                  </p>
                  <h3 className="font-editorial text-2xl font-semibold">{ds.profile.displayName}</h3>
                </div>
                <ProgressRing pct={ev.corePct} size={60} stroke={5} />
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="p-2.5 rounded-xl" style={{ background: 'var(--bg-elevated)' }}>
                  <p className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                    Today Core
                  </p>
                  <p className="font-bold tabular-nums">
                    {ev.metCount}/{ev.totalCore} ({ev.volumeScore} pts)
                  </p>
                </div>
                <div className="p-2.5 rounded-xl" style={{ background: 'var(--bg-elevated)' }}>
                  <p className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                    7D Volume WoW
                  </p>
                  <p
                    className="font-bold tabular-nums"
                    style={{
                      color:
                        wk.wowDelta.status === 'up'
                          ? 'var(--success)'
                          : wk.wowDelta.status === 'down'
                            ? 'var(--danger)'
                            : 'var(--text-primary)',
                    }}
                  >
                    {wk.wowDelta.pct > 0 ? `+${wk.wowDelta.pct}%` : `${wk.wowDelta.pct}%`}
                  </p>
                </div>
                <div className="p-2.5 rounded-xl" style={{ background: 'var(--bg-elevated)' }}>
                  <p className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                    Skills Mastered
                  </p>
                  <p className="font-bold tabular-nums">
                    {mastered} / {ds.skills.length}
                  </p>
                </div>
                <div className="p-2.5 rounded-xl" style={{ background: 'var(--bg-elevated)' }}>
                  <p className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                    Sharing
                  </p>
                  <p className="font-bold">
                    {ds.profile.shareJournal ? 'J ' : ''}
                    {ds.profile.shareMoney ? 'M' : ''}
                    {!ds.profile.shareJournal && !ds.profile.shareMoney ? 'Core Only' : ''}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setViewingUserId(uid);
                  onViewToday();
                }}
                className="w-full py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5"
                style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
              >
                <Eye className="w-3.5 h-3.5" /> {isMe ? 'Open My Dashboard' : `View ${ds.profile.displayName} (Read-Only)`}
              </button>
            </SurfaceCard>
          );
        })}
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
