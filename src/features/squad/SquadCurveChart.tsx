import { useMemo, useState } from 'react';
import { Minus, TrendingDown, TrendingUp } from 'lucide-react';
import { SurfaceCard } from '../../components/SurfaceCard';
import { CORE_HABITS_META } from '../../lib/constants';
import { formatShortDay } from '../../lib/dates';
import type { FounderCurveSeries, SquadComparisonRange } from '../../lib/scoring';

interface SquadCurveChartProps {
  dates: string[];
  days: SquadComparisonRange;
  onChangeDays: (days: SquadComparisonRange) => void;
  series: FounderCurveSeries[];
}

type CurveMetric = 'corePct' | 'volumeScore';

function buildSmoothCurvePath(pts: Array<{ x: number; y: number }>, minY: number, maxY: number): string {
  if (pts.length === 0) return '';
  if (pts.length === 1) return `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  const clampY = (y: number) => Math.max(minY, Math.min(maxY, y));
  let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];
    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = clampY(p1.y + (p2.y - p0.y) / 6);
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = clampY(p2.y - (p3.y - p1.y) / 6);
    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

export function SquadCurveChart({ dates, days, onChangeDays, series }: SquadCurveChartProps) {
  const [metric, setMetric] = useState<CurveMetric>('corePct');
  const [focusIdx, setFocusIdx] = useState<number | null>(null);

  const activeIdx = focusIdx !== null && focusIdx < dates.length ? focusIdx : dates.length - 1;

  const W = 720;
  const H = 228;
  const padL = 42;
  const padR = 18;
  const padT = 18;
  const padB = 34;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const yMax = useMemo(() => {
    if (metric === 'corePct') return 100;
    let peak = 10;
    for (const s of series) {
      for (const p of s.points) {
        if (p.volumeScore > peak) peak = p.volumeScore;
      }
    }
    return Math.ceil(peak / 2) * 2;
  }, [metric, series]);

  const xFor = (i: number) =>
    dates.length <= 1 ? padL + plotW / 2 : padL + (i / (dates.length - 1)) * plotW;
  const yFor = (val: number) => padT + plotH - (Math.max(0, Math.min(yMax, val)) / yMax) * plotH;

  const yTicks = metric === 'corePct' ? [0, 50, 100] : [0, Math.round(yMax / 2), yMax];

  const xTickIndices = useMemo(() => {
    if (dates.length <= 7) return dates.map((_, i) => i);
    const step = Math.max(1, Math.ceil((dates.length - 1) / 6));
    const list: number[] = [];
    for (let i = 0; i < dates.length; i += step) list.push(i);
    if (list[list.length - 1] !== dates.length - 1) list.push(dates.length - 1);
    return list;
  }, [dates]);

  const hasAnyActivity = series.some((s) => s.points.some((p) => p.volumeScore > 0));
  const activeDate = dates[activeIdx] ?? '';
  const activeLabel = activeDate ? formatShortDay(activeDate) : null;

  return (
    <SurfaceCard className="p-5 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.18em]" style={{ color: 'var(--accent)' }}>
            Improving vs. Declining · Live Comparison
          </p>
          <h2 className="font-editorial text-2xl font-semibold">3-Founder Performance Curve</h2>
          <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
            Compare all 3 curves side by side against the previous {days}-day window.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Metric toggle */}
          <div
            className="inline-flex rounded-xl p-0.5 border text-[11px] font-semibold"
            style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
          >
            <button
              type="button"
              onClick={() => setMetric('corePct')}
              className="px-2.5 py-1 rounded-lg transition"
              style={
                metric === 'corePct'
                  ? { background: 'var(--accent)', color: 'var(--accent-ink)' }
                  : { color: 'var(--text-muted)' }
              }
            >
              Core %
            </button>
            <button
              type="button"
              onClick={() => setMetric('volumeScore')}
              className="px-2.5 py-1 rounded-lg transition"
              style={
                metric === 'volumeScore'
                  ? { background: 'var(--accent)', color: 'var(--accent-ink)' }
                  : { color: 'var(--text-muted)' }
              }
            >
              Volume
            </button>
          </div>

          {/* Range toggle */}
          <div
            className="inline-flex rounded-xl p-0.5 border text-[11px] font-semibold"
            style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
          >
            {([7, 14, 30, 90] as SquadComparisonRange[]).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => {
                  onChangeDays(d);
                  setFocusIdx(null);
                }}
                className="px-2.5 py-1 rounded-lg transition"
                style={
                  days === d
                    ? { background: 'var(--accent)', color: 'var(--accent-ink)' }
                    : { color: 'var(--text-muted)' }
                }
              >
                {d}D
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Legend + Trend Pills */}
      <div className="flex flex-wrap items-center gap-2.5">
        {series.map((s) => {
          const badgeColor =
            s.trendLabel === 'Improving'
              ? 'var(--success)'
              : s.trendLabel === 'Declining'
                ? 'var(--danger)'
                : 'var(--text-muted)';
          const deltaText =
            s.trendDelta.pct > 0 ? `+${s.trendDelta.pct}%` : `${s.trendDelta.pct}%`;
          return (
            <div
              key={s.userId}
              className="flex items-center gap-2 px-3 py-1.5 rounded-full border text-xs"
              style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
            >
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ background: s.color }}
                aria-hidden="true"
              />
              <span className="font-bold">{s.displayName}</span>
              <span className="tabular-nums text-[11px]" style={{ color: 'var(--text-muted)' }}>
                {s.currentAvgCorePct}% avg
              </span>
              <span
                className="inline-flex items-center gap-1 text-[11px] font-bold tabular-nums"
                style={{ color: badgeColor }}
              >
                {s.trendLabel === 'Improving' ? (
                  <TrendingUp className="w-3 h-3" />
                ) : s.trendLabel === 'Declining' ? (
                  <TrendingDown className="w-3 h-3" />
                ) : (
                  <Minus className="w-3 h-3" />
                )}
                {s.trendLabel} ({deltaText})
              </span>
            </div>
          );
        })}
      </div>

      {/* Multi-Line SVG Curve */}
      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="w-full min-w-[420px] h-auto select-none"
          role="img"
          aria-label={`3-Founder ${metric === 'corePct' ? 'Core Habit Percentage' : 'Volume Score'} comparison curve over ${days} days`}
        >
          {/* Horizontal grid lines */}
          {yTicks.map((tick) => {
            const y = yFor(tick);
            return (
              <g key={tick}>
                <line
                  x1={padL}
                  y1={y}
                  x2={W - padR}
                  y2={y}
                  stroke="var(--border-subtle)"
                  strokeDasharray="4 4"
                />
                <text
                  x={padL - 8}
                  y={y + 3}
                  textAnchor="end"
                  fontSize="10"
                  fill="var(--text-muted)"
                >
                  {metric === 'corePct' ? `${tick}%` : tick}
                </text>
              </g>
            );
          })}

          {/* Active date vertical scrubber */}
          {dates.length > 0 && (
            <line
              x1={xFor(activeIdx)}
              y1={padT}
              x2={xFor(activeIdx)}
              y2={padT + plotH}
              stroke="var(--border-strong)"
              strokeDasharray="3 3"
            />
          )}

          {/* Founder curves */}
          {series.map((s) => {
            const coords = s.points.map((p, i) => ({
              x: xFor(i),
              y: yFor(metric === 'corePct' ? p.corePct : p.volumeScore),
            }));
            const d = buildSmoothCurvePath(coords, padT, padT + plotH);
            const activePt = coords[activeIdx];
            return (
              <g key={s.userId}>
                <path
                  d={d}
                  fill="none"
                  stroke={s.color}
                  strokeWidth="2.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                {days <= 14 &&
                  coords.map((pt, i) => (
                    <circle
                      key={dates[i]}
                      cx={pt.x}
                      cy={pt.y}
                      r={i === activeIdx ? 4.8 : 3}
                      fill={s.color}
                      stroke="var(--bg-surface)"
                      strokeWidth="1.5"
                    />
                  ))}
                {days > 14 && activePt && (
                  <circle
                    cx={activePt.x}
                    cy={activePt.y}
                    r={5}
                    fill={s.color}
                    stroke="var(--bg-surface)"
                    strokeWidth="2"
                  />
                )}
              </g>
            );
          })}

          {/* X-axis date labels */}
          {xTickIndices.map((idx) => {
            const info = formatShortDay(dates[idx]);
            return (
              <text
                key={dates[idx]}
                x={xFor(idx)}
                y={H - 10}
                textAnchor="middle"
                fontSize="10"
                fill={idx === activeIdx ? 'var(--text-primary)' : 'var(--text-muted)'}
                fontWeight={idx === activeIdx ? '700' : '400'}
              >
                {info.monthShort} {info.dayNum}
              </text>
            );
          })}

          {/* Interactive hover/click hit columns */}
          {dates.map((dt, idx) => {
            const colW = dates.length > 1 ? plotW / (dates.length - 1) : plotW;
            const x = Math.max(padL, xFor(idx) - colW / 2);
            return (
              <rect
                key={dt}
                x={x}
                y={padT}
                width={colW}
                height={plotH}
                fill="transparent"
                className="cursor-pointer"
                onMouseEnter={() => setFocusIdx(idx)}
                onClick={() => setFocusIdx(idx)}
              />
            );
          })}
        </svg>
      </div>

      {/* Synchronized Date Readout Strip */}
      <div
        className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl border text-xs"
        style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
      >
        <span className="font-semibold" style={{ color: 'var(--text-muted)' }}>
          {activeLabel ? `${activeLabel.weekday}, ${activeLabel.monthShort} ${activeLabel.dayNum}` : 'Selected Day'}
        </span>
        <div className="flex flex-wrap items-center gap-4">
          {series.map((s) => {
            const pt = s.points[activeIdx];
            return (
              <span key={s.userId} className="inline-flex items-center gap-1.5 tabular-nums">
                <span className="w-2 h-2 rounded-full" style={{ background: s.color }} />
                <strong>{s.displayName}:</strong>{' '}
                {pt ? `${pt.corePct}% (${pt.metCount}/${CORE_HABITS_META.length} · ${pt.volumeScore} pts)` : '0%'}
              </span>
            );
          })}
        </div>
      </div>

      {!hasAnyActivity && (
        <p className="text-[11px] text-center" style={{ color: 'var(--text-muted)' }}>
          Log habits on Today to watch all 3 founder curves diverge and track who is improving each week.
        </p>
      )}
    </SurfaceCard>
  );
}
