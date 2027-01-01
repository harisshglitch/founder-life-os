import { useEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent } from 'react';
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
import type { CoreHabitId, DailyLog, WorldSceneId } from '../../types/domain';
import { Bookshelf3DCard } from './Bookshelf3DCard';
import { BreatheWidget } from './BreatheWidget';
import { Consistency40WeekCard } from './Consistency40WeekCard';
import { CountdownCard } from './CountdownCard';
import { DayTimelineCard } from './DayTimelineCard';
import { FocusTreeCard } from './FocusTreeCard';
import {
  HABIT_COLOR_MAP,
  HabitSquareBoard,
  type SquareBoardFocus,
} from './HabitSquareBoard';
import { LifeBalanceCard } from './LifeBalanceCard';
import { MoodRatingCard } from './MoodRatingCard';
import { SleepDial24, type SleepWeekDay } from './SleepDial24';
import { ThisWeekCard } from './ThisWeekCard';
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

const SPARKLE_VECTORS: Array<{ x: number; y: number; color: string }> = [
  { x: 18, y: -14, color: '#5cb88a' },
  { x: -18, y: -12, color: '#f3b74d' },
  { x: 22, y: 6, color: '#6cb2e0' },
  { x: -16, y: 12, color: '#e086a0' },
];

/** World-matched miniature SoftHour corner bloom emblem inside each quiet habit tile */
function MiniWorldEmblem({
  world,
  met,
  color,
}: {
  world: WorldSceneId;
  met: boolean;
  color: string;
}) {
  if (world === 'night_sky' || world === 'aurora') {
    const glow = world === 'aurora' ? '#7cf0d0' : '#f7d88a';
    return (
      <svg
        viewBox="0 0 32 32"
        className={`pointer-events-none absolute right-2 bottom-2 w-7 h-7 transition-all duration-300 ${
          met ? 'opacity-95' : 'opacity-30'
        }`}
        aria-hidden="true"
      >
        <path
          d={
            met
              ? 'M16 4 L18.4 13.6 L28 16 L18.4 18.4 L16 28 L13.6 18.4 L4 16 L13.6 13.6 Z'
              : 'M16 9 L17.4 14.6 L23 16 L17.4 17.4 L16 23 L14.6 17.4 L9 16 L14.6 14.6 Z'
          }
          fill={met ? glow : color}
          className={met ? 'flower-bloom' : undefined}
        />
      </svg>
    );
  }

  if (world === 'koi') {
    return (
      <svg
        viewBox="0 0 36 28"
        className={`pointer-events-none absolute right-2 bottom-2 w-8 h-6 transition-opacity duration-300 ${
          met ? 'opacity-95' : 'opacity-30'
        }`}
        aria-hidden="true"
      >
        <path d="M18 16 L31 12 A14 9 0 1 1 30 20 Z" fill={met ? '#4ca07c' : color} opacity="0.55" />
        {met && (
          <g className="flower-bloom">
            <ellipse cx="18" cy="13" rx="6" ry="3.5" fill="#f7b2c8" />
            <ellipse cx="18" cy="11.5" rx="3.5" ry="4.5" fill="#ffe6ee" />
          </g>
        )}
      </svg>
    );
  }

  if (world === 'rain') {
    return (
      <svg
        viewBox="0 0 32 34"
        className={`pointer-events-none absolute right-2 bottom-2 w-7 h-7 transition-opacity duration-300 ${
          met ? 'opacity-95' : 'opacity-30'
        }`}
        aria-hidden="true"
      >
        <rect x="10" y="13" width="12" height="12" rx="3" fill={met ? '#f4c472' : color} opacity={met ? 0.9 : 0.4} />
        <path d="M7 14 L16 7 L25 14 Z" fill="currentColor" opacity="0.55" />
      </svg>
    );
  }

  if (world === 'meadow') {
    return (
      <svg
        viewBox="0 0 32 36"
        className={`pointer-events-none absolute right-2 bottom-2 w-7 h-8 transition-opacity duration-300 ${
          met ? 'opacity-95' : 'opacity-30'
        }`}
        aria-hidden="true"
      >
        <path d="M16 34 Q16 24 16 15" stroke="#4f8f61" strokeWidth="2" strokeLinecap="round" />
        {met ? (
          <g className="flower-bloom">
            {[0, 72, 144, 216, 288].map((deg) => (
              <ellipse
                key={deg}
                cx="16"
                cy="9"
                rx="3"
                ry="4.8"
                fill={color}
                opacity="0.88"
                transform={`rotate(${deg} 16 14)`}
              />
            ))}
            <circle cx="16" cy="14" r="2.6" fill="#f5d26a" />
          </g>
        ) : (
          <circle cx="16" cy="15" r="3" fill="#6ea67d" opacity="0.6" />
        )}
      </svg>
    );
  }

  // Fuji Sakura sapling
  return (
    <svg
      viewBox="0 0 40 36"
      className={`pointer-events-none absolute right-2 bottom-2 w-8 h-7 transition-opacity duration-300 ${
        met ? 'opacity-95' : 'opacity-28'
      }`}
      aria-hidden="true"
    >
      <path
        d="M20 34 Q20 24 20 17 M20 24 Q14 20 11 17 M20 22 Q26 18 29 15"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="round"
        fill="none"
        opacity="0.6"
      />
      {met ? (
        <g className="flower-bloom">
          <circle cx="20" cy="12" r="7.2" fill="#f3a8bf" opacity="0.92" />
          <circle cx="12.5" cy="16" r="5.5" fill="#eba0b8" opacity="0.9" />
          <circle cx="27.5" cy="15.5" r="5.8" fill="#f8bfd0" opacity="0.9" />
          <circle cx="20" cy="10" r="3" fill="#fff2f6" opacity="0.82" />
        </g>
      ) : (
        <g>
          <circle cx="20" cy="14" r="3" fill={color} opacity="0.45" />
          <circle cx="12.5" cy="17" r="2.2" fill={color} opacity="0.35" />
          <circle cx="28" cy="16" r="2.2" fill={color} opacity="0.35" />
        </g>
      )}
    </svg>
  );
}

