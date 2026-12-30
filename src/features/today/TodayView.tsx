import { useEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent } from 'react';
import {
  BookMarked,
  Brain,
  Check,
  Clock,
  Cpu,
  Dumbbell,
  GraduationCap,
  Languages,
  Minus,
  Moon,
  Plus,
  SlidersHorizontal,
  Smartphone,
  Snowflake,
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
import { CALENDAR_CATEGORIES, GYM_SPLITS, THRESHOLDS } from '../../lib/constants';
import {
  formatHumanDate,
  getLastNDates,
  getWeekDatesMonSun,
  parseDateStr,
  shiftDateStr,
} from '../../lib/dates';
import {
  calcDeltaPct,
  computeConsistencyInsights,
  evaluateDay,
  formatMinsToHm,
  getDayLogSafe,
  getHabitVolumeScore,
  isCoreHabitMet,
} from '../../lib/scoring';
import type { CalendarCategory, CoreHabitId, DailyLog } from '../../types/domain';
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
}

interface ActionResult {
  chipLabel: string;
  undoPatch: Partial<DailyLog>;
  crossedGoal: boolean;
}

interface CompactHabitRow {
  id: Exclude<CoreHabitId, 'water'>;
  kind: 'stepper' | 'toggle' | 'phone';
  title: string;
  rule: string;
  valueLabel: string;
  stepLabel?: string;
  met: boolean;
  warn?: boolean;
  canDecrement?: boolean;
  glowColor: string;
  icon: typeof Dumbbell;
  onIncrement: () => void;
  onDecrement?: () => void;
  onQuickConfirmPhone?: () => void;
}

type UtilityPanelTab = 'tasks' | 'schedule' | 'sleep' | 'week';

const WEEK_LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const SPARKLE_VECTORS: Array<{ x: number; y: number; color: string }> = [
  { x: 18, y: -14, color: '#5cb88a' },
  { x: -18, y: -12, color: '#f3b74d' },
  { x: 22, y: 6, color: '#6cb2e0' },
  { x: -16, y: 12, color: '#e086a0' },
];

