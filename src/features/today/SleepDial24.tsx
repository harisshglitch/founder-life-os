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
  { x: 22, y: 20, r: 1.1 },
  { x: 58, y: 14, r: 0.85 },
  { x: 112, y: 18, r: 1.0 },
  { x: 184, y: 20, r: 1.25 },
  { x: 234, y: 26, r: 0.9 },
  { x: 246, y: 66, r: 1.1 },
  { x: 18, y: 74, r: 0.9 },
  { x: 228, y: 122, r: 1.1 },
  { x: 38, y: 126, r: 0.85 },
];

// Wide graceful 210° SoftHour arch (from 195° on the left over top to -15° on the right)
const CX = 130;
const CY = 122;
const R = 84;
const ARC_MAX_HOURS = 12;
const START_DEG = 195;
const SWEEP_DEG = 210;

function polarPt(deg: number) {
  const rad = (deg * Math.PI) / 180;
  return {
    x: CX + R * Math.cos(rad),
    y: CY - R * Math.sin(rad),
  };
}

function describeArc(startDeg: number, endDeg: number) {
  const s = polarPt(startDeg);
  const e = polarPt(endDeg);
  const span = Math.abs(startDeg - endDeg);
  const largeArc = span > 180 ? 1 : 0;
  return `M ${s.x.toFixed(2)} ${s.y.toFixed(2)} A ${R} ${R} 0 ${largeArc} 1 ${e.x.toFixed(2)} ${e.y.toFixed(2)}`;
}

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

  const visualRatio = Math.min(1, safeH / ARC_MAX_HOURS);
  const endDeg = START_DEG - visualRatio * SWEEP_DEG;
  const moonPt = polarPt(endDeg);
  const minPt = polarPt(START_DEG - (THRESHOLDS.sleepHours / ARC_MAX_HOURS) * SWEEP_DEG);

  const trackPath = describeArc(START_DEG, START_DEG - SWEEP_DEG);
  const activePath = visualRatio > 0.005 ? describeArc(START_DEG, endDeg) : '';

  const updateFromPoint = useCallback(
    (clientX: number, clientY: number) => {
      if (disabled || !svgRef.current) return;
      const rect = svgRef.current.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const x = ((clientX - rect.left) / rect.width) * 260;
      const y = ((clientY - rect.top) / rect.height) * 168;
      // Standard math angle in degrees (-180..180, CCW from +X)
      let deg = (Math.atan2(CY - y, x - CX) * 180) / Math.PI;
      if (deg < -60) deg += 360;
      const progress = (START_DEG - deg) / SWEEP_DEG;
      const clamped = Math.min(1, Math.max(0, progress));
      const snapped = Math.round(clamped * ARC_MAX_HOURS * 2) / 2;
      onChange(snapped);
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

  const shortOfGoal = Math.max(0, Number((THRESHOLDS.sleepHours - safeH).toFixed(1)));

  return (
    <article
      onPointerMove={(e) => {
        if (!dragging.current) applyCardTilt3D(e, 4);
      }}
      onPointerLeave={resetCardTilt3D}
      className="sleep-night-card p-5 flex flex-col justify-between gap-3 h-full"
      style={{
        background: 'linear-gradient(180deg, #151b38 0%, #232a52 58%, #343967 100%)',
      }}
      data-met={String(met)}
    >
      <div className="flex items-start justify-between gap-2 relative z-10">
        <div>
          <h2 className="font-editorial text-xl text-[#f3f6ff] leading-tight">Sleep</h2>
          <p className="text-xs mt-0.5 text-[#a7b4d9]">Min 6.0 hours</p>
        </div>
        <span
          className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold inline-flex items-center gap-1 ${met ? 'met-pop' : ''}`}
          style={{
            background: met ? 'rgba(110, 214, 166, 0.2)' : 'rgba(255, 255, 255, 0.08)',
            color: met ? '#86e6bc' : '#cad4f2',
          }}
        >
          {met && <Check className="w-3 h-3" />}
          {met ? 'Well rested' : `${shortOfGoal}h short of 6h`}
        </span>
      </div>

      {/* Exact SoftHour 210° Luminous Arch + 3D Cratered Moon Handle */}
      <div className="flex items-center justify-center relative z-10 my-auto">
        <svg
          ref={svgRef}
          viewBox="0 0 260 168"
          className={`w-full max-w-[244px] h-auto select-none overflow-visible ${disabled ? '' : 'cursor-pointer'}`}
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
          <defs>
            <linearGradient id="softhour-sleep-arc" x1="0%" y1="100%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#8272f0" />
              <stop offset="55%" stopColor="#c59ce8" />
              <stop offset="100%" stopColor="#f5cca2" />
            </linearGradient>
            <radialGradient id="softhour-moon-glow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#fff7e2" stopOpacity="0.45" />
              <stop offset="100%" stopColor="#c5d2ff" stopOpacity="0" />
            </radialGradient>
          </defs>

          {STARS.map((st, idx) => (
            <circle
              key={idx}
              cx={st.x}
              cy={st.y}
              r={st.r}
              fill="#e8efff"
              className="hero-twinkle"
              style={{ animationDelay: `${idx * 0.55}s` }}
            />
          ))}

          {/* Base translucent open arch */}
          <path
            d={trackPath}
            fill="none"
            stroke="rgba(218, 228, 255, 0.14)"
            strokeWidth="10"
            strokeLinecap="round"
          />

          {/* Glowing gradient sleep progress arch */}
          {activePath && (
            <path
              d={activePath}
              fill="none"
              stroke="url(#softhour-sleep-arc)"
              strokeWidth="10"
              strokeLinecap="round"
              style={{ filter: 'drop-shadow(0 0 8px rgba(197, 156, 232, 0.52))' }}
            />
          )}

          {/* 6h Minimum subtle pip */}
          <circle cx={minPt.x} cy={minPt.y} r="3.2" fill="#82e6ba" stroke="#18203c" strokeWidth="1.4" />

          {/* Luminous 3D Cratered Moon Knob */}
          <circle cx={moonPt.x} cy={moonPt.y} r="22" fill="url(#softhour-moon-glow)" />
          <circle cx={moonPt.x} cy={moonPt.y} r="12.5" fill="#f7f4ec" stroke="rgba(255,255,255,0.65)" strokeWidth="1.2" />
          <circle cx={moonPt.x - 3.5} cy={moonPt.y - 2.5} r="2.6" fill="#d8d6e2" opacity="0.65" />
          <circle cx={moonPt.x + 3.8} cy={moonPt.y + 3.2} r="3.1" fill="#d4d2e0" opacity="0.58" />
          <circle cx={moonPt.x + 2.5} cy={moonPt.y - 4.2} r="1.5" fill="#dcdbe6" opacity="0.55" />

          {/* Large Young Serif Hours Centerpiece */}
          <text
            x={CX}
            y={CY - 4}
            textAnchor="middle"
            fontSize={safeH % 1 === 0 ? '36' : '29'}
            fill="#f9faff"
            className="font-editorial tabular-nums"
          >
            {formatHoursPretty(safeH)}
          </text>
          <text
            x={CX}
            y={CY + 16}
            textAnchor="middle"
            fontSize="11"
            fill="rgba(210, 222, 250, 0.72)"
          >
            Drag the moon
          </text>
        </svg>
      </div>

      {/* SoftHour 7-Night Tall Pill Capsules */}
      {weekNights.length > 0 && (
        <div
          className="grid grid-cols-7 gap-2 pt-1 relative z-10"
          aria-label="Last 7 nights sleep"
        >
          {weekNights.map((n) => {
            const fillPct = Math.min(100, Math.round((n.hours / 9) * 100));
            const nightMet = n.hours >= THRESHOLDS.sleepHours;
            return (
              <div
                key={n.dateStr}
                className="flex flex-col items-center gap-1.5"
                title={`${n.dateStr}: ${n.hours}h`}
              >
                <div
                  className="w-full max-w-[18px] h-10 rounded-full overflow-hidden flex items-end p-[2px]"
                  style={{
                    background: 'rgba(255, 255, 255, 0.08)',
                    outline: n.isSelected ? '1.5px solid rgba(226, 232, 255, 0.58)' : 'none',
                  }}
                >
                  <div
                    className="w-full rounded-full transition-all duration-500"
                    style={{
                      height: n.hours > 0 ? `${Math.max(18, fillPct)}%` : '0%',
                      background: nightMet
                        ? 'linear-gradient(180deg, #a8f0cf 0%, #64c49a 100%)'
                        : 'linear-gradient(180deg, #c9d2ff 0%, #8a98e6 100%)',
                    }}
                  />
                </div>
                <span
                  className="text-[10px] font-medium"
                  style={{ color: n.isSelected ? '#ffffff' : 'rgba(190, 202, 236, 0.65)' }}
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
            className="tactile-btn px-3 py-1 rounded-full text-xs font-medium flex items-center gap-1"
            style={{ background: 'rgba(255, 255, 255, 0.09)', color: '#e6ecff' }}
          >
            <Minus className="w-3 h-3" /> 0.5h
          </button>
          <button
            type="button"
            aria-label="+0.5h sleep"
            onClick={() => onChange(Math.min(24, safeH + 0.5))}
            className="tactile-btn px-3 py-1 rounded-full text-xs font-medium flex items-center gap-1"
            style={{ background: 'rgba(176, 166, 248, 0.24)', color: '#ffffff' }}
          >
            <Plus className="w-3 h-3" /> 0.5h
          </button>
        </div>
      )}
    </article>
  );
}
