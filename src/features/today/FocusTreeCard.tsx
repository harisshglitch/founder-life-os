import { applyCardTilt3D, resetCardTilt3D } from '../../lib/tilt3d';

interface FocusTreeCardProps {
  avgCorePct7d: number;
  xpEarned30d?: number;
}

const CANOPY_CLUSTERS = [
  { cx: 112, cy: 62, r: 22, fill: '#6da87e' },
  { cx: 82, cy: 70, r: 20, fill: '#5b9970' },
  { cx: 142, cy: 70, r: 20, fill: '#5b9970' },
  { cx: 66, cy: 90, r: 17, fill: '#79b58b' },
  { cx: 158, cy: 88, r: 17, fill: '#79b58b' },
  { cx: 96, cy: 48, r: 18, fill: '#82be94' },
  { cx: 130, cy: 48, r: 18, fill: '#82be94' },
  { cx: 112, cy: 38, r: 16, fill: '#90c9a1' },
  { cx: 80, cy: 84, r: 15, fill: '#6ca87d' },
  { cx: 144, cy: 84, r: 15, fill: '#6ca87d' },
];

const BLOSSOMS = [
  { cx: 90, cy: 56, r: 7, fill: '#f6c2cc' },
  { cx: 126, cy: 52, r: 7.5, fill: '#f4b3c0' },
  { cx: 108, cy: 40, r: 6.5, fill: '#fae0e5' },
  { cx: 74, cy: 78, r: 6.5, fill: '#f4b3c0' },
  { cx: 148, cy: 76, r: 7, fill: '#f6c2cc' },
  { cx: 114, cy: 68, r: 6.5, fill: '#fae0e5' },
  { cx: 98, cy: 76, r: 6, fill: '#f4b3c0' },
  { cx: 134, cy: 68, r: 6, fill: '#f6c2cc' },
];

const FALLING_PETALS = [
  { cx: 78, cy: 102, delay: '0s' },
  { cx: 136, cy: 98, delay: '1.8s' },
  { cx: 106, cy: 92, delay: '3.4s' },
];

export function FocusTreeCard({ avgCorePct7d, xpEarned30d = 0 }: FocusTreeCardProps) {
  const level = Math.max(1, Math.floor(xpEarned30d / 100) + 1);
  const xpInLevel = xpEarned30d % 100;
  const xpRemaining = 100 - xpInLevel;

  const stage =
    avgCorePct7d >= 80 || level >= 5
      ? { name: 'Blossoming Canopy', clusters: 10, blossoms: 8 }
      : avgCorePct7d >= 60 || level >= 4
        ? { name: 'Blooming Tree', clusters: 8, blossoms: 5 }
        : avgCorePct7d >= 40 || level >= 3
          ? { name: 'Young Sapling', clusters: 6, blossoms: 2 }
          : avgCorePct7d >= 15 || level >= 2
            ? { name: 'Growing Sprout', clusters: 3, blossoms: 0 }
            : { name: 'Seedling', clusters: 1, blossoms: 0 };

  return (
    <article
      onPointerMove={(e) => applyCardTilt3D(e, 4.5)}
      onPointerLeave={resetCardTilt3D}
      className="surface-card bento-tile card-3d rounded-[24px] p-5 flex flex-col justify-between gap-2.5"
      style={{ backgroundColor: 'var(--forest-card-bg)' }}
    >
      <div className="flex items-start justify-between gap-2 relative z-10">
        <div>
          <h3 className="font-editorial text-lg font-semibold leading-tight">Focus Forest</h3>
          <p className="text-xs mt-0.5 tabular-nums" style={{ color: 'var(--text-muted)' }}>
            Level {level} · {stage.name}
          </p>
        </div>
        <span className="text-xs font-semibold tabular-nums" style={{ color: 'var(--success)' }}>
          {avgCorePct7d}% 7d
        </span>
      </div>

      {/* SoftHour Lush Painterly Blossoming Tree */}
      <svg viewBox="0 0 224 156" className="w-full max-w-[204px] mx-auto block relative z-10 depth-3d-mid" aria-hidden="true">
        <defs>
          <radialGradient id="forest-meadow-shadow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#5b9970" stopOpacity="0.32" />
            <stop offset="100%" stopColor="#5b9970" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Soft Mossy Ground Mound */}
        <ellipse cx="112" cy="142" rx="74" ry="11" fill="url(#forest-meadow-shadow)" />

        {/* Organic Branching Trunk */}
        <path
          d={
            stage.clusters <= 1
              ? 'M112 140 Q112 124 112 110'
              : 'M108 140 Q110 112 112 82 M115 140 Q114 114 112 82 M111 106 Q92 94 78 82 M113 102 Q132 90 146 80 M112 86 Q102 72 94 60 M112 84 Q124 70 132 58'
          }
          stroke="#75523d"
          strokeWidth={stage.clusters >= 6 ? 5.5 : 3.5}
          strokeLinecap="round"
          fill="none"
        />

        {/* Swaying Layered Canopy + Cherry Blossoms */}
        <g className={stage.clusters >= 3 ? 'canopy-sway' : undefined}>
          {CANOPY_CLUSTERS.slice(0, stage.clusters).map((c, i) => (
            <circle
              key={i}
              cx={stage.clusters === 1 ? 112 : c.cx}
              cy={stage.clusters === 1 ? 104 : c.cy}
              r={stage.clusters === 1 ? 11 : c.r}
              fill={c.fill}
              opacity="0.92"
            />
          ))}

          {BLOSSOMS.slice(0, stage.blossoms).map((b, i) => (
            <g key={`bl-${i}`}>
              <circle cx={b.cx} cy={b.cy} r={b.r} fill={b.fill} opacity="0.94" />
              <circle cx={b.cx - 1.5} cy={b.cy - 1.5} r={b.r * 0.32} fill="#fff7f9" opacity="0.85" />
            </g>
          ))}
        </g>

        {/* Gently Drifting Falling Petals (when tree has blooms) */}
        {stage.blossoms > 0 &&
          FALLING_PETALS.map((p, idx) => (
            <ellipse
              key={idx}
              cx={p.cx}
              cy={p.cy}
              rx="3.2"
              ry="1.9"
              fill="#f6bcc7"
              className="petal-drift"
              style={{ animationDelay: p.delay }}
            />
          ))}
      </svg>

      {/* SoftHour XP Progress Bar */}
      <div className="space-y-1 relative z-10">
        <div
          className="w-full h-1.5 rounded-full overflow-hidden"
          style={{ background: 'var(--tile-track-bg)' }}
        >
          <div
            className="h-full rounded-full"
            style={{
              width: `${xpInLevel}%`,
              background: 'var(--success)',
              transition: 'width 0.5s var(--ease-spring)',
            }}
          />
        </div>
        <div className="flex items-center justify-between text-[10px] tabular-nums" style={{ color: 'var(--text-muted)' }}>
          <span>{xpInLevel} / 100 XP</span>
          <span>{xpRemaining} XP to Lv.{level + 1}</span>
        </div>
      </div>
    </article>
  );
}
