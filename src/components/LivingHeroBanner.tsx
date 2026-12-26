import { Sparkles, TrendingDown, TrendingUp } from 'lucide-react';
import { formatHumanDate, getTimeOfDayBucket } from '../lib/dates';
import type { DayEvaluation, DeltaResult } from '../lib/scoring';
import type { ThemeId } from '../types/domain';
import { ProgressRing } from './ProgressRing';

interface LivingHeroBannerProps {
  displayName: string;
  selectedDate: string;
  theme: ThemeId;
  todayEval: DayEvaluation;
  dayOverDayDelta: DeltaResult;
  isReadOnly: boolean;
  onOpenCheckIn: () => void;
}

const FLOWER_POSITIONS = [
  { cx: 56, cy: 108, color: '#e67e80' },
  { cx: 118, cy: 114, color: '#f2c14e' },
  { cx: 184, cy: 105, color: '#8ab8e6' },
  { cx: 256, cy: 112, color: '#d48ac9' },
  { cx: 332, cy: 102, color: '#f29e6d' },
  { cx: 412, cy: 110, color: '#e67e80' },
  { cx: 496, cy: 104, color: '#f2c14e' },
  { cx: 576, cy: 112, color: '#8ab8e6' },
  { cx: 654, cy: 106, color: '#d48ac9' },
];

