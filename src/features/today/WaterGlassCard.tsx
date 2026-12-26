import { Check, Droplets } from 'lucide-react';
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
  const unitLabel = safeL === 1 ? 'Liter' : 'Liters';

  return (
    <SurfaceCard
      bento
      met={met}
      tileIndex={0}
      className="p-3.5 flex flex-col justify-between gap-2.5 min-h-[192px]"
    >
      <div className="flex items-start justify-between gap-1.5">
        <div className="flex items-center gap-1.5 min-w-0">
          <span
            className="w-7 h-7 rounded-xl flex items-center justify-center shrink-0"
            style={{ background: 'rgba(76, 154, 212, 0.14)', color: '#4c9ad4' }}
          >
            <Droplets className="w-3.5 h-3.5" />
          </span>
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-[0.12em] truncate" style={{ color: 'var(--accent)' }}>
              Water
            </p>
            <p className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
              Min 3.0 L
            </p>
          </div>
        </div>
        <span
          className={`px-2 py-0.5 rounded-full text-[10px] font-bold tabular-nums inline-flex items-center gap-0.5 shrink-0 ${met ? 'met-pop' : ''}`}
          style={{
            background: met ? 'var(--success-soft)' : 'var(--bg-elevated)',
            color: met ? 'var(--success)' : 'var(--text-muted)',
          }}
        >
          {met && <Check className="w-2.5 h-2.5" />}
          {met ? 'Met' : `${left}L left`}
        </span>
      </div>

      {/* Compact Animated Wave Glass + Big Value */}
      <div className="flex items-center justify-center gap-3.5 py-0.5">
        <div
          className="w-[48px] h-[68px] rounded-b-2xl rounded-t-md border-2 relative overflow-hidden shrink-0"
          style={{ borderColor: 'var(--border-strong)', background: 'var(--bg-elevated)' }}
          aria-hidden="true"
        >
          <div
            className="absolute bottom-0 inset-x-0"
            style={{
              height: `${fillPct}%`,
              transition: 'height 0.55s var(--ease-spring)',
              background: met
                ? 'linear-gradient(180deg, #5cc696 0%, #2f855a 100%)'
                : 'linear-gradient(180deg, #6cb8eb 0%, #3b7eb6 100%)',
            }}
          >
            {fillPct > 4 && (
              <svg
                viewBox="0 0 120 12"
                preserveAspectRatio="none"
                className="water-wave-track absolute -top-[5px] left-0 w-[200%] h-[8px]"
              >
                <path
                  d="M0 6 Q15 0 30 6 T60 6 T90 6 T120 6 L120 12 L0 12 Z"
                  fill={met ? '#77d7ab' : '#8ed0f7'}
                  opacity="0.7"
                />
              </svg>
            )}
          </div>
          <div
            className="pointer-events-none absolute inset-x-0 border-t border-dashed flex justify-end"
            style={{ bottom: '75%', borderColor: 'var(--text-primary)' }}
          >
            <span
              className="text-[7px] px-0.5 font-bold leading-none"
              style={{ background: 'var(--bg-surface)', color: 'var(--text-primary)' }}
            >
              3L
            </span>
          </div>
        </div>

        <div className="text-left">
          <p className="font-editorial text-2xl font-bold tabular-nums leading-none">{safeL}L</p>
          <p className="text-[10px] mt-1 tabular-nums" style={{ color: 'var(--text-muted)' }}>
            {safeL} {unitLabel}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          disabled={disabled}
          aria-label="-0.5L water"
          onClick={() => onChange(Math.max(0, Number((safeL - 0.5).toFixed(1))))}
          className="tactile-btn px-2 py-1.5 rounded-lg text-[11px] font-bold disabled:opacity-40"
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
          className="flex-1 min-w-0 text-center py-1.5 rounded-lg border text-xs font-bold tabular-nums outline-none disabled:opacity-60"
          style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
        />
        <button
          type="button"
          disabled={disabled}
          onClick={() => onChange(Number((safeL + 0.5).toFixed(1)))}
          className="tactile-btn px-2 py-1.5 rounded-lg text-[11px] font-bold disabled:opacity-40"
          style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
        >
          +0.5L
        </button>
      </div>
    </SurfaceCard>
  );
}
