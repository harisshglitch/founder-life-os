import { useMemo, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { SurfaceCard } from '../../components/SurfaceCard';
import {
  formatHumanDate,
  getWeekDatesMonSun,
  parseDateStr,
  shiftDateStr,
  todayDateStr,
} from '../../lib/dates';
import { evaluateDay, getDayLogSafe } from '../../lib/scoring';
import type { DailyLog } from '../../types/domain';

interface Consistency40WeekCardProps {
  selectedDate: string;
  logsByDate: Record<string, DailyLog>;
  onSelectDate: (dateStr: string) => void;
  onOpenProgress?: () => void;
}

const TOTAL_WEEKS = 40;
const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/**
 * SoftHour wide "Consistency, last 40 weeks" (40 x 7 = 280 rounded warm-gold squares)
 * anchored to real today so selecting a past date never greys out today.
 */
export function Consistency40WeekCard({
  selectedDate,
  logsByDate,
  onSelectDate,
  onOpenProgress,
}: Consistency40WeekCardProps) {
  const [hoveredDate, setHoveredDate] = useState<string | null>(null);
  const todayStr = todayDateStr();

  const { cols, monthLabels, activeDaysCount } = useMemo(() => {
    const windowStart = shiftDateStr(getWeekDatesMonSun(todayStr)[0], -(TOTAL_WEEKS - 1) * 7);
    const anchor = selectedDate < windowStart ? selectedDate : todayStr;
    const thisWeek = getWeekDatesMonSun(anchor);

    const weekCols: string[][] = [];
    for (let w = TOTAL_WEEKS - 1; w >= 0; w--) {
      const monday = shiftDateStr(thisWeek[0], -w * 7);
      weekCols.push(Array.from({ length: 7 }, (_, d) => shiftDateStr(monday, d)));
    }

    const labels: Array<{ colIdx: number; text: string }> = [];
    let prevMonth = -1;
    weekCols.forEach((week, idx) => {
      if (idx > TOTAL_WEEKS - 2) return;
      const firstOfMonth = week.find((d) => parseDateStr(d).getDate() === 1);
      const ref = parseDateStr(firstOfMonth ?? week[0]);
      const m = ref.getMonth();
      if (m !== prevMonth) {
        if (labels.length === 0 || idx - labels[labels.length - 1].colIdx >= 3) {
          labels.push({ colIdx: idx, text: SHORT_MONTHS[m] });
          prevMonth = m;
        }
      }
    });

    let activeCount = 0;
    weekCols.forEach((week) => {
      week.forEach((dStr) => {
        if (dStr <= todayStr && evaluateDay(getDayLogSafe(logsByDate, dStr)).metCount > 0) {
          activeCount += 1;
        }
      });
    });

    return { cols: weekCols, monthLabels: labels, activeDaysCount: activeCount };
  }, [logsByDate, selectedDate, todayStr]);

  const inspectDate = hoveredDate && hoveredDate <= todayStr ? hoveredDate : selectedDate;
  const inspectEval = evaluateDay(getDayLogSafe(logsByDate, inspectDate));

  return (
    <SurfaceCard className="p-5 rounded-[24px] space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-editorial text-xl font-semibold leading-tight">
            Consistency, last 40 weeks
          </h2>
          <p className="text-xs mt-0.5 tabular-nums" style={{ color: 'var(--text-muted)' }}>
            {activeDaysCount} active days · {formatHumanDate(inspectDate)} ({inspectEval.metCount}/{inspectEval.totalCore} done)
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="hidden sm:flex items-center gap-1 text-[10px]" style={{ color: 'var(--text-muted)' }}>
            <span>Less</span>
            {[0, 0.28, 0.58, 1].map((alpha, i) => (
              <span
                key={i}
                className="w-2.5 h-2.5 rounded-[2.5px] inline-block"
                style={{
                  background:
                    alpha === 0
                      ? 'var(--grid-sq-empty)'
                      : `color-mix(in srgb, var(--accent) ${Math.round(alpha * 100)}%, var(--bg-surface))`,
                  border: alpha === 0 ? '1px solid var(--grid-sq-border)' : 'none',
                }}
              />
            ))}
            <span>More</span>
          </div>
          {onOpenProgress && (
            <button
              type="button"
              onClick={onOpenProgress}
              className="tactile-btn text-xs font-semibold inline-flex items-center gap-1 hover:underline shrink-0"
              style={{ color: 'var(--accent)' }}
            >
              See all <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* 40-week full-width responsive heatmap */}
      <div className="overflow-x-auto custom-scroll pb-1">
        <div className="w-full min-w-[560px]">
          {/* Month headers */}
          <div
            className="grid gap-[3px] mb-1.5 h-3 select-none"
            style={{ gridTemplateColumns: `repeat(${TOTAL_WEEKS}, minmax(11px, 1fr))` }}
          >
            {cols.map((_, idx) => {
              const found = monthLabels.find((m) => m.colIdx === idx);
              return (
                <span
                  key={`m40-${idx}`}
                  className="text-[9.5px] font-semibold whitespace-nowrap overflow-visible leading-none"
                  style={{ color: 'var(--text-muted)', opacity: found ? 0.8 : 0 }}
                >
                  {found ? found.text : ''}
                </span>
              );
            })}
          </div>

          <div
            data-testid="consistency-40w-grid"
            role="img"
            aria-label={`Consistency across the last 40 weeks: ${activeDaysCount} active days`}
            onMouseLeave={() => setHoveredDate(null)}
            onClick={(e) => {
              const cell = (e.target as HTMLElement).closest<HTMLElement>('[data-c40-date]');
              const dStr = cell?.dataset.c40Date;
              if (dStr && dStr <= todayStr) onSelectDate(dStr);
            }}
            className="grid gap-[3px] w-full"
            style={{
              gridTemplateColumns: `repeat(${TOTAL_WEEKS}, minmax(11px, 1fr))`,
              gridTemplateRows: 'repeat(7, minmax(11px, 1fr))',
              gridAutoFlow: 'column',
            }}
          >
            {cols.flatMap((week) =>
              week.map((dateStr) => {
                const isFuture = dateStr > todayStr;
                const isSelected = dateStr === selectedDate;
                const ev = isFuture ? null : evaluateDay(getDayLogSafe(logsByDate, dateStr));

                let bg = 'var(--grid-sq-empty)';
                let border = '1px solid var(--grid-sq-border)';
                if (ev) {
                  if (ev.corePct >= 80) {
                    bg = 'var(--accent)';
                    border = '1px solid var(--accent)';
                  } else if (ev.corePct >= 50) {
                    bg = 'color-mix(in srgb, var(--accent) 68%, var(--bg-surface))';
                    border = '1px solid color-mix(in srgb, var(--accent) 76%, transparent)';
                  } else if (ev.metCount > 0) {
                    bg = 'color-mix(in srgb, var(--accent) 34%, var(--bg-surface))';
                    border = '1px solid color-mix(in srgb, var(--accent) 48%, transparent)';
                  }
                }

                return (
                  <span
                    key={dateStr}
                    data-c40-date={dateStr}
                    data-future={isFuture ? 'true' : undefined}
                    onMouseEnter={() => !isFuture && setHoveredDate(dateStr)}
                    title={
                      isFuture
                        ? formatHumanDate(dateStr)
                        : `${formatHumanDate(dateStr)} · ${ev?.metCount}/${ev?.totalCore} (${ev?.corePct}%)`
                    }
                    className="grid-sq block w-full aspect-square rounded-[3px]"
                    style={{
                      background: bg,
                      border,
                      opacity: isFuture ? 0.24 : 1,
                      outline: isSelected ? '1.5px solid var(--text-primary)' : 'none',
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
    </SurfaceCard>
  );
}
