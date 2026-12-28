import { useMemo, type CSSProperties } from 'react';
import { Check, Flame, Minus, Plus, SlidersHorizontal, type LucideIcon } from 'lucide-react';
import { getLastNDates, getWeekDatesMonSun, parseDateStr, shiftDateStr } from '../../lib/dates';
import { getDayLogSafe, getHabitVolumeScore, isCoreHabitMet } from '../../lib/scoring';
import { THRESHOLDS } from '../../lib/constants';
import type { CoreHabitId, DailyLog } from '../../types/domain';

export interface HabitGridRowModel {
  id: CoreHabitId;
  kind: 'stepper' | 'toggle' | 'phone';
  title: string;
  rule: string;
  valueLabel: string;
  stepLabel?: string;
  met: boolean;
  warn?: boolean;
  canDecrement?: boolean;
  glowColor: string;
  icon: LucideIcon;
  onIncrement: () => void;
  onDecrement?: () => void;
  onQuickConfirmPhone?: () => void;
}

interface HabitGridCardProps {
  row: HabitGridRowModel;
  selectedDate: string;
  logsByDate: Record<string, DailyLog>;
  peerLogsList: Array<Record<string, DailyLog>>;
  phoneLogged: boolean;
  isReadOnly: boolean;
  isEditorOpen: boolean;
  activeBurst: { key: number; label: string; celebrated: boolean } | null;
  onSelectDate: (dateStr: string) => void;
  onToggleEditor: () => void;
}

const GRID_WEEKS = 20;
const SHORT_MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
const SPARKLE_VECTORS: Array<{ x: number; y: number; color: string }> = [
  { x: 18, y: -14, color: '#5cb88a' },
  { x: -18, y: -12, color: '#f3b74d' },
  { x: 22, y: 6, color: '#6cb2e0' },
  { x: -16, y: 12, color: '#e086a0' },
];

/**
 * GridHabits-inspired daily habit card:
 * - Left: Icon badge, title, live value, 30-day consistency %
 * - Center: 18-week (126-day) calendar-aligned glowing 3D keycap square grid with month headers
 *           and automatic split-square dual display when squadmates also complete the day
 * - Right: Streak badge, direct - / + pill stepper (or glowing square check button), and quiet Adjust
 */
