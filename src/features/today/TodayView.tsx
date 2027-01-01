import { useEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  BookMarked,
  Brain,
  Check,
  Cpu,
  Droplets,
  Dumbbell,
  Flame,
  GraduationCap,
  Languages,
  Minus,
  Moon,
  Plus,
  SlidersHorizontal,
  Smartphone,
  Snowflake,
  Sparkles,
  Trash2,
  Undo2,
  Utensils,
  X,
} from 'lucide-react';
import { LivingHeroBanner } from '../../components/LivingHeroBanner';
import { SurfaceCard } from '../../components/SurfaceCard';
import { WeekStrip } from '../../components/WeekStrip';
import { useWorkspace } from '../../context/WorkspaceContext';
import { playChime } from '../../lib/audio';
import { makeUuid } from '../../lib/backup';
import { CORE_HABITS_META, GYM_SPLITS, STRONG_DAY_MIN_MET, THRESHOLDS } from '../../lib/constants';
import {
  formatHumanDate,
  getLastNDates,
  parseDateStr,
  shiftDateStr,
  todayDateStr,
} from '../../lib/dates';
import {
  calcDeltaPct,
  computeConsistencyInsights,
  evaluateDay,
  formatMinsToHm,
  getDayLogSafe,
  isCoreHabitMet,
} from '../../lib/scoring';
import { applyCardTilt3D, resetCardTilt3D } from '../../lib/tilt3d';
import type { CoreHabitId, DailyLog, WorldSceneId } from '../../types/domain';
import { DayTimelineCard } from './DayTimelineCard';
import { HABIT_COLOR_MAP } from './HabitSquareBoard';
import { MoodRatingCard } from './MoodRatingCard';
import { SleepDial24, type SleepWeekDay } from './SleepDial24';
import { WaterGlassCard } from './WaterGlassCard';

interface TodayViewProps {
  onOpenCheckIn: () => void;
  onOpenSkills: () => void;
  onOpenLibrary: () => void;
  onOpenCalendar?: () => void;
  onOpenGoals?: () => void;
  onOpenProgress?: () => void;
}

interface ActionResult {
  chipLabel: string;
  undoPatch: Partial<DailyLog>;
  crossedGoal: boolean;
}

interface BentoHabitTile {
  id: CoreHabitId;
  kind: 'water' | 'stepper' | 'toggle' | 'phone';
  title: string;
  rule: string;
  valueLabel: string;
  stepLabel?: string;
  progressPct: number;
  met: boolean;
  warn?: boolean;
  canDecrement?: boolean;
  glowColor: string;
  icon: typeof Dumbbell;
  onIncrement: () => void;
  onDecrement?: () => void;
  onQuickConfirmPhone?: () => void;
}

const WORLD_BURST_PALETTES: Record<WorldSceneId, string[]> = {
  fuji: ['#ffd0e2', '#f79fbe', '#fff2f7', '#f5b8cf'],
  night_sky: ['#fff6cc', '#ffd978', '#b8d4ff', '#ffeaa0'],
  meadow: ['#f7b6cc', '#ffd466', '#8cd4b0', '#b8c8f8'],
  koi: ['#ffd2e2', '#ffe08a', '#7ce0be', '#ffb899'],
  aurora: ['#7ef5d4', '#7ccaff', '#c4a6ff', '#aefce6'],
  rain: ['#ffd884', '#f2a86b', '#a8ccf0', '#ffe8b2'],
};

const SPARKLE_VECTORS: Array<{ x: number; y: number }> = [
  { x: 24, y: -18 },
  { x: -24, y: -16 },
  { x: 28, y: 4 },
  { x: -26, y: 8 },
  { x: 10, y: -28 },
  { x: -12, y: -26 },
  { x: 18, y: 20 },
  { x: -16, y: 22 },
];

/**
 * Lush SoftHour painterly corner emblem inside each vertical portrait habit card.
 * Matches the active living world: sakura cherry tree (Fuji), glowing nebula star (Night Sky / Aurora),
 * lotus lily pad (Koi), meadow wildflower (Meadow), and warm stone lantern (Kyoto Rain).
 */
function MiniWorldEmblem({
  world,
  met,
  color,
  idSuffix,
}: {
  world: WorldSceneId;
  met: boolean;
  color: string;
  idSuffix: string;
}) {
  if (world === 'night_sky' || world === 'aurora') {
    const glow = world === 'aurora' ? '#7ef2d4' : '#f9dc8e';
    return (
      <motion.svg
        viewBox="0 0 46 46"
        animate={{ scale: met ? 1.02 : 0.92, opacity: met ? 0.96 : 0.34 }}
        transition={{ type: 'spring', stiffness: 320, damping: 18 }}
        className="pointer-events-none absolute right-2 bottom-2 w-11 h-11"
        aria-hidden="true"
      >
        {met && <circle cx="23" cy="23" r="17" fill={glow} opacity="0.18" />}
        <circle cx="23" cy="23" r="11" fill={met ? glow : color} opacity={met ? 0.16 : 0.1} />
        <path
          d={
            met
              ? 'M23 5 L26.2 19.8 L41 23 L26.2 26.2 L23 41 L19.8 26.2 L5 23 L19.8 19.8 Z'
              : 'M23 12 L25 21 L34 23 L25 25 L23 34 L21 25 L12 23 L21 21 Z'
          }
          fill={met ? glow : color}
        />
        {met && <circle cx="23" cy="23" r="2.8" fill="#ffffff" opacity="0.9" />}
      </motion.svg>
    );
  }

  if (world === 'koi') {
    return (
      <motion.svg
        viewBox="0 0 50 40"
        animate={{ scale: met ? 1.02 : 0.92, opacity: met ? 0.95 : 0.34 }}
        transition={{ type: 'spring', stiffness: 300, damping: 18 }}
        className="pointer-events-none absolute right-2 bottom-2 w-12 h-10"
        aria-hidden="true"
      >
        <path d="M25 24 L43 18 A19 12 0 1 1 42 30 Z" fill={met ? '#459e79' : color} opacity="0.62" />
        {met ? (
          <g>
            <ellipse cx="25" cy="19" rx="9" ry="5" fill="#f7adc4" />
            <ellipse cx="25" cy="16.5" rx="5.5" ry="6.5" fill="#ffe6ee" />
            <circle cx="25" cy="18.5" r="2.5" fill="#f7d56a" />
          </g>
        ) : (
          <ellipse cx="25" cy="21" rx="4.5" ry="3" fill="#f3b0c4" opacity="0.65" />
        )}
      </motion.svg>
    );
  }

  if (world === 'rain') {
    return (
      <motion.svg
        viewBox="0 0 46 50"
        animate={{ scale: met ? 1.03 : 0.94, opacity: met ? 0.96 : 0.48 }}
        transition={{ type: 'spring', stiffness: 300, damping: 18 }}
        className="pointer-events-none absolute right-2 bottom-2.5 w-10 h-11"
        aria-hidden="true"
      >
        {met && <circle cx="23" cy="24" r="16" fill="#ffcf78" opacity="0.24" />}
        <path d="M14 45 L32 45 L29 40 L17 40 Z" fill="currentColor" opacity="0.45" />
        <rect x="20" y="33" width="6" height="7" rx="1" fill="currentColor" opacity="0.4" />
        <rect
          x="15"
          y="19"
          width="16"
          height="14"
          rx="2.5"
          fill={met ? '#ffe099' : color}
          opacity={met ? 0.94 : 0.44}
        />
        <path d="M8 20 Q15 17 23 10 Q31 17 38 20 Q30 21 23 20 Q16 21 8 20 Z" fill="currentColor" opacity="0.58" />
      </motion.svg>
    );
  }

  if (world === 'meadow') {
    return (
      <motion.svg
        viewBox="0 0 44 48"
        animate={{ scale: met ? 1.02 : 0.92, opacity: met ? 0.95 : 0.34 }}
        transition={{ type: 'spring', stiffness: 320, damping: 18 }}
        className="pointer-events-none absolute right-2 bottom-2 w-11 h-12"
        aria-hidden="true"
      >
        <ellipse cx="22" cy="44" rx="12" ry="3" fill="#4f8f61" opacity="0.25" />
        <path d="M22 44 Q22 31 22 20" stroke="#4f8f61" strokeWidth="2.3" strokeLinecap="round" />
        <path d="M22 35 Q14 31 12 27 Q18 28 22 32" fill="#5da16f" opacity="0.8" />
        <path d="M22 33 Q30 29 32 25 Q26 26 22 30" fill="#6bb37d" opacity="0.8" />
        {met ? (
          <g>
            {[0, 60, 120, 180, 240, 300].map((deg) => (
              <ellipse
                key={deg}
                cx="22"
                cy="12"
                rx="3.6"
                ry="6"
                fill={color}
                opacity="0.92"
                transform={`rotate(${deg} 22 18)`}
              />
            ))}
            <circle cx="22" cy="18" r="3.4" fill="#f7d46c" />
          </g>
        ) : (
          <circle cx="22" cy="20" r="3.8" fill="#6ea67d" opacity="0.65" />
        )}
      </motion.svg>
    );
  }

  // Fuji Sakura cherry tree perched on a soft grassy bank (soft spring bud cluster when un-met, full blossom when met)
  const gradId = `tile-sakura-${idSuffix}`;
  return (
    <motion.svg
      viewBox="0 0 58 52"
      animate={{ scale: met ? 1.04 : 0.94, opacity: met ? 0.96 : 0.56 }}
      transition={{ type: 'spring', stiffness: 320, damping: 18 }}
      className="pointer-events-none absolute right-1.5 bottom-2.5 w-12 h-11"
      aria-hidden="true"
    >
      <defs>
        <radialGradient id={gradId} cx="38%" cy="28%" r="68%">
          <stop offset="0%" stopColor="#fff6f9" />
          <stop offset="52%" stopColor="#f8b6ce" />
          <stop offset="100%" stopColor="#de82a4" />
        </radialGradient>
      </defs>
      <ellipse cx="29" cy="46" rx="15" ry="3.5" fill="#5e9669" opacity={met ? 0.34 : 0.22} />
      <path
        d="M27.3 46 C27.6 38 28.2 31 29 24 C29.8 31 30.4 38 30.7 46 Z"
        fill="currentColor"
        opacity="0.46"
      />
      <path
        d="M28.5 34 Q22 29 17 25 M29.5 32 Q36 27 41 23"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        fill="none"
        opacity="0.45"
      />
      {met ? (
        <g>
          <circle cx="17" cy="24" r="8.5" fill={`url(#${gradId})`} opacity="0.93" />
          <circle cx="41" cy="23" r="8.5" fill={`url(#${gradId})`} opacity="0.93" />
          <circle cx="24" cy="16" r="9.5" fill={`url(#${gradId})`} opacity="0.95" />
          <circle cx="35" cy="16" r="9.5" fill={`url(#${gradId})`} opacity="0.95" />
          <circle cx="29" cy="12.5" r="8.5" fill={`url(#${gradId})`} opacity="0.97" />
          <circle cx="25" cy="13" r="3.1" fill="#ffffff" opacity="0.6" />
        </g>
      ) : (
        <g opacity="0.72">
          <circle cx="19" cy="24" r="5.2" fill={`url(#${gradId})`} opacity="0.65" />
          <circle cx="39" cy="23" r="5.2" fill={`url(#${gradId})`} opacity="0.65" />
          <circle cx="25" cy="18" r="6" fill={`url(#${gradId})`} opacity="0.74" />
          <circle cx="34" cy="18" r="6" fill={`url(#${gradId})`} opacity="0.74" />
          <circle cx="29" cy="15.5" r="5.8" fill={`url(#${gradId})`} opacity="0.8" />
        </g>
      )}
    </motion.svg>
  );
}

