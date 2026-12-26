import { useState } from 'react';
import { Droplet, Minus, Plus } from 'lucide-react';
import { CLAY_MOODS } from '../../components/ClayMoodPicker';
import { SurfaceCard } from '../../components/SurfaceCard';
import { THRESHOLDS } from '../../lib/constants';
import { WaterGlassCard } from './WaterGlassCard';

interface CheckInPanelProps {
  waterL: number;
  mood: string;
  dayRating: number;
  dayNote: string;
  disabled: boolean;
  onChangeWater: (nextL: number) => void;
  onChangeMood: (moodId: string) => void;
  onChangeRating: (rating: number) => void;
  onChangeNote: (note: string) => void;
}

const ENERGY_LABELS = ['Not set', 'Drained', 'Low', 'Steady', 'Energized', 'Peak'];
const DROPLET_SLOTS = [0.5, 1.0, 1.5, 2.0, 2.5, 3.0];

/**
 * Unified right-column "Check in" frosted glass panel inspired by Cobalt 3D OS (00:06-00:13):
 * - 6 clickable water droplets (0.5L each = 3.0L goal) with floating +2 XP pop animation
 * - Compact "+ Pour +0.5L" pill + optional expandable animated pitching glass view
 * - Clean 5-pill Mood strip (Rough..Great)
 * - Circular 1..5 Energy selector synced to dayRating
 */
