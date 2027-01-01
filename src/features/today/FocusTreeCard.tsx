import { useState } from 'react';
import { ArrowRight, Flame, Sparkles, Target } from 'lucide-react';
import { applyCardTilt3D, resetCardTilt3D } from '../../lib/tilt3d';
import type { Goal } from '../../types/domain';

interface FocusTreeCardProps {
  avgCorePct7d: number;
  xpEarned30d?: number;
  xpToday?: number;
  strongStreak?: number;
  goals?: Goal[];
  onOpenGoals?: () => void;
}

const CANOPY_CLUSTERS = [
  { cx: 112, cy: 60, r: 24, fill: '#f3adc2' },
  { cx: 80, cy: 68, r: 21, fill: '#e895b0' },
  { cx: 144, cy: 68, r: 21, fill: '#e895b0' },
  { cx: 64, cy: 88, r: 17, fill: '#f6bfd0' },
  { cx: 160, cy: 86, r: 17, fill: '#f6bfd0' },
  { cx: 95, cy: 46, r: 19, fill: '#f9ccd9' },
  { cx: 130, cy: 46, r: 19, fill: '#f9ccd9' },
  { cx: 112, cy: 36, r: 17, fill: '#fce0e8' },
  { cx: 82, cy: 82, r: 15, fill: '#eba0b8' },
  { cx: 142, cy: 82, r: 15, fill: '#eba0b8' },
];

const BLOSSOM_HIGHLIGHTS = [
  { cx: 90, cy: 56, r: 5.5, fill: '#fff3f7' },
  { cx: 126, cy: 52, r: 6, fill: '#fff3f7' },
  { cx: 108, cy: 38, r: 5, fill: '#ffffff' },
  { cx: 74, cy: 78, r: 5, fill: '#ffe8ef' },
  { cx: 148, cy: 76, r: 5.5, fill: '#ffe8ef' },
  { cx: 114, cy: 68, r: 5, fill: '#fff3f7' },
];

const FALLING_PETALS = [
  { cx: 74, cy: 102, delay: '0s' },
  { cx: 138, cy: 98, delay: '1.6s' },
  { cx: 104, cy: 92, delay: '3.2s' },
  { cx: 122, cy: 108, delay: '4.5s' },
];

