import { useMemo } from 'react';
import { SurfaceCard } from '../../components/SurfaceCard';
import { getLastNDates, parseDateStr } from '../../lib/dates';
import { evaluateDay, getDayLogSafe, isCoreHabitMet } from '../../lib/scoring';
import type { CoreHabitId, DailyLog } from '../../types/domain';

interface ThisWeekCardProps {
  selectedDate: string;
  logsByDate: Record<string, DailyLog>;
  onSelectDate: (dateStr: string) => void;
}

const KEY_TRACKS: Array<{ id: CoreHabitId; label: string }> = [
  { id: 'water', label: 'Water 3L' },
  { id: 'gym', label: 'Fitness' },
  { id: 'college', label: 'College 1h' },
  { id: 'extra', label: 'Extra 3h' },
];

const DAY_LETTERS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

/**
 * Right-rail "This week" glowing momentum curve + 7-day habit consistency dot matrix (00:14).
 */
export function ThisWeekCard({ selectedDate, logsByDate, onSelectDate }: ThisWeekCardProps) {
  const days = useMemo(() => {
    return getLastNDates(selectedDate, 7, 0).map((dStr) => {
      const d = parseDateStr(dStr);
      const log = getDayLogSafe(logsByDate, dStr);
      const ev = evaluateDay(log);
      return {
        dateStr: dStr,
        letter: DAY_LETTERS[d.getDay()],
        pct: ev.corePct,
        log,
      };
    });
  }, [logsByDate, selectedDate]);

  const points = days.map((d, idx) => {
    const x = 14 + idx * 42;
    const y = 52 - (d.pct / 100) * 38;
    return { x, y, ...d };
  });

  const linePath = points
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x} ${pt.y}`)
    .join(' ');
  const areaPath = `${linePath} L ${points[points.length - 1].x} 58 L ${points[0].x} 58 Z`;

  return (
    <SurfaceCard bento tilt3d tileIndex={4} className="p-5 rounded-[24px] space-y-4">
      <div className="flex items-center justify-between gap-2 relative z-10">
        <h3 className="font-editorial text-lg font-semibold leading-tight">This week</h3>
        <span className="text-[11px] tabular-nums" style={{ color: 'var(--text-muted)' }}>
          7-day curve
        </span>
      </div>

      {/* Smooth Glowing 7-Day Curve (00:14) */}
      <svg viewBox="0 0 280 64" className="w-full h-[64px] block relative z-10" aria-hidden="true">
        <defs>
          <linearGradient id="week-spark-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.28" />
            <stop offset="100%" stopColor="var(--accent)" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={areaPath} fill="url(#week-spark-fill)" />
        <path
          d={linePath}
          fill="none"
          stroke="var(--accent)"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {points.map((pt) => (
          <circle
            key={pt.dateStr}
            cx={pt.x}
            cy={pt.y}
            r={pt.dateStr === selectedDate ? 4 : 2.5}
            fill={pt.dateStr === selectedDate ? 'var(--success)' : 'var(--accent)'}
          />
        ))}
      </svg>

      {/* Compact 7-Day Habit Consistency Matrix (M T W T F S S) */}
      <div className="space-y-2 pt-2 border-t relative z-10" style={{ borderColor: 'var(--border-subtle)' }}>
        <div className="grid grid-cols-[74px_repeat(7,minmax(0,1fr))] items-center gap-1 text-[10px]" style={{ color: 'var(--text-muted)' }}>
          <span>Track</span>
          {days.map((d) => (
            <button
              key={`hdr-${d.dateStr}`}
              type="button"
              onClick={() => onSelectDate(d.dateStr)}
              className="text-center font-semibold"
              style={{ color: d.dateStr === selectedDate ? 'var(--accent)' : undefined }}
            >
              {d.letter}
            </button>
          ))}
        </div>

        {KEY_TRACKS.map((track) => (
          <div
            key={track.id}
            className="grid grid-cols-[74px_repeat(7,minmax(0,1fr))] items-center gap-1"
          >
            <span className="text-[11px] truncate" style={{ color: 'var(--text-muted)' }}>
              {track.label}
            </span>
            {days.map((d) => {
              const met = isCoreHabitMet(d.log, track.id);
              return (
                <button
                  key={`${track.id}-${d.dateStr}`}
                  type="button"
                  title={`${track.label} on ${d.dateStr}: ${met ? 'Done' : 'Not yet'}`}
                  onClick={() => onSelectDate(d.dateStr)}
                  className="mx-auto w-4 h-4 rounded-full border transition"
                  style={
                    met
                      ? {
                          background: 'var(--success)',
                          borderColor: 'var(--success)',
                          boxShadow: '0 0 8px color-mix(in srgb, var(--success) 45%, transparent)',
                        }
                      : {
                          background: 'var(--bg-elevated)',
                          borderColor: 'var(--border-subtle)',
                        }
                  }
                />
              );
            })}
          </div>
        ))}
      </div>
    </SurfaceCard>
  );
}
