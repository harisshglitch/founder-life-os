import { Droplets } from 'lucide-react';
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
  const fillPct = Math.min(100, (safeL / 4.0) * 100);
  const left = Math.max(0, Number((THRESHOLDS.waterL - safeL).toFixed(1)));

  return (
    <SurfaceCard className="p-5 flex flex-col justify-between gap-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Droplets className="w-4 h-4 shrink-0" style={{ color: '#4c9ad4' }} />
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.14em]" style={{ color: 'var(--accent)' }}>
              Water Intake
            </p>
            <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
              Min 3.0 L to tick off
            </p>
          </div>
        </div>
        <span
          className="px-2.5 py-0.5 rounded-full text-[10px] font-bold tabular-nums"
          style={{
            background: met ? 'rgba(47, 133, 90, 0.16)' : 'var(--bg-elevated)',
            color: met ? 'var(--success)' : 'var(--text-muted)',
          }}
        >
          {met ? 'Met' : `${left}L left`}
        </span>
      </div>

      <div className="flex items-center justify-around gap-4 py-1">
        {/* Illustrated Glass with 3.0L Waterline */}
        <div
          className="w-[66px] h-[98px] rounded-b-2xl rounded-t-md border-2 relative overflow-hidden"
          style={{ borderColor: 'var(--border-strong)', background: 'var(--bg-elevated)' }}
          aria-hidden="true"
        >
          <div
            className="absolute bottom-0 inset-x-0 transition-all duration-500"
            style={{
              height: `${fillPct}%`,
              background: met
                ? 'linear-gradient(180deg, #62c295 0%, #2f855a 100%)'
                : 'linear-gradient(180deg, #74bbea 0%, #3b7eb6 100%)',
            }}
          />
          <div
            className="pointer-events-none absolute inset-x-0 border-t border-dashed flex justify-end"
            style={{ bottom: '75%', borderColor: 'var(--text-primary)' }}
          >
            <span
              className="text-[8px] px-1 font-bold"
              style={{ background: 'var(--bg-surface)', color: 'var(--text-primary)' }}
            >
              3L
            </span>
          </div>
        </div>

        <div className="flex flex-col items-center gap-2">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={disabled}
              aria-label="-0.5L water"
              onClick={() => onChange(Math.max(0, Number((safeL - 0.5).toFixed(1))))}
              className="px-2.5 py-1.5 rounded-lg text-xs font-bold disabled:opacity-40"
              style={{ background: 'var(--bg-elevated)' }}
            >
              -0.5L
            </button>
            <input
              type="number"
              aria-label="Water liters"
              step="0.1"
              min="0"
              disabled={disabled}
              value={safeL}
              onChange={(e) => onChange(Math.max(0, Number(e.target.value) || 0))}
              className="w-16 text-center py-1.5 rounded-lg border text-sm font-bold tabular-nums outline-none disabled:opacity-60"
              style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
            />
            <button
              type="button"
              disabled={disabled}
              onClick={() => onChange(Number((safeL + 0.5).toFixed(1)))}
              className="px-2.5 py-1.5 rounded-lg text-xs font-bold disabled:opacity-40"
              style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
            >
              +0.5L
            </button>
          </div>
          <span className="text-[11px] font-medium tabular-nums" style={{ color: 'var(--text-muted)' }}>
            {safeL} Liters
          </span>
        </div>
      </div>
    </SurfaceCard>
  );
}
