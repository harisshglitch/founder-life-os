import type { CSSProperties } from 'react';

export type GlassSculptureVariant = 'cards' | 'work' | 'lotus' | 'coins' | 'bars';

interface HeroGlassSculptureProps {
  variant: GlassSculptureVariant;
  /** Optional 0..1 lit states for the 4 fanned cards on Today */
  cardLit?: [boolean, boolean, boolean, boolean];
  /** Optional 0..1 progress values for the 4 ascending bars on Goals */
  barHeights?: [number, number, number, number];
}

/**
 * Interactive 3D translucent frosted-glass hero sculptures tuned to adapt cleanly
 * across Meadow, Blush, Summit, and Plum & Gold themes (zero blue lock-in):
 * - 'cards': 4 fanned frosted-glass panes that light up as daily pillars complete
 * - 'work': overlapping 3D frosted workspace sheets
 * - 'lotus': translucent sculpted glass lotus flower for Wellness
 * - 'coins': 3D stacked frosted glass coins for Money
 * - 'bars': ascending 3D frosted glass steps for Goals
 */
export function HeroGlassSculpture({
  variant,
  cardLit = [false, false, false, false],
  barHeights = [0.35, 0.56, 0.78, 1],
}: HeroGlassSculptureProps) {
  if (variant === 'cards') {
    const cards = [
      { label: 'Body', shift: '-46px', lift: '4px', rot: '-22deg', tilt: '-4deg', depth: '5px', z: '0px' },
      { label: 'Study', shift: '-16px', lift: '0px', rot: '-18deg', tilt: '-2deg', depth: '9px', z: '12px' },
      { label: 'Mind', shift: '16px', lift: '-3px', rot: '-14deg', tilt: '0deg', depth: '13px', z: '24px' },
      { label: 'Tasks', shift: '48px', lift: '-6px', rot: '-10deg', tilt: '2deg', depth: '17px', z: '36px' },
    ];

    return (
      <div
        className="relative w-[224px] h-[126px] mx-auto flex items-center justify-center select-none pointer-events-none"
        style={{ perspective: '850px', transformStyle: 'preserve-3d' }}
        aria-hidden="true"
      >
        {cards.map((c, idx) => {
          const lit = cardLit[idx];
          const style = {
            '--card-shift': c.shift,
            '--card-lift': c.lift,
            '--card-rot': c.rot,
            '--card-tilt': c.tilt,
            '--card-depth': c.depth,
            '--card-z': c.z,
            transform: `translate3d(${c.shift}, ${c.lift}, ${c.z}) rotateY(${c.rot}) rotateZ(${c.tilt})`,
            background: lit ? 'var(--glass-card-lit-bg)' : 'var(--glass-card-bg)',
            border: lit
              ? '1.5px solid var(--accent)'
              : '1px solid var(--glass-card-border)',
            boxShadow: lit
              ? '0 16px 32px color-mix(in srgb, var(--accent) 28%, transparent), inset 0 1px 1px var(--tile-inset-highlight)'
              : 'var(--glass-card-shadow)',
          } as CSSProperties;

          return (
            <div
              key={c.label}
              className="glass-deck-card absolute w-[76px] h-[104px] flex flex-col justify-between p-2.5"
              style={style}
            >
              <span
                className="w-2.5 h-2.5 rounded-full"
                style={{
                  background: lit ? 'var(--success)' : 'var(--glass-stroke)',
                  boxShadow: lit ? '0 0 10px var(--success)' : 'none',
                }}
              />
              <span
                className="text-[9px] font-semibold tracking-wider uppercase"
                style={{ color: lit ? 'var(--accent)' : 'var(--text-muted)' }}
              >
                {c.label}
              </span>
            </div>
          );
        })}
      </div>
    );
  }

  if (variant === 'work') {
    return (
      <svg viewBox="0 0 180 116" className="w-[150px] h-[98px] select-none hero-float" aria-hidden="true">
        <defs>
          <linearGradient id="work-glass-a" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.34" />
            <stop offset="100%" stopColor="var(--accent)" stopOpacity="0.1" />
          </linearGradient>
          <linearGradient id="work-glass-b" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="var(--bg-surface)" stopOpacity="0.88" />
            <stop offset="100%" stopColor="var(--accent)" stopOpacity="0.22" />
          </linearGradient>
        </defs>
        <rect x="26" y="18" width="92" height="68" rx="14" transform="rotate(-10 72 52)" fill="url(#work-glass-a)" stroke="var(--glass-stroke)" strokeWidth="1.3" />
        <rect x="54" y="24" width="96" height="70" rx="14" transform="rotate(6 102 59)" fill="url(#work-glass-b)" stroke="var(--glass-stroke)" strokeWidth="1.4" />
        <line x1="70" y1="48" x2="118" y2="53" stroke="var(--accent)" strokeOpacity="0.7" strokeWidth="2.5" strokeLinecap="round" />
        <line x1="68" y1="62" x2="104" y2="66" stroke="var(--text-muted)" strokeOpacity="0.45" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
    );
  }

  if (variant === 'lotus') {
    return (
      <svg viewBox="0 0 180 116" className="w-[154px] h-[100px] select-none hero-float" aria-hidden="true">
        <defs>
          <linearGradient id="lotus-petal" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--bg-surface)" stopOpacity="0.92" />
            <stop offset="55%" stopColor="var(--accent)" stopOpacity="0.38" />
            <stop offset="100%" stopColor="var(--accent)" stopOpacity="0.14" />
          </linearGradient>
        </defs>
        <ellipse cx="90" cy="98" rx="54" ry="8" fill="var(--accent)" opacity="0.16" />
        <path d="M90 92 C52 86 28 66 26 42 C48 44 74 62 90 92 Z" fill="url(#lotus-petal)" stroke="var(--glass-stroke)" strokeWidth="1.1" />
        <path d="M90 92 C128 86 152 66 154 42 C132 44 106 62 90 92 Z" fill="url(#lotus-petal)" stroke="var(--glass-stroke)" strokeWidth="1.1" />
        <path d="M90 92 C60 72 48 42 56 20 C76 32 88 58 90 92 Z" fill="url(#lotus-petal)" stroke="var(--glass-stroke)" strokeWidth="1.2" />
        <path d="M90 92 C120 72 132 42 124 20 C104 32 92 58 90 92 Z" fill="url(#lotus-petal)" stroke="var(--glass-stroke)" strokeWidth="1.2" />
        <path d="M90 94 C72 68 72 34 90 12 C108 34 108 68 90 94 Z" fill="url(#lotus-petal)" stroke="var(--accent)" strokeOpacity="0.65" strokeWidth="1.4" />
      </svg>
    );
  }

  if (variant === 'coins') {
    const layers = [76, 60, 44, 28];
    return (
      <svg viewBox="0 0 180 116" className="w-[148px] h-[98px] select-none hero-float" aria-hidden="true">
        <defs>
          <linearGradient id="coin-top" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="var(--bg-surface)" stopOpacity="0.92" />
            <stop offset="55%" stopColor="var(--accent)" stopOpacity="0.38" />
            <stop offset="100%" stopColor="var(--accent)" stopOpacity="0.14" />
          </linearGradient>
        </defs>
        <ellipse cx="90" cy="100" rx="52" ry="9" fill="var(--accent)" opacity="0.16" />
        {layers.map((y, idx) => (
          <g key={y} transform={`translate(${idx % 2 === 0 ? -3 : 3}, 0)`}>
            <path
              d={`M44 ${y} A46 15 0 0 0 136 ${y} L136 ${y + 11} A46 15 0 0 1 44 ${y + 11} Z`}
              fill="var(--accent)"
              fillOpacity={0.2 + idx * 0.08}
              stroke="var(--glass-stroke)"
              strokeWidth="1.1"
            />
            <ellipse
              cx="90"
              cy={y}
              rx="46"
              ry="15"
              fill="url(#coin-top)"
              stroke="var(--glass-stroke)"
              strokeWidth="1.25"
            />
          </g>
        ))}
      </svg>
    );
  }

  // 'bars' — Ascending 3D frosted glass steps for Goals
  return (
    <svg viewBox="0 0 184 116" className="w-[154px] h-[98px] select-none hero-float" aria-hidden="true">
      <defs>
        <linearGradient id="bar-glass" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--bg-surface)" stopOpacity="0.9" />
          <stop offset="45%" stopColor="var(--accent)" stopOpacity="0.4" />
          <stop offset="100%" stopColor="var(--accent)" stopOpacity="0.14" />
        </linearGradient>
      </defs>
      <ellipse cx="92" cy="104" rx="68" ry="7" fill="var(--accent)" opacity="0.16" />
      {barHeights.map((ratio, idx) => {
        const h = Math.round(28 + Math.min(1, Math.max(0.15, ratio)) * 58);
        const x = 22 + idx * 36;
        const y = 98 - h;
        return (
          <rect
            key={idx}
            x={x}
            y={y}
            width="28"
            height={h}
            rx="8"
            fill="url(#bar-glass)"
            stroke="var(--glass-stroke)"
            strokeWidth="1.25"
          />
        );
      })}
    </svg>
  );
}
