import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { SurfaceCard } from '../../components/SurfaceCard';
import { useWorkspace } from '../../context/WorkspaceContext';
import { playChime } from '../../lib/audio';
import { getISOWeekKey, getNextISOWeekKey } from '../../lib/dates';
import { computeWeeklyAnalytics, formatMinsToHm } from '../../lib/scoring';

export function SundayResetView() {
  const {
    activeData,
    viewingUserId,
    myProfile,
    selectedDate,
    isReadOnly,
    saveSundayReset,
    addWeeklyTask,
    showToast,
  } = useWorkspace();

  const weekKey = getISOWeekKey(selectedDate);
  const nextWeekKey = getNextISOWeekKey(weekKey);
  const existing = activeData.sundayResets[weekKey];

  const [wins, setWins] = useState(existing?.wins ?? '');
  const [slipped, setSlipped] = useState(existing?.slipped ?? '');
  const [adjustments, setAdjustments] = useState(existing?.adjustments ?? '');
  const [p1, setP1] = useState(existing?.topPriorities?.[0] ?? '');
  const [p2, setP2] = useState(existing?.topPriorities?.[1] ?? '');
  const [p3, setP3] = useState(existing?.topPriorities?.[2] ?? '');
  // Tracks unsaved local typing so a background refresh never clobbers what the founder is writing
  const dirtyRef = useRef(false);
  const [draftSavedAt, setDraftSavedAt] = useState<number | null>(null);

  // Reset local fields whenever the viewed founder or week changes
  useEffect(() => {
    dirtyRef.current = false;
    setDraftSavedAt(null);
  }, [viewingUserId, weekKey]);

  useEffect(() => {
    if (dirtyRef.current) return;
    setWins(existing?.wins ?? '');
    setSlipped(existing?.slipped ?? '');
    setAdjustments(existing?.adjustments ?? '');
    setP1(existing?.topPriorities?.[0] ?? '');
    setP2(existing?.topPriorities?.[1] ?? '');
    setP3(existing?.topPriorities?.[2] ?? '');
  }, [viewingUserId, weekKey, existing?.updatedAt, existing?.wins, existing?.slipped, existing?.adjustments, existing?.topPriorities]);

  // Debounced draft auto-save (keeps completedAt untouched until the founder explicitly saves)
  useEffect(() => {
    if (isReadOnly || !dirtyRef.current) return;
    const timer = window.setTimeout(() => {
      saveSundayReset({
        weekKey,
        wins,
        slipped,
        adjustments,
        topPriorities: [p1, p2, p3].map((x) => x.trim()).filter(Boolean),
        completedAt: existing?.completedAt ?? null,
      });
      dirtyRef.current = false;
      setDraftSavedAt(Date.now());
    }, 900);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wins, slipped, adjustments, p1, p2, p3]);

  const markDirty = <T,>(setter: (v: T) => void) => (v: T) => {
    dirtyRef.current = true;
    setter(v);
  };

  const weekly = useMemo(
    () => computeWeeklyAnalytics(activeData.logsByDate, selectedDate),
    [activeData.logsByDate, selectedDate]
  );

  const studyMins = useMemo(() => {
    const c = weekly.habitList.find((h) => h.id === 'college')?.thisRaw ?? 0;
    const e = weekly.habitList.find((h) => h.id === 'extra')?.thisRaw ?? 0;
    return c + e;
  }, [weekly.habitList]);
  const pagesRead = weekly.habitList.find((h) => h.id === 'reading')?.thisRaw ?? 0;

  const handleSave = (pushNextWeek: boolean) => {
    if (isReadOnly) return;
    const priorities = [p1, p2, p3].map((x) => x.trim()).filter(Boolean);
    dirtyRef.current = false;
    saveSundayReset({
      weekKey,
      wins,
      slipped,
      adjustments,
      topPriorities: priorities,
      completedAt: new Date().toISOString(),
    });
    if (pushNextWeek && priorities.length > 0) {
      // Never duplicate a priority that already exists in next week's tasks (case-insensitive)
      const existingTexts = new Set(
        activeData.weeklyTasks
          .filter((t) => t.weekKey === nextWeekKey)
          .map((t) => t.text.trim().toLowerCase())
      );
      const fresh = priorities.filter((p) => {
        const k = p.toLowerCase();
        if (existingTexts.has(k)) return false;
        existingTexts.add(k);
        return true;
      });
      fresh.forEach((p) => addWeeklyTask(nextWeekKey, p));
      showToast(
        fresh.length > 0
          ? `Saved Sunday Reset and pushed ${fresh.length} ${fresh.length === 1 ? 'priority' : 'priorities'} to ${nextWeekKey}.`
          : `Saved. These priorities are already in ${nextWeekKey}.`
      );
    } else {
      showToast(`Saved Sunday Reset for ${weekKey}.`);
    }
    playChime('celebrate', myProfile.soundMuted);
  };

  return (
    <div className="space-y-4">
      <div>
        <p className="text-[10px] font-bold uppercase tracking-[0.18em]" style={{ color: 'var(--accent)' }}>
          Weekly Ritual · {weekKey}
        </p>
        <h1 className="font-editorial text-3xl font-semibold">Sunday Reset</h1>
        {!isReadOnly && (
          <p className="text-[11px] mt-0.5" role="status" style={{ color: 'var(--text-muted)' }}>
            {existing?.completedAt
              ? 'Reset saved for this week. Edits auto-save.'
              : draftSavedAt
                ? 'Draft auto-saved.'
                : 'Drafts auto-save as you type.'}
          </p>
        )}
      </div>

      {/* Auto-computed Week Snapshot */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <SurfaceCard className="p-4">
          <p className="text-[10px] uppercase font-bold" style={{ color: 'var(--text-muted)' }}>
            7D Core Avg
          </p>
          <p className="font-editorial text-2xl font-bold mt-1">{weekly.avgCorePct}%</p>
        </SurfaceCard>
        <SurfaceCard className="p-4">
          <p className="text-[10px] uppercase font-bold" style={{ color: 'var(--text-muted)' }}>
            Volume vs Last Wk
          </p>
          <p className="font-editorial text-2xl font-bold mt-1">
            {weekly.wowDelta.pct > 0 ? `+${weekly.wowDelta.pct}%` : `${weekly.wowDelta.pct}%`}
          </p>
        </SurfaceCard>
        <SurfaceCard className="p-4">
          <p className="text-[10px] uppercase font-bold" style={{ color: 'var(--text-muted)' }}>
            Total Study + Extra
          </p>
          <p className="font-editorial text-2xl font-bold mt-1">{formatMinsToHm(studyMins)}</p>
        </SurfaceCard>
        <SurfaceCard className="p-4">
          <p className="text-[10px] uppercase font-bold" style={{ color: 'var(--text-muted)' }}>
            Pages Read (7D)
          </p>
          <p className="font-editorial text-2xl font-bold mt-1">{pagesRead} pg</p>
        </SurfaceCard>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <SurfaceCard className="p-5 space-y-3.5">
          <h2 className="font-editorial text-xl font-semibold">1. Reflect on {weekKey}</h2>
          <div>
            <label className="block text-xs font-semibold mb-1">Wins this week</label>
            <textarea
              rows={3}
              disabled={isReadOnly}
              placeholder="What shipped, clicked, or stayed consistent?"
              value={wins}
              onChange={(e) => markDirty(setWins)(e.target.value)}
              className="w-full p-3 rounded-xl border text-xs outline-none resize-none disabled:opacity-65"
              style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">What slipped &amp; why</label>
            <textarea
              rows={3}
              disabled={isReadOnly}
              placeholder="Root causes, friction points, or energy leaks..."
              value={slipped}
              onChange={(e) => markDirty(setSlipped)(e.target.value)}
              className="w-full p-3 rounded-xl border text-xs outline-none resize-none disabled:opacity-65"
              style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">One adjustment for next week</label>
            <textarea
              rows={2}
              disabled={isReadOnly}
              placeholder="Concrete system tweak to protect your #1 habit..."
              value={adjustments}
              onChange={(e) => markDirty(setAdjustments)(e.target.value)}
              className="w-full p-3 rounded-xl border text-xs outline-none resize-none disabled:opacity-65"
              style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
            />
          </div>
        </SurfaceCard>

        <SurfaceCard className="p-5 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <h2 className="font-editorial text-xl font-semibold">2. Top 3 Priorities for {nextWeekKey}</h2>
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              Pushing these adds them directly to {nextWeekKey}&apos;s Weekly Tasks inside Progress.
            </p>
            <input
              disabled={isReadOnly}
              placeholder="Priority 1 (Must ship)..."
              value={p1}
              onChange={(e) => markDirty(setP1)(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border text-xs outline-none disabled:opacity-65"
              style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
            />
            <input
              disabled={isReadOnly}
              placeholder="Priority 2..."
              value={p2}
              onChange={(e) => markDirty(setP2)(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border text-xs outline-none disabled:opacity-65"
              style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
            />
            <input
              disabled={isReadOnly}
              placeholder="Priority 3..."
              value={p3}
              onChange={(e) => markDirty(setP3)(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border text-xs outline-none disabled:opacity-65"
              style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
            />
          </div>

          {!isReadOnly && (
            <div className="flex flex-wrap gap-2 pt-2">
              <button
                type="button"
                onClick={() => handleSave(false)}
                className="px-4 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-1.5"
                style={{ background: 'var(--bg-elevated)' }}
              >
                <CheckCircle2 className="w-3.5 h-3.5" /> Save Reset
              </button>
              <button
                type="button"
                onClick={() => handleSave(true)}
                className="flex-1 px-4 py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5"
                style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
              >
                Push Priorities to Next Week <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </SurfaceCard>
      </div>
    </div>
  );
}
