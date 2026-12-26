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
  const fillY = 138 - (fillPct / 100) * 116;

  // Trigger 3D splash & pour stream animation whenever water increases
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
      className="p-5 flex flex-col justify-between gap-4 rounded-[24px]"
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

      {/* Realistic 3D Tapered Translucent Water Glass with Animated Pour & Bubbles */}
      <div className="flex items-center justify-center py-1 relative z-10 depth-3d-mid">
        <svg viewBox="0 0 132 152" className="w-[126px] h-[142px] select-none" aria-hidden="true">
          <defs>
            <clipPath id="softhour-glass-clip">
              <path d="M22 14 L110 14 L99 138 Q98 144 92 144 L40 144 Q34 144 33 138 Z" />
            </clipPath>
            <linearGradient id="softhour-water-grad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor={met ? '#82dfb3' : '#9ad5f7'} stopOpacity="0.9" />
              <stop offset="55%" stopColor={met ? '#52bd8c' : '#5daae0'} stopOpacity="0.93" />
              <stop offset="100%" stopColor={met ? '#2f8a60' : '#3d87be'} stopOpacity="0.98" />
            </linearGradient>
            <linearGradient id="softhour-glass-body" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0.52" />
              <stop offset="22%" stopColor="var(--bg-elevated)" stopOpacity="0.3" />
              <stop offset="85%" stopColor="var(--bg-elevated)" stopOpacity="0.55" />
              <stop offset="100%" stopColor="#ffffff" stopOpacity="0.35" />
            </linearGradient>
          </defs>

          {/* Soft 3D Grounded Contact Shadow */}
          <ellipse cx="66" cy="147" rx="36" ry="4.5" fill="rgba(28, 46, 58, 0.12)" />

          {/* Glass Back Wall */}
          <path
            d="M20 12 L112 12 L101 139 Q100 146 93 146 L39 146 Q32 146 31 139 Z"
            fill="url(#softhour-glass-body)"
            stroke="var(--border-strong)"
            strokeWidth="1.6"
          />

          {/* Liquid Fill Clipped to Tapered Glass */}
          <g clipPath="url(#softhour-glass-clip)">
            {/* Animated Pouring Stream when Pour button is tapped */}
            {pourPulse > 0 && (
              <g key={`stream-${pourPulse}`}>
                <rect
                  x="63"
                  y="14"
                  width="6"
                  height={Math.max(18, fillY - 12)}
                  rx="3"
                  fill={met ? '#7ce0b2' : '#7ac2ee'}
                  className="water-pour-stream"
                />
                <circle
                  cx="66"
                  cy={Math.max(24, fillY + 2)}
                  r="10"
                  fill="none"
                  stroke="#ffffff"
                  strokeWidth="2"
                  className="water-splash-ring"
                  style={{ transformOrigin: `66px ${Math.max(24, fillY + 2)}px` }}
                />
              </g>
            )}

            <g
              style={{
                transform: `translateY(${fillY}px)`,
                transition: 'transform 0.65s var(--ease-spring)',
              }}
            >
              {fillPct > 0 && (
                <>
                  <svg x="0" y="-8" width="264" height="16" className="water-wave-track">
                    <path
                      d="M0 8 Q33 2 66 8 T132 8 T198 8 T264 8 L264 16 L0 16 Z"
                      fill={met ? '#98e6c1' : '#b2e0fa'}
                      opacity="0.78"
                    />
                  </svg>
                  <rect x="0" y="0" width="132" height="150" fill="url(#softhour-water-grad)" />
                  {/* 3D Surface Meniscus Rim */}
                  <ellipse cx="66" cy="1" rx="44" ry="5" fill="#ffffff" opacity="0.34" />
                  {/* Rising Shimmer Bubbles */}
                  <circle cx="48" cy="34" r="2.3" fill="#ffffff" className="water-bubble" />
                  <circle
                    cx="76"
                    cy="48"
                    r="1.8"
                    fill="#ffffff"
                    className="water-bubble"
                    style={{ animationDelay: '0.9s' }}
                  />
                  <circle
                    cx="61"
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

          {/* Glass 3D Rim & Dual Specular Highlights */}
          <ellipse
            cx="66"
            cy="12"
            rx="46"
            ry="4.5"
            fill="rgba(255,255,255,0.16)"
            stroke="var(--border-strong)"
            strokeWidth="1.4"
          />
          <path
            d="M30 24 L38 130"
            stroke="#ffffff"
            strokeWidth="3.8"
            strokeLinecap="round"
            opacity="0.52"
          />
          <path
            d="M99 28 L93 122"
            stroke="#ffffff"
            strokeWidth="1.6"
            strokeLinecap="round"
            opacity="0.26"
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
