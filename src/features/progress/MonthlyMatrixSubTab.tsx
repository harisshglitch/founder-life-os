import { Check } from 'lucide-react';
import { ProgressRing } from '../../components/ProgressRing';
import { SurfaceCard } from '../../components/SurfaceCard';
import { useWorkspace } from '../../context/WorkspaceContext';
import { playChime } from '../../lib/audio';
import { CORE_HABITS_META, MONTH_NAMES, THRESHOLDS } from '../../lib/constants';
import { getDayLogSafe, isCoreHabitMet, type MonthStats } from '../../lib/scoring';
import type { CoreHabitId } from '../../types/domain';

interface MonthlyMatrixSubTabProps {
  matrixMonth: number;
  matrixYear: number;
  setMatrixMonth: (m: number) => void;
  setMatrixYear: (y: number) => void;
  monthStats: MonthStats;
}

export function MonthlyMatrixSubTab({
  matrixMonth,
  matrixYear,
  setMatrixMonth,
  setMatrixYear,
  monthStats,
}: MonthlyMatrixSubTabProps) {
  const { activeData, myProfile, isReadOnly, updateDayLog } = useWorkspace();

  const handleToggleCell = (dateStr: string, habitId: CoreHabitId) => {
    if (isReadOnly) return;
    updateDayLog(dateStr, (log) => {
      const met = isCoreHabitMet(log, habitId);
      switch (habitId) {
        case 'water':
          return { ...log, waterL: met ? 0 : THRESHOLDS.waterL };
        case 'nutrition':
          return { ...log, nutritionDone: !met };
        case 'gym':
          return { ...log, gymDone: !met };
        case 'sleep':
          return { ...log, sleepHours: met ? 0 : THRESHOLDS.sleepHours };
        case 'reading':
          return { ...log, readingPages: met ? 0 : THRESHOLDS.readingPages };
        case 'college':
          return { ...log, collegeMin: met ? 0 : THRESHOLDS.collegeMin };
        case 'extra':
          return { ...log, extraMin: met ? 0 : THRESHOLDS.extraMin };
        case 'meditation':
          return { ...log, meditationMin: met ? 0 : THRESHOLDS.meditationMin };
        case 'phone':
          return met
            ? { ...log, phoneLogged: false, phoneMin: 0 }
            : { ...log, phoneLogged: true, phoneMin: Math.min(log.phoneMin || 30, THRESHOLDS.phoneMaxMin) };
      }
    });
    playChime('tick', myProfile.soundMuted);
  };

  return (
    <SurfaceCard className="p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <select
            aria-label="Matrix month"
            value={matrixMonth}
            onChange={(e) => setMatrixMonth(Number(e.target.value))}
            className="px-3 py-1.5 rounded-xl border text-xs font-bold outline-none"
            style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
          >
            {MONTH_NAMES.map((m, i) => (
              <option key={m} value={i}>
                {m}
              </option>
            ))}
          </select>
          <select
            aria-label="Matrix year"
            value={matrixYear}
            onChange={(e) => setMatrixYear(Number(e.target.value))}
            className="px-3 py-1.5 rounded-xl border text-xs font-bold outline-none"
            style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
          >
            {[2025, 2026, 2027, 2028, 2029, 2030].map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>
        <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
          {isReadOnly
            ? 'Read-only monthly habit matrix.'
            : 'Click any cell to toggle that habit minimum for that exact date.'}
        </p>
      </div>

      {/* Live Daily Progress Curve */}
      <div
        className="rounded-2xl p-3 border"
        style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
      >
        <p className="text-[10px] font-bold uppercase tracking-wider mb-2" style={{ color: 'var(--accent)' }}>
          Daily Progress Curve (0–100%)
        </p>
        <svg viewBox="0 0 620 90" className="w-full h-24 overflow-visible" aria-hidden="true">
          <defs>
            <linearGradient id="matrixCurveFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.32" />
              <stop offset="100%" stopColor="var(--accent)" stopOpacity="0" />
            </linearGradient>
          </defs>
          {monthStats.dailyPcts.length > 1 &&
            (() => {
              const pts = monthStats.dailyPcts.map((p, i) => ({
                x: (i / (monthStats.dailyPcts.length - 1)) * 600 + 10,
                y: 80 - (p / 100) * 70,
              }));
              const line = pts.map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x} ${pt.y}`).join(' ');
              const area = `${line} L ${pts[pts.length - 1].x} 80 L ${pts[0].x} 80 Z`;
              return (
                <>
                  <path d={area} fill="url(#matrixCurveFill)" />
                  <path d={line} fill="none" stroke="var(--accent)" strokeWidth="2.2" strokeLinecap="round" />
                </>
              );
            })()}
        </svg>
      </div>

      {/* Days 1..31 Table */}
      <div className="overflow-x-auto custom-scroll">
        <table className="w-full text-xs border-collapse min-w-[820px]">
          <thead>
            <tr className="border-b text-[10px]" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}>
              <th
                className="sticky left-0 z-20 py-2 px-3 text-left min-w-[116px]"
                style={{ background: 'var(--bg-surface)' }}
              >
                Habit
              </th>
              {monthStats.dates.map((d, i) => (
                <th key={d} className="py-2 px-0.5 text-center font-normal tabular-nums">
                  {i + 1}
                </th>
              ))}
              <th
                className="sticky right-0 z-20 py-2 px-3 text-right min-w-[66px]"
                style={{ background: 'var(--bg-surface)' }}
              >
                Month %
              </th>
            </tr>
          </thead>
          <tbody>
            {CORE_HABITS_META.map((h) => {
              let hits = 0;
              const cells = monthStats.dates.map((d) => {
                const met = isCoreHabitMet(getDayLogSafe(activeData.logsByDate, d), h.id);
                if (met) hits += 1;
                return { d, met };
              });
              const pct = Math.round((hits / monthStats.dates.length) * 100);
              return (
                <tr key={h.id} className="border-b" style={{ borderColor: 'var(--border-subtle)' }}>
                  <td
                    className="sticky left-0 z-10 py-2 px-3 font-medium"
                    style={{ background: 'var(--bg-surface)' }}
                  >
                    {h.short}
                  </td>
                  {cells.map((c) => (
                    <td key={c.d} className="p-0.5 text-center">
                      <button
                        type="button"
                        disabled={isReadOnly}
                        onClick={() => handleToggleCell(c.d, h.id)}
                        title={`${h.label} · ${c.d}`}
                        aria-label={`${h.label} on ${c.d}`}
                        className="w-5 h-5 rounded-[5px] border flex items-center justify-center mx-auto transition disabled:cursor-default"
                        style={{
                          backgroundColor: c.met ? h.color : 'var(--bg-elevated)',
                          borderColor: c.met ? 'transparent' : 'var(--border-subtle)',
                          color: '#ffffff',
                        }}
                      >
                        {c.met && <Check className="w-3 h-3 stroke-[3]" />}
                      </button>
                    </td>
                  ))}
                  <td
                    className="sticky right-0 z-10 py-2 px-3 text-right font-bold tabular-nums"
                    style={{ background: 'var(--bg-surface)', color: 'var(--accent)' }}
                  >
                    {pct}%
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* 5 Weekly Donut Gauges */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 pt-1">
        {monthStats.weeks.map((wk) => (
          <div
            key={wk.label}
            className="rounded-2xl border p-3 flex flex-col items-center gap-2"
            style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
          >
            <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--accent)' }}>
              {wk.label}
            </span>
            <ProgressRing pct={wk.pct} size={56} stroke={5} color="var(--success)" />
            <span className="text-[10px] tabular-nums" style={{ color: 'var(--text-muted)' }}>
              {wk.done} done · {wk.missed} left
            </span>
          </div>
        ))}
      </div>
    </SurfaceCard>
  );
}
