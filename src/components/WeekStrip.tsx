import { useMemo } from 'react';
import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react';
import { STRONG_DAY_MIN_MET } from '../lib/constants';
import { parseDateStr, shiftDateStr, toDateStr, todayDateStr } from '../lib/dates';
import { evaluateDay, getDayLogSafe } from '../lib/scoring';
import type { DailyLog } from '../types/domain';

interface WeekStripProps {
  selectedDate: string;
  logsByDate: Record<string, DailyLog>;
  onSelectDate: (dateStr: string) => void;
}

const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/**
 * Horizontal 7-day Monday..Sunday calendar strip inspired by Cobalt 3D OS.
 * 1-tap switching across the week with completion indicator dots and a compact
 * calendar picker for jumping to any past or future date.
 */
export function WeekStrip({ selectedDate, logsByDate, onSelectDate }: WeekStripProps) {
  const todayStr = todayDateStr();

  const weekDays = useMemo(() => {
    const anchor = parseDateStr(selectedDate);
    // Start week on Monday (Mon=0..Sun=6)
    const offsetToMon = (anchor.getDay() + 6) % 7;
    const monday = new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate() - offsetToMon);
    return Array.from({ length: 7 }, (_, idx) => {
      const d = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + idx);
      const dateStr = toDateStr(d);
      const ev = evaluateDay(getDayLogSafe(logsByDate, dateStr));
      return {
        dateStr,
        dayName: WEEKDAY_SHORT[d.getDay()],
        dayNum: d.getDate(),
        metCount: ev.metCount,
        isSelected: dateStr === selectedDate,
        isToday: dateStr === todayStr,
      };
    });
  }, [selectedDate, logsByDate, todayStr]);

  return (
    <section
      aria-label="Week day selector"
      className="surface-card rounded-[20px] p-2.5 flex items-center gap-1.5 sm:gap-2"
    >
      <button
        type="button"
        aria-label="Previous week"
        onClick={() => onSelectDate(shiftDateStr(selectedDate, -7))}
        className="tactile-btn w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
        style={{ background: 'var(--bg-elevated)', color: 'var(--text-muted)' }}
      >
        <ChevronLeft className="w-4 h-4" />
      </button>

      <div className="flex-1 grid grid-cols-7 gap-1 sm:gap-2 min-w-0">
        {weekDays.map((d) => (
          <button
            key={d.dateStr}
            type="button"
            onClick={() => onSelectDate(d.dateStr)}
            aria-current={d.isSelected ? 'date' : undefined}
            className="tactile-btn py-2 px-1 rounded-2xl flex flex-col items-center justify-center gap-0.5 border min-w-0"
            style={
              d.isSelected
                ? {
                    background: 'var(--accent-soft)',
                    borderColor: 'var(--accent)',
                    color: 'var(--text-primary)',
                    boxShadow: '0 6px 18px color-mix(in srgb, var(--accent) 20%, transparent)',
                  }
                : {
                    background: 'transparent',
                    borderColor: 'transparent',
                    color: 'var(--text-muted)',
                  }
            }
          >
            <span className="text-[10px] font-medium uppercase tracking-wider">{d.dayName}</span>
            <span
              className="text-sm sm:text-base font-bold tabular-nums leading-tight"
              style={{ color: d.isSelected ? 'var(--text-primary)' : undefined }}
            >
              {d.dayNum}
            </span>
            <span
              className="w-1.5 h-1.5 rounded-full mt-0.5"
              style={{
                background:
                  d.metCount >= STRONG_DAY_MIN_MET
                    ? 'var(--success)'
                    : d.metCount > 0
                      ? 'var(--accent)'
                      : d.isToday
                        ? 'var(--border-strong)'
                        : 'transparent',
              }}
            />
          </button>
        ))}
      </div>

      <button
        type="button"
        aria-label="Next week"
        onClick={() => onSelectDate(shiftDateStr(selectedDate, 7))}
        className="tactile-btn w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
        style={{ background: 'var(--bg-elevated)', color: 'var(--text-muted)' }}
      >
        <ChevronRight className="w-4 h-4" />
      </button>

      <label
        title="Jump to any date"
        className="tactile-btn relative w-8 h-8 rounded-xl flex items-center justify-center shrink-0 cursor-pointer"
        style={{ background: 'var(--bg-elevated)', color: 'var(--text-muted)' }}
      >
        <Calendar className="w-3.5 h-3.5" />
        <input
          type="date"
          aria-label="Selected date"
          value={selectedDate}
          onChange={(e) => e.target.value && onSelectDate(e.target.value)}
          onClick={(e) => {
            try {
              e.currentTarget.showPicker?.();
            } catch {
              // Native fallback
            }
          }}
          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
        />
      </label>

      {selectedDate !== todayStr && (
        <button
          type="button"
          onClick={() => onSelectDate(todayStr)}
          className="tactile-btn hidden sm:inline-flex px-2.5 py-1.5 rounded-xl text-[11px] font-semibold shrink-0"
          style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
        >
          Today
        </button>
      )}
    </section>
  );
}
