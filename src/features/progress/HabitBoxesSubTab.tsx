import { useState } from 'react';
import { X } from 'lucide-react';
import { SurfaceCard } from '../../components/SurfaceCard';
import { useWorkspace } from '../../context/WorkspaceContext';
import { CORE_HABITS_META, type CoreHabitMeta } from '../../lib/constants';
import { getLastNDates } from '../../lib/dates';
import { computeHabitStreaks, getDayLogSafe, isCoreHabitMet, type MonthStats } from '../../lib/scoring';
import type { DailyLog } from '../../types/domain';

interface HabitBoxesSubTabProps {
  monthStats: MonthStats;
}

const MONTHLY_GRAPHS: Array<{
  title: string;
  unit: string;
  color: string;
  max: number;
  get: (l: DailyLog) => number;
}> = [
  { title: 'Sleep (Hours)', unit: 'h', color: '#8f72d4', max: 12, get: (l) => l.sleepHours },
  { title: 'Water (Liters)', unit: 'L', color: '#4c9ad4', max: 5, get: (l) => l.waterL },
  {
    title: 'College + Extra Study (Hours)',
    unit: 'h',
    color: '#d9a43d',
    max: 10,
    get: (l) => Number(((l.collegeMin + l.extraMin) / 60).toFixed(1)),
  },
  { title: 'Reading (Pages)', unit: 'pg', color: '#d48d3f', max: 50, get: (l) => l.readingPages },
  { title: 'Meditation (Minutes)', unit: 'm', color: '#b56bb5', max: 45, get: (l) => l.meditationMin },
  { title: 'Phone Usage (Minutes)', unit: 'm', color: '#cf5a5a', max: 180, get: (l) => l.phoneMin },
  { title: 'Day Rating (Stars)', unit: '★', color: '#4da87a', max: 5, get: (l) => l.dayRating },
];

export function HabitBoxesSubTab({ monthStats }: HabitBoxesSubTabProps) {
  const { activeData, selectedDate } = useWorkspace();
  const [boxRange, setBoxRange] = useState<'16w' | 'month' | 'year'>('16w');
  const [deepDive, setDeepDive] = useState<CoreHabitMeta | null>(null);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
          Click any habit card to open its streak and consistency drawer.
        </p>
        <div className="flex gap-1.5">
          {(
            [
              { id: '16w', label: '16 Weeks' },
              { id: 'month', label: 'Month' },
              { id: 'year', label: 'Full Year' },
            ] as const
          ).map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => setBoxRange(r.id)}
              className="px-3 py-1 rounded-lg text-xs font-bold"
              style={
                boxRange === r.id
                  ? { background: 'var(--accent)', color: 'var(--accent-ink)' }
                  : { background: 'var(--bg-surface)', color: 'var(--text-muted)' }
              }
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>

      {/* 9 Contribution Heatmap Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {CORE_HABITS_META.map((h) => {
          const dates =
            boxRange === 'month'
              ? monthStats.dates
              : boxRange === 'year'
                ? getLastNDates(selectedDate, 365)
                : getLastNDates(selectedDate, 112);
          let hits = 0;
          const cells = dates.map((d) => {
            const met = isCoreHabitMet(getDayLogSafe(activeData.logsByDate, d), h.id);
            if (met) hits += 1;
            return { d, met };
          });
          const pct = Math.round((hits / dates.length) * 100);
          return (
            <SurfaceCard key={h.id} className="p-4">
              <button
                type="button"
                onClick={() => setDeepDive(h)}
                className="w-full text-left space-y-3"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold">{h.label}</span>
                  <span className="text-xs font-bold tabular-nums" style={{ color: h.color }}>
                    {pct}%
                  </span>
                </div>
                <div className="flex flex-wrap gap-[3px]">
                  {cells.map((c) => (
                    <span
                      key={c.d}
                      title={`${c.d}: ${c.met ? 'Met' : 'Missed'}`}
                      className="w-2.5 h-2.5 rounded-[2.5px]"
                      style={{
                        backgroundColor: c.met ? h.color : 'var(--bg-elevated)',
                      }}
                    />
                  ))}
                </div>
              </button>
            </SurfaceCard>
          );
        })}
      </div>

      {/* Deep-Dive Streak Drawer */}
      {deepDive &&
        (() => {
          const streaks = computeHabitStreaks(activeData.logsByDate, deepDive.id, selectedDate, 365);
          const monthHits = monthStats.dates.filter((d) =>
            isCoreHabitMet(getDayLogSafe(activeData.logsByDate, d), deepDive.id)
          ).length;
          return (
            <SurfaceCard className="p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--accent)' }}>
                    Deep-Dive Stats
                  </p>
                  <h2 className="font-editorial text-2xl font-semibold">{deepDive.label}</h2>
                </div>
                <button
                  type="button"
                  aria-label="Close deep dive"
                  onClick={() => setDeepDive(null)}
                  className="p-1.5 rounded-full"
                  style={{ background: 'var(--bg-elevated)' }}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                <div className="p-3 rounded-xl" style={{ background: 'var(--bg-elevated)' }}>
                  <p className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                    Current Streak
                  </p>
                  <p className="font-editorial text-2xl font-bold" style={{ color: 'var(--accent)' }}>
                    {streaks.currentStreak}d
                  </p>
                </div>
                <div className="p-3 rounded-xl" style={{ background: 'var(--bg-elevated)' }}>
                  <p className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                    Best Streak
                  </p>
                  <p className="font-editorial text-2xl font-bold" style={{ color: 'var(--success)' }}>
                    {streaks.bestStreak}d
                  </p>
                </div>
                <div className="p-3 rounded-xl" style={{ background: 'var(--bg-elevated)' }}>
                  <p className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                    Month Hits
                  </p>
                  <p className="font-editorial text-2xl font-bold">
                    {monthHits}/{monthStats.dates.length}
                  </p>
                </div>
                <div className="p-3 rounded-xl" style={{ background: 'var(--bg-elevated)' }}>
                  <p className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                    Rule
                  </p>
                  <p className="text-sm font-bold mt-1.5" style={{ color: 'var(--accent)' }}>
                    {deepDive.rule}
                  </p>
                </div>
              </div>
            </SurfaceCard>
          );
        })()}

      {/* 7 Monthly Numeric SVG Graphs */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {MONTHLY_GRAPHS.map((g) => {
          const values = monthStats.dates.map((d) => g.get(getDayLogSafe(activeData.logsByDate, d)));
          const maxVal = Math.max(g.max, ...values, 1);
          const avg = values.length
            ? (values.reduce((a, b) => a + b, 0) / values.length).toFixed(1)
            : '0';

          return (
            <SurfaceCard key={g.title} className="p-4 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold">{g.title}</span>
                <span className="tabular-nums" style={{ color: 'var(--text-muted)' }}>
                  Avg {avg} {g.unit}
                </span>
              </div>
              <svg viewBox="0 0 320 76" className="w-full h-20" aria-hidden="true">
                {values.map((v, idx) => {
                  const barW = Math.max(4, 300 / values.length - 2);
                  const x = 10 + idx * (300 / values.length);
                  const h = Math.max(2, (v / maxVal) * 62);
                  return (
                    <rect
                      key={idx}
                      x={x}
                      y={70 - h}
                      width={barW}
                      height={h}
                      rx="2"
                      fill={v > 0 ? g.color : 'var(--bg-elevated)'}
                    />
                  );
                })}
              </svg>
            </SurfaceCard>
          );
        })}
      </div>
    </div>
  );
}