function parseTimeToMin(val: string): number {
  const [h, m] = val.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

function formatMinClock(min: number): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function TodayView({ onOpenCheckIn, onOpenLibrary }: TodayViewProps) {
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
    updateDayLog,
    addCustomHabit,
    deleteCustomHabit,
    upsertCalendarBlock,
    deleteCalendarBlock,
    saveJournalEntry,
  } = useWorkspace();

  // Active focus for the crystal-clear right-hand Habit Square Board
  const [squareFocus, setSquareFocus] = useState<SquareBoardFocus>('all');
  // Compact right-column organized hub switcher (zero endless scrolling!)
  const [utilityTab, setUtilityTab] = useState<UtilityPanelTab>('tasks');

  // At most ONE inline adjust drawer open at a time (calm-consumer-ui-design)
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

  const [newTaskText, setNewTaskText] = useState('');
  const [showCustomForm, setShowCustomForm] = useState(false);
  const [customForm, setCustomForm] = useState({
    name: '',
    habitType: 'check' as 'check' | 'counter',
    unit: '',
    target: 1,
  });

  const [blockTitle, setBlockTitle] = useState('');
  const [blockStart, setBlockStart] = useState('09:00');
  const [blockEnd, setBlockEnd] = useState('10:00');
  const [blockCat, setBlockCat] = useState<CalendarCategory>('deep_work');
  const [scheduleError, setScheduleError] = useState<string | null>(null);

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

  const weekDates = useMemo(() => getWeekDatesMonSun(selectedDate), [selectedDate]);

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

  const otherHabitRows: CompactHabitRow[] = [
    {
      id: 'gym',
      kind: 'toggle',
      title: 'Fitness',
      rule: log.gymSplit ? log.gymSplit : 'Daily movement',
      valueLabel: log.gymDone ? 'Done today' : 'Not yet',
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

  const handleAddScheduleBlock = (e: FormEvent) => {
    e.preventDefault();
    if (isReadOnly || !blockTitle.trim()) return;
    const startMin = parseTimeToMin(blockStart);
    const endMin = parseTimeToMin(blockEnd);
    if (!(endMin > startMin) || endMin > 1440) {
      setScheduleError('End time must be after start time (same day).');
      return;
    }
    setScheduleError(null);
    upsertCalendarBlock({
      blockDate: selectedDate,
      startMin,
      endMin,
      title: blockTitle.trim(),
      category: blockCat,
      done: false,
      notes: '',
    });
    setBlockTitle('');
    playChime('tick', myProfile.soundMuted);
  };

  const renderWeekBoxes = (habitId: CoreHabitId, glowColor: string, showLabels = false) => (
    <div
      className="inline-flex items-center gap-1.5"
      aria-label={`This week ${habitId} boxes`}
      onClick={(e) => {
        const cell = (e.target as HTMLElement).closest<HTMLElement>('[data-week-date]');
        const dStr = cell?.dataset.weekDate;
        if (dStr) {
          e.stopPropagation();
          setSelectedDate(dStr);
          setSquareFocus(habitId);
        }
      }}
    >
      {weekDates.map((dStr, idx) => {
        const dayLog = getDayLogSafe(activeData.logsByDate, dStr);
        const met = isCoreHabitMet(dayLog, habitId);
        const vol = getHabitVolumeScore(dayLog, habitId);
        const warn = habitId === 'phone' && dayLog.phoneLogged && dayLog.phoneMin > THRESHOLDS.phoneMaxMin;
        const isSel = dStr === selectedDate;
        const bg = warn
          ? 'var(--danger)'
          : met
            ? glowColor
            : vol > 0
              ? `color-mix(in srgb, ${glowColor} 36%, var(--bg-surface))`
              : 'var(--grid-sq-empty)';
        const border = warn
          ? '1px solid var(--danger)'
          : met
            ? `1px solid ${glowColor}`
            : vol > 0
              ? `1px solid color-mix(in srgb, ${glowColor} 58%, transparent)`
              : '1px solid var(--grid-sq-border)';

        return (
          <div key={dStr} className="flex flex-col items-center gap-0.5">
            {showLabels && (
              <span
                className="text-[9px] font-bold leading-none select-none"
                style={{ color: isSel ? 'var(--text-primary)' : 'var(--text-muted)' }}
              >
                {WEEK_LETTERS[idx]}
              </span>
            )}
            <span
              data-week-date={dStr}
              title={`${formatHumanDate(dStr)} · ${met ? 'Goal met' : vol > 0 ? 'In progress' : 'Not done'}`}
              className="grid-sq block w-[15px] h-[15px] rounded-[4px] cursor-pointer"
              style={{
                background: bg,
                border,
                boxShadow: met
                  ? `inset 0 1px 0 rgba(255,255,255,0.4), 0 1px 5px color-mix(in srgb, ${glowColor} 45%, transparent)`
                  : 'none',
                outline: isSel ? '1.5px solid var(--text-primary)' : 'none',
                outlineOffset: isSel ? '1px' : undefined,
              }}
            />
          </div>
        );
      })}
    </div>
  );

  const editingMeta = useMemo(() => {
    if (!editingHabit) return null;
    if (editingHabit === 'water') {
      return {
        title: 'Drink water',
        rule: 'Min 3.0 L',
        valueLabel: `${log.waterL} / 3.0 L`,
      };
    }
    const found = otherHabitRows.find((r) => r.id === editingHabit);
    return found ? { title: found.title, rule: found.rule, valueLabel: found.valueLabel } : null;
  }, [editingHabit, log.waterL, otherHabitRows]);

  return (
    <div className="space-y-4">
      {/* SERENE PAINTED PANORAMIC HERO BANNER (COMPACT) */}
      <LivingHeroBanner
        displayName={activeProfile.displayName}
        selectedDate={selectedDate}
        theme={myProfile.theme}
        todayEval={todayEval}
        dayOverDayDelta={dayDelta}
        isReadOnly={isReadOnly}
        onOpenCheckIn={onOpenCheckIn}
      />

      {/* 7-DAY HORIZONTAL WEEK STRIP (MON..SUN) */}
      <WeekStrip
        selectedDate={selectedDate}
        logsByDate={activeData.logsByDate}
        onSelectDate={setSelectedDate}
      />

      {/* COMPACT, BALANCED 2-COLUMN COCKPIT (NO ENDLESS SCROLLING):
          LEFT (7 cols): 1. Drink water (WITH VISIBLE 3D CUP + PITCHER) -> 2. Compact 8 Habits (with labeled M..S boxes & direct - / +) -> 3. How do you feel?
          RIGHT (5 cols): 1. Crystal-Clear Habit Square Board -> 2. Life Balance -> 3. Organized Tasks / Schedule / Sleep 24h / This week Tabs */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* LEFT 7 COLS */}
        <div className="lg:col-span-7 space-y-4">
          <section data-testid="habits-tracker-list" className="space-y-3.5">
            {/* 1. FIRST ITEM: DRINK WATER WITH ALWAYS-VISIBLE 3D CUP + TILTING POURING PITCHER */}
            <WaterGlassCard
              layout="horizontal"
              waterL={log.waterL}
              disabled={isReadOnly}
              selected={squareFocus === 'water'}
              neverMissTwice={atRiskSet.has('water')}
              onSelectHabit={() => setSquareFocus('water')}
              adjustOpen={editingHabit === 'water'}
              onToggleAdjust={() => setEditingHabit((cur) => (cur === 'water' ? null : 'water'))}
              weekStripSlot={
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[10px] font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                    This week
                  </span>
                  {renderWeekBoxes('water', HABIT_COLOR_MAP.water, true)}
                </div>
              }
              onChange={(nextL) => {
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
              }}
            />

            {/* 2. COMPACT ALL-IN-ONE DAILY HABITS CARD (REMAINING 8 HABITS — ALL VISIBLE AT ONCE!) */}
            <SurfaceCard className="rounded-[24px] p-4 sm:p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-editorial text-xl font-semibold leading-tight">Daily habits</h2>
                  <p className="text-xs mt-0.5 tabular-nums" style={{ color: 'var(--text-muted)' }}>
                    {todayEval.metCount} of {todayEval.totalCore} done ({todayEval.corePct}%)
                    {atRiskSet.size > 0
                      ? ` · ${atRiskSet.size} missed yesterday — protect them today`
                      : ' · Click any row to view its full squares'}
                  </p>
                </div>

                <div className="flex items-center gap-2">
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
                      <span className="max-w-[140px] truncate">{lastUndo.label}</span>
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

              {/* Column Header Strip so the 7 weekday squares are immediately self-explanatory */}
              <div
                className="hidden sm:flex items-center justify-between px-3 pt-1 text-[10px] font-bold uppercase tracking-wider select-none"
                style={{ color: 'var(--text-muted)' }}
              >
                <span>Habit</span>
                <div className="flex items-center gap-3">
                  <div className="inline-flex items-center gap-1.5 mr-1">
                    {WEEK_LETTERS.map((ltr, i) => (
                      <span key={i} className="w-[15px] text-center">
                        {ltr}
                      </span>
                    ))}
                  </div>
                  <span className="w-[138px] text-right">Log today</span>
                </div>
              </div>

              <div className="space-y-1.5">
                {otherHabitRows.map((row) => {
                  const Icon = row.icon;
                  const isOpen = editingHabit === row.id;
                  const isFocused = squareFocus === row.id;
                  const activeBurst = rowBurst?.id === row.id ? rowBurst : null;

                  return (
                    <div
                      key={row.id}
                      data-habit-id={row.id}
                      data-met={String(row.met)}
                      onClick={() => setSquareFocus(row.id)}
                      className="relative rounded-2xl border px-3 py-2 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5 transition-colors cursor-pointer"
                      style={{
                        background: row.met
                          ? `color-mix(in srgb, ${row.glowColor} 7%, var(--bg-elevated))`
                          : isFocused
                            ? 'var(--accent-soft)'
                            : 'var(--bg-elevated)',
                        borderColor: row.warn
                          ? 'var(--danger)'
                          : isFocused
                            ? row.glowColor
                            : row.met
                              ? `color-mix(in srgb, ${row.glowColor} 40%, transparent)`
                              : 'var(--border-subtle)',
                      }}
                    >
                      {activeBurst && (
                        <span
                          key={activeBurst.key}
                          aria-hidden="true"
                          className="float-reward-chip"
                          style={{
                            background: row.warn ? 'var(--danger)' : row.glowColor,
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

                      {/* Left: Icon + Title + Value */}
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <span
                          className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
                          style={{
                            background: `color-mix(in srgb, ${row.glowColor} 15%, var(--bg-surface))`,
                            color: row.glowColor,
                          }}
                        >
                          <Icon className="w-4 h-4" />
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <p className="text-[13px] font-semibold leading-tight truncate">{row.title}</p>
                            {atRiskSet.has(row.id) && !row.met && (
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
                          </div>
                          <p
                            className="text-[11px] font-medium tabular-nums truncate"
                            style={{
                              color: row.warn ? 'var(--danger)' : row.met ? row.glowColor : 'var(--text-muted)',
                            }}
                          >
                            {row.valueLabel}
                          </p>
                        </div>
                      </div>

                      {/* Middle + Right: Crisp 7-Day M..S Boxes + Direct - / + / Check */}
                      <div
                        className="flex flex-wrap sm:flex-nowrap items-center justify-between sm:justify-end gap-2.5 w-full sm:w-auto"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="flex items-center">
                          {renderWeekBoxes(row.id, row.glowColor, false)}
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0 sm:w-[144px] justify-end">
                          {row.kind === 'toggle' && (
                            <button
                              type="button"
                              disabled={isReadOnly}
                              aria-label={`Log ${row.title}`}
                              onClick={row.onIncrement}
                              className={`tactile-btn h-8 px-3 rounded-full text-xs font-semibold inline-flex items-center gap-1 border disabled:opacity-55 ${
                                row.met ? 'met-pop' : ''
                              }`}
                              style={
                                row.met
                                  ? { background: row.glowColor, borderColor: row.glowColor, color: '#ffffff' }
                                  : { background: 'var(--bg-surface)', borderColor: 'var(--border-strong)', color: 'var(--text-primary)' }
                              }
                            >
                              <Check className="w-3.5 h-3.5" />
                              {row.met ? 'Done' : 'Mark'}
                            </button>
                          )}

                          {row.kind === 'stepper' && (
                            <div
                              className="inline-flex items-center rounded-full border p-0.5"
                              style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
                            >
                              <button
                                type="button"
                                disabled={isReadOnly || !row.canDecrement}
                                aria-label={`Decrease ${row.title}`}
                                onClick={row.onDecrement}
                                className="tactile-btn w-7 h-7 rounded-full flex items-center justify-center disabled:opacity-35"
                                style={{ color: 'var(--text-primary)' }}
                              >
                                <Minus className="w-3 h-3" />
                              </button>
                              <span
                                className="px-1 text-[10px] font-semibold tabular-nums select-none"
                                style={{ color: 'var(--text-muted)' }}
                              >
                                {row.stepLabel}
                              </span>
                              <button
                                type="button"
                                disabled={isReadOnly}
                                aria-label={`Increase ${row.title}`}
                                onClick={row.onIncrement}
                                className="tactile-btn w-7 h-7 rounded-full flex items-center justify-center disabled:opacity-45"
                                style={{
                                  background: row.met ? row.glowColor : 'var(--accent)',
                                  color: '#ffffff',
                                }}
                              >
                                <Plus className="w-3 h-3" />
                              </button>
                            </div>
                          )}

                          {row.kind === 'phone' && (
                            <div className="inline-flex items-center gap-1">
                              {!log.phoneLogged && row.onQuickConfirmPhone && (
                                <button
                                  type="button"
                                  disabled={isReadOnly}
                                  aria-label="Confirm phone under 1 hour"
                                  onClick={row.onQuickConfirmPhone}
                                  className="tactile-btn h-7 px-2 rounded-full text-[10px] font-semibold border disabled:opacity-50"
                                  style={{
                                    background: 'var(--success-soft)',
                                    borderColor: 'var(--success)',
                                    color: 'var(--success)',
                                  }}
                                >
                                  ≤1h
                                </button>
                              )}
                              <div
                                className="inline-flex items-center rounded-full border p-0.5"
                                style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
                              >
                                <button
                                  type="button"
                                  disabled={isReadOnly || !row.canDecrement}
                                  aria-label="Subtract 15m phone"
                                  onClick={row.onDecrement}
                                  className="tactile-btn w-7 h-7 rounded-full flex items-center justify-center disabled:opacity-35"
                                  style={{ color: 'var(--text-primary)' }}
                                >
                                  <Minus className="w-3 h-3" />
                                </button>
                                <button
                                  type="button"
                                  disabled={isReadOnly}
                                  aria-label="Add 15m phone"
                                  onClick={row.onIncrement}
                                  className="tactile-btn w-7 h-7 rounded-full flex items-center justify-center disabled:opacity-45"
                                  style={{
                                    background: row.warn ? 'var(--danger)' : 'var(--bg-elevated)',
                                    color: row.warn ? '#ffffff' : 'var(--text-primary)',
                                  }}
                                >
                                  <Plus className="w-3 h-3" />
                                </button>
                              </div>
                            </div>
                          )}

                          <button
                            type="button"
                            aria-label={`Adjust ${row.title}`}
                            aria-expanded={isOpen}
                            aria-controls={isOpen ? 'habit-inline-editor' : undefined}
                            onClick={() => setEditingHabit((cur) => (cur === row.id ? null : row.id))}
                            className="tactile-btn w-7 h-7 rounded-full flex items-center justify-center border shrink-0"
                            style={
                              isOpen
                                ? { background: 'var(--accent)', borderColor: 'var(--accent)', color: 'var(--accent-ink)' }
                                : { background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }
                            }
                            title={`Notes & exact details for ${row.title}`}
                          >
                            <SlidersHorizontal className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </SurfaceCard>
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
                      onChange={(e) => updateDayLog(selectedDate, { waterL: Math.min(99.9, Math.max(0, Number(e.target.value) || 0)) })}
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
                    Daily cold shower (2–5 min). Use the Mark / Done button on the row to log today.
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
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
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
                        onChange={(e) => updateDayLog(selectedDate, { sleepHours: Math.min(24, Math.max(0, Number(e.target.value) || 0)) })}
                        className="w-24 text-center py-2 rounded-xl border text-base sm:text-sm font-semibold tabular-nums outline-none"
                        style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => setUtilityTab('sleep')}
                      className="text-xs font-semibold hover:underline"
                      style={{ color: 'var(--accent)' }}
                    >
                      Open 24h Sleep Dial →
                    </button>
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
                        onChange={(e) => updateDayLog(selectedDate, { collegeMin: Math.min(1440, Math.max(0, Math.round(Number(e.target.value) || 0))) })}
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
                        onChange={(e) => updateDayLog(selectedDate, { extraMin: Math.min(1440, Math.max(0, Math.round(Number(e.target.value) || 0))) })}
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
                        onChange={(e) => updateDayLog(selectedDate, { readingPages: Math.min(100000, Math.max(0, Math.round(Number(e.target.value) || 0))) })}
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
                      onChange={(e) => updateDayLog(selectedDate, { meditationMin: Math.min(1440, Math.max(0, Math.round(Number(e.target.value) || 0))) })}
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

          {/* 3. HOW DO YOU FEEL? — 3D CLAY SPHERES + ENERGY SLIDER (LEFT COLUMN) */}
          <MoodRatingCard
            mood={log.mood}
            dayRating={log.dayRating}
            energyLevel={log.energyLevel ?? 0}
            slipReason={log.slipReason ?? ''}
            dayNote={log.dayNote}
            disabled={isReadOnly}
            onChangeMood={(moodId) => {
              updateDayLog(selectedDate, { mood: moodId });
              // Keep an existing Journal entry's mood in sync (one mood per day)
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

        {/* RIGHT 5 COLS: CRYSTAL-CLEAR SQUARE BOARD + LIFE BALANCE + COMPACT TABBED TOOLS */}
        <div className="lg:col-span-5 space-y-4">
          <HabitSquareBoard
            focus={squareFocus}
            onChangeFocus={setSquareFocus}
            selectedDate={selectedDate}
            logsByDate={activeData.logsByDate}
            peerLogsList={peerLogsList}
            onSelectDate={setSelectedDate}
          />

          <LifeBalanceCard selectedDate={selectedDate} logsByDate={activeData.logsByDate} />

          {/* ORGANIZED COMPACT PLANNER & DIAL SWITCHER (REPLACES ENDLESS VERTICAL STACKING) */}
          <div className="space-y-2.5">
            <div
              role="tablist"
              aria-label="Today tools"
              className="grid grid-cols-4 gap-1 p-1 rounded-full border"
              style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
            >
              {(
                [
                  { id: 'tasks', label: `Tasks (${log.tasks.length})` },
                  { id: 'schedule', label: `Schedule` },
                  { id: 'sleep', label: `Sleep 24h` },
                  { id: 'week', label: `Week` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={utilityTab === tab.id}
                  onClick={() => setUtilityTab(tab.id)}
                  className="tactile-btn py-1.5 px-2 rounded-full text-[11px] font-semibold truncate"
                  style={
                    utilityTab === tab.id
                      ? { background: 'var(--accent)', color: 'var(--accent-ink)' }
                      : { color: 'var(--text-muted)' }
                  }
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {utilityTab === 'tasks' && (
              <SurfaceCard className="p-5 rounded-[24px] space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h2 className="font-editorial text-lg font-semibold leading-tight">Tasks</h2>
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
                  <div className="space-y-2 max-h-[190px] overflow-y-auto custom-scroll pr-1">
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
                            className="w-4 h-4 rounded-full border flex items-center justify-center shrink-0"
                            style={
                              t.done
                                ? { background: 'var(--success)', borderColor: 'var(--success)', color: '#fff' }
                                : { borderColor: 'var(--border-strong)' }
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
                                className="tactile-btn px-2.5 py-0.5 rounded-full text-[11px] font-semibold disabled:opacity-60"
                                style={
                                  done
                                    ? { background: 'var(--success)', color: '#fff' }
                                    : { background: 'var(--bg-surface)' }
                                }
                              >
                                {done ? 'Done' : 'Mark'}
                              </button>
                            ) : (
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  disabled={isReadOnly}
                                  onClick={() =>
                                    updateDayLog(selectedDate, (cur) => ({
                                      ...cur,
                                      customHabitValues: { ...cur.customHabitValues, [ch.id]: Math.max(0, val - 1) },
                                    }))
                                  }
                                  className="px-2 py-0.5 rounded-full text-xs"
                                  style={{ background: 'var(--bg-surface)' }}
                                >
                                  -
                                </button>
                                <span className="text-xs font-semibold tabular-nums">
                                  {val}/{ch.target}
                                  {ch.unit ? ` ${ch.unit}` : ''}
                                </span>
                                <button
                                  type="button"
                                  disabled={isReadOnly}
                                  onClick={() =>
                                    updateDayLog(selectedDate, (cur) => ({
                                      ...cur,
                                      customHabitValues: { ...cur.customHabitValues, [ch.id]: val + 1 },
                                    }))
                                  }
                                  className="px-2 py-0.5 rounded-full text-xs font-semibold"
                                  style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
                                >
                                  +
                                </button>
                              </div>
                            )}
                            {!isReadOnly && (
                              <button
                                type="button"
                                aria-label={`Delete custom habit ${ch.name}`}
                                onClick={() => deleteCustomHabit(ch.id)}
                                style={{ color: 'var(--danger)' }}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </SurfaceCard>
            )}

            {utilityTab === 'schedule' && (
              <SurfaceCard className="p-5 rounded-[24px] space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4" style={{ color: 'var(--accent)' }} />
                    <h2 className="font-editorial text-lg font-semibold leading-tight">Schedule</h2>
                  </div>
                  <span className="text-xs tabular-nums" style={{ color: 'var(--text-muted)' }}>
                    {todayBlocks.filter((b) => b.done).length} of {todayBlocks.length} done
                  </span>
                </div>

                {!isReadOnly && (
                  <form onSubmit={handleAddScheduleBlock} className="grid grid-cols-2 gap-2">
                    <input
                      type="time"
                      aria-label="Block start time"
                      value={blockStart}
                      onChange={(e) => {
                        setBlockStart(e.target.value);
                        setScheduleError(null);
                      }}
                      className="px-2.5 py-2 rounded-xl border text-xs tabular-nums outline-none"
                      style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
                    />
                    <input
                      type="time"
                      aria-label="Block end time"
                      value={blockEnd}
                      onChange={(e) => {
                        setBlockEnd(e.target.value);
                        setScheduleError(null);
                      }}
                      className="px-2.5 py-2 rounded-xl border text-xs tabular-nums outline-none"
                      style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
                    />
                    <div className="col-span-2 flex gap-2">
                      <input
                        placeholder="Add a time block..."
                        value={blockTitle}
                        onChange={(e) => setBlockTitle(e.target.value)}
                        className="flex-1 min-w-0 px-3 py-2 rounded-xl border text-base sm:text-xs outline-none"
                        style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
                      />
                      <button
                        type="submit"
                        className="tactile-btn py-2 px-3.5 rounded-xl text-xs font-semibold shrink-0"
                        style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
                      >
                        Add
                      </button>
                    </div>
                    <div className="col-span-2 flex flex-wrap gap-1.5">
                      {(Object.keys(CALENDAR_CATEGORIES) as CalendarCategory[]).map((cat) => (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setBlockCat(cat)}
                          className="px-2.5 py-0.5 rounded-full text-[10px] font-medium border"
                          style={
                            blockCat === cat
                              ? { background: 'var(--accent-soft)', borderColor: 'var(--accent)', color: 'var(--accent)' }
                              : { background: 'var(--bg-elevated)', borderColor: 'transparent', color: 'var(--text-muted)' }
                          }
                        >
                          {CALENDAR_CATEGORIES[cat].label}
                        </button>
                      ))}
                    </div>
                    {scheduleError && (
                      <p role="alert" className="col-span-2 text-[11px] font-medium" style={{ color: 'var(--danger)' }}>
                        {scheduleError}
                      </p>
                    )}
                  </form>
                )}

                {todayBlocks.length === 0 ? (
                  <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                    No time blocks yet. Add your first focus block above.
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {todayBlocks.map((b) => (
                      <div
                        key={b.id}
                        className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl"
                        style={{ background: 'var(--bg-elevated)' }}
                      >
                        <button
                          type="button"
                          disabled={isReadOnly}
                          onClick={() => {
                            upsertCalendarBlock({ ...b, done: !b.done });
                            if (!b.done) playChime('tick', myProfile.soundMuted);
                          }}
                          className="flex items-center gap-2.5 text-left flex-1 min-w-0"
                        >
                          <span
                            className="w-2 h-6 rounded-full shrink-0"
                            style={{ background: CALENDAR_CATEGORIES[b.category]?.color || 'var(--accent)' }}
                          />
                          <span className="text-[11px] font-mono-num shrink-0" style={{ color: 'var(--text-muted)' }}>
                            {formatMinClock(b.startMin)}–{formatMinClock(b.endMin)}
                          </span>
                          <span className={`text-xs font-medium truncate ${b.done ? 'line-through opacity-55' : ''}`}>
                            {b.title}
                          </span>
                        </button>
                        {!isReadOnly && (
                          <button
                            type="button"
                            aria-label={`Delete schedule block ${b.title}`}
                            onClick={() => deleteCalendarBlock(b.id)}
                            style={{ color: 'var(--danger)' }}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </SurfaceCard>
            )}

            {utilityTab === 'sleep' && (
              <SleepDial24
                hours={log.sleepHours}
                disabled={isReadOnly}
                weekNights={sleepWeekNights}
                onChange={(h) => updateDayLog(selectedDate, { sleepHours: h })}
              />
            )}

            {utilityTab === 'week' && (
              <ThisWeekCard
                selectedDate={selectedDate}
                logsByDate={activeData.logsByDate}
                onSelectDate={setSelectedDate}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
