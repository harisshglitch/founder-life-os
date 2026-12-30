import { useMemo } from 'react';
import { HeroGlassSculpture } from '../../components/HeroGlassSculpture';
import { useWorkspace } from '../../context/WorkspaceContext';
import { playChime } from '../../lib/audio';
import { THRESHOLDS } from '../../lib/constants';
import { getLastNDates } from '../../lib/dates';
import { computeWeeklyAnalytics, evaluateDay, getDayLogSafe } from '../../lib/scoring';
import { BreatheWidget } from '../today/BreatheWidget';
import { FocusTreeCard } from '../today/FocusTreeCard';
import { MoodRatingCard } from '../today/MoodRatingCard';
import { TodayShowcaseRow } from '../today/TodayShowcaseRow';
import { WaterGlassCard } from '../today/WaterGlassCard';

interface WellnessViewProps {
  onOpenLibrary?: () => void;
}

/**
 * Focused Wellness sanctuary: water, focus tree, breathing, mood/energy and 30-day consistency.
 * Library, Journal and Sunday Reset live in their own primary / More tabs (no duplicate sub-tabs).
 */
export function WellnessView({ onOpenLibrary }: WellnessViewProps) {
  const {
    activeData,
    myProfile,
    selectedDate,
    setSelectedDate,
    isReadOnly,
    updateDayLog,
  } = useWorkspace();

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
      <section className="surface-card rounded-[26px] px-6 py-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1.5">
          <p className="text-[10px] font-bold uppercase tracking-[0.18em]" style={{ color: 'var(--accent)' }}>
            Routines &amp; Recovery
          </p>
          <h1 className="font-editorial text-3xl sm:text-4xl font-semibold leading-tight">Wellness</h1>
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
            Water, focus, breathing and how you feel today.
          </p>
        </div>
        <HeroGlassSculpture variant="lotus" />
      </section>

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
            updateDayLog(selectedDate, (cur) => ({
              ...cur,
              meditationMin: Math.min(1440, cur.meditationMin + mins),
            }));
            playChime('celebrate', myProfile.soundMuted);
          }}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div className="lg:col-span-5">
          <MoodRatingCard
            mood={log.mood}
            dayRating={log.dayRating}
            energyLevel={log.energyLevel ?? 0}
            slipReason={log.slipReason ?? ''}
            dayNote={log.dayNote}
            disabled={isReadOnly}
            onChangeMood={(moodId) => updateDayLog(selectedDate, { mood: moodId })}
            onChangeRating={(rating) => {
              updateDayLog(selectedDate, { dayRating: rating });
              playChime('tick', myProfile.soundMuted);
            }}
            onChangeEnergy={(energyLevel) => updateDayLog(selectedDate, { energyLevel })}
            onChangeSlipReason={(slipReason) => updateDayLog(selectedDate, { slipReason })}
            onChangeNote={(dayNote) => updateDayLog(selectedDate, { dayNote })}
          />
        </div>

        <div className="lg:col-span-7">
          <TodayShowcaseRow
            selectedDate={selectedDate}
            logsByDate={activeData.logsByDate}
            books={activeData.books}
            onSelectDate={setSelectedDate}
            onOpenLibrary={onOpenLibrary ?? (() => undefined)}
          />
        </div>
      </div>
    </div>
  );
}
