export interface ClayMoodOption {
  id: string;
  label: string;
  light: string;
  mid: string;
  deep: string;
  stroke: string;
  mouth: string;
}

export const CLAY_MOODS: ClayMoodOption[] = [
  {
    id: 'rough',
    label: 'Rough',
    light: '#fce1de',
    mid: '#f2bdb7',
    deep: '#df948c',
    stroke: '#7e312c',
    mouth: 'M11 23 Q16 18 21 23',
  },
  {
    id: 'low',
    label: 'Low',
    light: '#feecd8',
    mid: '#f6d5b1',
    deep: '#e3b27f',
    stroke: '#854f22',
    mouth: 'M12 22 Q16 20 20 22',
  },
  {
    id: 'okay',
    label: 'Okay',
    light: '#fef6d5',
    mid: '#f5e49d',
    deep: '#dfc669',
    stroke: '#7a621c',
    mouth: 'M12 21 L20 21',
  },
  {
    id: 'good',
    label: 'Good',
    light: '#e6f7e8',
    mid: '#c6e8cb',
    deep: '#98cea1',
    stroke: '#276643',
    mouth: 'M11 19 Q16 24 21 19',
  },
  {
    id: 'great',
    label: 'Great',
    light: '#dcf5ec',
    mid: '#b0e3d2',
    deep: '#7bc6ad',
    stroke: '#195c47',
    mouth: 'M10 18 Q16 26 22 18',
  },
];

interface ClayMoodPickerProps {
  value: string;
  disabled?: boolean;
  idPrefix: string;
  onChange: (moodId: string) => void;
}

export function ClayMoodPicker({ value, disabled = false, idPrefix, onChange }: ClayMoodPickerProps) {
  return (
    <div className="flex items-center justify-between gap-1.5">
      {CLAY_MOODS.map((m) => {
        const selected = value === m.id;
        const gradId = `${idPrefix}-clay-${m.id}`;
        return (
          <button
            key={m.id}
            type="button"
            disabled={disabled}
            data-selected={String(selected)}
            aria-label={`Mood ${m.label}`}
            onClick={() => onChange(selected ? '' : m.id)}
            className="mood-orb-btn tactile-btn flex flex-col items-center gap-1.5 disabled:opacity-60"
          >
            <span
              className={`mood-orb-3d w-10 h-10 rounded-full flex items-center justify-center ${selected ? 'met-pop' : ''}`}
              style={{
                outline: selected ? '2px solid var(--accent)' : 'none',
                outlineOffset: '2px',
                opacity: value && !selected ? 0.56 : 1,
              }}
            >
              <svg viewBox="0 0 32 32" className="w-10 h-10" aria-hidden="true">
                <defs>
                  <radialGradient id={gradId} cx="32%" cy="28%" r="72%">
                    <stop offset="0%" stopColor={m.light} />
                    <stop offset="58%" stopColor={m.mid} />
                    <stop offset="100%" stopColor={m.deep} />
                  </radialGradient>
                </defs>
                <circle cx="16" cy="16" r="14.5" fill={`url(#${gradId})`} />
                <ellipse
                  cx="11.5"
                  cy="8.5"
                  rx="4.2"
                  ry="2.1"
                  transform="rotate(-24 11.5 8.5)"
                  fill="#ffffff"
                  opacity="0.52"
                />
                <circle cx="11.5" cy="14" r="1.45" fill={m.stroke} />
                <circle cx="20.5" cy="14" r="1.45" fill={m.stroke} />
                <path
                  d={m.mouth}
                  fill="none"
                  stroke={m.stroke}
                  strokeWidth="1.75"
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
  );
}
