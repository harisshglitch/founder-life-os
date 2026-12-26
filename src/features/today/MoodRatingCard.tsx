import { Star } from 'lucide-react';
import { SurfaceCard } from '../../components/SurfaceCard';

interface MoodRatingCardProps {
  mood: string;
  dayRating: number;
  dayNote: string;
  disabled: boolean;
  onChangeMood: (moodId: string) => void;
  onChangeRating: (rating: number) => void;
  onChangeNote: (note: string) => void;
}

const ILLUSTRATED_MOODS = [
  { id: 'rough', label: 'Rough', fill: '#f4c7c3', stroke: '#8c3b36', mouth: 'M11 23 Q16 18 21 23' },
  { id: 'low', label: 'Low', fill: '#f8dfc4', stroke: '#915b2b', mouth: 'M12 22 Q16 20 20 22' },
  { id: 'okay', label: 'Okay', fill: '#f7ebb8', stroke: '#876f22', mouth: 'M12 21 L20 21' },
  { id: 'good', label: 'Good', fill: '#d6ecd8', stroke: '#2f724d', mouth: 'M11 19 Q16 24 21 19' },
  { id: 'great', label: 'Great', fill: '#c6e8dc', stroke: '#1f6b53', mouth: 'M10 18 Q16 26 22 18' },
];

export function MoodRatingCard({
  mood,
  dayRating,
  dayNote,
  disabled,
  onChangeMood,
  onChangeRating,
  onChangeNote,
}: MoodRatingCardProps) {
  const activeMood = ILLUSTRATED_MOODS.find((m) => m.id === mood);

  return (
    <SurfaceCard bento tileIndex={3} className="p-5 space-y-4 rounded-[24px]">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-editorial text-xl font-semibold leading-tight">How do you feel?</h2>
        {activeMood && (
          <span className="text-xs font-medium" style={{ color: 'var(--accent)' }}>
            Feeling {activeMood.label.toLowerCase()}
          </span>
        )}
      </div>

      {/* 5 Illustrated SoftHour Pastel Mood Faces */}
      <div className="flex items-center justify-between gap-1.5">
        {ILLUSTRATED_MOODS.map((m) => {
          const selected = mood === m.id;
          return (
            <button
              key={m.id}
              type="button"
              disabled={disabled}
              aria-label={`Mood ${m.label}`}
              onClick={() => onChangeMood(selected ? '' : m.id)}
              className="tactile-btn flex flex-col items-center gap-1.5 disabled:opacity-60"
            >
              <span
                className={`w-10 h-10 rounded-full flex items-center justify-center transition ${selected ? 'met-pop' : ''}`}
                style={{
                  outline: selected ? '2px solid var(--accent)' : 'none',
                  outlineOffset: '2px',
                  opacity: mood && !selected ? 0.55 : 1,
                }}
              >
                <svg viewBox="0 0 32 32" className="w-10 h-10" aria-hidden="true">
                  <circle cx="16" cy="16" r="14.5" fill={m.fill} />
                  <circle cx="11.5" cy="13.5" r="1.4" fill={m.stroke} />
                  <circle cx="20.5" cy="13.5" r="1.4" fill={m.stroke} />
                  <path
                    d={m.mouth}
                    fill="none"
                    stroke={m.stroke}
                    strokeWidth="1.7"
                    strokeLinecap="round"
                  />
                </svg>
              </span>
              <span
                className="text-[10px] font-medium"
                style={{ color: selected ? 'var(--text-primary)' : 'var(--text-muted)' }}
              >
                {m.label}
              </span>
            </button>
          );
        })}
      </div>

      {/* Calm Day Rating Row */}
      <div
        className="pt-3 border-t flex items-center justify-between gap-2"
        style={{ borderColor: 'var(--border-subtle)' }}
      >
        <span className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
          Day rating
        </span>
        <div className="flex items-center gap-1">
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              disabled={disabled}
              aria-label={`Day rating ${n}`}
              onClick={() => onChangeRating(n)}
              className="tactile-btn p-0.5 disabled:opacity-60"
            >
              <Star
                className="w-4 h-4"
                style={{
                  fill: n <= dayRating ? 'var(--accent)' : 'none',
                  color: n <= dayRating ? 'var(--accent)' : 'var(--border-strong)',
                }}
              />
            </button>
          ))}
        </div>
      </div>

      <input
        disabled={disabled}
        placeholder="One quiet line about today..."
        value={dayNote}
        onChange={(e) => onChangeNote(e.target.value)}
        className="w-full px-3.5 py-2 rounded-xl border text-base sm:text-xs outline-none disabled:opacity-60"
        style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
      />
    </SurfaceCard>
  );
}
