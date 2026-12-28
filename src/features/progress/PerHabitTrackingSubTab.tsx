import { useMemo, useState } from 'react';
import {
  BookMarked,
  Brain,
  Cpu,
  Droplets,
  Dumbbell,
  Flame,
  GraduationCap,
  Minus,
  Moon,
  Smartphone,
  TrendingDown,
  TrendingUp,
  Utensils,
  X,
  type LucideIcon,
} from 'lucide-react';
import { SurfaceCard } from '../../components/SurfaceCard';
import { useWorkspace } from '../../context/WorkspaceContext';
import { CORE_HABITS_META, THRESHOLDS, type CoreHabitMeta } from '../../lib/constants';
import {
  formatHumanDate,
  getLastNDates,
  getWeekDatesMonSun,
  parseDateStr,
  shiftDateStr,
} from '../../lib/dates';
import {
  calcDeltaPct,
  computeHabitStreaks,
  evaluateDay,
  formatMinsToHm,
  getDayLogSafe,
  getHabitVolumeScore,
  isCoreHabitMet,
  type DeltaResult,
  type MonthStats,
} from '../../lib/scoring';
import { HABIT_COLOR_MAP } from '../today/HabitSquareBoard';
import type { CoreHabitId, DailyLog } from '../../types/domain';

type TrendWindow = 7 | 14 | 30;

interface PerHabitTrackingSubTabProps {
  monthStats: MonthStats;
}

const HABIT_ICONS: Record<CoreHabitId, LucideIcon> = {
  water: Droplets,
  gym: Dumbbell,
  nutrition: Utensils,
  sleep: Moon,
  college: GraduationCap,
  extra: Cpu,
  reading: BookMarked,
  meditation: Brain,
  phone: Smartphone,
};

const GRID_WEEKS = 18;
const SHORT_MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

function getRawMetricValue(log: DailyLog, id: CoreHabitId): number {
  switch (id) {
    case 'water':
      return Number(log.waterL) || 0;
    case 'nutrition':
      return log.nutritionDone ? 1 : 0;
    case 'gym':
      return log.gymDone ? 1 : 0;
    case 'sleep':
      return Number(log.sleepHours) || 0;
    case 'reading':
      return Number(log.readingPages) || 0;
    case 'college':
      return Number(log.collegeMin) || 0;
    case 'extra':
      return Number(log.extraMin) || 0;
    case 'meditation':
      return Number(log.meditationMin) || 0;
    case 'phone':
      return log.phoneLogged ? Number(log.phoneMin) || 0 : 0;
  }
}

function formatWindowSum(id: CoreHabitId, rawSum: number, days: number): string {
  switch (id) {
    case 'water':
      return `${Number(rawSum.toFixed(1))} L`;
    case 'sleep':
      return `${Number(rawSum.toFixed(1))} h`;
    case 'reading':
      return `${Math.round(rawSum)} pg`;
    case 'college':
    case 'extra':
      return formatMinsToHm(rawSum);
    case 'meditation':
      return `${Math.round(rawSum)}m`;
    case 'phone':
      return `${formatMinsToHm(rawSum)}`;
    case 'gym':
    case 'nutrition':
      return `${Math.round(rawSum)}/${days}d`;
  }
}

function getGoalThresholdValue(id: CoreHabitId): number | null {
  switch (id) {
    case 'water':
      return THRESHOLDS.waterL;
    case 'sleep':
      return THRESHOLDS.sleepHours;
    case 'reading':
      return THRESHOLDS.readingPages;
    case 'college':
      return THRESHOLDS.collegeMin;
    case 'extra':
      return THRESHOLDS.extraMin;
    case 'meditation':
      return THRESHOLDS.meditationMin;
    default:
      return null;
  }
}

/** Build a smooth cubic bezier SVG path across points (x, y) */
function buildSmoothPath(points: Array<{ x: number; y: number }>): string {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 1; i < points.length; i++) {
    const prev = points[i - 1];
    const curr = points[i];
    const midX = ((prev.x + curr.x) / 2).toFixed(1);
    d += ` C ${midX} ${prev.y.toFixed(1)}, ${midX} ${curr.y.toFixed(1)}, ${curr.x.toFixed(1)} ${curr.y.toFixed(1)}`;
  }
  return d;
}

