import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  BookMarked,
  Brain,
  Check,
  Clock,
  Cpu,
  Droplets,
  Dumbbell,
  GraduationCap,
  Moon,
  Smartphone,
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
import { formatHumanDate, getLastNDates, parseDateStr, shiftDateStr } from '../../lib/dates';
import {
  calcDeltaPct,
  evaluateDay,
  formatMinsToHm,
  getDayLogSafe,
  isCoreHabitMet,
} from '../../lib/scoring';
import type { CalendarCategory, CoreHabitId, DailyLog } from '../../types/domain';
import { HabitGridCard, type HabitGridRowModel } from './HabitGridCard';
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
  } = useWorkspace();

  const [habitFilter, setHabitFilter] = useState<'all' | 'remaining'>('all');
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

  // Quick inline Schedule block form
  const [blockTitle, setBlockTitle] = useState('');
  const [blockStart, setBlockStart] = useState('09:00');
  const [blockEnd, setBlockEnd] = useState('10:00');
  const [blockCat, setBlockCat] = useState<CalendarCategory>('deep_work');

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

  // Squadmate logs for GridHabits "With someone? Half yours, half theirs" split squares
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

  const habitRows: HabitGridRowModel[] = [
    {
      id: 'water',
      kind: 'stepper',
      title: 'Drink water',
      rule: 'Min 3.0 L',
      valueLabel: `${log.waterL} / 3.0 L`,
      stepLabel: '0.5L',
      met: waterMet,
      canDecrement: log.waterL > 0,
      glowColor: '#3698dc',
      icon: Droplets,
      onIncrement: () =>
        triggerAction('water', 'Drink water', () => {
          const prev = log.waterL;
          const nextL = Number((prev + 0.5).toFixed(1));
          updateDayLog(selectedDate, { waterL: nextL });
          const crossedGoal = nextL >= THRESHOLDS.waterL && prev < THRESHOLDS.waterL;
          if (crossedGoal) playChime('celebrate', myProfile.soundMuted);
          return { chipLabel: '+0.5L', undoPatch: { waterL: prev }, crossedGoal };
        }),
      onDecrement: () =>
        triggerAction('water', 'Drink water', () => {
          const prev = log.waterL;
          const nextL = Math.max(0, Number((prev - 0.5).toFixed(1)));
          updateDayLog(selectedDate, { waterL: nextL });
          return { chipLabel: '-0.5L', undoPatch: { waterL: prev }, crossedGoal: false };
        }),
    },
    {
      id: 'gym',
      kind: 'toggle',
      title: 'Gym workout',
      rule: log.gymSplit ? log.gymSplit : 'Daily movement',
      valueLabel: log.gymDone ? 'Done today' : 'Not yet',
      met: log.gymDone,
      glowColor: '#e86a38',
      icon: Dumbbell,
      onIncrement: () =>
        triggerAction('gym', 'Gym workout', () => {
          const prev = log.gymDone;
          const next = !prev;
          updateDayLog(selectedDate, { gymDone: next });
          if (next) playChime('tick', myProfile.soundMuted);
          return { chipLabel: next ? 'Done' : 'Unmarked', undoPatch: { gymDone: prev }, crossedGoal: next };
        }),
    },
    {
      id: 'nutrition',
      kind: 'toggle',
      title: 'Nutrition',
      rule: 'Clean meals',
      valueLabel: log.nutritionDone ? 'Done today' : 'Not yet',
      met: log.nutritionDone,
      glowColor: '#34b078',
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
      glowColor: '#8563e6',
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
      glowColor: '#29a49b',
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
      glowColor: '#df9d2e',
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
      id: 'reading',
      kind: 'stepper',
      title: 'Reading books',
      rule: 'Min 10 pages',
      valueLabel: `${log.readingPages} / 10 pg`,
      stepLabel: '5 pg',
      met: readingMet,
      canDecrement: log.readingPages > 0,
      glowColor: '#46b868',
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
      glowColor: '#a85ce6',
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
      glowColor: '#df5673',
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

  const visibleHabitRows =
    habitFilter === 'remaining' ? habitRows.filter((r) => !r.met) : habitRows;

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
    const endMin = Math.max(startMin + 15, parseTimeToMin(blockEnd));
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

  const editingDescriptor = editingHabit ? habitRows.find((h) => h.id === editingHabit) ?? null : null;

  return (
    <div className="space-y-5">
      {/* SERENE PAINTED PANORAMIC HERO BANNER */}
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

      {/* CLEAN 2-COLUMN WORKSPACE:
          LEFT (8 cols): GridHabits 18-Week Square Cards + How Do You Feel + Tasks & Schedule
          RIGHT (4 cols): Animated Pouring Water Glass + Life Balance + 24h Sleep Dial + This Week */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* LEFT 8 COLS */}
        <div className="lg:col-span-8 space-y-5">
          {/* 1. GRIDHABITS MULTI-WEEK SQUARE TRACKER */}
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 px-1">
              <div>
                <h2 className="font-editorial text-2xl font-semibold leading-tight">Daily tracker</h2>
                <p className="text-xs mt-0.5 tabular-nums" style={{ color: 'var(--text-muted)' }}>
                  {todayEval.metCount} of {todayEval.totalCore} done ({todayEval.corePct}%) · One square a day
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {lastUndo && lastUndo.dateStr === selectedDate && !isReadOnly && (
                  <div
                    role="status"
                    className="drawer-reveal flex items-center gap-2 px-3 py-1 rounded-full border text-[11px]"
                    style={{
                      background: 'var(--bg-surface)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-muted)',
                    }}
                  >
                    <span className="max-w-[160px] truncate">{lastUndo.label}</span>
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

                <div
                  className="inline-flex items-center p-0.5 rounded-full border text-[11px]"
                  style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
                >
                  <button
                    type="button"
                    onClick={() => setHabitFilter('all')}
                    className="tactile-btn px-2.5 py-1 rounded-full font-semibold"
                    style={
                      habitFilter === 'all'
                        ? { background: 'var(--accent)', color: 'var(--accent-ink)' }
                        : { color: 'var(--text-muted)' }
                    }
                  >
                    All {todayEval.totalCore}
                  </button>
                  <button
                    type="button"
                    onClick={() => setHabitFilter('remaining')}
                    className="tactile-btn px-2.5 py-1 rounded-full font-semibold"
                    style={
                      habitFilter === 'remaining'
                        ? { background: 'var(--accent)', color: 'var(--accent-ink)' }
                        : { color: 'var(--text-muted)' }
                    }
                  >
                    Not done ({todayEval.totalCore - todayEval.metCount})
                  </button>
                </div>
              </div>
            </div>

            <div data-testid="habits-tracker-list" className="space-y-2.5">
              {visibleHabitRows.length === 0 ? (
                <SurfaceCard className="p-6 rounded-[20px] text-center">
                  <p className="text-xs font-medium" style={{ color: 'var(--success)' }}>
                    All 9 habits completed for {formatHumanDate(selectedDate)}.
                  </p>
                </SurfaceCard>
              ) : (
                visibleHabitRows.map((row) => (
                  <HabitGridCard
                    key={row.id}
                    row={row}
                    selectedDate={selectedDate}
                    logsByDate={activeData.logsByDate}
                    peerLogsList={peerLogsList}
                    phoneLogged={log.phoneLogged}
                    isReadOnly={isReadOnly}
                    isEditorOpen={editingHabit === row.id}
                    activeBurst={rowBurst?.id === row.id ? rowBurst : null}
                    onSelectDate={setSelectedDate}
                    onToggleEditor={() =>
                      setEditingHabit((cur) => (cur === row.id ? null : row.id))
                    }
                  />
                ))
              )}
            </div>

            {/* SINGLE INLINE DETAILS DRAWER — ONLY WHEN NOTES / SPLITS / EXACT TYPED INPUT NEEDED */}
            {editingDescriptor && (
              <div
                id="habit-inline-editor"
                role="region"
                aria-label={`Adjust ${editingDescriptor.title}`}
                data-testid="habit-inline-editor"
              >
                <SurfaceCard className="drawer-reveal p-4 sm:p-5 rounded-[22px] space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h3 className="font-editorial text-lg font-semibold leading-tight">
                        Adjust {editingDescriptor.title}
                      </h3>
                      <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                        {editingDescriptor.rule} · {editingDescriptor.valueLabel}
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
                        onChange={(e) => updateDayLog(selectedDate, { waterL: Math.max(0, Number(e.target.value) || 0) })}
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
                        placeholder="Optional workout note..."
                        value={log.gymNote}
                        onChange={(e) => updateDayLog(selectedDate, { gymNote: e.target.value })}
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
                        onChange={(e) => updateDayLog(selectedDate, { sleepHours: Math.min(24, Math.max(0, Number(e.target.value) || 0)) })}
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
                          onChange={(e) => updateDayLog(selectedDate, { collegeMin: Math.max(0, Math.round(Number(e.target.value) || 0)) })}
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
                          onChange={(e) => updateDayLog(selectedDate, { extraMin: Math.max(0, Math.round(Number(e.target.value) || 0)) })}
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
                          <option value="">Link to active skill (optional)</option>
                          {skills.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.name}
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
                          onChange={(e) => updateDayLog(selectedDate, { readingPages: Math.max(0, Math.round(Number(e.target.value) || 0)) })}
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
                        onChange={(e) => updateDayLog(selectedDate, { meditationMin: Math.max(0, Math.round(Number(e.target.value) || 0)) })}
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
          </section>

          {/* 2. HOW DO YOU FEEL? — 3D CLAY SPHERES + ENERGY SLIDER (LEFT COLUMN AS REQUESTED) */}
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

          {/* 3. TASKS & SCHEDULE PAIR */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
            <SurfaceCard bento tileIndex={4} className="p-5 rounded-[24px] space-y-3.5">
              <div className="flex items-center justify-between gap-2 relative z-10">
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
                <form onSubmit={handleAddTask} className="flex gap-2 relative z-10">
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
                <p className="text-xs relative z-10" style={{ color: 'var(--text-muted)' }}>
                  Nothing planned for {formatHumanDate(selectedDate)} yet.
                </p>
              ) : (
                <div className="space-y-2 max-h-[190px] overflow-y-auto custom-scroll pr-1 relative z-10">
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
                      unit: customForm.unit.trim(),
                      target: Math.max(1, Number(customForm.target) || 1),
                    });
                    setCustomForm({ name: '', habitType: 'check', unit: '', target: 1 });
                    setShowCustomForm(false);
                  }}
                  className="pt-2.5 border-t grid grid-cols-3 gap-2 relative z-10"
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
                </form>
              )}

              {activeData.customHabits.length > 0 && (
                <div className="pt-2.5 border-t space-y-1.5 relative z-10" style={{ borderColor: 'var(--border-subtle)' }}>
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

            <SurfaceCard bento tileIndex={5} className="p-5 rounded-[24px] space-y-3.5">
              <div className="flex items-center justify-between gap-2 relative z-10">
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4" style={{ color: 'var(--accent)' }} />
                  <h2 className="font-editorial text-xl font-semibold leading-tight">Schedule</h2>
                </div>
                <span className="text-xs tabular-nums" style={{ color: 'var(--text-muted)' }}>
                  {todayBlocks.filter((b) => b.done).length} of {todayBlocks.length} done
                </span>
              </div>

              {!isReadOnly && (
                <form
                  onSubmit={handleAddScheduleBlock}
                  className="grid grid-cols-2 gap-2 relative z-10"
                >
                  <input
                    type="time"
                    aria-label="Block start time"
                    value={blockStart}
                    onChange={(e) => setBlockStart(e.target.value)}
                    className="px-2.5 py-2 rounded-xl border text-xs tabular-nums outline-none"
                    style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
                  />
                  <input
                    type="time"
                    aria-label="Block end time"
                    value={blockEnd}
                    onChange={(e) => setBlockEnd(e.target.value)}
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
                </form>
              )}

              {todayBlocks.length === 0 ? (
                <p className="text-xs relative z-10" style={{ color: 'var(--text-muted)' }}>
                  No time blocks yet. Add your first focus block above.
                </p>
              ) : (
                <div className="space-y-1.5 relative z-10">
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
          </div>
        </div>

        {/* RIGHT 4 COLS: ANIMATED WATER POUR GLASS + LIFE BALANCE + 24H SLEEP DIAL + THIS WEEK */}
        <div className="lg:col-span-4 space-y-5">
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

          <LifeBalanceCard selectedDate={selectedDate} logsByDate={activeData.logsByDate} />

          <SleepDial24
            hours={log.sleepHours}
            disabled={isReadOnly}
            weekNights={sleepWeekNights}
            onChange={(h) => updateDayLog(selectedDate, { sleepHours: h })}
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
