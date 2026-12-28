import { useMemo } from 'react';
import { ProgressRing } from '../../components/ProgressRing';
import { SurfaceCard } from '../../components/SurfaceCard';
import { getDayLogSafe, isCoreHabitMet } from '../../lib/scoring';
import type { DailyLog } from '../../types/domain';

interface LifeBalanceCardProps {
  selectedDate: string;
  logsByDate: Record<string, DailyLog>;
}

/**
 * 4-pillar Life Balance card (Body, Mind, Study, Growth) computed live from today's 9 real habits.
 */
export function LifeBalanceCard({ selectedDate, logsByDate }: LifeBalanceCardProps) {
  const todayLog = useMemo(() => getDayLogSafe(logsByDate, selectedDate), [logsByDate, selectedDate]);

  const pillars = useMemo(() => {
    const bodyMet =
      Number(isCoreHabitMet(todayLog, 'water')) +
      Number(isCoreHabitMet(todayLog, 'gym')) +
      Number(isCoreHabitMet(todayLog, 'nutrition')) +
      Number(isCoreHabitMet(todayLog, 'sleep'));
    const mindMet =
      Number(isCoreHabitMet(todayLog, 'meditation')) +
      Number(isCoreHabitMet(todayLog, 'phone'));
    const studyMet =
      Number(isCoreHabitMet(todayLog, 'college')) +
      Number(isCoreHabitMet(todayLog, 'reading'));
    const growthMet = Number(isCoreHabitMet(todayLog, 'extra'));

    const list = [
      { label: 'Body', pct: Math.round((bodyMet / 4) * 100), color: '#4cb882' },
      { label: 'Mind', pct: Math.round((mindMet / 2) * 100), color: '#947ee6' },
      { label: 'Study', pct: Math.round((studyMet / 2) * 100), color: '#48a0d4' },
      { label: 'Growth', pct: Math.round((growthMet / 1) * 100), color: '#e5a43c' },
    ];
    const overall = Math.round(list.reduce((s, p) => s + p.pct, 0) / list.length);
    return { list, overall };
  }, [todayLog]);

  return (
    <SurfaceCard bento tilt3d tileIndex={2} className="p-5 rounded-[24px] space-y-4">
      <div className="flex items-center justify-between gap-2 relative z-10">
        <div>
          <h3 className="font-editorial text-lg font-semibold leading-tight">Life balance</h3>
          <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
            Body, mind, study &amp; growth today
          </p>
        </div>
        <ProgressRing pct={pillars.overall} size={52} stroke={5} />
      </div>

      <div className="space-y-2.5 relative z-10">
        {pillars.list.map((p) => (
          <div key={p.label} className="space-y-1">
            <div className="flex items-center justify-between text-xs tabular-nums">
              <span className="font-medium">{p.label}</span>
              <span style={{ color: 'var(--text-muted)' }}>{p.pct}%</span>
            </div>
            <div
              className="w-full h-1.5 rounded-full overflow-hidden"
              style={{ background: 'var(--bg-elevated)' }}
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
    </SurfaceCard>
  );
}
