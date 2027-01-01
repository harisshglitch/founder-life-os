import { useMemo, useState } from 'react';
import { Flame } from 'lucide-react';
import { SurfaceCard } from '../../components/SurfaceCard';
import { CORE_HABITS_META, HABIT_COLORS, STRONG_DAY_MIN_MET, THRESHOLDS } from '../../lib/constants';
import {
  formatHumanDate,
  getLastNDates,
  getWeekDatesMonSun,
  parseDateStr,
  shiftDateStr,
  todayDateStr,
} from '../../lib/dates';
import {
  evaluateDay,
  formatMinsToHm,
  getDayLogSafe,
  getHabitVolumeScore,
  isCoreHabitMet,
} from '../../lib/scoring';
import type { CoreHabitId, DailyLog } from '../../types/domain';

export type SquareBoardFocus = 'all' | CoreHabitId;

/** Canonical habit palette (single source of truth lives in lib/constants). */
export const HABIT_COLOR_MAP: Record<CoreHabitId, string> = HABIT_COLORS;

const HABIT_PILLS: Array<{ id: SquareBoardFocus; label: string; color: string }> = [
  { id: 'all', label: `All ${CORE_HABITS_META.length}`, color: 'var(--accent)' },
  { id: 'water', label: 'Water', color: HABIT_COLOR_MAP.water },
  { id: 'gym', label: 'Fitness', color: HABIT_COLOR_MAP.gym },
  { id: 'coldShower', label: 'Cold Shower', color: HABIT_COLOR_MAP.coldShower },
  { id: 'nutrition', label: 'Nutrition', color: HABIT_COLOR_MAP.nutrition },
  { id: 'sleep', label: 'Sleep', color: HABIT_COLOR_MAP.sleep },
  { id: 'college', label: 'College', color: HABIT_COLOR_MAP.college },
  { id: 'extra', label: 'Extra', color: HABIT_COLOR_MAP.extra },
  { id: 'language', label: 'Language', color: HABIT_COLOR_MAP.language },
  { id: 'reading', label: 'Reading', color: HABIT_COLOR_MAP.reading },
  { id: 'meditation', label: 'Meditate', color: HABIT_COLOR_MAP.meditation },
  { id: 'phone', label: 'Phone', color: HABIT_COLOR_MAP.phone },
];

const BOARD_WEEKS = 14;
const SHORT_MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
const WEEKDAY_ROWS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

interface HabitSquareBoardProps {
  focus: SquareBoardFocus;
  onChangeFocus: (focus: SquareBoardFocus) => void;
  selectedDate: string;
  logsByDate: Record<string, DailyLog>;
  peerLogsList: Array<Record<string, DailyLog>>;
  onSelectDate: (dateStr: string) => void;
}

function describeDayValue(log: DailyLog, focus: SquareBoardFocus): string {
  if (focus === 'all') {
    const ev = evaluateDay(log);
    return `${ev.metCount} of ${ev.totalCore} habits done (${ev.corePct}%)`;
  }
  switch (focus) {
    case 'water':
      return `${log.waterL} / 3.0 L`;
    case 'gym':
      return log.gymDone ? `Done${log.gymSplit ? ` (${log.gymSplit})` : ''}` : 'Not done';
    case 'coldShower':
      return log.coldShowerDone ? 'Done' : 'Not done';
    case 'nutrition':
      return log.nutritionDone ? 'Done' : 'Not done';
    case 'sleep':
      return `${log.sleepHours} / 6.0 h`;
    case 'college':
      return `${formatMinsToHm(log.collegeMin)} / 1h`;
    case 'extra':
      return `${formatMinsToHm(log.extraMin)} / 3h`;
    case 'language':
      return `${formatMinsToHm(log.languageMin || 0)} / 15m`;
    case 'reading':
      return `${log.readingPages} / 10 pg`;
    case 'meditation':
      return `${log.meditationMin} / 10m`;
    case 'phone':
      if (!log.phoneLogged) return 'Not logged';
      return log.phoneMin > THRESHOLDS.phoneMaxMin
        ? `${formatMinsToHm(log.phoneMin)} (Over 1h)`
        : `${formatMinsToHm(log.phoneMin)} (Under 1h)`;
  }
}