function TrendBadge({ delta }: { delta: DeltaResult }) {
  if (delta.status === 'up') {
    return (
      <span
        className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold tabular-nums shrink-0"
        style={{ background: 'var(--success-soft)', color: 'var(--success)' }}
      >
        <TrendingUp className="w-3 h-3" />
        Improving {delta.pct > 0 ? `+${delta.pct}%` : ''}
      </span>
    );
  }
  if (delta.status === 'down') {
    return (
      <span
        className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold tabular-nums shrink-0"
        style={{ background: 'color-mix(in srgb, var(--danger) 14%, transparent)', color: 'var(--danger)' }}
      >
        <TrendingDown className="w-3 h-3" />
        Decreasing {delta.pct}%
      </span>
    );
  }
  return (
    <span
      className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold tabular-nums shrink-0"
      style={{ background: 'var(--bg-elevated)', color: 'var(--text-muted)' }}
    >
      <Minus className="w-3 h-3" />
      Steady 0%
    </span>
  );
}

/**
 * Per-Habit Tracking Record:
 * - Overall 9-habit trend curve + Improving / Steady / Decreasing breakdown
 * - All 9 individual habit cards, each showing:
 *     1. Clear Improving / Decreasing / Steady badge (this window vs previous window)
 *     2. Smooth daily trend curve (up = improving) with goal threshold guide
 *     3. Crisp 18-week contribution box grid with month headers (SEP..DEC)
 *     4. Clickable deep-dive streak & consistency summary
 */
