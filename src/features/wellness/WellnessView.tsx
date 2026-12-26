import { useMemo, useState } from 'react';
import { HeroGlassSculpture } from '../../components/HeroGlassSculpture';
import { useWorkspace } from '../../context/WorkspaceContext';
import { playChime } from '../../lib/audio';
import { THRESHOLDS } from '../../lib/constants';
import { getLastNDates } from '../../lib/dates';
import { computeWeeklyAnalytics, evaluateDay, getDayLogSafe } from '../../lib/scoring';
import { JournalView } from '../journal/JournalView';
import { LibraryView } from '../library/LibraryView';
import { SundayResetView } from '../reset/SundayResetView';
import { BreatheWidget } from '../today/BreatheWidget';
import { FocusTreeCard } from '../today/FocusTreeCard';
import { MoodRatingCard } from '../today/MoodRatingCard';
import { TodayShowcaseRow } from '../today/TodayShowcaseRow';
import { WaterGlassCard } from '../today/WaterGlassCard';

type WellnessSubTab = 'overview' | 'library' | 'journal' | 'reset';

interface WellnessViewProps {
  initialSubTab?: WellnessSubTab;
}

/**
 * Organized Wellness & Reflection Sanctuary (Cobalt 3D OS 00:17-00:19 + SoftHour widgets).
 * Brings together Water Pitcher Glass, Focus Forest Cherry Tree, Breathe 3D Orb, Mood/Energy,
 * Life Balance, 30-Day Consistency, Wooden Library, Journal, and Sunday Reset cleanly under 1 tab.
 */
export function WellnessView({ initialSubTab = 'overview' }: WellnessViewProps) {
  const {
    activeData,
    myProfile,
    selectedDate,
    setSelectedDate,
    isReadOnly,
    updateDayLog,
  } = useWorkspace();

  const [subTab, setSubTab] = useState<WellnessSubTab>(initialSubTab);

  const log = useMemo(
    () => getDayLogSafe(activeData.logsByDate, selectedDate),
    [activeData.logsByDate, selectedDate]
  );
  const weekly = useMemo(
    () => computeWeeklyAnalytics(activeData.logsByDate, selectedDate),
    [activeData.logsByDate, selectedDate]
  );
  const xpEarned30d = useMemo(() => {
    return getLastNDates(selectedDate, 30, 0).reduce((sum, dStr) => {
      return sum + evaluateDay(getDayLogSafe(activeData.logsByDate, dStr)).metCount * 15;
    }, 0);
  }, [activeData.logsByDate, selectedDate]);

  return (
    <div className="space-y-5">
      {/* Floating 3D Glass Lotus Hero (00:17-00:19) */}
      <section
        className="surface-card rounded-[26px] px-6 py-5 flex flex-wrap items-center justify-between gap-4"
      >
        <div className="space-y-2">
          <p className="text-[10px] font-bold uppercase tracking-[0.18em]" style={{ color: 'var(--accent)' }}>
            Routines, Recovery &amp; Reflection
          </p>
          <h1 className="font-editorial text-3xl sm:text-4xl font-semibold leading-tight">Wellness</h1>
          <div
            role="tablist"
            aria-label="Wellness sections"
            className="inline-flex flex-wrap gap-1 p-1 rounded-full border mt-1"
            style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
          >
            {(
              [
                { id: 'overview', label: 'Sanctuary' },
                { id: 'library', label: 'Library' },
                { id: 'journal', label: 'Journal' },
                { id: 'reset', label: 'Sunday Reset' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={subTab === item.id}
                onClick={() => setSubTab(item.id)}
                className="tactile-btn px-3.5 py-1 rounded-full text-xs font-semibold"
                style={
                  subTab === item.id
                    ? { background: 'var(--accent)', color: 'var(--accent-ink)' }
                    : { color: 'var(--text-muted)' }
                }
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <HeroGlassSculpture variant="lotus" />
      </section>

      {subTab === 'overview' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <WaterGlassCard
              waterL={log.waterL}
              disabled={isReadOnly}
              onChange={(nextL) => {
                updateDayLog(selectedDate, { waterL: nextL });
                if (nextL >= THRESHOLDS.waterL && log.waterL < THRESHOLDS.waterL) {
                  playChime('celebrate', myProfile.soundMuted);
                }
              }}
            />

            <FocusTreeCard avgCorePct7d={weekly.avgCorePct} xpEarned30d={xpEarned30d} />

            <BreatheWidget
              disabled={isReadOnly}
              onLogMinutes={(mins) => {
                updateDayLog(selectedDate, (cur) => ({ ...cur, meditationMin: cur.meditationMin + mins }));
                playChime('celebrate', myProfile.soundMuted);
              }}
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            <div className="lg:col-span-5">
              <MoodRatingCard
                mood={log.mood}
                dayRating={log.dayRating}
                dayNote={log.dayNote}
                disabled={isReadOnly}
                onChangeMood={(moodId) => updateDayLog(selectedDate, { mood: moodId })}
                onChangeRating={(rating) => {
                  updateDayLog(selectedDate, { dayRating: rating });
                  playChime('tick', myProfile.soundMuted);
                }}
                onChangeNote={(dayNote) => updateDayLog(selectedDate, { dayNote })}
              />
            </div>

            <div className="lg:col-span-7">
              <TodayShowcaseRow
                selectedDate={selectedDate}
                logsByDate={activeData.logsByDate}
                books={activeData.books}
                onSelectDate={setSelectedDate}
                onOpenLibrary={() => setSubTab('library')}
              />
            </div>
          </div>
        </div>
      )}

      {subTab === 'library' && <LibraryView />}
      {subTab === 'journal' && <JournalView />}
      {subTab === 'reset' && <SundayResetView />}
    </div>
  );
}
