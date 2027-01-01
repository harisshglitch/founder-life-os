import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Check, Minus, Plus, SlidersHorizontal } from 'lucide-react';
import { SurfaceCard } from '../../components/SurfaceCard';
import { THRESHOLDS } from '../../lib/constants';

interface WaterGlassCardProps {
  waterL: number;
  disabled: boolean;
  onChange: (nextL: number) => void;
  /** 'vertical' matches SoftHour's tall right-hand Drink water companion card; 'horizontal' is compact side-by-side. */
  layout?: 'vertical' | 'horizontal';
  selected?: boolean;
  onSelectHabit?: () => void;
  onToggleAdjust?: () => void;
  adjustOpen?: boolean;
  neverMissTwice?: boolean;
  /** When Drink water also appears as card #1 inside Today's Habits grid, omit duplicate data-habit-id here. */
  omitHabitId?: boolean;
  weekStripSlot?: ReactNode;
}

export function WaterGlassCard({
  waterL,
  disabled,
  onChange,
  layout = 'vertical',
  selected = false,
  onSelectHabit,
  onToggleAdjust,
  adjustOpen = false,
  neverMissTwice = false,
  omitHabitId = false,
  weekStripSlot,
}: WaterGlassCardProps) {
  const safeL = Math.max(0, Number(waterL) || 0);
  const met = safeL >= THRESHOLDS.waterL;
  const fillPct = Math.min(100, (safeL / 3.5) * 100);
  const unitLabel = safeL === 1 ? 'Liter' : 'Liters';
  // Inside our 194-tall SVG: cup top rim y=56, cup bottom y=176
  const fillY = 172 - (fillPct / 100) * 108;

  const [pourPulse, setPourPulse] = useState(0);
  const [isPouring, setIsPouring] = useState(false);
  const prevWaterRef = useRef(safeL);
  const pourTimerRef = useRef<number | null>(null);

  const triggerPourAnim = () => {
    setPourPulse((p) => p + 1);
    setIsPouring(true);
    if (pourTimerRef.current) window.clearTimeout(pourTimerRef.current);
    pourTimerRef.current = window.setTimeout(() => setIsPouring(false), 1100);
  };

  useEffect(() => {
    if (safeL > prevWaterRef.current) {
      triggerPourAnim();
    }
    prevWaterRef.current = safeL;
  }, [safeL]);

  useEffect(() => {
    return () => {
      if (pourTimerRef.current) window.clearTimeout(pourTimerRef.current);
    };
  }, []);

  const handlePour = () => {
    triggerPourAnim();
    onChange(Math.min(99.5, Number((safeL + 0.5).toFixed(1))));
  };

  const handleSubtract = () => {
    onChange(Math.max(0, Number((safeL - 0.5).toFixed(1))));
  };

  const cupAndPitcherSvg = (
    <svg
      viewBox="0 0 184 196"
      className={
        layout === 'horizontal'
          ? 'w-[122px] h-[132px] sm:w-[136px] sm:h-[146px] select-none overflow-visible shrink-0'
          : 'w-[172px] h-[186px] select-none overflow-visible'
      }
      aria-hidden="true"
    >
      <defs>
        <clipPath id={`water-cup-clip-${layout}`}>
          <path d="M28 58 L112 58 L102 170 Q101 176 95 176 L45 176 Q39 176 38 170 Z" />
        </clipPath>
        <linearGradient id={`water-fill-grad-${layout}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={met ? '#82dfb3' : '#9ad5f7'} stopOpacity="0.94" />
          <stop offset="55%" stopColor={met ? '#49ba85' : '#4fa4df'} stopOpacity="0.95" />
          <stop offset="100%" stopColor={met ? '#2b865b' : '#357eb6'} stopOpacity="0.98" />
        </linearGradient>
        <linearGradient id={`cup-glass-grad-${layout}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.5" />
          <stop offset="24%" stopColor="var(--bg-elevated)" stopOpacity="0.26" />
          <stop offset="84%" stopColor="var(--bg-elevated)" stopOpacity="0.48" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0.32" />
        </linearGradient>
      </defs>

      {/* Resting Mini Pitcher hovering above rim — tilts & pours on +0.5L */}
      <g key={`pitcher-stage-${pourPulse}`}>
        <g
          className={isPouring ? 'pitcher-pour-anim' : 'pitcher-rest-float'}
          style={{ transformBox: 'fill-box', transformOrigin: '72% 45%' }}
        >
          <path
            d="M144 16 C156 16 156 38 142 40"
            fill="none"
            stroke="var(--border-strong)"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <path
            d="M104 12 L112 8 L144 8 L139 46 Q138 50 133 50 L116 50 Q111 50 110 46 Z"
            fill={`url(#cup-glass-grad-${layout})`}
            stroke="var(--border-strong)"
            strokeWidth="1.5"
          />
          <path
            d="M111 26 L141 26 L138 45 Q137 48 133 48 L116 48 Q112 48 111 45 Z"
            fill={met ? '#6cdba7' : '#65b7ea'}
            opacity="0.78"
          />
          <ellipse
            cx="128"
            cy="8"
            rx="16"
            ry="2.8"
            fill="rgba(255,255,255,0.28)"
            stroke="var(--border-strong)"
            strokeWidth="1.1"
          />
        </g>

        {isPouring && (
          <>
            <path
              d={`M101 26 Q72 38 70 ${Math.max(66, fillY + 4)}`}
              fill="none"
              stroke={met ? '#7ce0b2' : '#6dc0f0'}
              strokeWidth="6.5"
              strokeLinecap="round"
              className="curved-stream-anim"
            />
            <path
              d={`M101 26 Q73 39 71 ${Math.max(66, fillY + 4)}`}
              fill="none"
              stroke="#ffffff"
              strokeWidth="1.9"
              strokeLinecap="round"
              opacity="0.78"
              className="curved-stream-anim"
            />
          </>
        )}
      </g>

      {/* SoftHour Fresh Lemon Slice Garnish perched on right rim when goal met */}
      {met && (
        <g transform="translate(111 56) rotate(26)" className="flower-bloom">
          <circle cx="0" cy="0" r="15" fill="#f6d55c" stroke="#e4b830" strokeWidth="1.8" />
          <circle cx="0" cy="0" r="12" fill="#fff7cc" />
          {[0, 60, 120, 180, 240, 300].map((deg) => (
            <path
              key={deg}
              d="M0 0 L-3.4 -9.5 A10 10 0 0 1 3.4 -9.5 Z"
              transform={`rotate(${deg})`}
              fill="#f8dc69"
              opacity="0.92"
            />
          ))}
          <circle cx="0" cy="0" r="2.2" fill="#fffbe6" />
        </g>
      )}

      {/* Grounded Shadow */}
      <ellipse cx="70" cy="184" rx="36" ry="4.5" fill="rgba(28, 46, 58, 0.16)" />

      {/* Cup Glass Body (clean SoftHour tapered tumbler) */}
      <path
        d="M26 56 L114 56 L104 171 Q103 178 96 178 L44 178 Q37 178 36 171 Z"
        fill={`url(#cup-glass-grad-${layout})`}
        stroke="var(--border-strong)"
        strokeWidth="1.7"
      />

      {/* Animated Liquid + Bobbing Translucent Ice Cubes Inside Glass */}
      <g clipPath={`url(#water-cup-clip-${layout})`}>
        {isPouring && (
          <ellipse
            key={`splash-${pourPulse}`}
            cx="70"
            cy={Math.max(64, fillY + 2)}
            rx="15"
            ry="4.2"
            fill="none"
            stroke="#ffffff"
            strokeWidth="2"
            className="water-splash-ring"
            style={{ transformOrigin: `70px ${Math.max(64, fillY + 2)}px` }}
          />
        )}

        <g
          style={{
            transform: `translateY(${fillY}px)`,
            transition: 'transform 0.65s var(--ease-spring)',
          }}
        >
          {fillPct > 0 && (
            <>
              <svg x="6" y="-8" width="264" height="16" className="water-wave-track">
                <path
                  d="M0 8 Q33 2 66 8 T132 8 T198 8 T264 8 L264 16 L0 16 Z"
                  fill={met ? '#98e6c1' : '#b2e0fa'}
                  opacity="0.86"
                />
              </svg>
              <rect x="6" y="0" width="132" height="150" fill={`url(#water-fill-grad-${layout})`} />
              <ellipse cx="70" cy="1" rx="41" ry="4.5" fill="#ffffff" opacity="0.34" />

              {/* SoftHour Translucent Bobbing Ice Cubes */}
              <g className="ice-bob" style={{ animationDelay: '0s' }}>
                <rect
                  x="44"
                  y="3"
                  width="17"
                  height="15"
                  rx="3.5"
                  fill="rgba(255,255,255,0.44)"
                  stroke="rgba(255,255,255,0.72)"
                  strokeWidth="1"
                />
                <path d="M47 7 L56 7" stroke="#ffffff" strokeWidth="1.2" strokeLinecap="round" opacity="0.7" />
              </g>
              {safeL >= 1.0 && (
                <g className="ice-bob" style={{ animationDelay: '1.1s' }}>
                  <rect
                    x="74"
                    y="6"
                    width="16"
                    height="14"
                    rx="3.5"
                    fill="rgba(255,255,255,0.4)"
                    stroke="rgba(255,255,255,0.68)"
                    strokeWidth="1"
                  />
                  <path d="M77 10 L85 10" stroke="#ffffff" strokeWidth="1.1" strokeLinecap="round" opacity="0.65" />
                </g>
              )}
              {safeL >= 2.0 && (
                <g className="ice-bob" style={{ animationDelay: '2.1s' }}>
                  <rect
                    x="59"
                    y="15"
                    width="14"
                    height="13"
                    rx="3"
                    fill="rgba(255,255,255,0.34)"
                    stroke="rgba(255,255,255,0.58)"
                    strokeWidth="0.9"
                  />
                </g>
              )}

              <circle cx="54" cy="38" r="2.1" fill="#ffffff" className="water-bubble" />
              <circle
                cx="82"
                cy="52"
                r="1.8"
                fill="#ffffff"
                className="water-bubble"
                style={{ animationDelay: '0.9s' }}
              />
              <circle
                cx="66"
                cy="62"
                r="1.5"
                fill="#ffffff"
                className="water-bubble"
                style={{ animationDelay: '1.7s' }}
              />
            </>
          )}
        </g>
      </g>

      {/* Measurement Ticks (1L, 2L, 3L) */}
      {[
        { label: '3L', y: 80, x2: 108 },
        { label: '2L', y: 111, x2: 106 },
        { label: '1L', y: 142, x2: 104 },
      ].map((tick) => (
        <g key={tick.label}>
          <line
            x1={tick.x2 - 11}
            y1={tick.y}
            x2={tick.x2 - 1}
            y2={tick.y}
            stroke="var(--text-muted)"
            strokeWidth={tick.label === '3L' ? '1.3' : '0.9'}
            strokeDasharray={tick.label === '3L' ? '2 2' : undefined}
            opacity="0.6"
          />
          <text x="116" y={tick.y + 3} fontSize="8.5" fontWeight="600" fill="var(--text-muted)" opacity="0.85">
            {tick.label}
          </text>
        </g>
      ))}

      {/* Cup Rim & Gloss Reflections */}
      <ellipse
        cx="70"
        cy="56"
        rx="44"
        ry="4.5"
        fill="rgba(255,255,255,0.2)"
        stroke="var(--border-strong)"
        strokeWidth="1.4"
      />
      <path d="M36 68 L44 164" stroke="#ffffff" strokeWidth="3.6" strokeLinecap="round" opacity="0.52" />
      <path d="M101 72 L95 156" stroke="#ffffff" strokeWidth="1.6" strokeLinecap="round" opacity="0.24" />
    </svg>
  );

  if (layout === 'horizontal') {
    return (
      <div
        data-habit-id={omitHabitId ? undefined : 'water'}
        data-met={String(met)}
        onClick={() => onSelectHabit?.()}
        className="relative rounded-[24px] border p-4 sm:p-5 transition-all duration-200 cursor-pointer"
        style={{
          background: met
            ? 'color-mix(in srgb, #3698dc 6%, var(--bg-surface))'
            : 'var(--bg-surface)',
          borderColor: selected
            ? '#3698dc'
            : met
              ? 'color-mix(in srgb, #3698dc 38%, var(--border-subtle))'
              : 'var(--border-subtle)',
          boxShadow: 'var(--shadow-card)',
        }}
      >
        {isPouring && (
          <span
            key={pourPulse}
            aria-hidden="true"
            className="float-reward-chip"
            style={{
              background: met ? 'var(--success)' : 'var(--water-btn)',
              color: '#ffffff',
            }}
          >
            +0.5L
          </span>
        )}

        <div className="flex flex-col sm:flex-row sm:items-center gap-4">
          <div className="flex justify-center sm:justify-start">{cupAndPitcherSvg}</div>

          <div className="flex-1 min-w-0 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-1.5 flex-wrap">
                  <h2 className="font-editorial text-xl font-semibold leading-tight">Drink water</h2>
                  {neverMissTwice && !met && (
                    <span
                      title="Missed yesterday — don't miss twice"
                      className="px-1.5 py-0.5 rounded-full text-[10px] font-bold"
                      style={{
                        background: 'color-mix(in srgb, var(--warning) 16%, transparent)',
                        color: 'var(--warning)',
                      }}
                    >
                      2nd day
                    </span>
                  )}
                </div>
                <p className="text-xs mt-0.5 tabular-nums" style={{ color: 'var(--text-muted)' }}>
                  {safeL} {unitLabel} / 3.0 L · Min 3.0 L
                </p>
              </div>
              <span
                className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold inline-flex items-center gap-1 shrink-0 ${
                  met ? 'met-pop' : ''
                }`}
                style={{
                  background: met ? 'var(--success-soft)' : 'var(--tile-water-bg)',
                  color: met ? 'var(--success)' : 'var(--tile-water-ink)',
                }}
              >
                {met && <Check className="w-3 h-3" />}
                {met ? 'Goal met' : `${Math.round((Math.min(safeL, 3) / 3) * 100)}%`}
              </span>
            </div>

            {weekStripSlot && <div onClick={(e) => e.stopPropagation()}>{weekStripSlot}</div>}

            <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                disabled={disabled || safeL <= 0}
                aria-label="Decrease Drink water"
                title="-0.5L water"
                onClick={handleSubtract}
                className="tactile-btn w-9 h-9 rounded-full flex items-center justify-center shrink-0 border disabled:opacity-35"
                style={{
                  background: 'var(--bg-elevated)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              >
                <Minus className="w-4 h-4" />
              </button>
              <button
                type="button"
                disabled={disabled}
                onClick={handlePour}
                className="tactile-btn flex-1 h-9 px-4 rounded-full text-xs font-semibold flex items-center justify-center gap-1.5 shadow-sm disabled:opacity-45"
                style={{
                  background: met ? 'var(--success)' : 'var(--water-btn)',
                  color: '#ffffff',
                }}
              >
                <Plus className="w-3.5 h-3.5" />
                Pour +0.5L
              </button>
              {onToggleAdjust && (
                <button
                  type="button"
                  aria-label="Adjust Drink water"
                  aria-expanded={adjustOpen}
                  aria-controls={adjustOpen ? 'habit-inline-editor' : undefined}
                  onClick={onToggleAdjust}
                  className="tactile-btn w-9 h-9 rounded-full flex items-center justify-center border shrink-0"
                  style={
                    adjustOpen
                      ? { background: 'var(--accent)', borderColor: 'var(--accent)', color: 'var(--accent-ink)' }
                      : { background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }
                  }
                  title="Type exact liters"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <SurfaceCard
      bento
      tilt3d
      met={met}
      tileIndex={1}
      className="p-5 flex flex-col justify-between gap-3.5 rounded-[24px] h-full"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-[24px]"
        style={{
          background:
            'linear-gradient(180deg, color-mix(in srgb, #6bb4e8 14%, transparent) 0%, color-mix(in srgb, #9bd0f5 5%, transparent) 100%)',
        }}
      />
      <div
        data-habit-id={omitHabitId ? undefined : 'water'}
        data-met={String(met)}
        onClick={() => onSelectHabit?.()}
        className="relative z-10 flex flex-col justify-between gap-3.5 h-full"
      >
        <div className="flex items-start justify-between gap-2 relative z-10">
          <div>
            <div className="flex items-center gap-1.5 flex-wrap">
              <h2 className="font-editorial text-xl font-semibold leading-tight">Drink water</h2>
              {neverMissTwice && !met && (
                <span
                  title="Missed yesterday — don't miss twice"
                  className="px-1.5 py-0.5 rounded-full text-[10px] font-bold"
                  style={{
                    background: 'color-mix(in srgb, var(--warning) 16%, transparent)',
                    color: 'var(--warning)',
                  }}
                >
                  2nd day
                </span>
              )}
            </div>
            <p className="text-xs mt-0.5 tabular-nums" style={{ color: 'var(--text-muted)' }}>
              {safeL} {unitLabel} / 3.0 L · Min 3.0 L
            </p>
          </div>
          <span
            className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold inline-flex items-center gap-1 shrink-0 ${met ? 'met-pop' : ''}`}
            style={{
              background: met ? 'var(--success-soft)' : 'var(--tile-water-bg)',
              color: met ? 'var(--success)' : 'var(--tile-water-ink)',
            }}
          >
            {met && <Check className="w-3 h-3" />}
            {met ? 'Hydrated' : `${Math.round((Math.min(safeL, 3) / 3) * 100)}%`}
          </span>
        </div>

        {isPouring && (
          <span
            key={pourPulse}
            aria-hidden="true"
            className="float-reward-chip"
            style={{
              background: met ? 'var(--success)' : 'var(--water-btn)',
              color: '#ffffff',
            }}
          >
            +0.5L
          </span>
        )}

        <div className="flex items-center justify-center relative z-10 depth-3d-mid my-auto py-1">
          {cupAndPitcherSvg}
        </div>

        <div className="flex items-center gap-2 relative z-10" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            disabled={disabled || safeL <= 0}
            aria-label="Decrease Drink water"
            title="-0.5L water"
            onClick={handleSubtract}
            className="tactile-btn w-10 h-10 rounded-full flex items-center justify-center shrink-0 border disabled:opacity-35"
            style={{
              background: 'var(--bg-elevated)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          >
            <Minus className="w-4 h-4" />
          </button>
          <button
            type="button"
            disabled={disabled}
            onClick={handlePour}
            className="tactile-btn flex-1 h-10 rounded-full text-xs font-semibold flex items-center justify-center gap-1.5 shadow-sm disabled:opacity-45"
            style={{
              background: met ? 'var(--success)' : 'var(--water-btn)',
              color: '#ffffff',
            }}
          >
            <Plus className="w-3.5 h-3.5" />
            Pour +0.5L
          </button>
          {onToggleAdjust && (
            <button
              type="button"
              aria-label="Adjust Drink water"
              aria-expanded={adjustOpen}
              aria-controls={adjustOpen ? 'habit-inline-editor' : undefined}
              onClick={onToggleAdjust}
              className="tactile-btn w-10 h-10 rounded-full flex items-center justify-center border shrink-0"
              style={
                adjustOpen
                  ? { background: 'var(--accent)', borderColor: 'var(--accent)', color: 'var(--accent-ink)' }
                  : { background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }
              }
              title="Type exact liters"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    </SurfaceCard>
  );
}
