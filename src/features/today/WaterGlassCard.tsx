import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Check, Minus, Plus, SlidersHorizontal } from 'lucide-react';
import { SurfaceCard } from '../../components/SurfaceCard';
import { THRESHOLDS } from '../../lib/constants';

interface WaterGlassCardProps {
  waterL: number;
  disabled: boolean;
  onChange: (nextL: number) => void;
  /** 'horizontal' embeds the visible 3D cup + pouring pitcher right inside Today's first Drink water card */
  layout?: 'vertical' | 'horizontal';
  selected?: boolean;
  onSelectHabit?: () => void;
  onToggleAdjust?: () => void;
  adjustOpen?: boolean;
  neverMissTwice?: boolean;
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
  weekStripSlot,
}: WaterGlassCardProps) {
  const safeL = Math.max(0, Number(waterL) || 0);
  const met = safeL >= THRESHOLDS.waterL;
  const fillPct = Math.min(100, (safeL / 3.5) * 100);
  const unitLabel = safeL === 1 ? 'Liter' : 'Liters';
  // Inside our 186-tall SVG: cup top rim y=54, cup bottom y=174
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
      viewBox="0 0 176 190"
      className={
        layout === 'horizontal'
          ? 'w-[122px] h-[132px] sm:w-[136px] sm:h-[146px] select-none overflow-visible shrink-0'
          : 'w-[154px] h-[168px] select-none overflow-visible'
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
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.54" />
          <stop offset="24%" stopColor="var(--bg-elevated)" stopOpacity="0.28" />
          <stop offset="84%" stopColor="var(--bg-elevated)" stopOpacity="0.52" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0.34" />
        </linearGradient>
      </defs>

      {/* ALWAYS-VISIBLE Resting Mini Pitcher/Cup hovering above the rim — tilts & pours on +0.5L */}
      <g key={`pitcher-stage-${pourPulse}`}>
        <g
          className={isPouring ? 'pitcher-pour-anim' : 'pitcher-rest-float'}
          style={{ transformBox: 'fill-box', transformOrigin: '72% 45%' }}
        >
          {/* Pitcher handle */}
          <path
            d="M144 16 C156 16 156 38 142 40"
            fill="none"
            stroke="var(--border-strong)"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          {/* Pitcher body + spout */}
          <path
            d="M104 12 L112 8 L144 8 L139 46 Q138 50 133 50 L116 50 Q111 50 110 46 Z"
            fill={`url(#cup-glass-grad-${layout})`}
            stroke="var(--border-strong)"
            strokeWidth="1.5"
          />
          {/* Water inside pitcher */}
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

        {/* Animated Shimmering Pour Stream when +0.5L is tapped */}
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

      {/* Grounded 3D Shadow */}
      <ellipse cx="70" cy="182" rx="35" ry="4.5" fill="rgba(28, 46, 58, 0.14)" />

      {/* Cup Handle on the left so it clearly reads as a drinking cup */}
      <path
        d="M32 76 C12 76 12 132 36 134"
        fill="none"
        stroke="var(--border-strong)"
        strokeWidth="4.2"
        strokeLinecap="round"
      />
      <path
        d="M32 76 C14 76 14 132 36 134"
        fill="none"
        stroke="#ffffff"
        strokeOpacity="0.45"
        strokeWidth="1.4"
        strokeLinecap="round"
      />

      {/* Cup Glass Body */}
      <path
        d="M26 56 L114 56 L104 171 Q103 178 96 178 L44 178 Q37 178 36 171 Z"
        fill={`url(#cup-glass-grad-${layout})`}
        stroke="var(--border-strong)"
        strokeWidth="1.7"
      />

      {/* Animated Liquid Inside Cup */}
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
              <circle cx="54" cy="34" r="2.2" fill="#ffffff" className="water-bubble" />
              <circle
                cx="82"
                cy="48"
                r="1.8"
                fill="#ffffff"
                className="water-bubble"
                style={{ animationDelay: '0.9s' }}
              />
              <circle
                cx="66"
                cy="58"
                r="1.5"
                fill="#ffffff"
                className="water-bubble"
                style={{ animationDelay: '1.7s' }}
              />
            </>
          )}
        </g>
      </g>

      {/* Measurement Ticks (1L, 2L, 3L) outside right cup wall */}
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

      {/* Cup Rim & Dual Gloss Highlights */}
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
        data-habit-id="water"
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
          {/* Visible 3D Cup + Pitcher directly inside Drink water */}
          <div className="flex justify-center sm:justify-start">{cupAndPitcherSvg}</div>

          {/* Right side of Drink water card: Title, live status, 7-day boxes, and direct - / Pour +0.5L */}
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

            {weekStripSlot && (
              <div onClick={(e) => e.stopPropagation()}>{weekStripSlot}</div>
            )}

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
      className="p-5 flex flex-col justify-between gap-3.5 rounded-[24px]"
    >
      <div className="flex items-start justify-between gap-2 relative z-10">
        <div>
          <h2 className="font-editorial text-xl font-semibold leading-tight">Drink water</h2>
          <p className="text-xs mt-0.5 tabular-nums" style={{ color: 'var(--text-muted)' }}>
            {safeL} {unitLabel} · Min 3.0 L
          </p>
        </div>
        <span
          className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold inline-flex items-center gap-1 ${met ? 'met-pop' : ''}`}
          style={{
            background: met ? 'var(--success-soft)' : 'var(--tile-water-bg)',
            color: met ? 'var(--success)' : 'var(--tile-water-ink)',
          }}
        >
          {met && <Check className="w-3 h-3" />}
          {met ? 'Goal met' : `${Math.round((Math.min(safeL, 3) / 3) * 100)}%`}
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

      <div className="flex items-center justify-center relative z-10 depth-3d-mid">
        {cupAndPitcherSvg}
      </div>

      <div className="flex items-center gap-2 relative z-10">
        <button
          type="button"
          disabled={disabled || safeL <= 0}
          aria-label="-0.5L water"
          onClick={handleSubtract}
          className="tactile-btn w-10 h-10 rounded-full flex items-center justify-center shrink-0 disabled:opacity-35"
          style={{ background: 'var(--bg-elevated)', color: 'var(--text-primary)' }}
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
      </div>
    </SurfaceCard>
  );
}