export function PerHabitTrackingSubTab({ monthStats }: PerHabitTrackingSubTabProps) {
  const { activeData, selectedDate, setSelectedDate } = useWorkspace();
  const [windowDays, setWindowDays] = useState<TrendWindow>(14);
  const [deepDive, setDeepDive] = useState<CoreHabitMeta | null>(null);

  const logsByDate = activeData.logsByDate;

  // Shared 18-week grid calendar columns & month headers
  const { weekCols, monthHeaders } = useMemo(() => {
    const thisWeek = getWeekDatesMonSun(selectedDate);
    const cols: string[][] = [];
    for (let w = GRID_WEEKS - 1; w >= 0; w--) {
      const monday = shiftDateStr(thisWeek[0], -w * 7);
      cols.push(Array.from({ length: 7 }, (_, d) => shiftDateStr(monday, d)));
    }
    const headers: Array<{ colIdx: number; label: string }> = [];
    let lastMonth = -1;
    cols.forEach((week, colIdx) => {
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
    return { weekCols: cols, monthHeaders: headers };
  }, [selectedDate]);

  // Overall & per-habit trend calculations
  const { overallSeries, overallDelta, overallAvgPct, habitRecords, counts } = useMemo(() => {
    const curDates = getLastNDates(selectedDate, windowDays, 0);
    const prevDates = getLastNDates(selectedDate, windowDays, windowDays);

    let overallCurVol = 0;
    let overallPrevVol = 0;
    let overallCoreSum = 0;

    const series = curDates.map((dStr) => {
      const ev = evaluateDay(getDayLogSafe(logsByDate, dStr));
      overallCurVol += ev.volumeScore;
      overallCoreSum += ev.corePct;
      return { dateStr: dStr, pct: ev.corePct, met: ev.metCount };
    });

    prevDates.forEach((dStr) => {
      overallPrevVol += evaluateDay(getDayLogSafe(logsByDate, dStr)).volumeScore;
    });

    const records = CORE_HABITS_META.map((h) => {
      let curVol = 0;
      let prevVol = 0;
      let curRaw = 0;
      let prevRaw = 0;
      let curHits = 0;

      curDates.forEach((dStr) => {
        const l = getDayLogSafe(logsByDate, dStr);
        curVol += getHabitVolumeScore(l, h.id);
        curRaw += getRawMetricValue(l, h.id);
        if (isCoreHabitMet(l, h.id)) curHits += 1;
      });
      prevDates.forEach((dStr) => {
        const l = getDayLogSafe(logsByDate, dStr);
        prevVol += getHabitVolumeScore(l, h.id);
        prevRaw += getRawMetricValue(l, h.id);
      });

      const delta = calcDeltaPct(curVol, prevVol);
      const hitPct = Math.round((curHits / windowDays) * 100);
      const streaks = computeHabitStreaks(logsByDate, h.id, selectedDate, 365);

      // Build daily normalized 0..1 curve points (up always means better)
      const threshold = getGoalThresholdValue(h.id);
      let curveValues: number[];
      let thresholdRatio: number | null = null;

      if (h.id === 'gym' || h.id === 'nutrition') {
        // 7-day rolling consistency % for binary habits so the curve shows genuine rise/fall
        curveValues = curDates.map((dStr) => {
          const roll7 = getLastNDates(dStr, 7, 0);
          const hits7 = roll7.filter((rd) => isCoreHabitMet(getDayLogSafe(logsByDate, rd), h.id)).length;
          return hits7 / 7;
        });
        thresholdRatio = 0.7;
      } else if (h.id === 'phone') {
        // Discipline score (1.0 when logged <= 60m, drops smoothly when over cap)
        curveValues = curDates.map((dStr) => {
          const score = getHabitVolumeScore(getDayLogSafe(logsByDate, dStr), 'phone');
          return Math.min(1, score / 1.15);
        });
        thresholdRatio = 1 / 1.15;
      } else {
        const rawPoints = curDates.map((dStr) => getRawMetricValue(getDayLogSafe(logsByDate, dStr), h.id));
        const maxScale = Math.max((threshold ?? 1) * 1.4, ...rawPoints, 1);
        curveValues = rawPoints.map((v) => Math.min(1, v / maxScale));
        thresholdRatio = threshold ? Math.min(0.95, threshold / maxScale) : null;
      }

      return {
        meta: h,
        color: HABIT_COLOR_MAP[h.id],
        delta,
        hitPct,
        curHits,
        curRaw,
        prevRaw,
        curFormatted: formatWindowSum(h.id, curRaw, windowDays),
        prevFormatted: formatWindowSum(h.id, prevRaw, windowDays),
        streaks,
        curveValues,
        thresholdRatio,
      };
    });

    const improving = records.filter((r) => r.delta.status === 'up').length;
    const decreasing = records.filter((r) => r.delta.status === 'down').length;
    const steady = records.filter((r) => r.delta.status === 'flat').length;

    return {
      overallSeries: series,
      overallDelta: calcDeltaPct(overallCurVol, overallPrevVol),
      overallAvgPct: Math.round(overallCoreSum / windowDays),
      habitRecords: records,
      counts: { improving, decreasing, steady },
    };
  }, [logsByDate, selectedDate, windowDays]);

  // Overall combined curve coordinates
  const overallPts = overallSeries.map((pt, idx) => ({
    x: 12 + (idx / Math.max(1, overallSeries.length - 1)) * 596,
    y: 78 - (pt.pct / 100) * 64,
    ...pt,
  }));
  const overallLine = buildSmoothPath(overallPts);
  const overallArea =
    overallPts.length > 1
      ? `${overallLine} L ${overallPts[overallPts.length - 1].x.toFixed(1)} 82 L ${overallPts[0].x.toFixed(1)} 82 Z`
      : '';

  return (
    <div className="space-y-5">
      {/* 1. OVERALL ALL-9 TREND CURVE + IMPROVING / DECREASING BREAKDOWN */}
      <SurfaceCard className="p-5 rounded-[24px] space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-editorial text-xl font-semibold leading-tight">
                Overall Trend Curve ({windowDays} days)
              </h2>
              <TrendBadge delta={overallDelta} />
            </div>
            <p className="text-xs tabular-nums" style={{ color: 'var(--text-muted)' }}>
              Avg {overallAvgPct}% daily completion · Comparing last {windowDays}d vs previous {windowDays}d ·{' '}
              <strong style={{ color: 'var(--success)' }}>{counts.improving} improving</strong>,{' '}
              <strong style={{ color: 'var(--text-primary)' }}>{counts.steady} steady</strong>,{' '}
              <strong style={{ color: counts.decreasing > 0 ? 'var(--danger)' : 'var(--text-muted)' }}>
                {counts.decreasing} decreasing
              </strong>
            </p>
          </div>

          <div
            className="inline-flex items-center p-0.5 rounded-full border text-xs"
            style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
            role="group"
            aria-label="Trend window"
          >
            {([7, 14, 30] as const).map((days) => (
              <button
                key={days}
                type="button"
                onClick={() => setWindowDays(days)}
                className="tactile-btn px-3 py-1 rounded-full text-xs font-semibold"
                style={
                  windowDays === days
                    ? { background: 'var(--accent)', color: 'var(--accent-ink)' }
                    : { color: 'var(--text-muted)' }
                }
              >
                {days}D
              </button>
            ))}
          </div>
        </div>

        <div
          className="rounded-2xl border p-3"
          style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
        >
          <svg
            viewBox="0 0 620 92"
            className="w-full h-24 overflow-visible"
            role="img"
            aria-label={`Overall ${windowDays}-day habit completion curve`}
          >
            <defs>
              <linearGradient id="overallTrackFill" x1="0" y1="0" x2="0" y2="1">
                <stop
                  offset="0%"
                  stopColor={overallDelta.status === 'down' ? 'var(--danger)' : 'var(--success)'}
                  stopOpacity="0.28"
                />
                <stop
                  offset="100%"
                  stopColor={overallDelta.status === 'down' ? 'var(--danger)' : 'var(--success)'}
                  stopOpacity="0.01"
                />
              </linearGradient>
            </defs>

            {/* Subtle horizontal reference lines (0%, 50%, 100%) */}
            {[14, 46, 78].map((y, i) => (
              <line
                key={y}
                x1="12"
                y1={y}
                x2="608"
                y2={y}
                stroke="var(--border-subtle)"
                strokeDasharray={i === 1 ? '3 3' : undefined}
                strokeWidth="1"
              />
            ))}

            {overallArea && <path d={overallArea} fill="url(#overallTrackFill)" />}
            {overallLine && (
              <path
                d={overallLine}
                fill="none"
                stroke={overallDelta.status === 'down' ? 'var(--danger)' : 'var(--success)'}
                strokeWidth="2.4"
                strokeLinecap="round"
              />
            )}

            {overallPts.map((pt, idx) => (
              <circle
                key={pt.dateStr}
                cx={pt.x}
                cy={pt.y}
                r={idx === overallPts.length - 1 ? 4 : 2.3}
                fill={
                  idx === overallPts.length - 1
                    ? overallDelta.status === 'down'
                      ? 'var(--danger)'
                      : 'var(--success)'
                    : 'var(--bg-surface)'
                }
                stroke={overallDelta.status === 'down' ? 'var(--danger)' : 'var(--success)'}
                strokeWidth="1.6"
              >
                <title>{`${formatHumanDate(pt.dateStr)}: ${pt.met}/9 habits (${pt.pct}%)`}</title>
              </circle>
            ))}
          </svg>
        </div>
      </SurfaceCard>

      {/* 2. ALL 9 INDIVIDUAL HABIT TRACKING CARDS — EACH WITH IMPROVING/DECREASING BADGE + CURVE + BOX GRID */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
          <div>
            <h2 className="font-editorial text-xl font-semibold leading-tight">
              Each Habit · Curve &amp; Box Record
            </h2>
            <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
              Click any habit card for streak details · Click any box to jump to that day
            </p>
          </div>
          <div className="flex items-center gap-3 text-[10px]" style={{ color: 'var(--text-muted)' }}>
            <span className="inline-flex items-center gap-1">
              <span
                className="w-2.5 h-2.5 rounded-[2.5px] inline-block"
                style={{ background: 'var(--grid-sq-empty)', border: '1px solid var(--grid-sq-border)' }}
              />
              Missed
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-[2.5px] inline-block" style={{ background: 'var(--success)' }} />
              Goal met
            </span>
          </div>
        </div>

        <div data-testid="per-habit-tracking-grid" className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {habitRecords.map((rec) => {
            const Icon = HABIT_ICONS[rec.meta.id];
            const curvePts = rec.curveValues.map((v, idx) => ({
              x: 6 + (idx / Math.max(1, rec.curveValues.length - 1)) * 268,
              y: 44 - v * 36,
            }));
            const linePath = buildSmoothPath(curvePts);
            const areaPath =
              curvePts.length > 1
                ? `${linePath} L ${curvePts[curvePts.length - 1].x.toFixed(1)} 48 L ${curvePts[0].x.toFixed(1)} 48 Z`
                : '';
            const thresholdY = rec.thresholdRatio != null ? 44 - rec.thresholdRatio * 36 : null;
            const isSelectedDeep = deepDive?.id === rec.meta.id;

            return (
              <SurfaceCard
                key={rec.meta.id}
                className="p-4 sm:p-5 rounded-[22px] space-y-3.5"
              >
                {/* Header: Icon + Name + Improving / Decreasing Badge */}
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setDeepDive(isSelectedDeep ? null : rec.meta)}
                    className="flex items-center gap-2.5 text-left min-w-0"
                  >
                    <span
                      className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border"
                      style={{
                        background: `color-mix(in srgb, ${rec.color} 14%, var(--bg-elevated))`,
                        borderColor: `color-mix(in srgb, ${rec.color} 32%, transparent)`,
                        color: rec.color,
                      }}
                    >
                      <Icon className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <h3 className="text-sm font-semibold leading-tight truncate">{rec.meta.label}</h3>
                        {rec.streaks.currentStreak > 0 && (
                          <span
                            className="inline-flex items-center gap-0.5 text-[10px] font-bold px-1.5 py-0.5 rounded-full tabular-nums"
                            style={{
                              background: `color-mix(in srgb, ${rec.color} 14%, transparent)`,
                              color: rec.color,
                            }}
                          >
                            <Flame className="w-2.5 h-2.5" />
                            {rec.streaks.currentStreak}d
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] tabular-nums mt-0.5" style={{ color: 'var(--text-muted)' }}>
                        {windowDays}d: <strong style={{ color: 'var(--text-primary)' }}>{rec.curFormatted}</strong> vs{' '}
                        {rec.prevFormatted} · {rec.hitPct}% days met
                      </p>
                    </div>
                  </button>

                  <TrendBadge delta={rec.delta} />
                </div>

                {/* Smooth Individual Habit Trend Curve */}
                <div
                  className="rounded-xl border px-2.5 py-2"
                  style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
                >
                  <div className="flex items-center justify-between text-[9.5px] mb-1" style={{ color: 'var(--text-muted)' }}>
                    <span>{windowDays}-day curve ({rec.meta.rule})</span>
                    <span className="tabular-nums font-semibold" style={{ color: rec.color }}>
                      {rec.curHits}/{windowDays} days hit
                    </span>
                  </div>
                  <svg
                    viewBox="0 0 280 52"
                    className="w-full h-12 overflow-visible"
                    role="img"
                    aria-label={`${rec.meta.label} ${windowDays}-day trend curve`}
                  >
                    <defs>
                      <linearGradient id={`habit-grad-${rec.meta.id}`} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={rec.color} stopOpacity="0.32" />
                        <stop offset="100%" stopColor={rec.color} stopOpacity="0.02" />
                      </linearGradient>
                    </defs>
                    {thresholdY != null && (
                      <line
                        x1="6"
                        y1={thresholdY}
                        x2="274"
                        y2={thresholdY}
                        stroke={rec.color}
                        strokeOpacity="0.35"
                        strokeDasharray="3 3"
                        strokeWidth="1"
                      />
                    )}
                    {areaPath && <path d={areaPath} fill={`url(#habit-grad-${rec.meta.id})`} />}
                    {linePath && (
                      <path
                        d={linePath}
                        fill="none"
                        stroke={rec.color}
                        strokeWidth="2.2"
                        strokeLinecap="round"
                      />
                    )}
                    {curvePts.length > 0 && (
                      <circle
                        cx={curvePts[curvePts.length - 1].x}
                        cy={curvePts[curvePts.length - 1].y}
                        r="3.2"
                        fill={rec.color}
                        stroke="var(--bg-surface)"
                        strokeWidth="1.4"
                      />
                    )}
                  </svg>
                </div>

                {/* 18-Week Crystal-Clear Contribution Box Grid */}
                <div className="flex flex-col items-center sm:items-start pt-0.5">
                  <div
                    className="grid gap-[3px] mb-1 select-none"
                    style={{ gridTemplateColumns: `repeat(${GRID_WEEKS}, 10px)` }}
                  >
                    {weekCols.map((_, colIdx) => {
                      const hdr = monthHeaders.find((h) => h.colIdx === colIdx);
                      return (
                        <span
                          key={`th-${rec.meta.id}-${colIdx}`}
                          className="text-[8px] font-bold tracking-wider leading-none overflow-visible whitespace-nowrap"
                          style={{ color: 'var(--text-muted)', opacity: hdr ? 0.8 : 0 }}
                        >
                          {hdr ? hdr.label : ''}
                        </span>
                      );
                    })}
                  </div>

                  <div
                    data-testid={`tracking-boxes-${rec.meta.id}`}
                    role="img"
                    aria-label={`${rec.meta.label} 18-week box history`}
                    onClick={(e) => {
                      const cell = (e.target as HTMLElement).closest<HTMLElement>('[data-square-date]');
                      const dStr = cell?.dataset.squareDate;
                      if (dStr && dStr <= selectedDate) setSelectedDate(dStr);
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
                        const met = !isFuture && isCoreHabitMet(dayLog, rec.meta.id);
                        const vol = !isFuture ? getHabitVolumeScore(dayLog, rec.meta.id) : 0;
                        const warn =
                          !isFuture &&
                          rec.meta.id === 'phone' &&
                          dayLog.phoneLogged &&
                          dayLog.phoneMin > THRESHOLDS.phoneMaxMin;

                        const bg = warn
                          ? 'var(--danger)'
                          : met
                            ? rec.color
                            : vol > 0
                              ? `color-mix(in srgb, ${rec.color} 36%, var(--bg-surface))`
                              : 'var(--grid-sq-empty)';
                        const border = warn
                          ? '1px solid var(--danger)'
                          : met
                            ? `1px solid ${rec.color}`
                            : vol > 0
                              ? `1px solid color-mix(in srgb, ${rec.color} 55%, transparent)`
                              : '1px solid var(--grid-sq-border)';

                        return (
                          <span
                            key={dateStr}
                            data-square-date={dateStr}
                            data-future={isFuture ? 'true' : undefined}
                            title={`${formatHumanDate(dateStr)} · ${rec.meta.label}: ${
                              isFuture ? 'Upcoming' : warn ? 'Over 1h' : met ? 'Goal met' : vol > 0 ? 'Started' : 'Not done'
                            }`}
                            className="grid-sq block w-[10px] h-[10px] rounded-[2.5px]"
                            style={{
                              background: bg,
                              border,
                              opacity: isFuture ? 0.28 : 1,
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
              </SurfaceCard>
            );
          })}
        </div>
      </div>

      {/* Deep-Dive Streak & Consistency Drawer */}
      {deepDive &&
        (() => {
          const streaks = computeHabitStreaks(logsByDate, deepDive.id, selectedDate, 365);
          const monthHits = monthStats.dates.filter((d) =>
            isCoreHabitMet(getDayLogSafe(logsByDate, d), deepDive.id)
          ).length;
          return (
            <SurfaceCard className="p-5 rounded-[24px] space-y-3 drawer-reveal">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--accent)' }}>
                    Habit Deep-Dive
                  </p>
                  <h2 className="font-editorial text-2xl font-semibold">{deepDive.label}</h2>
                </div>
                <button
                  type="button"
                  aria-label="Close deep dive"
                  onClick={() => setDeepDive(null)}
                  className="tactile-btn p-1.5 rounded-full"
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
    </div>
  );
}