export function FocusTreeCard({
  avgCorePct7d,
  xpEarned30d = 0,
  xpToday = 0,
  strongStreak = 0,
  goals = [],
  onOpenGoals,
}: FocusTreeCardProps) {
  const [rustleCount, setRustleCount] = useState(0);

  const level = Math.max(1, Math.floor(xpEarned30d / 100) + 1);
  const xpInLevel = xpEarned30d % 100;
  const xpRemaining = 100 - xpInLevel;

  const stage =
    avgCorePct7d >= 80 || level >= 5
      ? { name: 'Full Sakura', clusters: 10, blossoms: 6 }
      : avgCorePct7d >= 60 || level >= 4
        ? { name: 'Blooming Tree', clusters: 8, blossoms: 4 }
        : avgCorePct7d >= 40 || level >= 3
          ? { name: 'Young Blossom', clusters: 6, blossoms: 3 }
          : avgCorePct7d >= 15 || level >= 2
            ? { name: 'Growing Sprout', clusters: 4, blossoms: 1 }
            : { name: 'Seedling', clusters: 2, blossoms: 1 };

  const activeGoals = goals.filter((g) => g.status !== 'completed' && g.progressPct < 100).slice(0, 2);

  return (
    <article
      onPointerMove={(e) => applyCardTilt3D(e, 4.5)}
      onPointerLeave={resetCardTilt3D}
      className="surface-card bento-tile card-3d rounded-[24px] p-5 flex flex-col justify-between gap-3 h-full"
      style={{ backgroundColor: 'var(--forest-card-bg)' }}
    >
      <div className="flex items-start justify-between gap-2 relative z-10">
        <div>
          <h3 className="font-editorial text-lg font-semibold leading-tight">Sakura Companion</h3>
          <p className="text-xs mt-0.5 tabular-nums" style={{ color: 'var(--text-muted)' }}>
            Level {level} · {xpRemaining} XP until next bloom
          </p>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {strongStreak > 0 && (
            <span
              className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[10.5px] font-bold tabular-nums"
              style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}
            >
              <Flame className="w-3 h-3" /> {strongStreak}d
            </span>
          )}
          <span
            className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[10.5px] font-semibold"
            style={{ background: 'var(--success-soft)', color: 'var(--success)' }}
          >
            <Sparkles className="w-2.5 h-2.5" /> {stage.name}
          </span>
        </div>
      </div>

      {/* SoftHour Click-to-Rustle Sakura Tree & Stone Lantern */}
      <button
        type="button"
        aria-label="Rustle cherry blossom tree"
        onClick={() => setRustleCount((c) => c + 1)}
        className="w-full flex items-center justify-center relative z-10 depth-3d-mid focus:outline-none cursor-pointer group"
      >
        <svg viewBox="0 0 224 148" className="w-full max-w-[200px] mx-auto block" aria-hidden="true">
          <defs>
            <radialGradient id="sakura-ground-glow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#e895b0" stopOpacity="0.26" />
              <stop offset="100%" stopColor="#e895b0" stopOpacity="0" />
            </radialGradient>
          </defs>

          <ellipse cx="112" cy="136" rx="78" ry="10" fill="url(#sakura-ground-glow)" />

          {/* Stone Garden Lantern beside trunk */}
          <g transform="translate(154 108)" opacity="0.88">
            <rect x="4" y="22" width="12" height="5" rx="1.5" fill="#8b8898" />
            <rect x="8" y="13" width="4" height="10" fill="#9a97a8" />
            <rect x="5" y="6" width="10" height="8" rx="1.5" fill="#f7d588" opacity="0.82" className="lantern-glow" />
            <path d="M1 7 L10 0 L19 7 Z" fill="#7c798a" />
          </g>

          {/* Organic Branching Trunk */}
          <path
            d="M107 135 Q110 108 112 80 M116 135 Q114 110 112 80 M111 102 Q90 90 76 78 M113 98 Q134 86 148 76 M112 82 Q101 68 93 56 M112 80 Q124 66 134 54"
            stroke="#5e4033"
            strokeWidth="5.2"
            strokeLinecap="round"
            fill="none"
          />

          {/* Layered Pink Cherry Blossom Canopy */}
          <g key={rustleCount} className={rustleCount > 0 ? 'flower-bloom' : 'canopy-sway'}>
            {CANOPY_CLUSTERS.slice(0, stage.clusters).map((c, i) => (
              <circle key={i} cx={c.cx} cy={c.cy} r={c.r} fill={c.fill} opacity="0.93" />
            ))}
            {BLOSSOM_HIGHLIGHTS.slice(0, stage.blossoms).map((b, i) => (
              <circle key={`bh-${i}`} cx={b.cx} cy={b.cy} r={b.r} fill={b.fill} opacity="0.82" />
            ))}
          </g>

          {/* Gently Falling Sakura Petals */}
          {FALLING_PETALS.map((p, idx) => (
            <ellipse
              key={`${rustleCount}-${idx}`}
              cx={p.cx}
              cy={p.cy}
              rx="3.2"
              ry="1.8"
              fill="#f8bfd0"
              className="petal-drift"
              style={{ animationDelay: p.delay }}
            />
          ))}
        </svg>
      </button>

      {/* XP Bar */}
      <div className="space-y-1 relative z-10">
        <div className="w-full h-1.5 rounded-full overflow-hidden" style={{ background: 'var(--tile-track-bg)' }}>
          <div
            className="h-full rounded-full"
            style={{
              width: `${xpInLevel}%`,
              background: 'var(--accent)',
              transition: 'width 0.5s var(--ease-spring)',
            }}
          />
        </div>
        <div className="flex items-center justify-between text-[10.5px] tabular-nums" style={{ color: 'var(--text-muted)' }}>
          <span>{xpInLevel} / 100 XP</span>
          <span>+{xpToday} XP today · {avgCorePct7d}% 7d</span>
        </div>
      </div>

      {/* Embedded Active Goals Preview (SoftHour 00:16–00:17) */}
      {onOpenGoals && (
        <div
          className="pt-2.5 border-t space-y-2 relative z-10"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1 text-[10.5px] font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
              <Target className="w-3 h-3" /> Active goals
            </span>
            <button
              type="button"
              onClick={onOpenGoals}
              className="tactile-btn text-[11px] font-semibold inline-flex items-center gap-0.5 hover:underline"
              style={{ color: 'var(--accent)' }}
            >
              All goals <ArrowRight className="w-3 h-3" />
            </button>
          </div>
          {activeGoals.length === 0 ? (
            <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
              No active goals yet. Pin milestones in Goals.
            </p>
          ) : (
            <div className="space-y-1.5">
              {activeGoals.map((g) => (
                <div key={g.id} className="space-y-0.5">
                  <div className="flex items-center justify-between text-[11px] gap-2">
                    <span className="font-medium truncate">{g.title}</span>
                    <span className="tabular-nums shrink-0" style={{ color: 'var(--text-muted)' }}>
                      {g.progressPct}%
                    </span>
                  </div>
                  <div className="w-full h-1 rounded-full overflow-hidden" style={{ background: 'var(--tile-track-bg)' }}>
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${Math.min(100, Math.max(0, g.progressPct))}%`, background: 'var(--success)' }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </article>
  );
}