export function TodayView({
  onOpenCheckIn,
  onOpenLibrary,
  onOpenCalendar,
}: TodayViewProps) {
  const {
    activeData,
    activeProfile,
    myProfile,
    selectedDate,
    setSelectedDate,
    isReadOnly,
    updateProfile,
    updateDayLog,
    addCustomHabit,
    deleteCustomHabit,
    upsertCalendarBlock,
    deleteCalendarBlock,
    saveJournalEntry,
  } = useWorkspace();

  const [editingHabit, setEditingHabit] = useState<CoreHabitId | null>(null);
  const [rowBurst, setRowBurst] = useState<{
    id: CoreHabitId;
    key: number;
    label: string;
    celebrated: boolean;
  } | null>(null);
  const [lastUndo, setLastUndo] = useState<{
    label: string;
    dateStr: string;
    patch: Partial<DailyLog>;
  } | null>(null);
  const burstTimerRef = useRef<number | null>(null);
  const undoTimerRef = useRef<number | null>(null);
  const tasksSectionRef = useRef<HTMLDivElement | null>(null);

  const [newTaskText, setNewTaskText] = useState('');
  const [showCustomForm, setShowCustomForm] = useState(false);
  const [customForm, setCustomForm] = useState({
    name: '',
    habitType: 'check' as 'check' | 'counter',
    unit: '',
    target: 1,
  });

  useEffect(() => {
    setLastUndo(null);
  }, [selectedDate]);

  useEffect(() => {
    return () => {
      if (burstTimerRef.current) window.clearTimeout(burstTimerRef.current);
      if (undoTimerRef.current) window.clearTimeout(undoTimerRef.current);
    };
  }, []);

  const log = useMemo(
    () => getDayLogSafe(activeData.logsByDate, selectedDate),
    [activeData.logsByDate, selectedDate]
  );
  const yesterdayLog = useMemo(
    () => getDayLogSafe(activeData.logsByDate, shiftDateStr(selectedDate, -1)),
    [activeData.logsByDate, selectedDate]
  );

  const todayEval = useMemo(() => evaluateDay(log), [log]);
  const yesterdayEval = useMemo(() => evaluateDay(yesterdayLog), [yesterdayLog]);
  const dayDelta = useMemo(
    () => calcDeltaPct(todayEval.volumeScore, yesterdayEval.volumeScore),
    [todayEval.volumeScore, yesterdayEval.volumeScore]
  );
  const consistency = useMemo(
    () => computeConsistencyInsights(activeData.logsByDate, selectedDate, 30),
    [activeData.logsByDate, selectedDate]
  );
  const atRiskSet = useMemo(() => new Set(consistency.atRiskToday), [consistency.atRiskToday]);

  const todayStr = todayDateStr();

  const { strongStreak, habitStreaks } = useMemo(() => {
    const isStrong = (dStr: string) =>
      evaluateDay(getDayLogSafe(activeData.logsByDate, dStr)).metCount >= STRONG_DAY_MIN_MET;

    let streak = 0;
    const allowGrace = selectedDate >= todayStr;
    let cursor = isStrong(selectedDate) || !allowGrace ? selectedDate : shiftDateStr(selectedDate, -1);
    for (let i = 0; i < 365; i++) {
      if (isStrong(cursor)) {
        streak += 1;
        cursor = shiftDateStr(cursor, -1);
      } else {
        break;
      }
    }

    const streaks = {} as Record<CoreHabitId, number>;
    CORE_HABITS_META.forEach((h) => {
      let s = 0;
      const metToday = isCoreHabitMet(getDayLogSafe(activeData.logsByDate, selectedDate), h.id);
      let c = metToday || !allowGrace ? selectedDate : shiftDateStr(selectedDate, -1);
      for (let i = 0; i < 120; i++) {
        if (isCoreHabitMet(getDayLogSafe(activeData.logsByDate, c), h.id)) {
          s += 1;
          c = shiftDateStr(c, -1);
        } else {
          break;
        }
      }
      streaks[h.id] = s;
    });

    return { strongStreak: streak, habitStreaks: streaks };
  }, [activeData.logsByDate, selectedDate, todayStr]);

  const sleepWeekNights: SleepWeekDay[] = useMemo(() => {
    const dayLetters = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
    return getLastNDates(selectedDate, 7, 0).map((dStr) => {
      const d = parseDateStr(dStr);
      const l = getDayLogSafe(activeData.logsByDate, dStr);
      return {
        dayLabel: dayLetters[d.getDay()],
        dateStr: dStr,
        hours: l.sleepHours,
        isSelected: dStr === selectedDate,
      };
    });
  }, [activeData.logsByDate, selectedDate]);

  const todayBlocks = useMemo(
    () =>
      activeData.calendarBlocks
        .filter((b) => b.blockDate === selectedDate)
        .sort((a, b) => a.startMin - b.startMin),
    [activeData.calendarBlocks, selectedDate]
  );

  const waterMet = isCoreHabitMet(log, 'water');
  const sleepMet = isCoreHabitMet(log, 'sleep');
  const readingMet = isCoreHabitMet(log, 'reading');
  const collegeMet = isCoreHabitMet(log, 'college');
  const extraMet = isCoreHabitMet(log, 'extra');
  const languageMet = isCoreHabitMet(log, 'language');
  const medMet = isCoreHabitMet(log, 'meditation');
  const phoneMet = isCoreHabitMet(log, 'phone');
  const phoneExceeded = log.phoneLogged && log.phoneMin > THRESHOLDS.phoneMaxMin;

  const skills = activeData.skills;

  const triggerAction = (
    habitId: CoreHabitId,
    habitTitle: string,
    fn: () => ActionResult
  ) => {
    if (isReadOnly) return;
    const res = fn();
    setRowBurst({
      id: habitId,
      key: Date.now() + Math.random(),
      label: res.crossedGoal ? '+15 XP' : res.chipLabel,
      celebrated: res.crossedGoal,
    });
    if (burstTimerRef.current) window.clearTimeout(burstTimerRef.current);
    burstTimerRef.current = window.setTimeout(() => setRowBurst(null), 950);

    setLastUndo({
      label: `${habitTitle} · ${res.chipLabel}`,
      dateStr: selectedDate,
      patch: res.undoPatch,
    });
    if (undoTimerRef.current) window.clearTimeout(undoTimerRef.current);
    undoTimerRef.current = window.setTimeout(() => setLastUndo(null), 6000);
  };

  const handleWaterChange = (nextL: number) => {
    if (isReadOnly) return;
    const prev = log.waterL;
    updateDayLog(selectedDate, { waterL: nextL });
    if (nextL >= THRESHOLDS.waterL && prev < THRESHOLDS.waterL) {
      playChime('celebrate', myProfile.soundMuted);
    }
    const diff = Number((nextL - prev).toFixed(1));
    if (diff !== 0) {
      setLastUndo({
        label: `Drink water · ${diff > 0 ? `+${diff}L` : `${diff}L`}`,
        dateStr: selectedDate,
        patch: { waterL: prev },
      });
      if (undoTimerRef.current) window.clearTimeout(undoTimerRef.current);
      undoTimerRef.current = window.setTimeout(() => setLastUndo(null), 6000);
    }
  };

  const activeWorld: WorldSceneId = myProfile.worldScene ?? 'fuji';

  const habitTiles: BentoHabitTile[] = [
    {
      id: 'water',
      kind: 'water',
      title: 'Drink water',
      rule: 'Min 3.0 L',
      valueLabel: `${log.waterL} / 3.0 L`,
      stepLabel: '0.5L',
      progressPct: Math.min(100, Math.round((log.waterL / THRESHOLDS.waterL) * 100)),
      met: waterMet,
      canDecrement: log.waterL > 0,
      glowColor: HABIT_COLOR_MAP.water,
      icon: Droplets,
      onIncrement: () =>
        triggerAction('water', 'Drink water', () => {
          const prev = log.waterL;
          const next = Math.min(99.5, Number((prev + 0.5).toFixed(1)));
          updateDayLog(selectedDate, { waterL: next });
          const crossedGoal = next >= THRESHOLDS.waterL && prev < THRESHOLDS.waterL;
          if (crossedGoal) playChime('celebrate', myProfile.soundMuted);
          return { chipLabel: '+0.5L', undoPatch: { waterL: prev }, crossedGoal };
        }),
      onDecrement: () =>
        triggerAction('water', 'Drink water', () => {
          const prev = log.waterL;
          const next = Math.max(0, Number((prev - 0.5).toFixed(1)));
          updateDayLog(selectedDate, { waterL: next });
          return { chipLabel: '-0.5L', undoPatch: { waterL: prev }, crossedGoal: false };
        }),
    },
    {
      id: 'gym',
      kind: 'toggle',
      title: 'Fitness',
      rule: log.gymSplit ? log.gymSplit : 'Daily movement',
      valueLabel: log.gymDone ? 'Done today' : 'Tap to bloom',
      progressPct: log.gymDone ? 100 : 0,
      met: log.gymDone,
      glowColor: HABIT_COLOR_MAP.gym,
      icon: Dumbbell,
      onIncrement: () =>
        triggerAction('gym', 'Fitness', () => {
          const prev = log.gymDone;
          const next = !prev;
          updateDayLog(selectedDate, { gymDone: next });
          if (next) playChime('tick', myProfile.soundMuted);
          return { chipLabel: next ? 'Done' : 'Unmarked', undoPatch: { gymDone: prev }, crossedGoal: next };
        }),
    },
    {
      id: 'coldShower',
      kind: 'toggle',
      title: 'Cold shower',
      rule: 'Daily cold exposure',
      valueLabel: log.coldShowerDone ? 'Done today' : 'Tap to bloom',
      progressPct: log.coldShowerDone ? 100 : 0,
      met: Boolean(log.coldShowerDone),
      glowColor: HABIT_COLOR_MAP.coldShower,
      icon: Snowflake,
      onIncrement: () =>
        triggerAction('coldShower', 'Cold shower', () => {
          const prev = Boolean(log.coldShowerDone);
          const next = !prev;
          updateDayLog(selectedDate, { coldShowerDone: next });
          if (next) playChime('tick', myProfile.soundMuted);
          return { chipLabel: next ? 'Done' : 'Unmarked', undoPatch: { coldShowerDone: prev }, crossedGoal: next };
        }),
    },
    {
      id: 'nutrition',
      kind: 'toggle',
      title: 'Nutrition',
      rule: 'Clean meals',
      valueLabel: log.nutritionDone ? 'Done today' : 'Tap to bloom',
      progressPct: log.nutritionDone ? 100 : 0,
      met: log.nutritionDone,
      glowColor: HABIT_COLOR_MAP.nutrition,
      icon: Utensils,
      onIncrement: () =>
        triggerAction('nutrition', 'Nutrition', () => {
          const prev = log.nutritionDone;
          const next = !prev;
          updateDayLog(selectedDate, { nutritionDone: next });
          if (next) playChime('tick', myProfile.soundMuted);
          return { chipLabel: next ? 'Done' : 'Unmarked', undoPatch: { nutritionDone: prev }, crossedGoal: next };
        }),
    },
    {
      id: 'sleep',
      kind: 'stepper',
      title: 'Sleep',
      rule: 'Min 6.0 hours',
      valueLabel: `${log.sleepHours} / 6.0 h`,
      stepLabel: '0.5h',
      progressPct: Math.min(100, Math.round((log.sleepHours / THRESHOLDS.sleepHours) * 100)),
      met: sleepMet,
      canDecrement: log.sleepHours > 0,
      glowColor: HABIT_COLOR_MAP.sleep,
      icon: Moon,
      onIncrement: () =>
        triggerAction('sleep', 'Sleep', () => {
          const prev = log.sleepHours;
          const next = Math.min(24, prev + 0.5);
          updateDayLog(selectedDate, { sleepHours: next });
          const crossedGoal = next >= THRESHOLDS.sleepHours && prev < THRESHOLDS.sleepHours;
          if (crossedGoal) playChime('celebrate', myProfile.soundMuted);
          return { chipLabel: '+0.5h', undoPatch: { sleepHours: prev }, crossedGoal };
        }),
      onDecrement: () =>
        triggerAction('sleep', 'Sleep', () => {
          const prev = log.sleepHours;
          const next = Math.max(0, prev - 0.5);
          updateDayLog(selectedDate, { sleepHours: next });
          return { chipLabel: '-0.5h', undoPatch: { sleepHours: prev }, crossedGoal: false };
        }),
    },
    {
      id: 'college',
      kind: 'stepper',
      title: 'College study',
      rule: 'Min 1h',
      valueLabel: `${formatMinsToHm(log.collegeMin)} / 1h`,
      stepLabel: '15m',
      progressPct: Math.min(100, Math.round((log.collegeMin / THRESHOLDS.collegeMin) * 100)),
      met: collegeMet,
      canDecrement: log.collegeMin > 0,
      glowColor: HABIT_COLOR_MAP.college,
      icon: GraduationCap,
      onIncrement: () =>
        triggerAction('college', 'College study', () => {
          const prev = log.collegeMin;
          const next = prev + 15;
          updateDayLog(selectedDate, { collegeMin: next });
          const crossedGoal = next >= THRESHOLDS.collegeMin && prev < THRESHOLDS.collegeMin;
          if (crossedGoal) playChime('celebrate', myProfile.soundMuted);
          return { chipLabel: '+15m', undoPatch: { collegeMin: prev }, crossedGoal };
        }),
      onDecrement: () =>
        triggerAction('college', 'College study', () => {
          const prev = log.collegeMin;
          const next = Math.max(0, prev - 15);
          updateDayLog(selectedDate, { collegeMin: next });
          return { chipLabel: '-15m', undoPatch: { collegeMin: prev }, crossedGoal: false };
        }),
    },
    {
      id: 'extra',
      kind: 'stepper',
      title: 'Extra learning',
      rule: 'Min 3h',
      valueLabel: `${formatMinsToHm(log.extraMin)} / 3h`,
      stepLabel: '15m',
      progressPct: Math.min(100, Math.round((log.extraMin / THRESHOLDS.extraMin) * 100)),
      met: extraMet,
      canDecrement: log.extraMin > 0,
      glowColor: HABIT_COLOR_MAP.extra,
      icon: Cpu,
      onIncrement: () =>
        triggerAction('extra', 'Extra learning', () => {
          const prev = log.extraMin;
          const next = prev + 15;
          updateDayLog(selectedDate, { extraMin: next });
          const crossedGoal = next >= THRESHOLDS.extraMin && prev < THRESHOLDS.extraMin;
          if (crossedGoal) playChime('celebrate', myProfile.soundMuted);
          return { chipLabel: '+15m', undoPatch: { extraMin: prev }, crossedGoal };
        }),
      onDecrement: () =>
        triggerAction('extra', 'Extra learning', () => {
          const prev = log.extraMin;
          const next = Math.max(0, prev - 15);
          updateDayLog(selectedDate, { extraMin: next });
          return { chipLabel: '-15m', undoPatch: { extraMin: prev }, crossedGoal: false };
        }),
    },
    {
      id: 'language',
      kind: 'stepper',
      title: 'New language',
      rule: log.languageNote ? log.languageNote : 'Min 15m',
      valueLabel: `${formatMinsToHm(log.languageMin || 0)} / 15m`,
      stepLabel: '5m',
      progressPct: Math.min(100, Math.round(((log.languageMin || 0) / THRESHOLDS.languageMin) * 100)),
      met: languageMet,
      canDecrement: (log.languageMin || 0) > 0,
      glowColor: HABIT_COLOR_MAP.language,
      icon: Languages,
      onIncrement: () =>
        triggerAction('language', 'New language', () => {
          const prev = log.languageMin || 0;
          const next = Math.min(1440, prev + 5);
          updateDayLog(selectedDate, { languageMin: next });
          const crossedGoal = next >= THRESHOLDS.languageMin && prev < THRESHOLDS.languageMin;
          if (crossedGoal) playChime('celebrate', myProfile.soundMuted);
          return { chipLabel: '+5m', undoPatch: { languageMin: prev }, crossedGoal };
        }),
      onDecrement: () =>
        triggerAction('language', 'New language', () => {
          const prev = log.languageMin || 0;
          const next = Math.max(0, prev - 5);
          updateDayLog(selectedDate, { languageMin: next });
          return { chipLabel: '-5m', undoPatch: { languageMin: prev }, crossedGoal: false };
        }),
    },
    {
      id: 'reading',
      kind: 'stepper',
      title: 'Reading books',
      rule: 'Min 10 pages',
      valueLabel: `${log.readingPages} / 10 pg`,
      stepLabel: '5 pg',
      progressPct: Math.min(100, Math.round((log.readingPages / THRESHOLDS.readingPages) * 100)),
      met: readingMet,
      canDecrement: log.readingPages > 0,
      glowColor: HABIT_COLOR_MAP.reading,
      icon: BookMarked,
      onIncrement: () =>
        triggerAction('reading', 'Reading books', () => {
          const prev = log.readingPages;
          const next = prev + 5;
          updateDayLog(selectedDate, { readingPages: next });
          const crossedGoal = next >= THRESHOLDS.readingPages && prev < THRESHOLDS.readingPages;
          if (crossedGoal) playChime('celebrate', myProfile.soundMuted);
          return { chipLabel: '+5 pg', undoPatch: { readingPages: prev }, crossedGoal };
        }),
      onDecrement: () =>
        triggerAction('reading', 'Reading books', () => {
          const prev = log.readingPages;
          const next = Math.max(0, prev - 5);
          updateDayLog(selectedDate, { readingPages: next });
          return { chipLabel: '-5 pg', undoPatch: { readingPages: prev }, crossedGoal: false };
        }),
    },
    {
      id: 'meditation',
      kind: 'stepper',
      title: 'Meditation',
      rule: 'Min 10m',
      valueLabel: `${log.meditationMin} / 10m`,
      stepLabel: '5m',
      progressPct: Math.min(100, Math.round((log.meditationMin / THRESHOLDS.meditationMin) * 100)),
      met: medMet,
      canDecrement: log.meditationMin > 0,
      glowColor: HABIT_COLOR_MAP.meditation,
      icon: Brain,
      onIncrement: () =>
        triggerAction('meditation', 'Meditation', () => {
          const prev = log.meditationMin;
          const next = prev + 5;
          updateDayLog(selectedDate, { meditationMin: next });
          const crossedGoal = next >= THRESHOLDS.meditationMin && prev < THRESHOLDS.meditationMin;
          if (crossedGoal) playChime('celebrate', myProfile.soundMuted);
          return { chipLabel: '+5m', undoPatch: { meditationMin: prev }, crossedGoal };
        }),
      onDecrement: () =>
        triggerAction('meditation', 'Meditation', () => {
          const prev = log.meditationMin;
          const next = Math.max(0, prev - 5);
          updateDayLog(selectedDate, { meditationMin: next });
          return { chipLabel: '-5m', undoPatch: { meditationMin: prev }, crossedGoal: false };
        }),
    },
    {
      id: 'phone',
      kind: 'phone',
      title: 'Phone limit',
      rule: 'Max 1 hour',
      valueLabel: phoneExceeded
        ? `${formatMinsToHm(log.phoneMin)} · Limit Exceeded`
        : log.phoneLogged
          ? `${formatMinsToHm(log.phoneMin)} · Under 1h`
          : 'Tap to log ≤1h',
      stepLabel: '15m',
      progressPct: phoneMet ? 100 : log.phoneLogged ? 40 : 0,
      met: phoneMet,
      warn: phoneExceeded,
      canDecrement: log.phoneLogged && log.phoneMin > 0,
      glowColor: HABIT_COLOR_MAP.phone,
      icon: Smartphone,
      onQuickConfirmPhone: () =>
        triggerAction('phone', 'Phone limit', () => {
          updateDayLog(selectedDate, { phoneLogged: true, phoneMin: 0 });
          playChime('tick', myProfile.soundMuted);
          return {
            chipLabel: '≤1h ok',
            undoPatch: { phoneLogged: false, phoneMin: 0 },
            crossedGoal: true,
          };
        }),
      onIncrement: () =>
        triggerAction('phone', 'Phone limit', () => {
          const prevLogged = log.phoneLogged;
          const prevMin = log.phoneMin;
          const next = prevMin + 15;
          updateDayLog(selectedDate, { phoneLogged: true, phoneMin: next });
          if (next > THRESHOLDS.phoneMaxMin) playChime('warn', myProfile.soundMuted);
          return {
            chipLabel: '+15m',
            undoPatch: { phoneLogged: prevLogged, phoneMin: prevMin },
            crossedGoal: !prevLogged && next <= THRESHOLDS.phoneMaxMin,
          };
        }),
      onDecrement: () =>
        triggerAction('phone', 'Phone limit', () => {
          const prevLogged = log.phoneLogged;
          const prevMin = log.phoneMin;
          const next = Math.max(0, prevMin - 15);
          updateDayLog(selectedDate, { phoneLogged: true, phoneMin: next });
          return {
            chipLabel: '-15m',
            undoPatch: { phoneLogged: prevLogged, phoneMin: prevMin },
            crossedGoal: prevMin > THRESHOLDS.phoneMaxMin && next <= THRESHOLDS.phoneMaxMin,
          };
        }),
    },
  ];

  const handleHeroHabitTap = (habitId: CoreHabitId) => {
    if (isReadOnly) return;
    const found = habitTiles.find((t) => t.id === habitId);
    if (!found) return;
    if (found.kind === 'phone' && !log.phoneLogged && found.onQuickConfirmPhone) {
      found.onQuickConfirmPhone();
    } else {
      found.onIncrement();
    }
  };

  const handleUndoLast = () => {
    if (!lastUndo || isReadOnly) return;
    updateDayLog(lastUndo.dateStr, lastUndo.patch);
    setLastUndo(null);
    if (undoTimerRef.current) window.clearTimeout(undoTimerRef.current);
  };

  const handleAddTask = (e: FormEvent) => {
    e.preventDefault();
    if (isReadOnly || !newTaskText.trim()) return;
    updateDayLog(selectedDate, (cur) => ({
      ...cur,
      tasks: [...cur.tasks, { id: makeUuid(), text: newTaskText.trim(), done: false }],
    }));
    setNewTaskText('');
  };

  const editingMeta = useMemo(() => {
    if (!editingHabit) return null;
    const found = habitTiles.find((t) => t.id === editingHabit);
    return found ? { title: found.title, rule: found.rule, valueLabel: found.valueLabel } : null;
  }, [editingHabit, habitTiles]);

  return (
    <div className="space-y-4">
      {/* 1. INTERACTIVE 60FPS SOFTHOUR PANORAMIC LIVING HERO */}
      <LivingHeroBanner
        displayName={activeProfile.displayName}
        selectedDate={selectedDate}
        theme={myProfile.theme}
        worldScene={myProfile.worldScene ?? 'fuji'}
        skyMode={myProfile.skyMode ?? 'auto'}
        todayLog={log}
        todayEval={todayEval}
        dayOverDayDelta={dayDelta}
        strongStreak={strongStreak}
        isReadOnly={isReadOnly}
        onOpenCheckIn={onOpenCheckIn}
        onChangeWorld={(worldScene) => updateProfile({ worldScene })}
        onChangeTheme={(theme) => updateProfile({ theme })}
        onChangeSkyMode={(skyMode) => updateProfile({ skyMode })}
        onTapHabit={handleHeroHabitTap}
      />

      {/* COMPACT 7-DAY DATE STRIP */}
      <WeekStrip
        selectedDate={selectedDate}
        logsByDate={activeData.logsByDate}
        onSelectDate={setSelectedDate}
      />

      {/* ROW 1: SOFTHOUR TALL FROSTED PORTRAIT HABITS (8 cols) + DRINK WATER GLASS (4 cols) */}
      <section
        data-testid="habits-tracker-list"
        className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch"
      >
        {/* LEFT 8 COLS: FROSTED HABITS CARD (4 x 3 SYMMETRICAL PORTRAIT GRID) */}
        <SurfaceCard className="xl:col-span-8 rounded-[24px] p-4 sm:p-5 flex flex-col justify-between gap-4">
          <div className="flex flex-wrap items-start justify-between gap-2.5">
            <div>
              <h2 className="font-editorial text-2xl font-semibold leading-tight">Habits</h2>
              <p className="text-xs mt-0.5 tabular-nums" style={{ color: 'var(--text-muted)' }}>
                {todayEval.metCount} of {todayEval.totalCore} done ({todayEval.corePct}%)
                {atRiskSet.size > 0
                  ? ` · ${atRiskSet.size} missed yesterday — protect them today`
                  : ' · Tap any card to bloom it'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-1" aria-label="Habit completion dots">
                {habitTiles.map((tile) => (
                  <span
                    key={`dot-${tile.id}`}
                    title={`${tile.title}: ${tile.met ? 'Done' : 'Not yet'}`}
                    className="w-2.5 h-2.5 rounded-full transition-all duration-300"
                    style={{
                      background: tile.warn
                        ? 'var(--danger)'
                        : tile.met
                          ? tile.glowColor
                          : 'var(--grid-sq-border)',
                      boxShadow: tile.met ? `0 0 6px ${tile.glowColor}` : undefined,
                    }}
                  />
                ))}
              </div>

              <AnimatePresence>
                {lastUndo && lastUndo.dateStr === selectedDate && !isReadOnly && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.92, y: -4 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.92 }}
                    role="status"
                    className="flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px]"
                    style={{
                      background: 'var(--bg-elevated)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-muted)',
                    }}
                  >
                    <span className="max-w-[130px] truncate">{lastUndo.label}</span>
                    <button
                      type="button"
                      onClick={handleUndoLast}
                      className="tactile-btn font-semibold inline-flex items-center gap-1 hover:underline"
                      style={{ color: 'var(--accent)' }}
                    >
                      <Undo2 className="w-3 h-3" />
                      Undo
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>

          {/* 4 x 3 SoftHour Tall Portrait Frosted Pastel Habit Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
            {habitTiles.map((tile) => {
              const Icon = tile.icon;
              const isOpen = editingHabit === tile.id;
              const activeBurst = rowBurst?.id === tile.id ? rowBurst : null;
              const streak = habitStreaks[tile.id] ?? 0;

              const handleCardClick = () => {
                if (isReadOnly) return;
                if (tile.kind === 'phone' && !log.phoneLogged && tile.onQuickConfirmPhone) {
                  tile.onQuickConfirmPhone();
                } else {
                  tile.onIncrement();
                }
              };

              return (
                <motion.div
                  key={tile.id}
                  whileTap={isReadOnly ? undefined : { scale: 0.975 }}
                  transition={{ type: 'spring', stiffness: 420, damping: 28 }}
                  className="h-full"
                >
                  <div
                    data-habit-id={tile.id}
                    data-met={String(tile.met)}
                    onClick={handleCardClick}
                    onPointerMove={(e) => {
                      if (!isReadOnly) applyCardTilt3D(e, 6.5);
                    }}
                    onPointerLeave={resetCardTilt3D}
                    className="softhour-habit-card habit-card-3d-inner group relative rounded-[20px] border p-3.5 flex flex-col justify-between min-h-[154px] h-full cursor-pointer overflow-hidden select-none"
                    style={{
                      background: tile.met
                        ? `linear-gradient(155deg, color-mix(in srgb, ${tile.glowColor} 22%, var(--bg-elevated)) 0%, color-mix(in srgb, ${tile.glowColor} 10%, var(--bg-surface)) 100%)`
                        : `linear-gradient(155deg, color-mix(in srgb, ${tile.glowColor} 7%, var(--bg-surface)) 0%, var(--bg-elevated) 100%)`,
                      borderColor: tile.warn
                        ? 'var(--danger)'
                        : tile.met
                          ? `color-mix(in srgb, ${tile.glowColor} 50%, transparent)`
                          : 'var(--border-subtle)',
                    }}
                  >
                  {/* Smooth Spring Rising Liquid Progress Wash Inside Partial Cards */}
                  {tile.progressPct > 0 && !tile.met && (
                    <motion.div
                      aria-hidden="true"
                      initial={false}
                      animate={{ height: `${Math.max(16, Math.min(86, tile.progressPct))}%` }}
                      transition={{ type: 'spring', stiffness: 200, damping: 26 }}
                      className="pointer-events-none absolute inset-x-0 bottom-0"
                      style={{
                        background: `linear-gradient(180deg, color-mix(in srgb, ${tile.glowColor} 22%, transparent) 0%, color-mix(in srgb, ${tile.glowColor} 11%, transparent) 100%)`,
                        borderTop: `1px solid color-mix(in srgb, ${tile.glowColor} 32%, transparent)`,
                      }}
                    />
                  )}

                  {/* Painterly Corner World Emblem */}
                  <MiniWorldEmblem
                    world={activeWorld}
                    met={tile.met}
                    color={tile.glowColor}
                    idSuffix={tile.id}
                  />

                  {/* SoftHour Floating Golden +15 XP / Delta Reward Chip */}
                  <AnimatePresence>
                    {activeBurst && (
                      <motion.span
                        key={activeBurst.key}
                        aria-hidden="true"
                        initial={{ opacity: 0, y: 10, scale: 0.78 }}
                        animate={{ opacity: 1, y: -18, scale: 1 }}
                        exit={{ opacity: 0, y: -32, scale: 0.9 }}
                        transition={{ duration: 0.78, ease: 'easeOut' }}
                        className="pointer-events-none absolute right-3 top-9 z-30 px-2.5 py-0.5 rounded-full text-[11px] font-bold shadow-md"
                        style={{
                          background: activeBurst.celebrated
                            ? 'linear-gradient(135deg, #f8d878 0%, #e4a846 100%)'
                            : tile.warn
                              ? 'var(--danger)'
                              : tile.glowColor,
                          color: activeBurst.celebrated ? '#2a1d0d' : '#ffffff',
                        }}
                      >
                        {activeBurst.label}
                      </motion.span>
                    )}
                  </AnimatePresence>

                  {activeBurst?.celebrated && (
                    <span
                      key={`sp-${activeBurst.key}`}
                      aria-hidden="true"
                      className="sparkle-burst"
                      style={{ top: 'auto', bottom: '28px', right: '26px' }}
                    >
                      {SPARKLE_VECTORS.map((v, sIdx) => {
                        const palette = WORLD_BURST_PALETTES[activeWorld] ?? WORLD_BURST_PALETTES.fuji;
                        return (
                          <span
                            key={sIdx}
                            className="sparkle-dot"
                            style={
                              {
                                '--sx': `${v.x}px`,
                                '--sy': `${v.y}px`,
                                background: palette[sIdx % palette.length],
                                width: activeWorld === 'fuji' ? '8px' : '6px',
                                height: activeWorld === 'fuji' ? '5px' : '6px',
                              } as CSSProperties
                            }
                          />
                        );
                      })}
                    </span>
                  )}

                  {/* TOP ROW: Spring Icon/Check Badge + Comfortable Micro-Controls */}
                  <div className="flex items-start justify-between gap-1 relative z-10">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <motion.span
                        key={`${tile.id}-badge-${tile.met}`}
                        initial={tile.met ? { scale: 0.72 } : false}
                        animate={{ scale: 1 }}
                        transition={{ type: 'spring', stiffness: 450, damping: 18 }}
                        className="w-7 h-7 rounded-full flex items-center justify-center shrink-0 shadow-sm"
                        style={
                          tile.met
                            ? { background: tile.glowColor, color: '#ffffff' }
                            : {
                                background: `color-mix(in srgb, ${tile.glowColor} 16%, var(--bg-surface))`,
                                color: tile.glowColor,
                              }
                        }
                      >
                        {tile.kind === 'toggle' ? (
                          <Icon className="w-3.5 h-3.5" />
                        ) : tile.met ? (
                          <Check className="w-3.5 h-3.5 stroke-[2.6]" />
                        ) : (
                          <Icon className="w-3.5 h-3.5" />
                        )}
                      </motion.span>
                      {streak > 0 && (
                        <span
                          className="inline-flex items-center gap-0.5 text-[10px] font-semibold tabular-nums"
                          style={{ color: tile.glowColor }}
                        >
                          <Flame className="w-2.5 h-2.5" />
                          {streak}
                        </span>
                      )}
                    </div>

                    {/* Top-right tactile micro-controls */}
                    <div
                      className="flex items-center gap-1 shrink-0"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {tile.kind === 'toggle' && (
                        <button
                          type="button"
                          disabled={isReadOnly}
                          aria-label={`Log ${tile.title}`}
                          onClick={tile.onIncrement}
                          className="tactile-btn w-7 h-7 rounded-full flex items-center justify-center disabled:opacity-45 border"
                          style={
                            tile.met
                              ? {
                                  background: tile.glowColor,
                                  borderColor: tile.glowColor,
                                  color: '#ffffff',
                                }
                              : {
                                  background: 'color-mix(in srgb, var(--bg-surface) 82%, transparent)',
                                  borderColor: 'var(--border-subtle)',
                                  color: 'var(--text-muted)',
                                }
                          }
                        >
                          {tile.met ? <Check className="w-3.5 h-3.5 stroke-[2.6]" /> : <Plus className="w-3.5 h-3.5" />}
                        </button>
                      )}

                      {(tile.kind === 'stepper' || tile.kind === 'water') && (
                        <div
                          className="inline-flex items-center rounded-full p-0.5 border"
                          style={{
                            background: 'color-mix(in srgb, var(--bg-surface) 82%, transparent)',
                            borderColor: 'var(--border-subtle)',
                          }}
                        >
                          <button
                            type="button"
                            disabled={isReadOnly || !tile.canDecrement}
                            aria-label={tile.kind === 'water' ? 'Step water down' : `Decrease ${tile.title}`}
                            onClick={tile.onDecrement}
                            className="tactile-btn w-6 h-6 rounded-full flex items-center justify-center disabled:opacity-30"
                            style={{ color: 'var(--text-primary)' }}
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            disabled={isReadOnly}
                            aria-label={tile.kind === 'water' ? 'Step water up' : `Increase ${tile.title}`}
                            onClick={tile.onIncrement}
                            className="tactile-btn w-6 h-6 rounded-full flex items-center justify-center disabled:opacity-40"
                            style={{
                              background: `color-mix(in srgb, ${tile.glowColor} 24%, var(--bg-surface))`,
                              color: tile.glowColor,
                            }}
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                      )}

                      {tile.kind === 'phone' && (
                        <div className="inline-flex items-center gap-0.5">
                          {!log.phoneLogged && tile.onQuickConfirmPhone && (
                            <button
                              type="button"
                              disabled={isReadOnly}
                              aria-label="Confirm phone under 1 hour"
                              onClick={tile.onQuickConfirmPhone}
                              className="tactile-btn h-6 px-2 rounded-full text-[10px] font-semibold disabled:opacity-50"
                              style={{
                                background: 'var(--success-soft)',
                                color: 'var(--success)',
                              }}
                            >
                              ≤1h
                            </button>
                          )}
                          <div
                            className="inline-flex items-center rounded-full p-0.5 border"
                            style={{
                              background: 'color-mix(in srgb, var(--bg-surface) 82%, transparent)',
                              borderColor: 'var(--border-subtle)',
                            }}
                          >
                            <button
                              type="button"
                              disabled={isReadOnly || !tile.canDecrement}
                              aria-label="Subtract 15m phone"
                              onClick={tile.onDecrement}
                              className="tactile-btn w-6 h-6 rounded-full flex items-center justify-center disabled:opacity-30"
                              style={{ color: 'var(--text-primary)' }}
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              disabled={isReadOnly}
                              aria-label="Add 15m phone"
                              onClick={tile.onIncrement}
                              className="tactile-btn w-6 h-6 rounded-full flex items-center justify-center disabled:opacity-40"
                              style={{
                                background: tile.warn ? 'var(--danger)' : 'transparent',
                                color: tile.warn ? '#ffffff' : 'var(--text-primary)',
                              }}
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      )}

                      <button
                        type="button"
                        aria-label={`Adjust ${tile.title}`}
                        aria-expanded={isOpen}
                        aria-controls={isOpen ? 'habit-inline-editor' : undefined}
                        onClick={() => setEditingHabit((cur) => (cur === tile.id ? null : tile.id))}
                        className={`tactile-btn w-7 h-7 rounded-full flex items-center justify-center shrink-0 transition-opacity ${
                          isOpen ? 'opacity-100' : 'opacity-70 hover:opacity-100 focus:opacity-100'
                        }`}
                        style={
                          isOpen
                            ? { background: 'var(--accent)', color: 'var(--accent-ink)' }
                            : { color: 'var(--text-muted)' }
                        }
                        title={`Notes & exact details for ${tile.title}`}
                      >
                        <SlidersHorizontal className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* BOTTOM-LEFT: Clean Portrait Typography + Crisp Progress Bar */}
                  <div className="relative z-10 pt-4 space-y-2">
                    <div className="pr-11 space-y-0.5">
                      <p className="text-[13.5px] font-semibold leading-snug line-clamp-1">
                        {tile.title}
                      </p>
                      <p
                        className="text-[11.5px] font-semibold tabular-nums truncate"
                        style={{
                          color: tile.warn ? 'var(--danger)' : tile.met ? tile.glowColor : 'var(--text-muted)',
                        }}
                      >
                        {tile.valueLabel}
                      </p>
                      <p
                        className="text-[10px] flex items-center gap-1.5 flex-wrap leading-tight pt-0.5"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        <span className="truncate opacity-85">{tile.rule}</span>
                        {atRiskSet.has(tile.id) && !tile.met && (
                          <span
                            title="Missed yesterday — don't miss twice"
                            className="px-1.5 py-0.5 rounded-full text-[9.5px] font-bold shrink-0"
                            style={{
                              background: 'color-mix(in srgb, var(--warning) 16%, transparent)',
                              color: 'var(--warning)',
                            }}
                          >
                            2nd day
                          </span>
                        )}
                      </p>
                    </div>

                    {/* Sleek bottom progress bar */}
                    <div
                      className="h-1 w-full rounded-full overflow-hidden"
                      style={{ background: 'var(--tile-track-bg)' }}
                    >
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${tile.progressPct}%`,
                          background: tile.warn ? 'var(--danger)' : tile.glowColor,
                        }}
                      />
                    </div>
                  </div>
                  </div>
                </motion.div>
              );
            })}

            {/* 12th Symmetrical Slot: SoftHour Dashed "+ Plant another" Card */}
            <motion.button
              type="button"
              disabled={isReadOnly}
              whileHover={isReadOnly ? undefined : { y: -3 }}
              whileTap={isReadOnly ? undefined : { scale: 0.975 }}
              transition={{ type: 'spring', stiffness: 420, damping: 28 }}
              onClick={() => {
                setShowCustomForm(true);
                tasksSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
              }}
              className="rounded-[20px] border border-dashed p-3.5 min-h-[148px] flex flex-col items-center justify-center gap-2 text-center transition hover:opacity-100 opacity-80 disabled:opacity-40 cursor-pointer"
              style={{
                borderColor: 'var(--border-strong)',
                background: 'color-mix(in srgb, var(--bg-elevated) 55%, transparent)',
                color: 'var(--text-muted)',
              }}
            >
              <span
                className="w-9 h-9 rounded-full flex items-center justify-center border"
                style={{ borderColor: 'var(--border-strong)', color: 'var(--accent)' }}
              >
                <Sparkles className="w-4 h-4" />
              </span>
              <span className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
                Plant another
              </span>
              <span className="text-[10.5px]">
                {activeData.customHabits.length > 0
                  ? `${activeData.customHabits.length} bonus active`
                  : 'Custom daily habit'}
              </span>
            </motion.button>
          </div>
        </SurfaceCard>

        {/* RIGHT 4 COLS: SOFTHOUR POURING DRINK WATER GLASS CARD */}
        <div className="xl:col-span-4">
          <WaterGlassCard
            layout="vertical"
            omitHabitId
            waterL={log.waterL}
            disabled={isReadOnly}
            neverMissTwice={atRiskSet.has('water')}
            onChange={handleWaterChange}
          />
        </div>
      </section>

      {/* SINGLE EXCLUSIVE INLINE ADJUST DRAWER (FRAMER MOTION SPRING) */}
      {editingMeta && (
        <motion.div
          key={`inline-habit-drawer-${editingHabit}`}
          id="habit-inline-editor"
          role="region"
          aria-label={`Adjust ${editingMeta.title}`}
          data-testid="habit-inline-editor"
          initial={{ opacity: 0, y: -8, scale: 0.99 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ type: 'spring', stiffness: 380, damping: 30 }}
        >
            <SurfaceCard className="p-4 sm:p-5 rounded-[22px] space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="font-editorial text-lg font-semibold leading-tight">
                    Adjust {editingMeta.title}
                  </h3>
                  <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                    {editingMeta.rule} · {editingMeta.valueLabel}
                  </p>
                </div>
                <button
                  type="button"
                  aria-label="Close habit editor"
                  onClick={() => setEditingHabit(null)}
                  className="tactile-btn p-1.5 rounded-full"
                  style={{ background: 'var(--bg-elevated)', color: 'var(--text-muted)' }}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {editingHabit === 'water' && (
                <div className="flex flex-wrap items-center gap-2">
                  <label htmlFor="exact-water-input" className="text-xs" style={{ color: 'var(--text-muted)' }}>
                    Exact liters:
                  </label>
                  <input
                    id="exact-water-input"
                    type="number"
                    inputMode="decimal"
                    aria-label="Water liters"
                    step="0.1"
                    min="0"
                    disabled={isReadOnly}
                    value={log.waterL}
                    onChange={(e) =>
                      updateDayLog(selectedDate, {
                        waterL: Math.min(99.9, Math.max(0, Number(e.target.value) || 0)),
                      })
                    }
                    className="w-24 text-center py-2 rounded-xl border text-base sm:text-sm font-semibold tabular-nums outline-none"
                    style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
                  />
                </div>
              )}

              {editingHabit === 'gym' && (
                <div className="space-y-3">
                  <div className="flex flex-wrap gap-1.5">
                    {GYM_SPLITS.map((sp) => (
                      <button
                        key={sp}
                        type="button"
                        disabled={isReadOnly}
                        onClick={() => updateDayLog(selectedDate, { gymSplit: log.gymSplit === sp ? '' : sp })}
                        className="tactile-btn px-3 py-1 rounded-full text-xs font-medium border"
                        style={
                          log.gymSplit === sp
                            ? { background: 'var(--accent)', color: 'var(--accent-ink)', borderColor: 'var(--accent)' }
                            : { background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }
                        }
                      >
                        {sp}
                      </button>
                    ))}
                  </div>
                  <input
                    disabled={isReadOnly}
                    placeholder="Optional fitness note (run, yoga, sport...)"
                    value={log.gymNote}
                    onChange={(e) => updateDayLog(selectedDate, { gymNote: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border text-base sm:text-xs outline-none"
                    style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
                  />
                </div>
              )}

              {editingHabit === 'coldShower' && (
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  Daily cold shower (2–5 min). Tap the Cold shower card to mark it complete.
                </p>
              )}

              {editingHabit === 'language' && (
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <label htmlFor="exact-language-input" className="text-xs" style={{ color: 'var(--text-muted)' }}>
                      Exact minutes:
                    </label>
                    <input
                      id="exact-language-input"
                      type="number"
                      inputMode="numeric"
                      aria-label="New language minutes"
                      min="0"
                      max="1440"
                      disabled={isReadOnly}
                      value={log.languageMin || 0}
                      onChange={(e) =>
                        updateDayLog(selectedDate, {
                          languageMin: Math.min(1440, Math.max(0, Math.round(Number(e.target.value) || 0))),
                        })
                      }
                      className="w-20 text-center py-1.5 rounded-xl border text-base sm:text-xs font-semibold tabular-nums outline-none"
                      style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
                    />
                  </div>
                  <input
                    disabled={isReadOnly}
                    placeholder="Language & focus (e.g. Spanish · 20m speaking)..."
                    value={log.languageNote || ''}
                    onChange={(e) => updateDayLog(selectedDate, { languageNote: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border text-base sm:text-xs outline-none"
                    style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
                  />
                </div>
              )}

              {editingHabit === 'nutrition' && (
                <input
                  disabled={isReadOnly}
                  placeholder="Optional meals note..."
                  value={log.nutritionNote}
                  onChange={(e) => updateDayLog(selectedDate, { nutritionNote: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl border text-base sm:text-xs outline-none"
                  style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
                />
              )}

              {editingHabit === 'sleep' && (
                <div className="flex flex-wrap items-center gap-2">
                  <label htmlFor="exact-sleep-input" className="text-xs" style={{ color: 'var(--text-muted)' }}>
                    Exact hours:
                  </label>
                  <input
                    id="exact-sleep-input"
                    type="number"
                    inputMode="decimal"
                    aria-label="Sleep hours"
                    step="0.5"
                    min="0"
                    max="24"
                    disabled={isReadOnly}
                    value={log.sleepHours}
                    onChange={(e) =>
                      updateDayLog(selectedDate, {
                        sleepHours: Math.min(24, Math.max(0, Number(e.target.value) || 0)),
                      })
                    }
                    className="w-24 text-center py-2 rounded-xl border text-base sm:text-sm font-semibold tabular-nums outline-none"
                    style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
                  />
                </div>
              )}

              {editingHabit === 'college' && (
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <label htmlFor="exact-college-input" className="text-xs" style={{ color: 'var(--text-muted)' }}>
                      Exact minutes:
                    </label>
                    <input
                      id="exact-college-input"
                      type="number"
                      inputMode="numeric"
                      aria-label="College minutes"
                      min="0"
                      disabled={isReadOnly}
                      value={log.collegeMin}
                      onChange={(e) =>
                        updateDayLog(selectedDate, {
                          collegeMin: Math.min(1440, Math.max(0, Math.round(Number(e.target.value) || 0))),
                        })
                      }
                      className="w-20 text-center py-1.5 rounded-xl border text-base sm:text-xs font-semibold tabular-nums outline-none"
                      style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
                    />
                  </div>
                  <input
                    disabled={isReadOnly}
                    placeholder="Subjects studied..."
                    value={log.collegeNote}
                    onChange={(e) => updateDayLog(selectedDate, { collegeNote: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border text-base sm:text-xs outline-none"
                    style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
                  />
                </div>
              )}

              {editingHabit === 'extra' && (
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <label htmlFor="exact-extra-input" className="text-xs" style={{ color: 'var(--text-muted)' }}>
                      Exact minutes:
                    </label>
                    <input
                      id="exact-extra-input"
                      type="number"
                      inputMode="numeric"
                      aria-label="Extra learning minutes"
                      min="0"
                      disabled={isReadOnly}
                      value={log.extraMin}
                      onChange={(e) =>
                        updateDayLog(selectedDate, {
                          extraMin: Math.min(1440, Math.max(0, Math.round(Number(e.target.value) || 0))),
                        })
                      }
                      className="w-20 text-center py-1.5 rounded-xl border text-base sm:text-xs font-semibold tabular-nums outline-none"
                      style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
                    />
                  </div>
                  {skills.length > 0 && (
                    <select
                      aria-label="Link skill to extra learning"
                      disabled={isReadOnly}
                      value={log.extraSkillId ?? ''}
                      onChange={(e) => updateDayLog(selectedDate, { extraSkillId: e.target.value || null })}
                      className="w-full px-3 py-2 rounded-xl border text-xs outline-none"
                      style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
                    >
                      <option value="">Link to a skill (optional)</option>
                      {[...skills]
                        .sort((a, b) => Number(a.completed) - Number(b.completed))
                        .map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.completed ? `${s.name} (mastered)` : s.name}
                          </option>
                        ))}
                    </select>
                  )}
                  <input
                    disabled={isReadOnly}
                    placeholder="What did you build or learn?"
                    value={log.extraNote}
                    onChange={(e) => updateDayLog(selectedDate, { extraNote: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border text-base sm:text-xs outline-none"
                    style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
                  />
                </div>
              )}

              {editingHabit === 'reading' && (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <label htmlFor="exact-reading-input" className="text-xs" style={{ color: 'var(--text-muted)' }}>
                      Exact pages:
                    </label>
                    <input
                      id="exact-reading-input"
                      type="number"
                      inputMode="numeric"
                      aria-label="Reading pages"
                      min="0"
                      disabled={isReadOnly}
                      value={log.readingPages}
                      onChange={(e) =>
                        updateDayLog(selectedDate, {
                          readingPages: Math.min(100000, Math.max(0, Math.round(Number(e.target.value) || 0))),
                        })
                      }
                      className="w-20 text-center py-1.5 rounded-xl border text-base sm:text-xs font-semibold tabular-nums outline-none"
                      style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={onOpenLibrary}
                    className="text-xs font-semibold hover:underline"
                    style={{ color: 'var(--accent)' }}
                  >
                    Open Bookshelf ({activeData.books.length}) →
                  </button>
                </div>
              )}

              {editingHabit === 'meditation' && (
                <div className="flex flex-wrap items-center gap-2">
                  <label htmlFor="exact-med-input" className="text-xs" style={{ color: 'var(--text-muted)' }}>
                    Exact minutes:
                  </label>
                  <input
                    id="exact-med-input"
                    type="number"
                    inputMode="numeric"
                    aria-label="Meditation minutes"
                    min="0"
                    disabled={isReadOnly}
                    value={log.meditationMin}
                    onChange={(e) =>
                      updateDayLog(selectedDate, {
                        meditationMin: Math.min(1440, Math.max(0, Math.round(Number(e.target.value) || 0))),
                      })
                    }
                    className="w-20 text-center py-1.5 rounded-xl border text-base sm:text-xs font-semibold tabular-nums outline-none"
                    style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
                  />
                </div>
              )}

              {editingHabit === 'phone' && (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={isReadOnly}
                    onClick={() => {
                      updateDayLog(selectedDate, { phoneLogged: true, phoneMin: 0 });
                      playChime('tick', myProfile.soundMuted);
                    }}
                    className="tactile-btn px-3 py-1.5 rounded-xl text-xs font-semibold"
                    style={{ background: 'var(--success-soft)', color: 'var(--success)' }}
                  >
                    Reset to Under 1h (0m)
                  </button>
                </div>
              )}
            </SurfaceCard>
          </motion.div>
        )}

      {/* ROW 2: HOW DO YOU FEEL? (4 cols) + TASKS & BONUS HABITS (4 cols) + SLEEP 210° MOON ARCH (4 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <div className="lg:col-span-4">
          <MoodRatingCard
            mood={log.mood}
            dayRating={log.dayRating}
            energyLevel={log.energyLevel ?? 0}
            slipReason={log.slipReason ?? ''}
            dayNote={log.dayNote}
            disabled={isReadOnly}
            onChangeMood={(moodId) => {
              updateDayLog(selectedDate, { mood: moodId });
              if (activeData.journalByDate[selectedDate]) saveJournalEntry(selectedDate, { mood: moodId });
            }}
            onChangeRating={(rating) => {
              updateDayLog(selectedDate, { dayRating: rating });
              playChime('tick', myProfile.soundMuted);
            }}
            onChangeEnergy={(energyLevel) => updateDayLog(selectedDate, { energyLevel })}
            onChangeSlipReason={(slipReason) => updateDayLog(selectedDate, { slipReason })}
            onChangeNote={(dayNote) => updateDayLog(selectedDate, { dayNote })}
          />
        </div>

        {/* Tasks & Bonus Custom Habits */}
        <div ref={tasksSectionRef} className="lg:col-span-4">
          <SurfaceCard className="p-5 rounded-[24px] flex flex-col justify-between gap-3.5 h-full">
            <div className="space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="font-editorial text-xl font-semibold leading-tight">Tasks</h2>
                  <p className="text-xs mt-0.5 tabular-nums" style={{ color: 'var(--text-muted)' }}>
                    {log.tasks.filter((t) => t.done).length} of {log.tasks.length} done
                  </p>
                </div>
                {!isReadOnly && (
                  <button
                    type="button"
                    onClick={() => setShowCustomForm((v) => !v)}
                    className="text-xs font-medium hover:underline"
                    style={{ color: 'var(--accent)' }}
                  >
                    {showCustomForm ? 'Close' : '+ Bonus habit'}
                  </button>
                )}
              </div>

              {!isReadOnly && (
                <form onSubmit={handleAddTask} className="flex gap-2">
                  <input
                    placeholder="Add a concrete task for today..."
                    value={newTaskText}
                    onChange={(e) => setNewTaskText(e.target.value)}
                    className="flex-1 min-w-0 px-3.5 py-2 rounded-xl border text-base sm:text-xs outline-none"
                    style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
                  />
                  <button
                    type="submit"
                    className="tactile-btn px-3.5 py-2 rounded-xl text-xs font-semibold shrink-0"
                    style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
                  >
                    Add
                  </button>
                </form>
              )}

              {log.tasks.length === 0 ? (
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  Nothing planned for {formatHumanDate(selectedDate)} yet.
                </p>
              ) : (
                <div className="space-y-2 max-h-[210px] overflow-y-auto custom-scroll pr-1">
                  {log.tasks.map((t) => (
                    <div
                      key={t.id}
                      className="flex items-center justify-between px-3 py-2 rounded-xl"
                      style={{ background: 'var(--bg-elevated)' }}
                    >
                      <button
                        type="button"
                        disabled={isReadOnly}
                        onClick={() => {
                          updateDayLog(selectedDate, (cur) => ({
                            ...cur,
                            tasks: cur.tasks.map((x) => (x.id === t.id ? { ...x, done: !x.done } : x)),
                          }));
                          if (!t.done) playChime('tick', myProfile.soundMuted);
                        }}
                        className="flex items-center gap-2.5 text-left flex-1 min-w-0 disabled:opacity-75"
                      >
                        <span
                          className="w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0"
                          style={
                            t.done
                              ? { background: 'var(--accent)', borderColor: 'var(--accent)', color: 'var(--accent-ink)' }
                              : { borderColor: 'var(--accent)' }
                          }
                        >
                          {t.done && <Check className="w-2.5 h-2.5" />}
                        </span>
                        <span className={`text-xs truncate ${t.done ? 'line-through opacity-55' : ''}`}>
                          {t.text}
                        </span>
                      </button>
                      {!isReadOnly && (
                        <button
                          type="button"
                          aria-label={`Delete task ${t.text}`}
                          onClick={() =>
                            updateDayLog(selectedDate, (cur) => ({
                              ...cur,
                              tasks: cur.tasks.filter((x) => x.id !== t.id),
                            }))
                          }
                          style={{ color: 'var(--danger)' }}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {showCustomForm && !isReadOnly && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!customForm.name.trim()) return;
                    addCustomHabit({
                      name: customForm.name.trim(),
                      habitType: customForm.habitType,
                      unit: customForm.habitType === 'counter' ? customForm.unit.trim() : '',
                      target:
                        customForm.habitType === 'counter' ? Math.max(1, Number(customForm.target) || 1) : 1,
                    });
                    setCustomForm({ name: '', habitType: 'check', unit: '', target: 1 });
                    setShowCustomForm(false);
                  }}
                  className="pt-2.5 border-t grid grid-cols-3 gap-2"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  <input
                    placeholder="Bonus habit name..."
                    value={customForm.name}
                    onChange={(e) => setCustomForm({ ...customForm, name: e.target.value })}
                    className="col-span-3 px-3 py-1.5 rounded-xl border text-base sm:text-xs outline-none"
                    style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
                  />
                  <select
                    aria-label="Bonus habit type"
                    value={customForm.habitType}
                    onChange={(e) =>
                      setCustomForm({ ...customForm, habitType: e.target.value as 'check' | 'counter' })
                    }
                    className="col-span-2 px-2.5 py-1.5 rounded-xl border text-xs outline-none"
                    style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
                  >
                    <option value="check">Check-off</option>
                    <option value="counter">Counter</option>
                  </select>
                  <button
                    type="submit"
                    className="tactile-btn px-3 py-1.5 rounded-xl text-xs font-semibold"
                    style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
                  >
                    Save
                  </button>
                  {customForm.habitType === 'counter' && (
                    <>
                      <input
                        type="number"
                        inputMode="numeric"
                        min="1"
                        aria-label="Daily target"
                        placeholder="Target"
                        value={customForm.target}
                        onChange={(e) =>
                          setCustomForm({
                            ...customForm,
                            target: Math.max(1, Math.min(100000, Math.round(Number(e.target.value) || 1))),
                          })
                        }
                        className="px-3 py-1.5 rounded-xl border text-base sm:text-xs tabular-nums outline-none"
                        style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
                      />
                      <input
                        aria-label="Unit"
                        placeholder="Unit (e.g. reps)"
                        maxLength={16}
                        value={customForm.unit}
                        onChange={(e) => setCustomForm({ ...customForm, unit: e.target.value })}
                        className="col-span-2 px-3 py-1.5 rounded-xl border text-base sm:text-xs outline-none"
                        style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
                      />
                    </>
                  )}
                </form>
              )}

              {activeData.customHabits.length > 0 && (
                <div className="pt-2.5 border-t space-y-1.5" style={{ borderColor: 'var(--border-subtle)' }}>
                  <p className="text-[10px] font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                    Bonus Habits
                  </p>
                  {activeData.customHabits.map((ch) => {
                    const val = log.customHabitValues[ch.id] ?? 0;
                    const done = ch.habitType === 'check' ? val >= 1 : val >= ch.target;
                    return (
                      <div
                        key={ch.id}
                        className="flex items-center justify-between px-3 py-1.5 rounded-xl"
                        style={{ background: 'var(--bg-elevated)' }}
                      >
                        <span className="text-xs font-medium truncate">{ch.name}</span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {ch.habitType === 'check' ? (
                            <button
                              type="button"
                              disabled={isReadOnly}
                              onClick={() =>
                                updateDayLog(selectedDate, (cur) => ({
                                  ...cur,
                                  customHabitValues: { ...cur.customHabitValues, [ch.id]: done ? 0 : 1 },
                                }))
                              }
                              className="tactile-btn px-2.5 py-0.5 rounded-full text-[11px] font-semibold"
                              style={
                                done
                                  ? { background: 'var(--success)', color: '#fff' }
                                  : { background: 'var(--bg-surface)', color: 'var(--text-muted)' }
                              }
                            >
                              {done ? 'Done' : 'Mark'}
                            </button>
                          ) : (
                            <div className="inline-flex items-center gap-1 text-[11px] tabular-nums">
                              <button
                                type="button"
                                disabled={isReadOnly || val <= 0}
                                aria-label={`Decrease ${ch.name}`}
                                onClick={() =>
                                  updateDayLog(selectedDate, (cur) => ({
                                    ...cur,
                                    customHabitValues: { ...cur.customHabitValues, [ch.id]: Math.max(0, val - 1) },
                                  }))
                                }
                                className="w-6 h-6 rounded-full flex items-center justify-center border"
                                style={{ borderColor: 'var(--border-subtle)' }}
                              >
                                <Minus className="w-3 h-3" />
                              </button>
                              <span className="px-1 font-semibold">
                                {val}/{ch.target}
                                {ch.unit ? ` ${ch.unit}` : ''}
                              </span>
                              <button
                                type="button"
                                disabled={isReadOnly}
                                aria-label={`Increase ${ch.name}`}
                                onClick={() =>
                                  updateDayLog(selectedDate, (cur) => ({
                                    ...cur,
                                    customHabitValues: { ...cur.customHabitValues, [ch.id]: val + 1 },
                                  }))
                                }
                                className="w-6 h-6 rounded-full flex items-center justify-center"
                                style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
                              >
                                <Plus className="w-3 h-3" />
                              </button>
                            </div>
                          )}
                          {!isReadOnly && (
                            <button
                              type="button"
                              aria-label={`Delete bonus habit ${ch.name}`}
                              onClick={() => deleteCustomHabit(ch.id)}
                              style={{ color: 'var(--danger)' }}
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </SurfaceCard>
        </div>

        {/* SoftHour Midnight 210° Sleep Moon Arch */}
        <div className="lg:col-span-4">
          <SleepDial24
            hours={log.sleepHours}
            disabled={isReadOnly}
            weekNights={sleepWeekNights}
            onChange={(nextH) => {
              const prev = log.sleepHours;
              updateDayLog(selectedDate, { sleepHours: nextH });
              if (nextH >= THRESHOLDS.sleepHours && prev < THRESHOLDS.sleepHours) {
                playChime('celebrate', myProfile.soundMuted);
              }
            }}
          />
        </div>
      </div>

      {/* ROW 3: SLEEK FULL-WIDTH SOFTHOUR PAINTED SKY DAY TIMELINE */}
      <DayTimelineCard
        selectedDate={selectedDate}
        blocks={todayBlocks}
        skyMode={myProfile.skyMode ?? 'auto'}
        disabled={isReadOnly}
        onAddBlock={(block) => {
          upsertCalendarBlock(block);
          playChime('tick', myProfile.soundMuted);
        }}
        onToggleBlock={(block) => {
          upsertCalendarBlock({ ...block, done: !block.done });
          if (!block.done) playChime('tick', myProfile.soundMuted);
        }}
        onDeleteBlock={deleteCalendarBlock}
        onOpenCalendar={onOpenCalendar}
      />
    </div>
  );
}
