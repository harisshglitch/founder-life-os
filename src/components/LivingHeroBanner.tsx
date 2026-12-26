import { Sparkles } from 'lucide-react';
import { formatHumanDate, getTimeOfDayBucket } from '../lib/dates';
import type { DayEvaluation, DeltaResult } from '../lib/scoring';
import { applyHeroParallax, resetHeroParallax } from '../lib/tilt3d';
import type { ThemeId } from '../types/domain';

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
  { cx: 68, cy: 138, color: '#e97d85' },
  { cx: 175, cy: 146, color: '#f4c85b' },
  { cx: 290, cy: 135, color: '#7db4e8' },
  { cx: 405, cy: 144, color: '#d58ccf' },
  { cx: 520, cy: 133, color: '#f39e6d' },
  { cx: 635, cy: 142, color: '#e97d85' },
  { cx: 750, cy: 136, color: '#f4c85b' },
  { cx: 865, cy: 145, color: '#7db4e8' },
  { cx: 968, cy: 137, color: '#d58ccf' },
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
      ? 'linear-gradient(180deg, #0d172c 0%, #192b4a 62%, #243b5c 100%)'
      : theme === 'plum-gold'
        ? 'linear-gradient(135deg, #2d1b28 0%, #1c111a 60%, #2c1e21 100%)'
        : theme === 'blush'
          ? 'linear-gradient(180deg, #f8e5e6 0%, #fcf0ee 58%, #f2e1df 100%)'
          : bucket === 'morning'
            ? 'linear-gradient(180deg, #a7d5f0 0%, #d4ebf7 54%, #e5f3ea 100%)'
            : bucket === 'afternoon'
              ? 'linear-gradient(180deg, #98cde9 0%, #cde7f5 52%, #e0f1e5 100%)'
              : bucket === 'evening'
                ? 'linear-gradient(180deg, #deb9a8 0%, #f1d9c4 54%, #dde6cf 100%)'
                : 'linear-gradient(180deg, #1d2b44 0%, #2d4261 58%, #253d38 100%)';

  const darkBannerText =
    theme === 'summit' || theme === 'plum-gold' || (theme === 'meadow' && bucket === 'night');
  const titleColor = darkBannerText ? '#f8f4ec' : '#1b2c25';
  const subColor = darkBannerText ? 'rgba(242, 238, 230, 0.8)' : 'rgba(30, 50, 42, 0.72)';

  const deltaLabel =
    dayOverDayDelta.pct > 0
      ? `+${dayOverDayDelta.pct}% vs yesterday`
      : dayOverDayDelta.pct < 0
        ? `${dayOverDayDelta.pct}% vs yesterday`
        : '';

  return (
    <section
      onPointerMove={applyHeroParallax}
      onPointerLeave={resetHeroParallax}
      className="hero-3d-stage relative overflow-hidden rounded-[26px] border min-h-[158px] sm:min-h-[172px] flex flex-col justify-between"
      style={{
        background: skyGradient,
        borderColor: 'var(--border-subtle)',
        boxShadow: 'var(--shadow-card)',
      }}
    >
      {/* Painted Panoramic Landscape SVG (SoftHour / Amber Inspired) */}
      <svg
        viewBox="0 0 1040 175"
        preserveAspectRatio="xMidYMax slice"
        className="pointer-events-none absolute inset-0 w-full h-full"
        aria-hidden="true"
      >
        {theme === 'meadow' && (
          <>
            {/* FAR 3D PARALLAX PLANE: Soft Fluffy Clouds + Warm Sun/Moon */}
            <g className="hero-layer-far">
              <g className="cloud-drift" opacity={bucket === 'night' ? '0.18' : '0.72'}>
                <ellipse cx="420" cy="40" rx="38" ry="12" fill="#ffffff" />
                <ellipse cx="446" cy="36" rx="24" ry="11" fill="#ffffff" />
                <ellipse cx="398" cy="42" rx="20" ry="9" fill="#ffffff" />
                <ellipse cx="770" cy="48" rx="30" ry="10" fill="#ffffff" />
                <ellipse cx="792" cy="45" rx="20" ry="9" fill="#ffffff" />
              </g>

              <circle
                cx="858"
                cy="44"
                r="30"
                fill={bucket === 'night' ? '#fff7dc' : '#fff0b3'}
                opacity="0.28"
              />
              <circle
                cx="858"
                cy="44"
                r="18"
                fill={bucket === 'night' ? '#faf3d6' : '#ffe38c'}
                opacity="0.95"
              />
            </g>

            {/* MID 3D PARALLAX PLANE: Striped Hot Air Balloon + Distant Hill + Cottage */}
            <g className="hero-layer-mid">
              <g className="hero-float">
                <g transform="translate(682, 52)">
                  <ellipse cx="0" cy="0" rx="13" ry="16" fill="#ea896e" />
                  <ellipse cx="0" cy="0" rx="6.5" ry="16" fill="#f7e3c8" opacity="0.88" />
                  <line x1="-5" y1="15" x2="-3" y2="22" stroke="#7d5840" strokeWidth="1.2" />
                  <line x1="5" y1="15" x2="3" y2="22" stroke="#7d5840" strokeWidth="1.2" />
                  <rect x="-4" y="21" width="8" height="6" rx="1.5" fill="#8b6246" />
                </g>
              </g>

              <path
                d="M-30 122 Q240 82 515 112 T1070 100 L1070 175 L-30 175 Z"
                fill={bucket === 'night' ? '#244035' : '#96c79a'}
              />

              <g transform="translate(518, 88)" opacity={bucket === 'night' ? '0.85' : '0.96'}>
                <rect x="0" y="10" width="24" height="16" rx="1.5" fill="#faf4e8" />
                <path d="M-3 11 L12 0 L27 11 Z" fill="#c96556" />
                <rect x="17" y="2" width="4" height="7" fill="#b35447" />
                <rect x="5" y="15" width="5" height="5" rx="0.8" fill={bucket === 'night' ? '#ffd978' : '#7ea8c4'} />
                <rect x="13" y="16" width="5" height="10" rx="0.8" fill="#8c6248" />
                <rect x="33" y="16" width="3" height="11" fill="#7c5b43" />
                <circle cx="34.5" cy="11" r="8" fill={bucket === 'night' ? '#2c5944' : '#5e9c68'} />
              </g>
            </g>

            {/* NEAR 3D PARALLAX PLANE: Foreground Hills + 9 Blooming Wildflowers */}
            <g className="hero-layer-near">
              <path
                d="M-30 138 Q300 108 635 134 T1070 124 L1070 175 L-30 175 Z"
                fill={bucket === 'night' ? '#1c352b' : '#73b07c'}
              />
              <path
                d="M-30 156 Q340 140 700 155 T1070 148 L1070 175 L-30 175 Z"
                fill={bucket === 'night' ? '#162b23' : '#5e9c68'}
              />

              {FLOWER_POSITIONS.map((f, idx) => {
                const bloomed = idx < todayEval.metCount;
                return (
                  <g key={f.cx} transform={`translate(${f.cx}, ${f.cy})`}>
                    <path
                      d={bloomed ? 'M0 24 Q2 12 0 0' : 'M0 24 Q1 17 0 12'}
                      stroke={bucket === 'night' ? '#6cb07e' : '#2d5c3b'}
                      strokeWidth="2"
                      fill="none"
                    />
                    {bloomed ? (
                      <g className="flower-bloom">
                        <circle cx="-4.2" cy="-2" r="3.8" fill={f.color} />
                        <circle cx="4.2" cy="-2" r="3.8" fill={f.color} />
                        <circle cx="0" cy="-6.2" r="3.8" fill={f.color} />
                        <circle cx="0" cy="2.2" r="3.8" fill={f.color} />
                        <circle cx="0" cy="-2" r="2.3" fill="#fff8d6" />
                      </g>
                    ) : (
                      <circle cx="0" cy="11" r="2.6" fill="#3f6e4d" opacity="0.65" />
                    )}
                  </g>
                );
              })}
            </g>
          </>
        )}

        {theme === 'summit' && (
          <>
            <g className="hero-layer-far">
              {[64, 175, 290, 420, 560, 690, 810, 940, 485, 640].map((x, idx) => (
                <circle
                  key={x}
                  cx={x}
                  cy={20 + (idx % 4) * 14}
                  r={idx % 2 === 0 ? 1.6 : 1}
                  fill="#eef3ff"
                  className="hero-twinkle"
                  style={{ animationDelay: `${idx * 0.4}s` }}
                />
              ))}
              <circle cx="858" cy="44" r="15" fill="#f7eed1" opacity="0.92" />
              <circle cx="864" cy="40" r="13" fill="#14233d" />
            </g>
            <g className="hero-layer-mid">
              <path d="M-30 144 L165 74 L330 126 L520 56 L705 118 L865 66 L1070 130 L1070 175 L-30 175 Z" fill="#182740" />
            </g>
            <g className="hero-layer-near">
              <path d="M-30 154 L235 102 L445 140 L665 90 L880 136 L1070 108 L1070 175 L-30 175 Z" fill="#111d30" />
              {FLOWER_POSITIONS.map((f, idx) => {
                const lit = idx < todayEval.metCount;
                return (
                  <g key={f.cx} transform={`translate(${f.cx}, ${f.cy + 12})`}>
                    {lit && <circle cx="0" cy="0" r="11" fill="#eba64e" opacity="0.24" className="flower-bloom" />}
                    <circle cx="0" cy="0" r={lit ? 4 : 2.2} fill={lit ? '#f7c16c' : '#3a4e6b'} />
                  </g>
                );
              })}
            </g>
          </>
        )}

        {theme === 'blush' && (
          <>
            <g className="hero-layer-far">
              <circle cx="858" cy="44" r="24" fill="#f5c9c6" opacity="0.45" />
            </g>
            <g className="hero-layer-mid">
              <path d="M-30 138 Q300 112 630 134 T1070 124 L1070 175 L-30 175 Z" fill="rgba(186, 108, 126, 0.12)" />
            </g>
            <g className="hero-layer-near">
              <path d="M-30 154 Q340 138 700 154 T1070 146 L1070 175 L-30 175 Z" fill="rgba(145, 63, 89, 0.14)" />
              {FLOWER_POSITIONS.map((f, idx) => {
                const lit = idx < todayEval.metCount;
                return (
                  <g key={f.cx} transform={`translate(${f.cx}, ${f.cy + 12})`}>
                    <circle
                      cx="0"
                      cy="0"
                      r={lit ? 5.5 : 3.2}
                      className={lit ? 'flower-bloom' : undefined}
                      fill={lit ? '#913f59' : 'rgba(145, 63, 89, 0.22)'}
                    />
                    {lit && <circle cx="0" cy="0" r="2" fill="#fff4f2" />}
                  </g>
                );
              })}
            </g>
          </>
        )}

        {theme === 'plum-gold' && (
          <>
            <g className="hero-layer-far">
              {[95, 255, 445, 640, 810, 945].map((x, idx) => (
                <circle
                  key={x}
                  cx={x}
                  cy={24 + (idx % 3) * 14}
                  r={1.3}
                  fill="#f2dfc0"
                  className="hero-twinkle"
                  style={{ animationDelay: `${idx * 0.55}s` }}
                />
              ))}
            </g>
            <g className="hero-layer-near">
              <path d="M-30 142 Q520 94 1070 142 L1070 175 L-30 175 Z" fill="rgba(230, 211, 179, 0.09)" />
              {FLOWER_POSITIONS.map((f, idx) => {
                const lit = idx < todayEval.metCount;
                return (
                  <g key={f.cx} transform={`translate(${f.cx}, ${f.cy + 12})`}>
                    {lit && <circle cx="0" cy="0" r="9" fill="#e6d3b3" opacity="0.22" className="flower-bloom" />}
                    <circle cx="0" cy="0" r={lit ? 3.8 : 2} fill={lit ? '#e6d3b3' : 'rgba(230,211,179,0.22)'} />
                  </g>
                );
              })}
            </g>
          </>
        )}
      </svg>

      {/* Serene Foreground Copy — Zero Visual Clutter */}
      <div className="relative z-10 px-6 pt-5 pb-12 sm:px-7 sm:pt-6 flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <h1
            className="font-editorial text-2xl sm:text-[34px] leading-tight font-medium tracking-tight"
            style={{ color: titleColor }}
          >
            {greeting}, {displayName}
          </h1>
          <p className="text-xs sm:text-[13px] font-medium" style={{ color: subColor }}>
            {formatHumanDate(selectedDate)} · {todayEval.metCount} of {todayEval.totalCore} habits done
            {todayEval.volumeScore > 0 ? ` · Volume ${todayEval.volumeScore}` : ''}
            {deltaLabel ? ` · ${deltaLabel}` : ''}
          </p>
        </div>

        {!isReadOnly && (
          <button
            type="button"
            onClick={onOpenCheckIn}
            className="tactile-btn px-4 py-2 rounded-full text-xs font-semibold shadow-sm flex items-center gap-1.5 backdrop-blur-md"
            style={{
              background: darkBannerText ? 'rgba(255, 255, 255, 0.14)' : 'rgba(255, 255, 255, 0.82)',
              color: titleColor,
              border: `1px solid ${darkBannerText ? 'rgba(255,255,255,0.2)' : 'rgba(30,50,42,0.1)'}`,
            }}
          >
            <Sparkles className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
            60s Check-In
          </button>
        )}
      </div>
    </section>
  );
}
