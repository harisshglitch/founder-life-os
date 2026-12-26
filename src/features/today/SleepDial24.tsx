import { useCallback, useEffect, useRef } from 'react';
import { Check, Minus, Plus } from 'lucide-react';
import { THRESHOLDS } from '../../lib/constants';
import { applyCardTilt3D, resetCardTilt3D } from '../../lib/tilt3d';

export interface SleepWeekDay {
  dayLabel: string;
  dateStr: string;
  hours: number;
  isSelected: boolean;
}

interface SleepDial24Props {
  hours: number;
  disabled: boolean;
  weekNights?: SleepWeekDay[];
  onChange: (nextHours: number) => void;
}

const STARS = [
  { x: 24, y: 22, r: 1.2 },
  { x: 64, y: 16, r: 0.9 },
  { x: 148, y: 24, r: 1.4 },
  { x: 170, y: 42, r: 0.9 },
  { x: 28, y: 152, r: 1 },
  { x: 156, y: 146, r: 1.2 },
];

function formatHoursPretty(h: number): string {
  const whole = Math.floor(h);
  const mins = Math.round((h - whole) * 60);
  if (mins === 0) return `${whole}h`;
  return `${whole}h ${mins}m`;
}

export function SleepDial24({ hours, disabled, weekNights = [], onChange }: SleepDial24Props) {
  const svgRef = useRef<SVGSVGElement>(null);
  const dragging = useRef(false);
  const safeH = Math.min(24, Math.max(0, Number(hours) || 0));
  const met = safeH >= THRESHOLDS.sleepHours;

  const cx = 95;
  const cy = 95;
  const r = 64;

  const angleRad = -Math.PI / 2 + (safeH / 24) * Math.PI * 2;
  const mx = cx + r * Math.cos(angleRad);
  const my = cy + r * Math.sin(angleRad);

  const minAngle = -Math.PI / 2 + (THRESHOLDS.sleepHours / 24) * Math.PI * 2;
  const minX = cx + r * Math.cos(minAngle);
  const minY = cy + r * Math.sin(minAngle);

  const updateFromPoint = useCallback(
    (clientX: number, clientY: number) => {
      if (disabled || !svgRef.current) return;
      const rect = svgRef.current.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const x = ((clientX - rect.left) / rect.width) * 190;
      const y = ((clientY - rect.top) / rect.height) * 190;
      let theta = Math.atan2(y - cy, x - cx) + Math.PI / 2;
      if (theta < 0) theta += Math.PI * 2;
      const rawH = (theta / (Math.PI * 2)) * 24;
      const snapped = Math.round(rawH * 2) / 2;
      onChange(Math.min(24, Math.max(0, snapped)));
    },
    [disabled, onChange]
  );

  useEffect(() => {
    const onMove = (e: MouseEvent | TouchEvent) => {
      if (!dragging.current) return;
      const pt = 'touches' in e ? e.touches[0] : e;
      if (pt) updateFromPoint(pt.clientX, pt.clientY);
    };
    const onUp = () => {
      dragging.current = false;
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    window.addEventListener('touchmove', onMove, { passive: true });
    window.addEventListener('touchend', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
      window.removeEventListener('touchmove', onMove);
      window.removeEventListener('touchend', onUp);
    };
  }, [updateFromPoint]);

  const largeArc = safeH > 12 ? 1 : 0;
  const arcPath =
    safeH <= 0
      ? ''
      : safeH >= 24
        ? `M ${cx} ${cy - r} A ${r} ${r} 0 1 1 ${cx - 0.01} ${cy - r}`
        : `M ${cx} ${cy - r} A ${r} ${r} 0 ${largeArc} 1 ${mx} ${my}`;

  return (
    <article
      onPointerMove={(e) => {
        if (!dragging.current) applyCardTilt3D(e, 4.5);
      }}
      onPointerLeave={resetCardTilt3D}
      className="sleep-night-card p-5 flex flex-col justify-between gap-3"
      data-met={String(met)}
    >
      <div className="flex items-start justify-between gap-2 relative z-10">
        <div>
          <h2 className="font-editorial text-xl font-semibold text-[#f3f6ff] leading-tight">Sleep</h2>
          <p className="text-xs mt-0.5 text-[#a3b0d4]">Min 6.0 hours</p>
        </div>
        <span
          className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold inline-flex items-center gap-1 ${met ? 'met-pop' : ''}`}
          style={{
            background: met ? 'rgba(103, 197, 152, 0.2)' : 'rgba(255, 255, 255, 0.09)',
            color: met ? '#7ce0b2' : '#c6d1ee',
          }}
        >
          {met && <Check className="w-3 h-3" />}
          {met ? 'Well rested' : '24h dial'}
        </span>
      </div>

      {/* Luminous Starry 24h Moon Dial (SoftHour 00:13-00:14 Signature) */}
      <div className="flex items-center justify-center relative z-10">
        <svg
          ref={svgRef}
          viewBox="0 0 190 190"
          className={`w-[154px] h-[154px] select-none ${disabled ? '' : 'cursor-pointer'}`}
          onMouseDown={(e) => {
            if (disabled) return;
            dragging.current = true;
            updateFromPoint(e.clientX, e.clientY);
          }}
          onTouchStart={(e) => {
            if (disabled) return;
            dragging.current = true;
            updateFromPoint(e.touches[0].clientX, e.touches[0].clientY);
          }}
        >
          {STARS.map((st, idx) => (
            <circle
              key={idx}
              cx={st.x}
              cy={st.y}
              r={st.r}
              fill="#e4ecff"
              className="hero-twinkle"
              style={{ animationDelay: `${idx * 0.6}s` }}
            />
          ))}

          <circle cx={cx} cy={cy} r={r} fill="none" stroke="rgba(210, 224, 255, 0.14)" strokeWidth="10" />
          <text x={cx} y={16} textAnchor="middle" fontSize="9.5" fill="rgba(205, 218, 248, 0.58)">0h</text>
          <text x={176} y={cy + 3} textAnchor="middle" fontSize="9.5" fill="#7ce0b2" fontWeight="700">6h</text>
          <text x={cx} y={182} textAnchor="middle" fontSize="9.5" fill="rgba(205, 218, 248, 0.58)">12h</text>
          <text x={14} y={cy + 3} textAnchor="middle" fontSize="9.5" fill="rgba(205, 218, 248, 0.58)">18h</text>

          {arcPath && (
            <path
              d={arcPath}
              fill="none"
              stroke={met ? '#7ce0b2' : '#9ca7f7'}
              strokeWidth="10"
              strokeLinecap="round"
              style={{
                filter: `drop-shadow(0 0 8px ${met ? 'rgba(124, 224, 178, 0.45)' : 'rgba(156, 167, 247, 0.5)'})`,
              }}
            />
          )}

          {/* 6h Minimum Dot */}
          <circle cx={minX} cy={minY} r="3.5" fill="#7ce0b2" stroke="#151b2e" strokeWidth="1.5" />

          {/* Luminous 3D Glowing Moon Handle */}
          <circle cx={mx} cy={my} r="15" fill={met ? '#7ce0b2' : '#c6d1ff'} opacity="0.16" />
          <circle cx={mx} cy={my} r="10" fill="#fbf7e8" stroke="#182038" strokeWidth="2.2" />
          <circle cx={mx - 2.5} cy={my - 2.5} r="3" fill="#ffffff" opacity="0.7" />
          <circle cx={mx + 3} cy={my - 2} r="7.5" fill="#182038" opacity="0.2" />

          <text
            x={cx}
            y={cy + 4}
            textAnchor="middle"
            fontSize={safeH % 1 === 0 ? '28' : '22'}
            fontWeight="600"
            fill="#f7f9ff"
            className="font-editorial tabular-nums"
          >
            {formatHoursPretty(safeH)}
          </text>
          <text
            x={cx}
            y={cy + 21}
            textAnchor="middle"
            fontSize="9.5"
            fill="rgba(205, 218, 248, 0.72)"
          >
            Drag the moon
          </text>
        </svg>
      </div>

      {/* SoftHour 7-Night Glowing Sleep Pillars (M T W T F S S) */}
      {weekNights.length > 0 && (
        <div
          className="grid grid-cols-7 gap-1.5 pt-1 relative z-10"
          aria-label="Last 7 nights sleep"
        >
          {weekNights.map((n) => {
            const fillPct = Math.min(100, Math.round((n.hours / 9) * 100));
            const nightMet = n.hours >= THRESHOLDS.sleepHours;
            return (
              <div
                key={n.dateStr}
                className="flex flex-col items-center gap-1"
                title={`${n.dateStr}: ${n.hours}h`}
              >
                <div
                  className="w-full max-w-[20px] h-9 rounded-full overflow-hidden flex items-end p-[2px]"
                  style={{
                    background: 'rgba(255, 255, 255, 0.08)',
                    outline: n.isSelected ? '1.5px solid rgba(198, 209, 255, 0.6)' : 'none',
                  }}
                >
                  <div
                    className="w-full rounded-full transition-all duration-500"
                    style={{
                      height: n.hours > 0 ? `${Math.max(18, fillPct)}%` : '0%',
                      background: nightMet
                        ? 'linear-gradient(180deg, #98f0c8 0%, #58b88c 100%)'
                        : 'linear-gradient(180deg, #b8c2ff 0%, #7d8ce0 100%)',
                    }}
                  />
                </div>
                <span
                  className="text-[9px] font-semibold"
                  style={{ color: n.isSelected ? '#ffffff' : 'rgba(182, 196, 232, 0.65)' }}
                >
                  {n.dayLabel}
                </span>
              </div>
            );
          })}
        </div>
      )}

      {!disabled && (
        <div className="flex items-center justify-center gap-2 relative z-10">
          <button
            type="button"
            aria-label="-0.5h sleep"
            onClick={() => onChange(Math.max(0, safeH - 0.5))}
            className="tactile-btn px-3 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1"
            style={{ background: 'rgba(255, 255, 255, 0.1)', color: '#e6ecff' }}
          >
            <Minus className="w-3 h-3" /> 0.5h
          </button>
          <button
            type="button"
            aria-label="+0.5h sleep"
            onClick={() => onChange(Math.min(24, safeH + 0.5))}
            className="tactile-btn px-3 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1"
            style={{ background: 'rgba(156, 167, 247, 0.24)', color: '#ffffff' }}
          >
            <Plus className="w-3 h-3" /> 0.5h
          </button>
        </div>
      )}
    </article>
  );
}
