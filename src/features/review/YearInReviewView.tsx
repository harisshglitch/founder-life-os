import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Play, Sparkles } from 'lucide-react';
import { SurfaceCard } from '../../components/SurfaceCard';
import { useWorkspace } from '../../context/WorkspaceContext';
import { CORE_HABITS_META, MONTH_NAMES, STRONG_DAY_MIN_MET } from '../../lib/constants';
import { getSelectableYears } from '../../lib/dates';
import { computeYearInReview } from '../../lib/scoring';

export function YearInReviewView() {
  const { activeData, activeProfile, isReadOnly } = useWorkspace();
  const [year, setYear] = useState(() => new Date().getFullYear());
  const [slideMode, setSlideMode] = useState(false);
  const [slideIdx, setSlideIdx] = useState(0);

  const includeMoney = !isReadOnly || activeProfile.shareMoney;
  const stats = useMemo(
    () => computeYearInReview(activeData, year, includeMoney),
    [activeData, year, includeMoney]
  );

  const slides = [
    {
      kicker: `${activeProfile.displayName}'s ${year}`,
      title: 'You showed up for yourself.',
      value: `${stats.activeDays} days`,
      detail: `Active days logged · Best strong streak (≥${STRONG_DAY_MIN_MET}/${CORE_HABITS_META.length}): ${stats.strongDayStreak} days · Avg core score ${stats.avgCorePct}%`,
    },
    {
      kicker: 'Body & Recovery',
      title: 'Fuel, movement, and rest.',
      value: `${stats.gymSessions} fitness sessions`,
      detail: `${stats.coldShowerDays} cold showers · ${stats.totalWaterL} L water · ${stats.nutritionDays} clean nutrition days · ${stats.avgSleepHours}h average sleep`,
    },
    {
      kicker: 'Founder Output',
      title: 'Compounding hours and mastery.',
      value: `${stats.totalExtraHours}h extra`,
      detail: `${stats.totalCollegeHours}h college · ${Number((stats.totalLanguageMin / 60).toFixed(1))}h new language · ${stats.skillsMastered} skills mastered · ${stats.totalPagesRead} pages (${stats.booksFinished} books)`,
    },
    {
      kicker: 'Mind & Milestones',
      title: 'Focus protected, memories stamped.',
      value: `${stats.bucketListDone}/${stats.bucketListTotal} stamps`,
      detail: `${stats.totalMeditationMin} min meditation · ${stats.phoneUnderLimitDays} phone-under-1h days${
        stats.noSpendCount !== null ? ` · ${stats.noSpendCount} no-spend days` : ''
      }`,
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.18em]" style={{ color: 'var(--accent)' }}>
            Annual Wrapped
          </p>
          <h1 className="font-editorial text-3xl font-semibold">
            {activeProfile.displayName}&apos;s {year}
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <select
            aria-label="Review year"
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
            className="px-3 py-1.5 rounded-xl border text-xs font-bold outline-none"
            style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
          >
            {getSelectableYears(Object.keys(activeData.logsByDate), [year]).map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => {
              setSlideIdx(0);
              setSlideMode((v) => !v);
            }}
            className="px-4 py-2 rounded-full text-xs font-bold flex items-center gap-1.5"
            style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
          >
            <Play className="w-3.5 h-3.5" /> {slideMode ? 'Full Overview' : 'Play Your Year'}
          </button>
        </div>
      </div>

      {slideMode ? (
        <SurfaceCard tilt3d className="p-8 sm:p-12 text-center max-w-2xl mx-auto space-y-5 rounded-[28px]">
          {/* Wrapped Story Progress Pips (Amber 00:18-00:19) */}
          <div className="flex items-center gap-1.5 max-w-xs mx-auto relative z-10">
            {slides.map((s, idx) => (
              <button
                key={s.kicker}
                type="button"
                aria-label={`Slide ${idx + 1}`}
                onClick={() => setSlideIdx(idx)}
                className="flex-1 h-1.5 rounded-full transition-all duration-300"
                style={{
                  background: idx <= slideIdx ? 'var(--accent)' : 'var(--bg-elevated)',
                }}
              />
            ))}
          </div>
          <div key={slideIdx} className="drawer-reveal space-y-4 relative z-10">
            <Sparkles className="w-7 h-7 mx-auto" style={{ color: 'var(--accent)' }} />
            <p className="text-[11px] font-bold uppercase tracking-[0.2em]" style={{ color: 'var(--accent)' }}>
              {slides[slideIdx].kicker}
            </p>
            <h2 className="font-editorial text-3xl sm:text-4xl font-semibold">{slides[slideIdx].title}</h2>
            <p className="font-editorial text-5xl font-bold tabular-nums" style={{ color: 'var(--accent)' }}>
              {slides[slideIdx].value}
            </p>
            <p className="text-sm leading-relaxed" style={{ color: 'var(--text-muted)' }}>
              {slides[slideIdx].detail}
            </p>
          </div>
          <div className="flex items-center justify-center gap-3 pt-4 relative z-10">
            <button
              type="button"
              disabled={slideIdx === 0}
              onClick={() => setSlideIdx((i) => Math.max(0, i - 1))}
              className="p-2.5 rounded-full disabled:opacity-35"
              style={{ background: 'var(--bg-elevated)' }}
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-xs font-semibold tabular-nums">
              {slideIdx + 1} / {slides.length}
            </span>
            <button
              type="button"
              disabled={slideIdx === slides.length - 1}
              onClick={() => setSlideIdx((i) => Math.min(slides.length - 1, i + 1))}
              className="p-2.5 rounded-full disabled:opacity-35"
              style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </SurfaceCard>
      ) : (
        <>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {[
              { label: 'Active Days', value: `${stats.activeDays}` },
              { label: 'Best Strong Streak', value: `${stats.strongDayStreak}d` },
              { label: 'Fitness Sessions', value: `${stats.gymSessions}` },
              { label: 'Water Logged', value: `${stats.totalWaterL} L` },
              { label: 'Extra Learning', value: `${stats.totalExtraHours} h` },
              { label: 'College Study', value: `${stats.totalCollegeHours} h` },
              { label: 'Pages / Books', value: `${stats.totalPagesRead} / ${stats.booksFinished}` },
              { label: 'Skills Mastered', value: `${stats.skillsMastered}` },
            ].map((card) => (
              <SurfaceCard key={card.label} className="p-4">
                <p className="text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                  {card.label}
                </p>
                <p className="font-editorial text-2xl sm:text-3xl font-bold mt-1 tabular-nums">
                  {card.value}
                </p>
              </SurfaceCard>
            ))}
          </div>

          <SurfaceCard className="p-5 space-y-3">
            <h2 className="font-editorial text-xl font-semibold">Monthly Consistency ({year})</h2>
            <div className="grid grid-cols-6 sm:grid-cols-12 gap-2 items-end h-36 pt-4">
              {stats.monthlyAvgPcts.map((pct, i) => (
                <div key={MONTH_NAMES[i]} className="flex flex-col items-center gap-1 h-full justify-end">
                  <span className="text-[9px] tabular-nums" style={{ color: 'var(--text-muted)' }}>
                    {pct}%
                  </span>
                  <div
                    className="w-full rounded-t-lg transition-all"
                    style={{
                      height: `${Math.max(6, pct)}%`,
                      background: pct >= 70 ? 'var(--success)' : 'var(--accent)',
                    }}
                  />
                  <span className="text-[10px] font-semibold">{MONTH_NAMES[i].slice(0, 3)}</span>
                </div>
              ))}
            </div>
          </SurfaceCard>
        </>
      )}
    </div>
  );
}