/**
 * Crystal-clear, self-explanatory GridHabits Square Board:
 * - Explicit Mon..Sun row labels & SEP..DEC month headers
 * - High-contrast bordered squares (13px x 13px) so empty vs started vs done is unmistakable
 * - Live hovered/selected day plain-English readout + color legend right underneath
 * - 1-tap switcher between "All 9" combined heatmap and any individual habit
 */
export function HabitSquareBoard({
  focus,
  onChangeFocus,
  selectedDate,
  logsByDate,
  peerLogsList,
  onSelectDate,
}: HabitSquareBoardProps) {
  const [hoveredDate, setHoveredDate] = useState<string | null>(null);
  const activeMeta = HABIT_PILLS.find((p) => p.id === focus) ?? HABIT_PILLS[0];
  const activeColor = focus === 'all' ? 'var(--success)' : activeMeta.color;

  const todayStr = todayDateStr();

  const { weekCols, monthHeaders, pct30d, streak } = useMemo(() => {
    // Anchor the grid to the real today so picking a past square never hides/greys today.
    // Only shift back when the selected date is older than the visible window.
    const windowStart = shiftDateStr(getWeekDatesMonSun(todayStr)[0], -(BOARD_WEEKS - 1) * 7);
    const anchor = selectedDate < windowStart ? selectedDate : todayStr;
    const thisWeek = getWeekDatesMonSun(anchor);
    const cols: string[][] = [];
    for (let w = BOARD_WEEKS - 1; w >= 0; w--) {
      const monday = shiftDateStr(thisWeek[0], -w * 7);
      cols.push(Array.from({ length: 7 }, (_, d) => shiftDateStr(monday, d)));
    }

    const headers: Array<{ colIdx: number; label: string }> = [];
    let lastMonth = -1;
    cols.forEach((week, colIdx) => {
      if (colIdx > BOARD_WEEKS - 2) return;
      const firstOfMonth = week.find((dStr) => parseDateStr(dStr).getDate() === 1);
      const refDate = parseDateStr(firstOfMonth ?? week[0]);
      const m = refDate.getMonth();
      if (m !== lastMonth) {
        if (headers.length === 0 || colIdx - headers[headers.length - 1].colIdx >= 3) {
          headers.push({ colIdx, label: SHORT_MONTHS[m] });
          lastMonth = m;
        }
      }
    });

    const last30 = getLastNDates(selectedDate, 30, 0);
    let score30 = 0;
    last30.forEach((dStr) => {
      const dayLog = getDayLogSafe(logsByDate, dStr);
      if (focus === 'all') {
        score30 += evaluateDay(dayLog).corePct;
      } else if (isCoreHabitMet(dayLog, focus)) {
        score30 += 100;
      }
    });

    const isMetForFocus = (dStr: string) => {
      const dayLog = getDayLogSafe(logsByDate, dStr);
      return focus === 'all'
        ? evaluateDay(dayLog).metCount >= STRONG_DAY_MIN_MET
        : isCoreHabitMet(dayLog, focus);
    };

    // Grace: an unfinished *today* does not break the streak yet; past days are judged strictly.
    let curStreak = 0;
    const allowGrace = selectedDate >= todayStr;
    let cursor =
      isMetForFocus(selectedDate) || !allowGrace ? selectedDate : shiftDateStr(selectedDate, -1);
    for (let i = 0; i < 365; i++) {
      if (isMetForFocus(cursor)) {
        curStreak += 1;
        cursor = shiftDateStr(cursor, -1);
      } else {
        break;
      }
    }

    return {
      weekCols: cols,
      monthHeaders: headers,
      pct30d: Math.round(score30 / 30),
      streak: curStreak,
    };
  }, [focus, logsByDate, selectedDate, todayStr]);

  const inspectDate = hoveredDate && hoveredDate <= todayStr ? hoveredDate : selectedDate;
  const inspectLog = getDayLogSafe(logsByDate, inspectDate);

  return (
    <SurfaceCard className="p-5 rounded-[24px] space-y-3.5">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="font-editorial text-xl font-semibold leading-tight">
            {focus === 'all' ? `Habit squares · All ${CORE_HABITS_META.length}` : `${activeMeta.label} · Squares`}
          </h2>
          <p className="text-xs mt-0.5 tabular-nums" style={{ color: 'var(--text-muted)' }}>
            {pct30d}% last 30 days · Tap any box to inspect that day
          </p>
        </div>
        {streak > 0 && (
          <span
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold tabular-nums shrink-0"
            style={{
              background: `color-mix(in srgb, ${activeColor} 15%, transparent)`,
              color: activeColor,
            }}
          >
            <Flame className="w-3 h-3" />
            {streak}d streak
          </span>
        )}
      </div>

      {/* 1-Tap Habit Filter Pills */}
      <div className="flex flex-wrap gap-1" role="tablist" aria-label="Choose habit squares to view">
        {HABIT_PILLS.map((pill) => {
          const active = focus === pill.id;
          return (
            <button
              key={pill.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onChangeFocus(pill.id)}
              className="tactile-btn px-2 py-0.5 rounded-full text-[10.5px] font-semibold border"
              style={
                active
                  ? {
                      background: pill.id === 'all' ? 'var(--accent)' : pill.color,
                      borderColor: pill.id === 'all' ? 'var(--accent)' : pill.color,
                      color: '#ffffff',
                    }
                  : {
                      background: 'var(--bg-elevated)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-muted)',
                    }
              }
            >
              {pill.label}
            </button>
          );
        })}
      </div>

      {/* High-Contrast 14-Week Contribution Grid with Explicit Day + Month Labels */}
      <div className="rounded-2xl border p-3 flex flex-col items-center" style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}>
        <div className="inline-flex items-start gap-2">
          {/* Left Weekday Labels */}
          <div className="flex flex-col pt-[16px] gap-[4px] select-none" aria-hidden="true">
            {WEEKDAY_ROWS.map((day, idx) => (
              <span
                key={day}
                className="h-[13px] text-[9px] font-semibold leading-[13px] text-right w-6"
                style={{ color: 'var(--text-muted)', opacity: idx % 2 === 0 ? 0.85 : 0.4 }}
              >
                {day}
              </span>
            ))}
          </div>

          <div>
            {/* Top Month Headers */}
            <div
              className="grid gap-[4px] mb-1.5 select-none h-[11px]"
              style={{ gridTemplateColumns: `repeat(${BOARD_WEEKS}, 13px)` }}
            >
              {weekCols.map((_, colIdx) => {
                const hdr = monthHeaders.find((h) => h.colIdx === colIdx);
                return (
                  <span
                    key={`bm-${colIdx}`}
                    className="text-[9px] font-bold tracking-wider leading-none overflow-visible whitespace-nowrap"
                    style={{ color: 'var(--text-muted)', opacity: hdr ? 0.85 : 0 }}
                  >
                    {hdr ? hdr.label : ''}
                  </span>
                );
              })}
            </div>

            {/* 7 rows x 14 columns = 98 crystal-clear bordered squares */}
            <div
              data-testid="habit-square-board-grid"
              role="img"
              aria-label={`${activeMeta.label} 14-week square grid: ${pct30d}% last 30 days`}
              onMouseLeave={() => setHoveredDate(null)}
              onClick={(e) => {
                const cell = (e.target as HTMLElement).closest<HTMLElement>('[data-square-date]');
                const dateStr = cell?.dataset.squareDate;
                if (dateStr && dateStr <= todayStr) {
                  onSelectDate(dateStr);
                }
              }}
              className="grid gap-[4px]"
              style={{
                gridTemplateColumns: `repeat(${BOARD_WEEKS}, 13px)`,
                gridTemplateRows: 'repeat(7, 13px)',
                gridAutoFlow: 'column',
              }}
            >
              {weekCols.flatMap((week) =>
                week.map((dateStr) => {
                  const isFuture = dateStr > todayStr;
                  const isSelected = dateStr === selectedDate;
                  const dayLog = getDayLogSafe(logsByDate, dateStr);

                  let sqBg = 'var(--grid-sq-empty)';
                  let sqBorder = '1px solid var(--grid-sq-border)';
                  let sqShadow = 'none';

                  if (!isFuture) {
                    if (focus === 'all') {
                      const ev = evaluateDay(dayLog);
                      if (ev.corePct >= 80) {
                        sqBg = 'var(--success)';
                        sqBorder = '1px solid var(--success)';
                        sqShadow = '0 1px 6px color-mix(in srgb, var(--success) 45%, transparent)';
                      } else if (ev.corePct >= 40) {
                        sqBg = 'color-mix(in srgb, var(--success) 62%, var(--bg-surface))';
                        sqBorder = '1px solid color-mix(in srgb, var(--success) 72%, transparent)';
                      } else if (ev.metCount > 0) {
                        sqBg = 'color-mix(in srgb, var(--success) 32%, var(--bg-surface))';
                        sqBorder = '1px solid color-mix(in srgb, var(--success) 48%, transparent)';
                      }
                    } else {
                      const myMet = isCoreHabitMet(dayLog, focus);
                      const myVol = getHabitVolumeScore(dayLog, focus);
                      const myWarn =
                        focus === 'phone' &&
                        dayLog.phoneLogged &&
                        dayLog.phoneMin > THRESHOLDS.phoneMaxMin;
                      const peerMet = peerLogsList.some((pLogs) =>
                        isCoreHabitMet(getDayLogSafe(pLogs, dateStr), focus)
                      );

                      if (myWarn) {
                        sqBg = 'var(--danger)';
                        sqBorder = '1px solid var(--danger)';
                      } else if (myMet && peerMet) {
                        sqBg = `linear-gradient(90deg, ${activeColor} 0% 47%, rgba(255,255,255,0.4) 47% 53%, color-mix(in srgb, ${activeColor} 65%, #ffffff) 53% 100%)`;
                        sqBorder = `1px solid ${activeColor}`;
                        sqShadow = `0 1px 6px color-mix(in srgb, ${activeColor} 50%, transparent)`;
                      } else if (myMet) {
                        sqBg = activeColor;
                        sqBorder = `1px solid ${activeColor}`;
                        sqShadow = `inset 0 1px 0 rgba(255,255,255,0.4), 0 1px 6px color-mix(in srgb, ${activeColor} 46%, transparent)`;
                      } else if (peerMet) {
                        sqBg = `linear-gradient(90deg, var(--grid-sq-empty) 0% 47%, color-mix(in srgb, ${activeColor} 55%, var(--grid-sq-empty)) 53% 100%)`;
                      } else if (myVol > 0) {
                        sqBg = `color-mix(in srgb, ${activeColor} 38%, var(--bg-surface))`;
                        sqBorder = `1px solid color-mix(in srgb, ${activeColor} 58%, transparent)`;
                      }
                    }
                  }

                  return (
                    <span
                      key={dateStr}
                      data-square-date={dateStr}
                      data-future={isFuture ? 'true' : undefined}
                      onMouseEnter={() => !isFuture && setHoveredDate(dateStr)}
                      title={`${formatHumanDate(dateStr)} · ${describeDayValue(dayLog, focus)}`}
                      className="grid-sq block w-[13px] h-[13px] rounded-[3px]"
                      style={{
                        background: sqBg,
                        border: sqBorder,
                        boxShadow: sqShadow,
                        opacity: isFuture ? 0.28 : 1,
                        outline: isSelected ? '2px solid var(--text-primary)' : 'none',
                        outlineOffset: isSelected ? '1px' : undefined,
                        cursor: isFuture ? 'default' : 'pointer',
                      }}
                    />
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Plain-English Active/Hovered Day Readout + Explicit Color Legend */}
      <div className="space-y-2">
        <div
          className="px-3 py-2 rounded-xl border text-xs flex items-center justify-between gap-2"
          style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
        >
          <span className="font-semibold truncate">{formatHumanDate(inspectDate)}</span>
          <span className="font-medium tabular-nums shrink-0" style={{ color: activeColor }}>
            {describeDayValue(inspectLog, focus)}
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] px-1" style={{ color: 'var(--text-muted)' }}>
          <span className="inline-flex items-center gap-1.5">
            <span
              className="w-3 h-3 rounded-[3px] inline-block"
              style={{ background: 'var(--grid-sq-empty)', border: '1px solid var(--grid-sq-border)' }}
            />
            Not done
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className="w-3 h-3 rounded-[3px] inline-block"
              style={{
                background: `color-mix(in srgb, ${activeColor} 36%, var(--bg-surface))`,
                border: `1px solid color-mix(in srgb, ${activeColor} 58%, transparent)`,
              }}
            />
            Started
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className="w-3 h-3 rounded-[3px] inline-block"
              style={{ background: activeColor }}
            />
            Goal met
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className="w-3 h-3 rounded-[3px] inline-block"
              style={{
                background: 'var(--bg-surface)',
                outline: '1.5px solid var(--text-primary)',
              }}
            />
            Selected
          </span>
        </div>
      </div>
    </SurfaceCard>
  );
}
