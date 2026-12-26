import { useState, type FormEvent } from 'react';
import { Check, Trash2 } from 'lucide-react';
import { ProgressRing } from '../../components/ProgressRing';
import { SurfaceCard } from '../../components/SurfaceCard';
import { useWorkspace } from '../../context/WorkspaceContext';
import { MONTH_NAMES } from '../../lib/constants';
import { getISOWeekKey } from '../../lib/dates';
import {
  formatMinsToHm,
  type DayEvaluation,
  type MonthStats,
  type WeeklyAnalytics,
} from '../../lib/scoring';

interface StatusSubTabProps {
  todayEval: DayEvaluation;
  weekly: WeeklyAnalytics;
  monthStats: MonthStats;
  matrixMonth: number;
}

export function StatusSubTab({ todayEval, weekly, monthStats, matrixMonth }: StatusSubTabProps) {
  const {
    activeData,
    selectedDate,
    isReadOnly,
    addWeeklyTask,
    toggleWeeklyTask,
    deleteWeeklyTask,
  } = useWorkspace();

  const [weeklyText, setWeeklyText] = useState('');
  const currentWeekKey = getISOWeekKey(selectedDate);
  const currentWeeklyTasks = activeData.weeklyTasks.filter((t) => t.weekKey === currentWeekKey);

  const masteredCount = activeData.skills.filter((s) => s.completed).length;
  const skillsPct = activeData.skills.length
    ? Math.round((masteredCount / activeData.skills.length) * 100)
    : 0;

  const handleAddWeekly = (e: FormEvent) => {
    e.preventDefault();
    if (isReadOnly || !weeklyText.trim()) return;
    addWeeklyTask(currentWeekKey, weeklyText);
    setWeeklyText('');
  };

  return (
    <div className="space-y-4">
      {/* 4 Summary Rings */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
        <SurfaceCard bento tileIndex={0} className="p-4 flex items-center justify-between gap-2.5">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--accent)' }}>
              Today Core
            </p>
            <p className="font-editorial text-2xl font-semibold mt-1">{todayEval.corePct}%</p>
            <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
              {todayEval.metCount}/{todayEval.totalCore} met
            </p>
          </div>
          <ProgressRing pct={todayEval.corePct} size={60} />
        </SurfaceCard>

        <SurfaceCard bento tileIndex={1} className="p-4 flex items-center justify-between gap-2.5">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--accent)' }}>
              7D Volume vs Last Wk
            </p>
            <p
              className="font-editorial text-2xl font-semibold mt-1 tabular-nums"
              style={{
                color:
                  weekly.wowDelta.status === 'up'
                    ? 'var(--success)'
                    : weekly.wowDelta.status === 'down'
                      ? 'var(--danger)'
                      : 'var(--text-primary)',
              }}
            >
              {weekly.wowDelta.pct > 0 ? `+${weekly.wowDelta.pct}%` : `${weekly.wowDelta.pct}%`}
            </p>
            <p className="text-[11px] tabular-nums" style={{ color: 'var(--text-muted)' }}>
              {weekly.thisVol} vs {weekly.prevVol} pts
            </p>
          </div>
          <ProgressRing
            pct={weekly.avgCorePct}
            size={60}
            color={weekly.wowDelta.status === 'down' ? 'var(--danger)' : 'var(--success)'}
          />
        </SurfaceCard>

        <SurfaceCard bento tileIndex={2} className="p-4 flex items-center justify-between gap-2.5">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--accent)' }}>
              {MONTH_NAMES[matrixMonth]}
            </p>
            <p className="font-editorial text-2xl font-semibold mt-1">{monthStats.monthAvg}%</p>
            <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
              Monthly average
            </p>
          </div>
          <ProgressRing pct={monthStats.monthAvg} size={60} color="#449e93" />
        </SurfaceCard>

        <SurfaceCard bento tileIndex={3} className="p-4 flex items-center justify-between gap-2.5">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--accent)' }}>
              Skills Mastery
            </p>
            <p className="font-editorial text-2xl font-semibold mt-1">{skillsPct}%</p>
            <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
              {masteredCount}/{activeData.skills.length} mastered
            </p>
          </div>
          <ProgressRing pct={skillsPct} size={60} color="#d9a43d" />
        </SurfaceCard>
      </div>

      {/* Week-over-Week Volume Table + Diagnostics */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <SurfaceCard className="p-5 space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-[10px] font-bold uppercase tracking-[0.16em]" style={{ color: 'var(--accent)' }}>
              Week-over-Week Volume (Last 7D vs Prior 7D)
            </p>
            <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
              Beyond-Min Weighted
            </span>
          </div>

          <div className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
            {weekly.habitList.map((h) => {
              const fmtRaw = (val: number) => {
                if (h.id === 'college' || h.id === 'extra' || h.id === 'phone') return formatMinsToHm(val);
                if (h.id === 'water') return `${val.toFixed(1)}L`;
                if (h.id === 'sleep') return `${val.toFixed(1)}h`;
                if (h.id === 'reading') return `${val} pg`;
                if (h.id === 'meditation') return `${val}m`;
                return `${val}/7`;
              };
              return (
                <div
                  key={h.id}
                  className="flex items-center justify-between py-2 text-xs"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full shrink-0" style={{ background: h.color }} />
                    <span className="font-medium">{h.label}</span>
                  </div>
                  <div className="flex items-center gap-3 tabular-nums">
                    <span style={{ color: 'var(--text-muted)' }}>
                      <strong style={{ color: 'var(--text-primary)' }}>{fmtRaw(h.thisRaw)}</strong> vs{' '}
                      {fmtRaw(h.prevRaw)}
                    </span>
                    <span
                      className="w-16 text-right font-bold"
                      style={{
                        color:
                          h.delta.status === 'up'
                            ? 'var(--success)'
                            : h.delta.status === 'down'
                              ? 'var(--danger)'
                              : 'var(--text-muted)',
                      }}
                    >
                      {h.delta.pct > 0 ? `+${h.delta.pct}%` : `${h.delta.pct}%`}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </SurfaceCard>

        <div className="space-y-4">
          {weekly.topFocus ? (
            <SurfaceCard className="p-5 space-y-1">
              <p className="text-[10px] font-bold uppercase tracking-[0.16em]" style={{ color: 'var(--warning)' }}>
                #1 Focus for Tomorrow (Never Miss Twice)
              </p>
              <h2 className="font-editorial text-xl font-semibold">
                {weekly.topFocus.label} ({weekly.topFocus.pct}% this week)
              </h2>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                Rule: {weekly.topFocus.rule}. Lock this habit in early tomorrow to lift your 7-day trend.
              </p>
            </SurfaceCard>
          ) : (
            <SurfaceCard className="p-5 space-y-1">
              <p className="text-[10px] font-bold uppercase tracking-[0.16em]" style={{ color: 'var(--success)' }}>
                All 9 Core Habits Strong
              </p>
              <h2 className="font-editorial text-xl font-semibold">Every habit is at 80% or above</h2>
            </SurfaceCard>
          )}

          {/* Lagging / Building / Strong Brackets */}
          <SurfaceCard className="p-5 space-y-3">
            <p className="text-[10px] font-bold uppercase tracking-[0.16em]" style={{ color: 'var(--accent)' }}>
              Lagging vs. Strong Brackets (Rolling 7D)
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
              <div className="p-3 rounded-xl border" style={{ borderColor: 'var(--danger)', background: 'rgba(197, 48, 48, 0.08)' }}>
                <p className="text-[10px] font-bold mb-1.5" style={{ color: 'var(--danger)' }}>
                  Needs Attention (&lt;60%)
                </p>
                {weekly.needsAttention.length === 0 ? (
                  <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>None</p>
                ) : (
                  weekly.needsAttention.map((h) => (
                    <p key={h.id} className="text-[11px] truncate">
                      {h.short} ({h.pct}%)
                    </p>
                  ))
                )}
              </div>
              <div className="p-3 rounded-xl border" style={{ borderColor: 'var(--warning)', background: 'rgba(183, 121, 31, 0.08)' }}>
                <p className="text-[10px] font-bold mb-1.5" style={{ color: 'var(--warning)' }}>
                  Building (60–79%)
                </p>
                {weekly.building.length === 0 ? (
                  <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>None</p>
                ) : (
                  weekly.building.map((h) => (
                    <p key={h.id} className="text-[11px] truncate">
                      {h.short} ({h.pct}%)
                    </p>
                  ))
                )}
              </div>
              <div className="p-3 rounded-xl border" style={{ borderColor: 'var(--success)', background: 'rgba(47, 133, 90, 0.08)' }}>
                <p className="text-[10px] font-bold mb-1.5" style={{ color: 'var(--success)' }}>
                  Strong (≥80%)
                </p>
                {weekly.strong.length === 0 ? (
                  <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>None yet</p>
                ) : (
                  weekly.strong.map((h) => (
                    <p key={h.id} className="text-[11px] truncate">
                      {h.short} ({h.pct}%)
                    </p>
                  ))
                )}
              </div>
            </div>
          </SurfaceCard>

          {/* Weekly Tasks */}
          <SurfaceCard className="p-5 space-y-3">
            <p className="text-[10px] font-bold uppercase tracking-[0.16em]" style={{ color: 'var(--accent)' }}>
              Weekly Tasks ({currentWeekKey})
            </p>
            {!isReadOnly && (
              <form onSubmit={handleAddWeekly} className="flex gap-2">
                <input
                  placeholder="Add weekly milestone..."
                  value={weeklyText}
                  onChange={(e) => setWeeklyText(e.target.value)}
                  className="flex-1 px-3 py-1.5 rounded-xl border text-xs outline-none"
                  style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
                />
                <button
                  type="submit"
                  className="px-3.5 py-1.5 rounded-xl text-xs font-bold"
                  style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
                >
                  Add
                </button>
              </form>
            )}
            <div className="space-y-1.5">
              {currentWeeklyTasks.length === 0 ? (
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  No weekly milestones for {currentWeekKey}.
                </p>
              ) : (
                currentWeeklyTasks.map((wt) => (
                  <div
                    key={wt.id}
                    className="flex items-center justify-between px-3 py-2 rounded-xl text-xs"
                    style={{ background: 'var(--bg-elevated)' }}
                  >
                    <button
                      type="button"
                      disabled={isReadOnly}
                      onClick={() => toggleWeeklyTask(wt.id)}
                      className="flex items-center gap-2 text-left flex-1"
                    >
                      <span
                        className="w-4 h-4 rounded border flex items-center justify-center shrink-0"
                        style={
                          wt.done
                            ? { background: 'var(--success)', borderColor: 'var(--success)', color: '#fff' }
                            : { borderColor: 'var(--border-strong)' }
                        }
                      >
                        {wt.done && <Check className="w-3 h-3" />}
                      </span>
                      <span className={wt.done ? 'line-through opacity-55' : ''}>{wt.text}</span>
                    </button>
                    {!isReadOnly && (
                      <button
                        type="button"
                        aria-label={`Delete weekly task ${wt.text}`}
                        onClick={() => deleteWeeklyTask(wt.id)}
                        style={{ color: 'var(--danger)' }}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          </SurfaceCard>
        </div>
      </div>
    </div>
  );
}
