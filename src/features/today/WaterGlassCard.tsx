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
  const fillY = 138 - (fillPct / 100) * 116;

  return (
    <SurfaceCard
      bento
      met={met}
      tileIndex={1}
      className="p-5 flex flex-col justify-between gap-4 rounded-[24px]"
    >
      <div className="flex items-start justify-between gap-2">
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

      {/* Realistic Tapered Translucent Water Glass (SoftHour Inspired) */}
      <div className="flex items-center justify-center py-1">
        <svg viewBox="0 0 132 152" className="w-[122px] h-[140px] select-none" aria-hidden="true">
          <defs>
            <clipPath id="softhour-glass-clip">
              <path d="M22 14 L110 14 L99 138 Q98 144 92 144 L40 144 Q34 144 33 138 Z" />
            </clipPath>
            <linearGradient id="softhour-water-grad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={met ? '#6fd0a2' : '#85c7ee'} stopOpacity="0.88" />
              <stop offset="100%" stopColor={met ? '#3a9b6e' : '#4d9bd1'} stopOpacity="0.95" />
            </linearGradient>
          </defs>

          {/* Soft Glass Shadow */}
          <ellipse cx="66" cy="147" rx="34" ry="4" fill="rgba(28, 46, 58, 0.08)" />

          {/* Glass Back Wall */}
          <path
            d="M20 12 L112 12 L101 139 Q100 146 93 146 L39 146 Q32 146 31 139 Z"
            fill="var(--bg-elevated)"
            fillOpacity="0.55"
            stroke="var(--border-strong)"
            strokeWidth="1.6"
          />

          {/* Liquid Fill Clipped to Tapered Glass */}
          <g clipPath="url(#softhour-glass-clip)">
            <g
              style={{
                transform: `translateY(${fillY}px)`,
                transition: 'transform 0.6s var(--ease-spring)',
              }}
            >
              {fillPct > 0 && (
                <>
                  <svg x="0" y="-8" width="264" height="16" className="water-wave-track">
                    <path
                      d="M0 8 Q33 2 66 8 T132 8 T198 8 T264 8 L264 16 L0 16 Z"
                      fill={met ? '#89deb6' : '#a3d8f7'}
                      opacity="0.72"
                    />
                  </svg>
                  <rect x="0" y="0" width="132" height="150" fill="url(#softhour-water-grad)" />
                  <ellipse cx="66" cy="1" rx="44" ry="4.5" fill="#ffffff" opacity="0.28" />
                  <circle cx="52" cy="24" r="2.2" fill="#ffffff" opacity="0.35" />
                  <circle cx="78" cy="40" r="1.6" fill="#ffffff" opacity="0.28" />
                </>
              )}
            </g>
          </g>

          {/* Measurement Ticks (1L, 2L, 3L) cleanly outside the right glass edge */}
          {[
            { label: '3L', y: 39, x2: 104 },
            { label: '2L', y: 72, x2: 102 },
            { label: '1L', y: 105, x2: 100 },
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
              <text x="115" y={tick.y + 3} fontSize="8.5" fontWeight="600" fill="var(--text-muted)" opacity="0.8">
                {tick.label}
              </text>
            </g>
          ))}

          {/* Glass Rim & Gloss Highlight */}
          <ellipse
            cx="66"
            cy="12"
            rx="46"
            ry="4.5"
            fill="none"
            stroke="var(--border-strong)"
            strokeWidth="1.4"
          />
          <path
            d="M31 24 L39 130"
            stroke="#ffffff"
            strokeWidth="3.5"
            strokeLinecap="round"
            opacity="0.45"
          />
        </svg>
      </div>

      {/* Signature Single Calm Pour Pill + Quiet Minus */}
      <div className="flex items-center gap-2">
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
          onClick={() => onChange(Number((safeL + 0.5).toFixed(1)))}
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