export function CheckInPanel({
  waterL,
  mood,
  dayRating,
  dayNote,
  disabled,
  onChangeWater,
  onChangeMood,
  onChangeRating,
  onChangeNote,
}: CheckInPanelProps) {
  const [xpPop, setXpPop] = useState<{ idx: number; key: number } | null>(null);
  const [showGlass, setShowGlass] = useState(false);

  const safeL = Math.max(0, Number(waterL) || 0);
  const unitLabel = safeL === 1 ? 'Liter' : 'Liters';
  const waterMet = safeL >= THRESHOLDS.waterL;
  const clampedRating = Math.min(5, Math.max(0, Math.round(dayRating || 0)));
  const activeMood = CLAY_MOODS.find((m) => m.id === mood);

  const handleDropletTap = (targetL: number, idx: number) => {
    if (disabled) return;
    const nextL = safeL === targetL ? Number(Math.max(0, targetL - 0.5).toFixed(1)) : targetL;
    onChangeWater(nextL);
    if (nextL > safeL) {
      setXpPop({ idx, key: Date.now() });
    }
  };

  return (
    <div className="space-y-4">
      <SurfaceCard bento tilt3d tileIndex={1} className="p-5 rounded-[24px] space-y-4">
        <div className="flex items-center justify-between gap-2 relative z-10">
          <h2 className="font-editorial text-xl font-semibold leading-tight">Check in</h2>
          <button
            type="button"
            onClick={() => setShowGlass((v) => !v)}
            className="tactile-btn text-[11px] font-semibold px-2.5 py-1 rounded-full border"
            style={{
              background: showGlass ? 'var(--accent-soft)' : 'var(--bg-elevated)',
              borderColor: showGlass ? 'var(--accent)' : 'var(--border-subtle)',
              color: showGlass ? 'var(--accent)' : 'var(--text-muted)',
            }}
          >
            {showGlass ? 'Hide pitcher' : 'Pitcher view'}
          </button>
        </div>

        {/* 1. WATER — Interactive +2 XP Glass Droplets (00:12-00:13) */}
        <div className="space-y-2.5 relative z-10">
          <div className="flex items-center justify-between text-xs tabular-nums">
            <span className="font-semibold">Water</span>
            <span style={{ color: waterMet ? 'var(--success)' : 'var(--text-muted)' }}>
              {safeL} {unitLabel} / 3.0 L
            </span>
          </div>

          <div
            className="flex items-center justify-between gap-1.5 py-1"
            role="group"
            aria-label="Water droplets (0.5L each)"
          >
            {DROPLET_SLOTS.map((slotL, idx) => {
              const filled = safeL >= slotL;
              const isPopping = xpPop?.idx === idx;
              return (
                <button
                  key={slotL}
                  type="button"
                  disabled={disabled}
                  aria-label={`Set water to ${slotL} liters`}
                  onClick={() => handleDropletTap(slotL, idx)}
                  className={`tactile-btn relative flex-1 h-10 rounded-xl flex items-center justify-center border disabled:opacity-55 ${
                    filled ? 'met-pop' : ''
                  }`}
                  style={
                    filled
                      ? {
                          background: waterMet ? 'var(--success-soft)' : 'var(--accent-soft)',
                          borderColor: waterMet ? 'var(--success)' : 'var(--accent)',
                          color: waterMet ? 'var(--success)' : 'var(--accent)',
                        }
                      : {
                          background: 'var(--bg-elevated)',
                          borderColor: 'var(--border-subtle)',
                          color: 'var(--text-muted)',
                        }
                  }
                >
                  {isPopping && (
                    <span
                      key={xpPop.key}
                      aria-hidden="true"
                      className="droplet-xp-pop"
                      style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
                    >
                      +2 XP
                    </span>
                  )}
                  <Droplet
                    className="w-4 h-4"
                    style={{ fill: filled ? 'currentColor' : 'none' }}
                  />
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={disabled || safeL <= 0}
              aria-label="-0.5L water"
              onClick={() => onChangeWater(Math.max(0, Number((safeL - 0.5).toFixed(1))))}
              className="tactile-btn w-9 h-9 rounded-full flex items-center justify-center shrink-0 disabled:opacity-35"
              style={{ background: 'var(--bg-elevated)', color: 'var(--text-primary)' }}
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              disabled={disabled}
              onClick={() => {
                const nextL = Number((safeL + 0.5).toFixed(1));
                const popIdx = Math.min(DROPLET_SLOTS.length - 1, Math.max(0, Math.round(nextL / 0.5) - 1));
                setXpPop({ idx: popIdx, key: Date.now() });
                onChangeWater(nextL);
              }}
              className="tactile-btn flex-1 h-9 rounded-full text-xs font-semibold flex items-center justify-center gap-1.5 disabled:opacity-45"
              style={{
                background: waterMet ? 'var(--success)' : 'var(--water-btn)',
                color: '#ffffff',
              }}
            >
              <Plus className="w-3.5 h-3.5" />
              Pour +0.5L
            </button>
          </div>
        </div>

        {/* 2. MOOD — Sleek 5-Pill Strip (00:07, 00:12) */}
        <div
          className="pt-3 border-t space-y-2 relative z-10"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold">Mood</span>
            <span style={{ color: activeMood ? 'var(--accent)' : 'var(--text-muted)' }}>
              {activeMood ? activeMood.label : 'Not set'}
            </span>
          </div>
          <div className="grid grid-cols-5 gap-1.5">
            {CLAY_MOODS.map((m) => {
              const selected = mood === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  disabled={disabled}
                  aria-label={`Mood ${m.label}`}
                  onClick={() => onChangeMood(selected ? '' : m.id)}
                  className="tactile-btn py-1.5 px-1 rounded-xl border text-[11px] font-medium flex flex-col items-center gap-1 disabled:opacity-55"
                  style={
                    selected
                      ? {
                          background: 'var(--accent-soft)',
                          borderColor: 'var(--accent)',
                          color: 'var(--text-primary)',
                          fontWeight: 600,
                        }
                      : {
                          background: 'var(--bg-elevated)',
                          borderColor: 'var(--border-subtle)',
                          color: 'var(--text-muted)',
                        }
                  }
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full"
                    style={{ background: m.deep }}
                  />
                  <span>{m.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 3. ENERGY — Circular 1 2 3 4 5 Buttons (00:07, 00:12-00:13) */}
        <div
          className="pt-3 border-t space-y-2 relative z-10"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold">Energy &amp; Day rating</span>
            <span style={{ color: clampedRating > 0 ? 'var(--accent)' : 'var(--text-muted)' }}>
              {ENERGY_LABELS[clampedRating]}
            </span>
          </div>
          <div className="grid grid-cols-5 gap-2" role="group" aria-label="Energy rating 1 to 5">
            {[1, 2, 3, 4, 5].map((n) => {
              const selected = clampedRating === n;
              const filled = n <= clampedRating;
              return (
                <button
                  key={n}
                  type="button"
                  disabled={disabled}
                  aria-label={`Day rating ${n}`}
                  onClick={() => onChangeRating(selected ? 0 : n)}
                  className={`tactile-btn h-9 rounded-full border text-xs font-bold tabular-nums disabled:opacity-55 ${
                    selected ? 'met-pop' : ''
                  }`}
                  style={
                    selected
                      ? {
                          background: 'var(--accent)',
                          borderColor: 'var(--accent)',
                          color: 'var(--accent-ink)',
                        }
                      : filled
                        ? {
                            background: 'var(--accent-soft)',
                            borderColor: 'color-mix(in srgb, var(--accent) 45%, transparent)',
                            color: 'var(--text-primary)',
                          }
                        : {
                            background: 'var(--bg-elevated)',
                            borderColor: 'var(--border-subtle)',
                            color: 'var(--text-muted)',
                          }
                  }
                >
                  {n}
                </button>
              );
            })}
          </div>
        </div>

        <input
          disabled={disabled}
          placeholder="One quiet line about today..."
          value={dayNote}
          onChange={(e) => onChangeNote(e.target.value)}
          className="relative z-10 w-full px-3.5 py-2 rounded-xl border text-base sm:text-xs outline-none disabled:opacity-60"
          style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
        />
      </SurfaceCard>

      {showGlass && (
        <div className="drawer-reveal">
          <WaterGlassCard waterL={safeL} disabled={disabled} onChange={onChangeWater} />
        </div>
      )}
    </div>
  );
}
