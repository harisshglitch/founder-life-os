import { Star } from 'lucide-react';
import { CLAY_MOODS, ClayMoodPicker } from '../../components/ClayMoodPicker';
import { SurfaceCard } from '../../components/SurfaceCard';

interface MoodRatingCardProps {
  mood: string;
  dayRating: number;
  energyLevel?: number;
  dayNote: string;
  disabled: boolean;
  onChangeMood: (moodId: string) => void;
  onChangeRating: (rating: number) => void;
  onChangeEnergy?: (level: number) => void;
  onChangeNote: (note: string) => void;
}

const ENERGY_LABELS = ['Unrated', 'Drained', 'Low', 'Steady', 'Energized', 'Peak'];

export function MoodRatingCard({
  mood,
  dayRating,
  energyLevel = 0,
  dayNote,
  disabled,
  onChangeMood,
  onChangeRating,
  onChangeEnergy,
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
