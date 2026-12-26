import { useEffect, useRef, useState } from 'react';
import { Check, Minus, Plus } from 'lucide-react';
import { SurfaceCard } from '../../components/SurfaceCard';
import { THRESHOLDS } from '../../lib/constants';

interface WaterGlassCardProps {
  waterL: number;
  disabled: boolean;
  onChange: (nextL: number) => void;
}

export function WaterGlassCard({ waterL, disabled, onChange }: WaterGlassCardProps) {
  const safeL = Math.max(0, Number(waterL) || 0);
  const met = safeL >= THRESHOLDS.waterL;
  const fillPct = Math.min(100, (safeL / 3.5) * 100);
  const unitLabel = safeL === 1 ? 'Liter' : 'Liters';
  // Inside our 186-tall SVG: glass top rim y=46, glass bottom y=174 (height=128)
  const fillY = 172 - (fillPct / 100) * 116;

  // Trigger SoftHour tilting pitcher pour animation whenever water increases
  const [pourPulse, setPourPulse] = useState(0);
  const prevWaterRef = useRef(safeL);

  useEffect(() => {
    if (safeL > prevWaterRef.current) {
      setPourPulse((p) => p + 1);
    }
    prevWaterRef.current = safeL;
  }, [safeL]);

  const handlePour = () => {
    setPourPulse((p) => p + 1);
    onChange(Number((safeL + 0.5).toFixed(1)));
  };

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

      {/* Floating +0.5L reward chip on pour */}
      {pourPulse > 0 && (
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

      {/* SoftHour Signature 3D Tapered Glass + Overhead Tilting Pouring Pitcher */}
      <div className="flex items-center justify-center relative z-10 depth-3d-mid">
        <svg viewBox="0 0 156 186" className="w-[146px] h-[168px] select-none overflow-visible" aria-hidden="true">
          <defs>
            <clipPath id="softhour-glass-clip">
              <path d="M32 48 L120 48 L109 170 Q108 176 102 176 L50 176 Q44 176 43 170 Z" />
            </clipPath>
            <linearGradient id="softhour-water-grad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor={met ? '#82dfb3' : '#9ad5f7'} stopOpacity="0.92" />
              <stop offset="55%" stopColor={met ? '#52bd8c' : '#5daae0'} stopOpacity="0.94" />
              <stop offset="100%" stopColor={met ? '#2f8a60' : '#3d87be'} stopOpacity="0.98" />
            </linearGradient>
            <linearGradient id="softhour-glass-body" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0.46" />
              <stop offset="22%" stopColor="var(--bg-elevated)" stopOpacity="0.26" />
              <stop offset="85%" stopColor="var(--bg-elevated)" stopOpacity="0.52" />
              <stop offset="100%" stopColor="#ffffff" stopOpacity="0.3" />
            </linearGradient>
          </defs>

          {/* Animated Overhead Tilting Pitcher + Curved Shimmering Ribbon (SoftHour 00:06-00:07) */}
          {pourPulse > 0 && (
            <g key={`pitcher-${pourPulse}`}>
              <g className="pitcher-pour-anim">
                <path
                  d="M96 4 L132 4 L126 42 Q125 46 121 46 L103 46 Q99 46 98 42 Z"
                  fill="url(#softhour-glass-body)"
                  stroke="var(--border-strong)"
                  strokeWidth="1.4"
                />
                <path
                  d="M100 22 L128 22 L125 42 Q124 45 120 45 L104 45 Q100 45 99 42 Z"
                  fill={met ? '#7ce0b2' : '#7ac2ee'}
                  opacity="0.72"
                />
                <ellipse cx="114" cy="4" rx="18" ry="3" fill="rgba(255,255,255,0.22)" stroke="var(--border-strong)" strokeWidth="1.1" />
              </g>
              {/* Curved Pour Ribbon into the Water Surface */}
              <path
                d={`M96 24 Q76 34 76 ${Math.max(58, fillY + 4)}`}
                fill="none"
                stroke={met ? '#7ce0b2' : '#7ac2ee'}
                strokeWidth="6.5"
                strokeLinecap="round"
                className="curved-stream-anim"
              />
              <path
                d={`M96 24 Q77 35 77 ${Math.max(58, fillY + 4)}`}
                fill="none"
                stroke="#ffffff"
                strokeWidth="1.8"
                strokeLinecap="round"
                opacity="0.7"
                className="curved-stream-anim"
              />
            </g>
          )}

          {/* Soft 3D Grounded Contact Shadow */}
          <ellipse cx="76" cy="180" rx="37" ry="4.5" fill="rgba(28, 46, 58, 0.14)" />

          {/* Glass Back Wall */}
          <path
            d="M30 46 L122 46 L111 171 Q110 178 103 178 L49 178 Q42 178 41 171 Z"
            fill="url(#softhour-glass-body)"
            stroke="var(--border-strong)"
            strokeWidth="1.6"
          />

          {/* Liquid Fill Clipped to Tapered Glass */}
          <g clipPath="url(#softhour-glass-clip)">
            {pourPulse > 0 && (
              <ellipse
                key={`splash-${pourPulse}`}
                cx="76"
                cy={Math.max(56, fillY + 2)}
                rx="16"
                ry="4.5"
                fill="none"
                stroke="#ffffff"
                strokeWidth="2"
                className="water-splash-ring"
                style={{ transformOrigin: `76px ${Math.max(56, fillY + 2)}px` }}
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
                  <svg x="10" y="-8" width="264" height="16" className="water-wave-track">
                    <path
                      d="M0 8 Q33 2 66 8 T132 8 T198 8 T264 8 L264 16 L0 16 Z"
                      fill={met ? '#98e6c1' : '#b2e0fa'}
                      opacity="0.82"
                    />
                  </svg>
                  <rect x="10" y="0" width="132" height="150" fill="url(#softhour-water-grad)" />
                  <ellipse cx="76" cy="1" rx="44" ry="5" fill="#ffffff" opacity="0.34" />
                  <circle cx="58" cy="34" r="2.3" fill="#ffffff" className="water-bubble" />
                  <circle
                    cx="86"
                    cy="48"
                    r="1.8"
                    fill="#ffffff"
                    className="water-bubble"
                    style={{ animationDelay: '0.9s' }}
                  />
                  <circle
                    cx="71"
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

          {/* Measurement Ticks (1L, 2L, 3L) cleanly outside the right glass edge */}
          {[
            { label: '3L', y: 73, x2: 114 },
            { label: '2L', y: 106, x2: 112 },
            { label: '1L', y: 139, x2: 110 },
          ].map((tick) => (
            <g key={tick.label}>
              <line
                x1={tick.x2 - 12}
                y1={tick.y}
                x2={tick.x2 - 2}
                y2={tick.y}
                stroke="var(--text-muted)"
                strokeWidth={tick.label === '3L' ? '1.3' : '0.9'}
                strokeDasharray={tick.label === '3L' ? '2 2' : undefined}
                opacity="0.55"
              />
              <text x="125" y={tick.y + 3} fontSize="8.5" fontWeight="600" fill="var(--text-muted)" opacity="0.8">
                {tick.label}
              </text>
            </g>
          ))}

          {/* Glass 3D Rim & Dual Specular Highlights */}
          <ellipse
            cx="76"
            cy="46"
            rx="46"
            ry="4.5"
            fill="rgba(255,255,255,0.16)"
            stroke="var(--border-strong)"
            strokeWidth="1.4"
          />
          <path
            d="M40 58 L48 164"
            stroke="#ffffff"
            strokeWidth="3.8"
            strokeLinecap="round"
            opacity="0.5"
          />
          <path
            d="M109 62 L103 156"
            stroke="#ffffff"
            strokeWidth="1.6"
            strokeLinecap="round"
            opacity="0.24"
          />
        </svg>
      </div>

      {/* Signature Single Calm Pour Pill + Quiet Minus */}
      <div className="flex items-center gap-2 relative z-10">
        <button
          type="button"
          disabled={disabled || safeL <= 0}
          aria-label="-0.5L water"
          onClick={() => onChange(Math.max(0, Number((safeL - 0.5).toFixed(1))))}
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