export function HabitGridCard({
  row,
  selectedDate,
  logsByDate,
  peerLogsList,
  phoneLogged,
  isReadOnly,
  isEditorOpen,
  activeBurst,
  onSelectDate,
  onToggleEditor,
}: HabitGridCardProps) {
  const Icon = row.icon;

  // Build 18 weekly columns (Mon..Sun) ending on the week containing selectedDate
  const { weekCols, monthHeaders, pct30d, streak } = useMemo(() => {
    const thisWeek = getWeekDatesMonSun(selectedDate);
    const cols: string[][] = [];
    for (let w = GRID_WEEKS - 1; w >= 0; w--) {
      const monday = shiftDateStr(thisWeek[0], -w * 7);
      cols.push(Array.from({ length: 7 }, (_, d) => shiftDateStr(monday, d)));
    }

    const headers: Array<{ colIdx: number; label: string }> = [];
    let lastMonth = -1;
    cols.forEach((week, colIdx) => {
      // Avoid hanging a month label off the very last partial column (prevents right-edge clipping)
      if (colIdx > GRID_WEEKS - 2) return;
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

    // 30-day consistency %
    const last30 = getLastNDates(selectedDate, 30, 0);
    let hits30 = 0;
    last30.forEach((dStr) => {
      if (isCoreHabitMet(getDayLogSafe(logsByDate, dStr), row.id)) hits30 += 1;
    });

    // Current consecutive streak up to selectedDate (or yesterday if today not yet done)
    let curStreak = 0;
    const todayMet = isCoreHabitMet(getDayLogSafe(logsByDate, selectedDate), row.id);
    let cursor = todayMet ? selectedDate : shiftDateStr(selectedDate, -1);
    for (let i = 0; i < 365; i++) {
      if (isCoreHabitMet(getDayLogSafe(logsByDate, cursor), row.id)) {
        curStreak += 1;
        cursor = shiftDateStr(cursor, -1);
      } else {
        break;
      }
    }

    return {
      weekCols: cols,
      monthHeaders: headers,
      pct30d: Math.round((hits30 / 30) * 100),
      streak: curStreak,
    };
  }, [logsByDate, row.id, selectedDate]);

  return (
    <div
      data-habit-id={row.id}
      data-met={String(row.met)}
      className="relative rounded-[20px] border px-3.5 py-3 transition-all duration-200"
      style={{
        background: isEditorOpen
          ? 'color-mix(in srgb, var(--accent) 6%, var(--bg-surface))'
          : row.met
            ? `color-mix(in srgb, ${row.glowColor} 6%, var(--bg-surface))`
            : 'var(--bg-surface)',
        borderColor: row.warn
          ? 'var(--danger)'
          : isEditorOpen
            ? 'var(--accent)'
            : row.met
              ? `color-mix(in srgb, ${row.glowColor} 42%, var(--border-subtle))`
              : 'var(--border-subtle)',
        boxShadow: 'var(--shadow-card)',
      }}
    >
      {activeBurst && (
        <span
          key={activeBurst.key}
          aria-hidden="true"
          className="float-reward-chip"
          style={{
            background: row.warn ? 'var(--danger)' : row.glowColor,
            color: '#ffffff',
          }}
        >
          {activeBurst.label}
        </span>
      )}

      {activeBurst?.celebrated && (
        <span key={`sp-${activeBurst.key}`} aria-hidden="true" className="sparkle-burst">
          {SPARKLE_VECTORS.map((v, sIdx) => (
            <span
              key={sIdx}
              className="sparkle-dot"
              style={
                {
                  '--sx': `${v.x}px`,
                  '--sy': `${v.y}px`,
                  background: v.color,
                } as CSSProperties
              }
            />
          ))}
        </span>
      )}

      <div className="flex flex-wrap md:flex-nowrap items-center justify-between gap-3">
        {/* LEFT (order-1): Icon + Title + Live Value + 30d Consistency */}
        <div className="order-1 flex items-center gap-2.5 min-w-0 flex-1 md:flex-none md:w-[196px] shrink-0">
          <span
            className="w-9 h-9 rounded-full flex items-center justify-center shrink-0 border"
            style={{
              background: `color-mix(in srgb, ${row.glowColor} 14%, var(--bg-elevated))`,
              borderColor: `color-mix(in srgb, ${row.glowColor} 34%, transparent)`,
              color: row.glowColor,
            }}
          >
            <Icon className="w-4 h-4" />
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <h3 className="text-[13.5px] font-semibold leading-snug truncate">{row.title}</h3>
              {streak > 0 && (
                <span
                  className="inline-flex items-center gap-0.5 text-[10px] font-bold tabular-nums px-1.5 py-0.5 rounded-full shrink-0"
                  style={{
                    background: `color-mix(in srgb, ${row.glowColor} 14%, transparent)`,
                    color: row.glowColor,
                  }}
                  title={`${streak}-day streak`}
                >
                  <Flame className="w-2.5 h-2.5" />
                  {streak}
                </span>
              )}
            </div>
            <p
              className="text-[11px] font-medium tabular-nums truncate"
              style={{
                color: row.warn ? 'var(--danger)' : row.met ? row.glowColor : 'var(--text-muted)',
              }}
            >
              {row.valueLabel}
            </p>
            <p className="text-[10px] tabular-nums" style={{ color: 'var(--text-muted)' }}>
              {pct30d}% last 30d · {row.rule}
            </p>
          </div>
        </div>

        {/* CONTROLS (order-2 on mobile top-right, order-3 on desktop far-right) */}
        <div className="order-2 md:order-3 flex items-center gap-1.5 shrink-0">
          <HabitControls
            row={row}
            phoneLogged={phoneLogged}
            isReadOnly={isReadOnly}
            isEditorOpen={isEditorOpen}
            onToggleEditor={onToggleEditor}
          />
        </div>

        {/* CENTER (order-3 full-width on mobile, order-2 centered on desktop): 20-Week Glowing Square Grid */}
        <div
          className="order-3 md:order-2 w-full md:w-auto flex flex-col items-center md:items-start px-1 py-0.5"
          aria-label={`${row.title} 20-week square history`}
        >
          {/* Month headers aligned over weekly columns */}
          <div
            className="grid gap-[3px] mb-1 select-none"
            style={{ gridTemplateColumns: `repeat(${GRID_WEEKS}, 10px)` }}
          >
            {weekCols.map((_, colIdx) => {
              const hdr = monthHeaders.find((h) => h.colIdx === colIdx);
              return (
                <span
                  key={`mh-${colIdx}`}
                  className="text-[8px] font-semibold tracking-wider leading-none overflow-visible whitespace-nowrap"
                  style={{ color: 'var(--text-muted)', opacity: hdr ? 0.72 : 0 }}
                >
                  {hdr ? hdr.label : ''}
                </span>
              );
            })}
          </div>

          {/* 7 rows (Mon..Sun) x 18 week columns — lightweight delegated squares (zero 1,100+ tab-stop bloat) */}
          <div
            data-testid={`habit-squares-${row.id}`}
            role="img"
            aria-label={`${row.title}: ${pct30d}% over last 30 days, ${streak}-day streak`}
            onClick={(e) => {
              const cell = (e.target as HTMLElement).closest<HTMLElement>('[data-square-date]');
              const dateStr = cell?.dataset.squareDate;
              if (dateStr && dateStr <= selectedDate) {
                onSelectDate(dateStr);
              }
            }}
            className="grid gap-[3px]"
            style={{
              gridTemplateColumns: `repeat(${GRID_WEEKS}, 10px)`,
              gridTemplateRows: 'repeat(7, 10px)',
              gridAutoFlow: 'column',
            }}
          >
            {weekCols.flatMap((week) =>
              week.map((dateStr) => {
                const isFuture = dateStr > selectedDate;
                const isSelected = dateStr === selectedDate;
                const dayLog = getDayLogSafe(logsByDate, dateStr);
                const myMet = !isFuture && isCoreHabitMet(dayLog, row.id);
                const myVol = !isFuture ? getHabitVolumeScore(dayLog, row.id) : 0;
                const myPartial = !isFuture && !myMet && myVol > 0;
                const myWarn =
                  !isFuture &&
                  row.id === 'phone' &&
                  dayLog.phoneLogged &&
                  dayLog.phoneMin > THRESHOLDS.phoneMaxMin;

                const peerMet =
                  !isFuture &&
                  peerLogsList.some((pLogs) => isCoreHabitMet(getDayLogSafe(pLogs, dateStr), row.id));

                let sqBackground = 'var(--grid-sq-empty)';
                let sqShadow = 'inset 0 1px 1px rgba(0,0,0,0.06)';

                if (myWarn) {
                  sqBackground = 'var(--danger)';
                  sqShadow = '0 1px 4px color-mix(in srgb, var(--danger) 45%, transparent)';
                } else if (myMet && peerMet) {
                  // "With someone? Half yours, half theirs" split square
                  sqBackground = `linear-gradient(90deg, ${row.glowColor} 0% 47%, rgba(255,255,255,0.35) 47% 53%, color-mix(in srgb, ${row.glowColor} 62%, #ffffff) 53% 100%)`;
                  sqShadow = `inset 0 1px 0 rgba(255,255,255,0.42), 0 1px 6px color-mix(in srgb, ${row.glowColor} 52%, transparent)`;
                } else if (myMet) {
                  sqBackground = row.glowColor;
                  sqShadow = `inset 0 1px 0 rgba(255,255,255,0.42), 0 1px 6px color-mix(in srgb, ${row.glowColor} 48%, transparent)`;
                } else if (peerMet) {
                  sqBackground = `linear-gradient(90deg, var(--grid-sq-empty) 0% 47%, color-mix(in srgb, ${row.glowColor} 58%, var(--grid-sq-empty)) 53% 100%)`;
                } else if (myPartial) {
                  sqBackground = `color-mix(in srgb, ${row.glowColor} 34%, var(--grid-sq-empty))`;
                }

                const statusLabel = isFuture
                  ? 'Upcoming'
                  : myWarn
                    ? 'Over limit'
                    : myMet && peerMet
                      ? 'Done (You + Squad)'
                      : myMet
                        ? 'Done'
                        : peerMet
                          ? 'Squadmate done'
                          : myPartial
                            ? 'In progress'
                            : 'Not logged';

                return (
                  <span
                    key={dateStr}
                    data-square-date={dateStr}
                    data-future={isFuture ? 'true' : undefined}
                    title={`${dateStr} · ${row.title}: ${statusLabel}`}
                    className={`grid-sq block w-[10px] h-[10px] rounded-[2.5px] ${
                      isSelected && activeBurst?.celebrated ? 'grid-sq-pop' : ''
                    }`}
                    style={{
                      background: sqBackground,
                      boxShadow: sqShadow,
                      opacity: isFuture ? 0.28 : 1,
                      outline: isSelected ? `1.5px solid ${row.glowColor}` : 'none',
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
  );
}

function HabitControls({
  row,
  phoneLogged,
  isReadOnly,
  isEditorOpen,
  onToggleEditor,
}: {
  row: HabitGridRowModel;
  phoneLogged: boolean;
  isReadOnly: boolean;
  isEditorOpen: boolean;
  onToggleEditor: () => void;
}) {
  return (
    <>
      {row.kind === 'toggle' && (
        <button
          type="button"
          disabled={isReadOnly}
          aria-label={`Log ${row.title}`}
          onClick={row.onIncrement}
          className={`tactile-btn w-10 h-10 rounded-xl flex items-center justify-center border disabled:opacity-55 ${
            row.met ? 'met-pop' : ''
          }`}
          style={
            row.met
              ? {
                  background: row.glowColor,
                  borderColor: row.glowColor,
                  color: '#ffffff',
                  boxShadow: `0 4px 14px color-mix(in srgb, ${row.glowColor} 45%, transparent)`,
                }
              : {
                  background: 'var(--bg-elevated)',
                  borderColor: 'var(--border-strong)',
                  color: 'var(--text-muted)',
                }
          }
          title={row.met ? `${row.title} done (tap to undo)` : `Mark ${row.title} done`}
        >
          <Check className="w-4 h-4 stroke-[2.5]" />
        </button>
      )}

      {row.kind === 'stepper' && (
        <div
          className="inline-flex items-center rounded-full border p-0.5"
          style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
        >
          <button
            type="button"
            disabled={isReadOnly || !row.canDecrement}
            aria-label={`Decrease ${row.title}`}
            onClick={row.onDecrement}
            className="tactile-btn w-8 h-8 rounded-full flex items-center justify-center disabled:opacity-35"
            style={{ color: 'var(--text-primary)' }}
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <span
            className="px-1.5 text-[10px] font-semibold tabular-nums select-none"
            style={{ color: 'var(--text-muted)' }}
          >
            {row.stepLabel}
          </span>
          <button
            type="button"
            disabled={isReadOnly}
            aria-label={`Increase ${row.title}`}
            onClick={row.onIncrement}
            className="tactile-btn w-8 h-8 rounded-full flex items-center justify-center disabled:opacity-45"
            style={{
              background: row.met ? row.glowColor : 'var(--accent)',
              color: '#ffffff',
              boxShadow: row.met
                ? `0 2px 10px color-mix(in srgb, ${row.glowColor} 45%, transparent)`
                : undefined,
            }}
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {row.kind === 'phone' && (
        <div className="inline-flex items-center gap-1">
          {!phoneLogged && row.onQuickConfirmPhone && (
            <button
              type="button"
              disabled={isReadOnly}
              aria-label="Confirm phone under 1 hour"
              onClick={row.onQuickConfirmPhone}
              className="tactile-btn h-8 px-2 rounded-full text-[10px] font-semibold border disabled:opacity-50"
              style={{
                background: 'var(--success-soft)',
                borderColor: 'var(--success)',
                color: 'var(--success)',
              }}
            >
              ≤1h
            </button>
          )}
          <div
            className="inline-flex items-center rounded-full border p-0.5"
            style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
          >
            <button
              type="button"
              disabled={isReadOnly || !row.canDecrement}
              aria-label="Subtract 15m phone"
              onClick={row.onDecrement}
              className="tactile-btn w-8 h-8 rounded-full flex items-center justify-center disabled:opacity-35"
              style={{ color: 'var(--text-primary)' }}
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <span
              className="px-1 text-[10px] font-semibold tabular-nums select-none"
              style={{ color: 'var(--text-muted)' }}
            >
              15m
            </span>
            <button
              type="button"
              disabled={isReadOnly}
              aria-label="Add 15m phone"
              onClick={row.onIncrement}
              className="tactile-btn w-8 h-8 rounded-full flex items-center justify-center disabled:opacity-45"
              style={{
                background: row.warn ? 'var(--danger)' : 'var(--bg-surface)',
                color: row.warn ? '#ffffff' : 'var(--text-primary)',
              }}
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      <button
        type="button"
        aria-label={`Adjust ${row.title}`}
        aria-expanded={isEditorOpen}
        aria-controls={isEditorOpen ? 'habit-inline-editor' : undefined}
        onClick={onToggleEditor}
        className="tactile-btn w-8 h-8 rounded-full flex items-center justify-center border shrink-0"
        style={
          isEditorOpen
            ? { background: 'var(--accent)', borderColor: 'var(--accent)', color: 'var(--accent-ink)' }
            : { background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }
        }
        title={`Notes & exact details for ${row.title}`}
      >
        <SlidersHorizontal className="w-3.5 h-3.5" />
      </button>
    </>
  );
}
