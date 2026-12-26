import { useState, type FormEvent } from 'react';
import { Sparkles } from 'lucide-react';
import { formatHumanDate, getTimeOfDayBucket, parseDateStr } from '../lib/dates';
import type { DayEvaluation, DeltaResult } from '../lib/scoring';
import { applyHeroParallax, resetHeroParallax } from '../lib/tilt3d';
import type { ThemeId } from '../types/domain';
import { HeroGlassSculpture } from './HeroGlassSculpture';

export interface HeroPillarSummary {
  label: string;
  done: number;
  total: number;
  lit: boolean;
}

interface LivingHeroBannerProps {
  displayName: string;
  selectedDate: string;
  theme: ThemeId;
  todayEval: DayEvaluation;
  dayOverDayDelta: DeltaResult;
  isReadOnly: boolean;
  pillars?: HeroPillarSummary[];
  onOpenCheckIn: () => void;
  onQuickAddPriority?: (text: string) => void;
}

const WEEKDAY_LONG = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

export function LivingHeroBanner({
  displayName,
  selectedDate,
  theme,
  todayEval,
  dayOverDayDelta,
  isReadOnly,
  pillars,
  onOpenCheckIn,
  onQuickAddPriority,
}: LivingHeroBannerProps) {
  const [priorityDraft, setPriorityDraft] = useState('');
  const bucket = getTimeOfDayBucket();
  const greeting =
    bucket === 'morning'
      ? 'Good morning'
      : bucket === 'afternoon'
        ? 'Good afternoon'
        : bucket === 'evening'
          ? 'Good evening'
          : 'Good night';

  const weekdayName = WEEKDAY_LONG[parseDateStr(selectedDate).getDay()] || 'Today';

  const heroBg =
    theme === 'summit'
      ? 'linear-gradient(160deg, #101c34 0%, #1a2d4f 58%, #213759 100%)'
      : theme === 'plum-gold'
        ? 'linear-gradient(145deg, #2d1b28 0%, #1d121b 60%, #2c1e22 100%)'
        : theme === 'blush'
          ? 'linear-gradient(145deg, #f9e8e9 0%, #fcf2f0 56%, #f3e2e1 100%)'
          : 'linear-gradient(155deg, #b8dcf0 0%, #dceff6 52%, #e0f0e4 100%)';

  const isDark = theme === 'summit' || theme === 'plum-gold';
  const titleColor = isDark ? '#f5f8ff' : '#1b2c25';
  const subColor = isDark ? 'rgba(218, 232, 255, 0.78)' : 'rgba(30, 50, 42, 0.72)';

  const defaultPillars: HeroPillarSummary[] = pillars ?? [
    { label: 'Habits', done: todayEval.metCount, total: todayEval.totalCore, lit: todayEval.metCount >= 5 },
    { label: 'Body', done: 0, total: 4, lit: false },
    { label: 'Study', done: 0, total: 2, lit: false },
    { label: 'Mind', done: 0, total: 2, lit: false },
  ];

  const cardLit: [boolean, boolean, boolean, boolean] = [
    Boolean(defaultPillars[0]?.lit),
    Boolean(defaultPillars[1]?.lit),
    Boolean(defaultPillars[2]?.lit),
    Boolean(defaultPillars[3]?.lit),
  ];

  const deltaLabel =
    dayOverDayDelta.pct > 0
      ? `+${dayOverDayDelta.pct}% vs yesterday`
      : dayOverDayDelta.pct < 0
        ? `${dayOverDayDelta.pct}% vs yesterday`
        : '';

  const handleQuickSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (isReadOnly || !priorityDraft.trim() || !onQuickAddPriority) return;
    onQuickAddPriority(priorityDraft.trim());
    setPriorityDraft('');
  };

  return (
    <section
      onPointerMove={applyHeroParallax}
      onPointerLeave={resetHeroParallax}
      className="hero-3d-stage relative overflow-hidden rounded-[26px] border px-5 sm:px-7 pt-5 pb-4 space-y-5"
      style={{
        background: heroBg,
        borderColor: 'var(--border-subtle)',
        boxShadow: 'var(--shadow-card)',
      }}
    >
      {/* Subtle Ambient Glow Orb behind the 3D Fanned Glass Deck */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[320px] h-[200px] rounded-full blur-[70px] opacity-35"
        style={{ background: 'var(--accent)' }}
      />

      {/* 3-COLUMN ARCHITECTURAL HERO (LEFT: GREETING | CENTER: DAY + 3D GLASS DECK | RIGHT: % + PRIORITY) */}
      <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
        {/* Left: Calm Greeting & 60s Check-In */}
        <div className="lg:col-span-4 space-y-2">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em]" style={{ color: 'var(--accent)' }}>
              {formatHumanDate(selectedDate)}
            </p>
            <h1
              className="font-editorial text-2xl sm:text-3xl font-semibold leading-tight mt-0.5"
              style={{ color: titleColor }}
            >
              {greeting}, {displayName}
            </h1>
          </div>
          <p className="text-xs leading-relaxed max-w-xs" style={{ color: subColor }}>
            Each glass tile lights up as you finish that part of your day.
            {deltaLabel ? ` ${deltaLabel}.` : ''}
          </p>
          {!isReadOnly && (
            <button
              type="button"
              onClick={onOpenCheckIn}
              className="tactile-btn inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold border"
              style={{
                background: isDark ? 'rgba(255, 255, 255, 0.1)' : 'rgba(255, 255, 255, 0.78)',
                borderColor: isDark ? 'rgba(255, 255, 255, 0.2)' : 'var(--border-subtle)',
                color: titleColor,
              }}
            >
              <Sparkles className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
              60s Check-In
            </button>
          )}
        </div>

        {/* Center: Giant Airy Geometric Weekday + Floating 3D Translucent Glass Deck */}
        <div className="lg:col-span-4 relative flex flex-col items-center justify-center py-1">
          <p
            className="font-editorial text-4xl sm:text-5xl font-light tracking-tight opacity-85 -mb-5 select-none"
            style={{ color: titleColor }}
          >
            {weekdayName}
          </p>
          <HeroGlassSculpture variant="cards" cardLit={cardLit} />
        </div>

        {/* Right: Clean Airy Completion % + "What one thing would make today feel good?" */}
        <div className="lg:col-span-4 space-y-3">
          <div className="flex items-baseline gap-2.5">
            <span
              className="font-editorial text-5xl sm:text-6xl font-light tabular-nums leading-none"
              style={{ color: titleColor }}
            >
              {todayEval.corePct}%
            </span>
            <span className="text-xs leading-snug" style={{ color: subColor }}>
              of your day
              <br />
              complete ({todayEval.metCount}/{todayEval.totalCore})
            </span>
          </div>

          {!isReadOnly && onQuickAddPriority && (
            <form
              onSubmit={handleQuickSubmit}
              className="rounded-2xl border p-3 space-y-2 backdrop-blur-md"
              style={{
                background: isDark ? 'rgba(255, 255, 255, 0.06)' : 'rgba(255, 255, 255, 0.65)',
                borderColor: isDark ? 'rgba(255, 255, 255, 0.14)' : 'var(--border-subtle)',
              }}
            >
              <p className="text-[11px] font-medium" style={{ color: titleColor }}>
                What one thing would make today feel good?
              </p>
              <div className="flex gap-1.5">
                <input
                  value={priorityDraft}
                  onChange={(e) => setPriorityDraft(e.target.value)}
                  placeholder="Write one priority..."
                  aria-label="Top daily intention"
                  className="flex-1 min-w-0 px-2.5 py-1.5 rounded-xl border text-base sm:text-xs outline-none"
                  style={{
                    background: isDark ? 'rgba(8, 20, 42, 0.45)' : 'var(--bg-surface)',
                    borderColor: 'var(--border-subtle)',
                    color: titleColor,
                  }}
                />
                <button
                  type="submit"
                  className="tactile-btn px-3 py-1.5 rounded-xl text-[11px] font-semibold whitespace-nowrap"
                  style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
                >
                  Add task
                </button>
              </div>
            </form>
          )}
        </div>
      </div>

      {/* BOTTOM 4-PILLAR MINI PROGRESS BAR STRIP (00:03-00:04) */}
      <div
        className="relative z-10 grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t"
        style={{ borderColor: isDark ? 'rgba(255, 255, 255, 0.12)' : 'var(--border-subtle)' }}
      >
        {defaultPillars.map((p) => {
          const pct = p.total > 0 ? Math.min(100, Math.round((p.done / p.total) * 100)) : 0;
          return (
            <div key={p.label} className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] tabular-nums">
                <span className="font-medium" style={{ color: subColor }}>
                  {p.label}
                </span>
                <span className="font-semibold" style={{ color: titleColor }}>
                  {p.done}/{p.total}
                </span>
              </div>
              <div
                className="w-full h-1 rounded-full overflow-hidden"
                style={{ background: isDark ? 'rgba(255, 255, 255, 0.12)' : 'var(--tile-track-bg)' }}
              >
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${pct}%`,
                    background: p.lit ? 'var(--success)' : 'var(--accent)',
                    transition: 'width 0.45s var(--ease-spring)',
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
