import { SurfaceCard } from '../../components/SurfaceCard';

interface FocusTreeCardProps {
  avgCorePct7d: number;
}

export function FocusTreeCard({ avgCorePct7d }: FocusTreeCardProps) {
  const stage =
    avgCorePct7d >= 85
      ? { level: 5, name: 'Full Canopy', leaves: 12, blooms: 6 }
      : avgCorePct7d >= 65
        ? { level: 4, name: 'Blooming Tree', leaves: 9, blooms: 3 }
        : avgCorePct7d >= 45
          ? { level: 3, name: 'Young Sapling', leaves: 6, blooms: 0 }
          : avgCorePct7d >= 20
            ? { level: 2, name: 'Sprout', leaves: 3, blooms: 0 }
            : { level: 1, name: 'Seedling', leaves: 1, blooms: 0 };

  const leafCoords = [
    [90, 56], [70, 64], [110, 64], [60, 82], [120, 82], [80, 44],
    [102, 44], [52, 98], [128, 98], [90, 34], [72, 76], [108, 76],
  ];
  const bloomCoords = [
    [76, 54], [104, 56], [90, 40], [64, 86], [116, 86], [90, 68],
  ];

  return (
    <SurfaceCard bento tileIndex={10} className="p-3.5 flex flex-col justify-between gap-1.5">
      <div className="flex items-center justify-between gap-1">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.14em]" style={{ color: 'var(--accent)' }}>
            Focus Forest
          </p>
          <p className="text-[11px] font-semibold">
            Lv.{stage.level} · {stage.name}
          </p>
        </div>
        <span className="text-[11px] font-bold tabular-nums" style={{ color: 'var(--success)' }}>
          {avgCorePct7d}%
        </span>
      </div>

      <svg viewBox="0 0 180 135" className="w-full max-w-[140px] mx-auto block" aria-hidden="true">
        <ellipse cx="90" cy="122" rx="56" ry="9" fill="var(--accent-soft)" />
        <path
          d={
            stage.level === 1
              ? 'M90 120 Q90 108 90 100'
              : 'M90 120 Q88 94 90 70 M90 92 Q74 82 66 74 M90 88 Q106 80 114 72'
          }
          stroke="#7b5842"
          strokeWidth={stage.level >= 3 ? 6 : 3.5}
          strokeLinecap="round"
          fill="none"
        />
        <g className={stage.level >= 2 ? 'canopy-sway' : undefined}>
          {leafCoords.slice(0, stage.leaves).map(([cx, cy], i) => (
            <circle
              key={i}
              cx={cx}
              cy={stage.level === 1 ? 98 : cy}
              r={stage.level === 1 ? 8 : 14}
              fill={i % 2 === 0 ? '#5b9e72' : '#79b88c'}
              opacity="0.92"
            />
          ))}
          {bloomCoords.slice(0, stage.blooms).map(([cx, cy], i) => (
            <circle key={i} cx={cx} cy={cy} r="4" fill="#f3a6b2" />
          ))}
        </g>
      </svg>

      <p className="text-[10px] text-center italic font-editorial" style={{ color: 'var(--text-muted)' }}>
        Consistency, not intensity.
      </p>
    </SurfaceCard>
  );
}
