import { useCallback, useEffect, useRef } from 'react';
import { Check, Moon } from 'lucide-react';
import { SurfaceCard } from '../../components/SurfaceCard';
import { THRESHOLDS } from '../../lib/constants';

interface SleepDial24Props {
  hours: number;
  disabled: boolean;
  onChange: (nextHours: number) => void;
}

export function SleepDial24({ hours, disabled, onChange }: SleepDial24Props) {
  const svgRef = useRef<SVGSVGElement>(null);
  const dragging = useRef(false);
  const safeH = Math.min(24, Math.max(0, Number(hours) || 0));
  const met = safeH >= THRESHOLDS.sleepHours;

  const cx = 90;
  const cy = 90;
  const r = 56;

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
      const x = ((clientX - rect.left) / rect.width) * 180;
      const y = ((clientY - rect.top) / rect.height) * 180;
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
    <SurfaceCard
      bento
      met={met}
      tileIndex={1}
      className="p-3.5 flex flex-col justify-between gap-1.5 min-h-[192px]"
    >
      <div className="flex items-start justify-between gap-1.5">
        <div className="flex items-center gap-1.5 min-w-0">
          <span
            className="w-7 h-7 rounded-xl flex items-center justify-center shrink-0"
            style={{ background: 'rgba(143, 114, 212, 0.14)', color: '#8f72d4' }}
          >
            <Moon className="w-3.5 h-3.5" />
          </span>
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-[0.12em] truncate" style={{ color: 'var(--accent)' }}>
              Sleep
            </p>
            <p className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
              Min 6.0 hours
            </p>
          </div>
        </div>
        <span
          className={`px-2 py-0.5 rounded-full text-[10px] font-bold inline-flex items-center gap-0.5 shrink-0 ${met ? 'met-pop' : ''}`}
          style={{
            background: met ? 'var(--success-soft)' : 'var(--bg-elevated)',
            color: met ? 'var(--success)' : 'var(--text-muted)',
          }}
        >
          {met && <Check className="w-2.5 h-2.5" />}
          {met ? 'Met' : 'Min 6h'}
        </span>
      </div>

      <div className="flex flex-col items-center">
        <svg
          ref={svgRef}
          viewBox="0 0 180 180"
          className={`w-[98px] h-[98px] select-none ${disabled ? '' : 'cursor-pointer'}`}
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
          <circle cx={cx} cy={cy} r={r} fill="none" stroke="var(--border-subtle)" strokeWidth="9" />
          <text x={cx} y={14} textAnchor="middle" fontSize="9.5" fill="var(--text-muted)">0h</text>
          <text x={170} y={cy + 3} textAnchor="middle" fontSize="9.5" fill="var(--success)" fontWeight="700">6h</text>
          <text x={cx} y={175} textAnchor="middle" fontSize="9.5" fill="var(--text-muted)">12h</text>
          <text x={11} y={cy + 3} textAnchor="middle" fontSize="9.5" fill="var(--text-muted)">18h</text>

          {arcPath && (
            <path
              d={arcPath}
              fill="none"
              stroke={met ? 'var(--success)' : 'var(--accent)'}
              strokeWidth="9"
              strokeLinecap="round"
            />
          )}
          <circle cx={minX} cy={minY} r="3.5" fill="var(--success)" stroke="var(--bg-surface)" strokeWidth="1.5" />
          <circle cx={mx} cy={my} r="7" fill="var(--bg-surface)" stroke="var(--accent)" strokeWidth="2.5" />
          <text
            x={cx}
            y={cy + 4}
            textAnchor="middle"
            fontSize="26"
            fontWeight="700"
            fill="var(--text-primary)"
            className="font-editorial tabular-nums"
          >
            {safeH}h
          </text>
          <text
            x={cx}
            y={cy + 20}
            textAnchor="middle"
            fontSize="8.5"
            fill={met ? 'var(--success)' : 'var(--warning)'}
            fontWeight="700"
          >
            {met ? '6H MET' : 'DRAG'}
          </text>
        </svg>
      </div>

      {!disabled && (
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onChange(Math.max(0, safeH - 0.5))}
            className="tactile-btn px-2 py-1.5 rounded-lg text-[11px] font-bold"
            style={{ background: 'var(--bg-elevated)' }}
          >
            -0.5h
          </button>
          <input
            type="number"
            aria-label="Sleep hours"
            step="0.5"
            min="0"
            max="24"
            value={safeH}
            onChange={(e) => onChange(Math.min(24, Math.max(0, Number(e.target.value) || 0)))}
            className="flex-1 min-w-0 text-center py-1.5 rounded-lg border text-xs font-bold tabular-nums outline-none"
            style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
          />
          <button
            type="button"
            onClick={() => onChange(Math.min(24, safeH + 0.5))}
            className="tactile-btn px-2 py-1.5 rounded-lg text-[11px] font-bold"
            style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
          >
            +0.5h
          </button>
        </div>
      )}
    </SurfaceCard>
  );
}
