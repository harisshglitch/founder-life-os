import { useMemo } from 'react';
import { SurfaceCard } from '../../components/SurfaceCard';
import { evaluateDay, getDayLogSafe, isCoreHabitMet } from '../../lib/scoring';
import type { DailyLog } from '../../types/domain';

interface LifeBalanceCardProps {
  selectedDate: string;
  logsByDate: Record<string, DailyLog>;
}

/**
 * SoftHour Concentric Radial Activity Rings (00:18) for 4 Founder pillars
 * (Body 5, Mind 2, Study 2, Growth 2) computed live from today's 11 core habits.
 */
export function LifeBalanceCard({ selectedDate, logsByDate }: LifeBalanceCardProps) {
  const todayLog = useMemo(() => getDayLogSafe(logsByDate, selectedDate), [logsByDate, selectedDate]);

  const pillars = useMemo(() => {
    const bodyMet =
      Number(isCoreHabitMet(todayLog, 'water')) +
      Number(isCoreHabitMet(todayLog, 'gym')) +
      Number(isCoreHabitMet(todayLog, 'coldShower')) +
      Number(isCoreHabitMet(todayLog, 'nutrition')) +
      Number(isCoreHabitMet(todayLog, 'sleep'));
    const mindMet =
      Number(isCoreHabitMet(todayLog, 'meditation')) +
      Number(isCoreHabitMet(todayLog, 'phone'));
    const studyMet =
      Number(isCoreHabitMet(todayLog, 'college')) +
      Number(isCoreHabitMet(todayLog, 'reading'));
    const growthMet =
      Number(isCoreHabitMet(todayLog, 'extra')) +
      Number(isCoreHabitMet(todayLog, 'language'));

    const list = [
      { label: 'Body', met: bodyMet, total: 5, color: '#4cb882', r: 58 },
      { label: 'Mind', met: mindMet, total: 2, color: '#947ee6', r: 47 },
      { label: 'Study', met: studyMet, total: 2, color: '#48a0d4', r: 36 },
      { label: 'Growth', met: growthMet, total: 2, color: '#e5a43c', r: 25 },
    ].map((p) => ({ ...p, pct: Math.round((p.met / p.total) * 100) }));

    // Overall percentage stays synchronized with evaluateDay(todayLog).corePct
    const overall = evaluateDay(todayLog).corePct;
    return { list, overall };
  }, [todayLog]);

  return (
    <SurfaceCard bento tilt3d tileIndex={2} className="p-5 rounded-[24px] flex flex-col justify-between gap-4 h-full">
      <div className="relative z-10">
        <h3 className="font-editorial text-lg font-semibold leading-tight">Life balance</h3>
        <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
          Body 5 · Mind 2 · Study 2 · Growth 2
        </p>
      </div>

      {/* Concentric Radial Activity Rings + Crisp Legend */}
      <div className="flex items-center gap-4 relative z-10 my-auto">
        <div className="relative w-[136px] h-[136px] shrink-0">
          <svg viewBox="0 0 136 136" className="w-full h-full -rotate-90" aria-hidden="true">
            {pillars.list.map((p) => {
              const circ = 2 * Math.PI * p.r;
              const dashOffset = circ - (p.pct / 100) * circ;
              return (
                <g key={p.label}>
                  <circle
                    cx="68"
                    cy="68"
                    r={p.r}
                    fill="none"
                    stroke="var(--tile-track-bg)"
                    strokeWidth="7.5"
                  />
                  <circle
                    cx="68"
                    cy="68"
                    r={p.r}
                    fill="none"
                    stroke={p.color}
                    strokeWidth="7.5"
                    strokeLinecap="round"
                    strokeDasharray={circ}
                    strokeDashoffset={dashOffset}
                    style={{
                      transition: 'stroke-dashoffset 0.55s var(--ease-spring)',
                      filter: p.pct > 0 ? `drop-shadow(0 0 4px ${p.color}66)` : undefined,
                    }}
                  />
                </g>
              );
            })}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
            <span className="font-editorial text-lg font-bold tabular-nums leading-none">
              {pillars.overall}%
            </span>
          </div>
        </div>

        <div className="flex-1 min-w-0 space-y-2.5">
          {pillars.list.map((p) => (
            <div key={p.label} className="space-y-0.5">
              <div className="flex items-center justify-between gap-1 text-xs tabular-nums">
                <span className="inline-flex items-center gap-1.5 font-medium truncate">
                  <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: p.color }} />
                  {p.label}
                </span>
                <span className="text-[11px] shrink-0" style={{ color: 'var(--text-muted)' }}>
                  {p.met}/{p.total} · {p.pct}%
                </span>
              </div>
              <div
                className="w-full h-1 rounded-full overflow-hidden"
                style={{ background: 'var(--tile-track-bg)' }}
              >
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${p.pct}%`,
                    background: p.color,
                    transition: 'width 0.45s var(--ease-spring)',
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    </SurfaceCard>
  );
}