export function TodayView({
  onOpenCheckIn,
  onOpenLibrary,
  onOpenCalendar,
  onOpenGoals,
  onOpenProgress,
}: TodayViewProps) {
  const {
    currentUserId,
    activeData,
    activeProfile,
    myProfile,
    datasetsByUser,
    squadMembers,
    selectedDate,
    setSelectedDate,
    isReadOnly,
    updateProfile,
    updateDayLog,
    addCustomHabit,
    deleteCustomHabit,
    adjustBookPages,
    upsertCalendarBlock,
    deleteCalendarBlock,
    saveJournalEntry,
  } = useWorkspace();

  const [squareFocus, setSquareFocus] = useState<SquareBoardFocus>('all');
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

  // Compute strong-day streak, 7-day average, 30-day XP, and per-habit streaks cleanly
  const { strongStreak, avgCorePct7d, xpEarned30d, habitStreaks } = useMemo(() => {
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

    const last7 = getLastNDates(selectedDate, 7, 0);
    const sum7 = last7.reduce(
      (acc, d) => acc + evaluateDay(getDayLogSafe(activeData.logsByDate, d)).corePct,
      0
    );

    const last30 = getLastNDates(selectedDate, 30, 0);
    const xp30 = last30.reduce(
      (acc, d) => acc + evaluateDay(getDayLogSafe(activeData.logsByDate, d)).metCount * 15,
      0
    );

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

    return {
      strongStreak: streak,
      avgCorePct7d: Math.round(sum7 / 7),
      xpEarned30d: xp30,
      habitStreaks: streaks,
    };
  }, [activeData.logsByDate, selectedDate, todayStr]);

  const peerLogsList = useMemo(() => {
    const activeUid = activeProfile.userId || currentUserId;
    return squadMembers
      .map((m) => m.userId)
      .filter((uid) => uid !== activeUid)
      .map((uid) => datasetsByUser[uid]?.logsByDate)
      .filter((logs): logs is Record<string, DailyLog> => Boolean(logs));
  }, [activeProfile.userId, currentUserId, datasetsByUser, squadMembers]);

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
      label: res.chipLabel,
      celebrated: res.crossedGoal,
    });
    if (burstTimerRef.current) window.clearTimeout(burstTimerRef.current);
    burstTimerRef.current = window.setTimeout(() => setRowBurst(null), 900);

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
      valueLabel: log.gymDone ? 'Done today' : 'Not yet',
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
      valueLabel: log.coldShowerDone ? 'Done today' : 'Not yet',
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
      valueLabel: log.nutritionDone ? 'Done today' : 'Not yet',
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
          : 'Not logged yet',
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

      {/* ROW 1: SOFTHOUR FROSTED 11-HABIT BENTO GRID (8 cols) + DRINK WATER GLASS (4 cols) */}
      <section
        data-testid="habits-tracker-list"
        className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch"
      >
        {/* LEFT 8 COLS: FROSTED HABITS CONTAINER (4 x 3 SYMMETRICAL GRID) */}
        <SurfaceCard className="xl:col-span-8 rounded-[24px] p-4 sm:p-5 flex flex-col justify-between gap-3.5">
          <div className="flex flex-wrap items-start justify-between gap-2.5">
            <div>
              <h2 className="font-editorial text-2xl font-semibold leading-tight">Habits</h2>
              <p className="text-xs mt-0.5 tabular-nums" style={{ color: 'var(--text-muted)' }}>
                {todayEval.metCount} of {todayEval.totalCore} done ({todayEval.corePct}%)
                {atRiskSet.size > 0
                  ? ` · ${atRiskSet.size} missed yesterday — protect them today`
                  : " · Tap one when it's done"}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* SoftHour horizontal 11-dot progress chain */}
              <div className="inline-flex items-center gap-1" aria-label="Habit completion dots">
                {habitTiles.map((tile) => (
                  <button
                    key={`dot-${tile.id}`}
                    type="button"
                    title={`${tile.title}: ${tile.met ? 'Done' : 'Not yet'}`}
                    onClick={() => setSquareFocus(tile.id)}
                    className="w-2.5 h-2.5 rounded-full transition-transform hover:scale-125"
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

              {lastUndo && lastUndo.dateStr === selectedDate && !isReadOnly && (
                <div
                  role="status"
                  className="drawer-reveal flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px]"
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
                </div>
              )}
            </div>
          </div>

          {/* 4 x 3 Symmetrical Frosted Habit Tiles (11 Core Habits + 1 Dashed Plant Bonus Tile) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5">
            {habitTiles.map((tile) => {
              const Icon = tile.icon;
              const isOpen = editingHabit === tile.id;
              const isFocused = squareFocus === tile.id;
              const activeBurst = rowBurst?.id === tile.id ? rowBurst : null;
              const streak = habitStreaks[tile.id] ?? 0;

              return (
                <div
                  key={tile.id}
                  data-habit-id={tile.id}
                  data-met={String(tile.met)}
                  onClick={() => setSquareFocus(tile.id)}
                  className="softhour-habit-card group p-2.5 flex flex-col justify-between gap-2 min-h-[114px] cursor-pointer overflow-hidden"
                  style={{
                    background: tile.met
                      ? `linear-gradient(155deg, color-mix(in srgb, ${tile.glowColor} 20%, var(--bg-elevated)) 0%, color-mix(in srgb, ${tile.glowColor} 10%, var(--bg-elevated)) 100%)`
                      : `linear-gradient(155deg, color-mix(in srgb, ${tile.glowColor} 6%, var(--bg-elevated)) 0%, var(--bg-elevated) 100%)`,
                    borderColor: tile.warn
                      ? 'var(--danger)'
                      : isFocused
                        ? tile.glowColor
                        : tile.met
                          ? `color-mix(in srgb, ${tile.glowColor} 44%, transparent)`
                          : 'var(--border-subtle)',
                  }}
                >
                  {/* SoftHour Rising Wavy Translucent Liquid Progress Wash Inside Tile */}
                  {tile.progressPct > 0 && !tile.met && (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-0 bottom-0 transition-all duration-500"
                      style={{
                        height: `${Math.max(16, Math.min(88, tile.progressPct))}%`,
                        background: `linear-gradient(180deg, color-mix(in srgb, ${tile.glowColor} 20%, transparent) 0%, color-mix(in srgb, ${tile.glowColor} 12%, transparent) 100%)`,
                        borderTop: `1px solid color-mix(in srgb, ${tile.glowColor} 32%, transparent)`,
                      }}
                    />
                  )}

                  <MiniWorldEmblem world={activeWorld} met={tile.met} color={tile.glowColor} />

                  {activeBurst && (
                    <span
                      key={activeBurst.key}
                      aria-hidden="true"
                      className="float-reward-chip"
                      style={{
                        background: tile.warn ? 'var(--danger)' : tile.glowColor,
                        color: '#ffffff',
                      }}
                    >
                      {activeBurst.label}
                    </span>
                  )}

                  {activeBurst?.celebrated && (
                    <span key={`sp-${activeBurst.key}`} aria-hidden="true" className="sparkle-burst">
                      {SPARKLE_VECTORS.map((v, sIdx) => (
                        <span
                          key={sIdx}
                          className="sparkle-dot"
                          style={
                            {
                              '--sx': `${v.x}px`,
                              '--sy': `${v.y}px`,
                              background: v.color,
                            } as CSSProperties
                          }
                        />
                      ))}
                    </span>
                  )}

                  {/* Top Row: Quiet Circular Icon (morphs to check when met) + Streak + Whisper 2nd day + Hover Adjust */}
                  <div className="flex items-center justify-between gap-1.5 relative z-10">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span
                        className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                          tile.met ? 'met-pop' : ''
                        }`}
                        style={
                          tile.met
                            ? { background: tile.glowColor, color: '#ffffff' }
                            : {
                                background: `color-mix(in srgb, ${tile.glowColor} 16%, var(--bg-surface))`,
                                color: tile.glowColor,
                              }
                        }
                      >
                        {tile.met ? <Check className="w-3 h-3" /> : <Icon className="w-3 h-3" />}
                      </span>
                      {streak > 0 && (
                        <span
                          className="inline-flex items-center gap-0.5 text-[10px] font-semibold tabular-nums"
                          style={{ color: tile.glowColor }}
                        >
                          <Flame className="w-2.5 h-2.5" />
                          {streak}
                        </span>
                      )}
                      {atRiskSet.has(tile.id) && !tile.met && (
                        <span
                          title="Missed yesterday — don't miss twice"
                          className="text-[9px] font-semibold tracking-tight shrink-0 opacity-85"
                          style={{ color: 'var(--warning)' }}
                        >
                          2nd day
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      aria-label={`Adjust ${tile.title}`}
                      aria-expanded={isOpen}
                      aria-controls={isOpen ? 'habit-inline-editor' : undefined}
                      onClick={(e) => {
                        e.stopPropagation();
                        setEditingHabit((cur) => (cur === tile.id ? null : tile.id));
                      }}
                      className={`tactile-btn w-6 h-6 rounded-full flex items-center justify-center shrink-0 transition-opacity ${
                        isOpen ? 'opacity-100' : 'opacity-40 group-hover:opacity-100 focus:opacity-100'
                      }`}
                      style={
                        isOpen
                          ? { background: 'var(--accent)', color: 'var(--accent-ink)' }
                          : { color: 'var(--text-muted)' }
                      }
                      title={`Notes & exact details for ${tile.title}`}
                    >
                      <SlidersHorizontal className="w-3 h-3" />
                    </button>
                  </div>

                  {/* Middle: Clean Title + Soft Live Progress */}
                  <div className="relative z-10 pr-6">
                    <p className="text-[13px] font-semibold leading-tight truncate">{tile.title}</p>
                    <p
                      className="text-[11px] font-medium tabular-nums truncate mt-0.5"
                      style={{
                        color: tile.warn ? 'var(--danger)' : tile.met ? tile.glowColor : 'var(--text-muted)',
                      }}
                    >
                      {tile.valueLabel}
                    </p>
                  </div>

                  {/* Bottom Row: SoftHour Whisper-Quiet Translucent Micro-Controls */}
                  <div
                    className="relative z-10 flex items-center gap-1.5 pt-0.5"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {tile.kind === 'toggle' && (
                      <button
                        type="button"
                        disabled={isReadOnly}
                        aria-label={`Log ${tile.title}`}
                        onClick={tile.onIncrement}
                        className="tactile-btn h-6 px-2.5 rounded-full text-[10.5px] font-semibold inline-flex items-center gap-1 disabled:opacity-50"
                        style={
                          tile.met
                            ? {
                                background: `color-mix(in srgb, ${tile.glowColor} 24%, var(--bg-surface))`,
                                color: tile.glowColor,
                              }
                            : {
                                background: 'color-mix(in srgb, var(--bg-surface) 70%, transparent)',
                                color: 'var(--text-muted)',
                              }
                        }
                      >
                        <Check className="w-2.5 h-2.5" />
                        {tile.met ? 'Done' : 'Tap to bloom'}
                      </button>
                    )}

                    {(tile.kind === 'stepper' || tile.kind === 'water') && (
                      <div
                        className="inline-flex items-center rounded-full p-0.5"
                        style={{
                          background: 'color-mix(in srgb, var(--bg-surface) 64%, transparent)',
                        }}
                      >
                        <button
                          type="button"
                          disabled={isReadOnly || !tile.canDecrement}
                          aria-label={tile.kind === 'water' ? 'Step water down' : `Decrease ${tile.title}`}
                          onClick={tile.onDecrement}
                          className="tactile-btn w-5 h-5 rounded-full flex items-center justify-center disabled:opacity-30"
                          style={{ color: 'var(--text-primary)' }}
                        >
                          <Minus className="w-2.5 h-2.5" />
                        </button>
                        <span
                          className="px-1.5 text-[10px] font-medium tabular-nums select-none"
                          style={{ color: 'var(--text-muted)' }}
                        >
                          {tile.stepLabel}
                        </span>
                        <button
                          type="button"
                          disabled={isReadOnly}
                          aria-label={tile.kind === 'water' ? 'Step water up' : `Increase ${tile.title}`}
                          onClick={tile.onIncrement}
                          className="tactile-btn w-5 h-5 rounded-full flex items-center justify-center disabled:opacity-40"
                          style={{
                            background: `color-mix(in srgb, ${tile.glowColor} 24%, var(--bg-surface))`,
                            color: tile.glowColor,
                          }}
                        >
                          <Plus className="w-2.5 h-2.5" />
                        </button>
                      </div>
                    )}

                    {tile.kind === 'phone' && (
                      <div className="inline-flex items-center gap-1">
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
                          className="inline-flex items-center rounded-full p-0.5"
                          style={{ background: 'color-mix(in srgb, var(--bg-surface) 64%, transparent)' }}
                        >
                          <button
                            type="button"
                            disabled={isReadOnly || !tile.canDecrement}
                            aria-label="Subtract 15m phone"
                            onClick={tile.onDecrement}
                            className="tactile-btn w-5 h-5 rounded-full flex items-center justify-center disabled:opacity-30"
                            style={{ color: 'var(--text-primary)' }}
                          >
                            <Minus className="w-2.5 h-2.5" />
                          </button>
                          <button
                            type="button"
                            disabled={isReadOnly}
                            aria-label="Add 15m phone"
                            onClick={tile.onIncrement}
                            className="tactile-btn w-5 h-5 rounded-full flex items-center justify-center disabled:opacity-40"
                            style={{
                              background: tile.warn ? 'var(--danger)' : 'transparent',
                              color: tile.warn ? '#ffffff' : 'var(--text-primary)',
                            }}
                          >
                            <Plus className="w-2.5 h-2.5" />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}

            {/* 12th Symmetrical Slot: SoftHour Dashed "+ Plant another" Bonus Habit Tile */}
            <button
              type="button"
              disabled={isReadOnly}
              onClick={() => {
                setShowCustomForm(true);
                tasksSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
              }}
              className="rounded-[18px] border border-dashed p-2.5 min-h-[112px] flex flex-col items-center justify-center gap-1.5 text-center transition hover:opacity-100 opacity-80 disabled:opacity-40 cursor-pointer"
              style={{
                borderColor: 'var(--border-strong)',
                background: 'color-mix(in srgb, var(--bg-elevated) 55%, transparent)',
                color: 'var(--text-muted)',
              }}
            >
              <span
                className="w-8 h-8 rounded-full flex items-center justify-center border"
                style={{ borderColor: 'var(--border-strong)', color: 'var(--accent)' }}
              >
                <Sparkles className="w-4 h-4" />
              </span>
              <span className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
                Plant bonus habit
              </span>
              <span className="text-[10.5px]">
                {activeData.customHabits.length > 0
                  ? `${activeData.customHabits.length} active below`
                  : 'Custom daily routine'}
              </span>
            </button>
          </div>
        </SurfaceCard>

        {/* RIGHT 4 COLS: SOFTHOUR POURING DRINK WATER GLASS CARD */}
        <div className="xl:col-span-4">
          <WaterGlassCard
            layout="vertical"
            omitHabitId
            waterL={log.waterL}
            disabled={isReadOnly}
            selected={squareFocus === 'water'}
            neverMissTwice={atRiskSet.has('water')}
            onSelectHabit={() => setSquareFocus('water')}
            onChange={handleWaterChange}
          />
        </div>
      </section>

      {/* SINGLE INLINE DETAILS DRAWER — AT MOST ONE OPEN AT A TIME */}
      {editingMeta && (
        <div
          id="habit-inline-editor"
          role="region"
          aria-label={`Adjust ${editingMeta.title}`}
          data-testid="habit-inline-editor"
        >
          <SurfaceCard className="drawer-reveal p-4 sm:p-5 rounded-[22px] space-y-3">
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
                Daily cold shower (2–5 min). Use the Mark / Done button on the tile to log today.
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
        </div>
      )}

      {/* ROW 2: MOOD & FRICTION (4 cols) + TASKS & BONUS HABITS (4 cols) + HORIZONTAL DAY TIMELINE (4 cols) */}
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
                <div className="space-y-2 max-h-[196px] overflow-y-auto custom-scroll pr-1">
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

        {/* SoftHour Painted Horizontal Day Timeline */}
        <div className="lg:col-span-4">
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
      </div>

      {/* ROW 3: 2-TIER WOODEN BOOKSHELF + 3D OPENING BOOK (8 cols) + SLEEP MOON DIAL (4 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <div className="lg:col-span-8">
          <Bookshelf3DCard
            books={activeData.books}
            selectedDate={selectedDate}
            disabled={isReadOnly}
            onAdjustPages={(bookId, delta, dateStr) => {
              const res = adjustBookPages(bookId, delta, dateStr);
              if (res.actualDelta > 0) {
                playChime(res.newlyFinished ? 'celebrate' : 'tick', myProfile.soundMuted);
              }
            }}
            onOpenLibrary={onOpenLibrary}
          />
        </div>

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

      {/* ROW 4: SAKURA XP COMPANION & GOALS (4 cols) + PETAL BREATHE ORB (4 cols) + CONCENTRIC LIFE BALANCE (4 cols) */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-4 items-stretch">
        <div className="lg:col-span-4">
          <FocusTreeCard
            avgCorePct7d={avgCorePct7d}
            xpEarned30d={xpEarned30d}
            xpToday={todayEval.metCount * 15}
            strongStreak={strongStreak}
            goals={activeData.goals}
            onOpenGoals={onOpenGoals}
          />
        </div>

        <div className="lg:col-span-4">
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

        <div className="md:col-span-2 lg:col-span-4">
          <LifeBalanceCard selectedDate={selectedDate} logsByDate={activeData.logsByDate} />
        </div>
      </div>

      {/* ROW 5: 40-WEEK CONSISTENCY + PER-HABIT SQUARE BOARD (8 cols) + COUNTDOWN & THIS WEEK CURVE (4 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div className="lg:col-span-8 space-y-4">
          <Consistency40WeekCard
            selectedDate={selectedDate}
            logsByDate={activeData.logsByDate}
            onSelectDate={setSelectedDate}
            onOpenProgress={onOpenProgress}
          />

          <HabitSquareBoard
            focus={squareFocus}
            onChangeFocus={setSquareFocus}
            selectedDate={selectedDate}
            logsByDate={activeData.logsByDate}
            peerLogsList={peerLogsList}
            onSelectDate={setSelectedDate}
          />
        </div>

        <div className="lg:col-span-4 space-y-4">
          <CountdownCard
            title={activeProfile.countdownTitle}
            targetDate={activeProfile.countdownDate}
            disabled={isReadOnly}
            onSave={(countdownTitle, countdownDate) =>
              updateProfile({ countdownTitle, countdownDate })
            }
          />

          <ThisWeekCard
            selectedDate={selectedDate}
            logsByDate={activeData.logsByDate}
            onSelectDate={setSelectedDate}
          />
        </div>
      </div>
    </div>
  );
}