export function LivingHeroBanner({
  displayName,
  selectedDate,
  theme,
  todayEval,
  dayOverDayDelta,
  isReadOnly,
  onOpenCheckIn,
}: LivingHeroBannerProps) {
  const bucket = getTimeOfDayBucket();
  const greeting =
    bucket === 'morning'
      ? 'Good morning'
      : bucket === 'afternoon'
        ? 'Good afternoon'
        : bucket === 'evening'
          ? 'Good evening'
          : 'Good night';

  const skyGradient =
    theme === 'summit'
      ? 'linear-gradient(180deg, #0c172a 0%, #1a2d4c 65%, #233857 100%)'
      : theme === 'plum-gold'
        ? 'linear-gradient(135deg, #2b1a26 0%, #1c1119 60%, #2a1d1f 100%)'
        : theme === 'blush'
          ? 'linear-gradient(135deg, #f9e6e4 0%, #fbf3ef 60%, #f5e2e0 100%)'
          : bucket === 'morning'
            ? 'linear-gradient(180deg, #c6e2f2 0%, #eaf3ec 65%, #d6ebd6 100%)'
            : bucket === 'afternoon'
              ? 'linear-gradient(180deg, #b8dcf2 0%, #e4f2e9 65%, #cfe6ce 100%)'
              : bucket === 'evening'
                ? 'linear-gradient(180deg, #e7c6b3 0%, #f2dfc8 62%, #d5e0ca 100%)'
                : 'linear-gradient(180deg, #27374d 0%, #3d526b 65%, #2d4a3f 100%)';

  const darkBannerText =
    theme === 'summit' || theme === 'plum-gold' || (theme === 'meadow' && bucket === 'night');
  const titleColor = darkBannerText ? '#faf5ec' : '#1f2e25';
  const subColor = darkBannerText ? 'rgba(245, 238, 228, 0.78)' : 'rgba(38, 55, 45, 0.72)';

  return (
    <section
      className="relative overflow-hidden rounded-[22px] border"
      style={{
        background: skyGradient,
        borderColor: 'var(--border-subtle)',
        boxShadow: 'var(--shadow-card)',
      }}
    >
      {/* Compact Living Scene reacting to metCount (0..9) */}
      <svg
        viewBox="0 0 720 140"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-x-0 bottom-0 w-full h-[80px] opacity-90"
        aria-hidden="true"
      >
        {theme === 'meadow' && (
          <>
            <circle
              cx="632"
              cy="30"
              r="16"
              fill={bucket === 'night' ? '#f7f1d5' : '#fbe39a'}
              opacity="0.92"
            />
            <g className="hero-float" opacity="0.86">
              <g transform="translate(520, 22)">
                <ellipse cx="0" cy="0" rx="9" ry="11" fill="#e6896e" />
                <path d="M-3.5 11 L3.5 11 L2 16 L-2 16 Z" fill="#8b6246" />
              </g>
            </g>
            <path
              d="M0 102 Q180 64 370 92 T720 82 L720 140 L0 140 Z"
              fill={bucket === 'night' ? '#254437' : '#8bbf8f'}
            />
            <path
              d="M0 116 Q210 88 430 110 T720 100 L720 140 L0 140 Z"
              fill={bucket === 'night' ? '#1c352a' : '#6aa573'}
            />
            {FLOWER_POSITIONS.map((f, idx) => {
              const bloomed = idx < todayEval.metCount;
              return (
                <g key={f.cx} transform={`translate(${f.cx}, ${f.cy})`}>
                  <line
                    x1="0"
                    y1="16"
                    x2="0"
                    y2={bloomed ? '0' : '10'}
                    stroke={bucket === 'night' ? '#6aa573' : '#2e5d3b'}
                    strokeWidth="2"
                  />
                  {bloomed ? (
                    <g className="flower-bloom">
                      <circle cx="-4" cy="-2" r="3.5" fill={f.color} />
                      <circle cx="4" cy="-2" r="3.5" fill={f.color} />
                      <circle cx="0" cy="-6" r="3.5" fill={f.color} />
                      <circle cx="0" cy="2" r="3.5" fill={f.color} />
                      <circle cx="0" cy="-2" r="2.2" fill="#fff7d6" />
                    </g>
                  ) : (
                    <circle cx="0" cy="9" r="2.4" fill="#467353" opacity="0.65" />
                  )}
                </g>
              );
            })}
          </>
        )}

        {theme === 'summit' && (
          <>
            {[40, 110, 190, 290, 410, 520, 610, 680].map((x, idx) => (
              <circle
                key={x}
                cx={x}
                cy={16 + (idx % 3) * 14}
                r={idx % 2 === 0 ? 1.5 : 1}
                fill="#e8eefc"
                className="hero-twinkle"
                style={{ animationDelay: `${idx * 0.45}s` }}
              />
            ))}
            <path d="M0 120 L110 56 L220 104 L350 42 L480 98 L600 50 L720 108 L720 140 L0 140 Z" fill="#182740" />
            <path d="M0 128 L160 80 L300 116 L460 72 L620 112 L720 88 L720 140 L0 140 Z" fill="#111d30" />
            {FLOWER_POSITIONS.map((f, idx) => {
              const lit = idx < todayEval.metCount;
              return (
                <g key={f.cx} transform={`translate(${f.cx}, ${f.cy + 10})`}>
                  {lit && <circle cx="0" cy="0" r="9" fill="#e69d45" opacity="0.24" className="flower-bloom" />}
                  <circle cx="0" cy="0" r={lit ? 3.5 : 2.2} fill={lit ? '#f6b963' : '#3a4e6b'} />
                </g>
              );
            })}
          </>
        )}

        {theme === 'blush' && (
          <>
            <path d="M0 118 Q240 94 480 112 T720 104 L720 140 L0 140 Z" fill="rgba(142, 59, 86, 0.08)" />
            {FLOWER_POSITIONS.map((f, idx) => {
              const lit = idx < todayEval.metCount;
              return (
                <circle
                  key={f.cx}
                  cx={f.cx}
                  cy={122}
                  r={lit ? 4.5 : 3}
                  className={lit ? 'flower-bloom' : undefined}
                  fill={lit ? '#8e3b56' : 'rgba(142, 59, 86, 0.2)'}
                />
              );
            })}
          </>
        )}

        {theme === 'plum-gold' && (
          <>
            <path d="M0 118 Q360 76 720 118 L720 140 L0 140 Z" fill="rgba(230, 211, 179, 0.08)" />
            {FLOWER_POSITIONS.map((f, idx) => {
              const lit = idx < todayEval.metCount;
              return (
                <g key={f.cx} transform={`translate(${f.cx}, ${f.cy + 10})`}>
                  {lit && <circle cx="0" cy="0" r="8" fill="#e6d3b3" opacity="0.22" className="flower-bloom" />}
                  <circle cx="0" cy="0" r={lit ? 3.2 : 2} fill={lit ? '#e6d3b3' : 'rgba(230,211,179,0.22)'} />
                </g>
              );
            })}
          </>
        )}
      </svg>

      {/* Compact Foreground Hero Row */}
      <div className="relative z-10 px-4 py-3.5 sm:px-5 sm:py-4 flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1 max-w-xl">
          <p className="text-[10px] font-bold uppercase tracking-[0.16em]" style={{ color: subColor }}>
            {formatHumanDate(selectedDate)} · {todayEval.metCount} of {todayEval.totalCore} habits met
          </p>
          <div className="flex flex-wrap items-baseline gap-2.5">
            <h1 className="font-editorial text-xl sm:text-2xl font-semibold" style={{ color: titleColor }}>
              {greeting}, {displayName}
            </h1>
            <span
              className="px-2 py-0.5 rounded-full text-[11px] font-semibold tabular-nums"
              style={{
                background: darkBannerText ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.75)',
                color: titleColor,
              }}
            >
              Vol {todayEval.volumeScore}
            </span>
            <span
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold tabular-nums"
              style={{
                background: darkBannerText ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.75)',
                color:
                  dayOverDayDelta.status === 'up'
                    ? 'var(--success)'
                    : dayOverDayDelta.status === 'down'
                      ? 'var(--danger)'
                      : titleColor,
              }}
            >
              {dayOverDayDelta.status === 'up' && <TrendingUp className="w-3 h-3" />}
              {dayOverDayDelta.status === 'down' && <TrendingDown className="w-3 h-3" />}
              {dayOverDayDelta.pct > 0 ? `+${dayOverDayDelta.pct}%` : `${dayOverDayDelta.pct}%`} vs yesterday
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          {!isReadOnly && (
            <button
              type="button"
              onClick={onOpenCheckIn}
              className="tactile-btn px-3.5 py-2 rounded-full text-xs font-bold shadow-md flex items-center gap-1.5 hover:opacity-95"
              style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
            >
              <Sparkles className="w-3.5 h-3.5" />
              60s Check-In
            </button>
          )}
          <div
            className="rounded-full p-0.5"
            style={{
              background: darkBannerText ? 'rgba(15, 18, 28, 0.45)' : 'rgba(255, 255, 255, 0.82)',
            }}
          >
            <ProgressRing
              pct={todayEval.corePct}
              size={54}
              stroke={5}
              color={todayEval.corePct >= 80 ? 'var(--success)' : 'var(--accent)'}
            />
          </div>
        </div>
      </div>
    </section>
  );
}
