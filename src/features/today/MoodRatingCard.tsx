import { Star } from 'lucide-react';
import { CLAY_MOODS, ClayMoodPicker } from '../../components/ClayMoodPicker';
import { SurfaceCard } from '../../components/SurfaceCard';
import { SLIP_REASONS } from '../../lib/constants';
import type { SlipReasonId } from '../../types/domain';

interface MoodRatingCardProps {
  mood: string;
  dayRating: number;
  energyLevel?: number;
  slipReason?: SlipReasonId;
  dayNote: string;
  disabled: boolean;
  onChangeMood: (moodId: string) => void;
  onChangeRating: (rating: number) => void;
  onChangeEnergy?: (level: number) => void;
  onChangeSlipReason?: (reason: SlipReasonId) => void;
  onChangeNote: (note: string) => void;
}

const ENERGY_LABELS = ['Unrated', 'Drained', 'Low', 'Steady', 'Energized', 'Peak'];

export function MoodRatingCard({
  mood,
  dayRating,
  energyLevel = 0,
  slipReason = '',
  dayNote,
  disabled,
  onChangeMood,
  onChangeRating,
  onChangeEnergy,
  onChangeSlipReason,
  onChangeNote,
}: MoodRatingCardProps) {
  const activeMood = CLAY_MOODS.find((m) => m.id === mood);
  const clampedRating = Math.min(5, Math.max(0, Math.round(dayRating || 0)));
  const clampedEnergy = Math.min(5, Math.max(0, Math.round(energyLevel || 0)));

  return (
    <SurfaceCard bento tilt3d tileIndex={3} className="p-5 space-y-4 rounded-[24px]">
      <div className="flex items-center justify-between gap-2 relative z-10">
        <h2 className="font-editorial text-xl font-semibold leading-tight">How do you feel?</h2>
        {activeMood && (
          <span className="text-xs font-medium" style={{ color: 'var(--accent)' }}>
            Feeling {activeMood.label.toLowerCase()}
          </span>
        )}
      </div>

      {/* 5 Soft 3D Clay Emotion Spheres */}
      <div className="relative z-10">
        <ClayMoodPicker value={mood} disabled={disabled} idPrefix="today" onChange={onChangeMood} />
      </div>

      {/* SoftHour "How's your energy?" Smooth Gradient Slider + Day Rating Stars */}
      <div
        className="pt-3 border-t space-y-2.5 relative z-10"
        style={{ borderColor: 'var(--border-subtle)' }}
      >
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor="today-energy-slider"
            className="text-xs font-medium"
            style={{ color: 'var(--text-muted)' }}
          >
            How&apos;s your energy?
          </label>
          <span className="text-[11px] font-semibold" style={{ color: 'var(--accent)' }}>
            {ENERGY_LABELS[clampedEnergy]}
          </span>
        </div>

        <input
          id="today-energy-slider"
          type="range"
          min="0"
          max="5"
          step="1"
          disabled={disabled || !onChangeEnergy}
          value={clampedEnergy}
          aria-valuetext={ENERGY_LABELS[clampedEnergy]}
          onChange={(e) => onChangeEnergy?.(Number(e.target.value))}
          className="energy-slider w-full disabled:opacity-60"
        />

        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
            Day rating
          </span>
          <div className="flex items-center gap-1">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                disabled={disabled}
                aria-label={`Day rating ${n}`}
                onClick={() => onChangeRating(n === clampedRating ? 0 : n)}
                className="tactile-btn p-0.5 disabled:opacity-60"
              >
                <Star
                  className="w-4 h-4"
                  style={{
                    fill: n <= clampedRating ? 'var(--accent)' : 'none',
                    color: n <= clampedRating ? 'var(--accent)' : 'var(--border-strong)',
                  }}
                />
              </button>
            ))}
          </div>
        </div>
      </div>

      {onChangeSlipReason && (
        <div className="pt-2.5 border-t space-y-2 relative z-10" style={{ borderColor: 'var(--border-subtle)' }}>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium" style={{ color: 'var(--text-muted)' }}>
              Main friction today (optional)
            </span>
            {slipReason && !disabled && (
              <button
                type="button"
                onClick={() => onChangeSlipReason('')}
                className="text-[10px] font-semibold hover:underline"
                style={{ color: 'var(--text-muted)' }}
              >
                Clear
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Main friction today">
            {SLIP_REASONS.map((r) => {
              const active = slipReason === r.id;
              return (
                <button
                  key={r.id}
                  type="button"
                  disabled={disabled}
                  aria-pressed={active}
                  onClick={() => onChangeSlipReason(active ? '' : r.id)}
                  className="tactile-btn px-2.5 py-1 rounded-full text-[11px] font-medium border disabled:opacity-60"
                  style={
                    active
                      ? {
                          background: 'color-mix(in srgb, var(--warning) 18%, var(--bg-elevated))',
                          borderColor: 'var(--warning)',
                          color: 'var(--text-primary)',
                        }
                      : {
                          background: 'var(--bg-elevated)',
                          borderColor: 'var(--border-subtle)',
                          color: 'var(--text-muted)',
                        }
                  }
                >
                  {r.label}
                </button>
              );
            })}
          </div>
        </div>
      )}

      <input
        disabled={disabled}
        placeholder="One quiet line about today..."
        value={dayNote}
        onChange={(e) => onChangeNote(e.target.value)}
        className="relative z-10 w-full px-3.5 py-2 rounded-xl border text-base sm:text-xs outline-none disabled:opacity-60"
        style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
      />
    </SurfaceCard>
  );
}
