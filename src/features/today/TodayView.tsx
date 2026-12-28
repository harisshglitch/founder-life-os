import { useEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent } from 'react';
import {
  BookMarked,
  Brain,
  Check,
  Clock,
  Cpu,
  Droplets,
  Dumbbell,
  Flame,
  Flower2,
  GraduationCap,
  Minus,
  Moon,
  Plus,
  SlidersHorizontal,
  Smartphone,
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
import { CheckInPanel } from './CheckInPanel';
import { SleepDial24, type SleepWeekDay } from './SleepDial24';
import { ThisWeekCard } from './ThisWeekCard';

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

type HabitGroupId = 'body' | 'study' | 'mind';

interface HabitRowDescriptor {
  id: CoreHabitId;
  group: HabitGroupId;
  kind: 'stepper' | 'toggle' | 'phone';
  title: string;
  rule: string;
  valueLabel: string;
  stepLabel?: string;
  pct: number;
  met: boolean;
  warn?: boolean;
  canDecrement?: boolean;
  bgVar: string;
  inkVar: string;
  icon: typeof Droplets;
  onIncrement: () => ActionResult;
  onDecrement?: () => ActionResult;
}

const HABIT_GROUPS: Array<{ id: HabitGroupId; label: string }> = [
  { id: 'body', label: 'Body & Fuel' },
  { id: 'study', label: 'Study & Craft' },
  { id: 'mind', label: 'Mind & Focus' },
];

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
    activeData,
    activeProfile,
    myProfile,
    selectedDate,
    setSelectedDate,
    isReadOnly,
    updateDayLog,
    addCustomHabit,
    deleteCustomHabit,
    upsertCalendarBlock,
    deleteCalendarBlock,
  } = useWorkspace();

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

  const activeTheme = myProfile.theme || 'meadow';
  const habitSectionHeading =
    activeTheme === 'summit'
      ? 'Trail lanterns'
      : activeTheme === 'plum-gold'
        ? 'Daily rituals'
        : 'Daily tracker';

  const waterMet = isCoreHabitMet(log, 'water');
  const sleepMet = isCoreHabitMet(log, 'sleep');
  const readingMet = isCoreHabitMet(log, 'reading');
  const collegeMet = isCoreHabitMet(log, 'college');
  const extraMet = isCoreHabitMet(log, 'extra');
  const medMet = isCoreHabitMet(log, 'meditation');
  const phoneMet = isCoreHabitMet(log, 'phone');
  const phoneExceeded = log.phoneLogged && log.phoneMin > THRESHOLDS.phoneMaxMin;

  const skills = activeData.skills;

  const habitRows: HabitRowDescriptor[] = [
    {
      id: 'water',
      group: 'body',
      kind: 'stepper',
      title: 'Drink water',
      rule: 'Min 3.0 L',
      valueLabel: `${log.waterL} / 3.0 L`,
      stepLabel: '0.5L',
      pct: Math.min(100, (log.waterL / THRESHOLDS.waterL) * 100),
      met: waterMet,
      canDecrement: log.waterL > 0,
      bgVar: 'var(--tile-water-bg)',
      inkVar: 'var(--tile-water-ink)',
      icon: Droplets,
      onIncrement: () => {
        const prev = log.waterL;
        const nextL = Number((prev + 0.5).toFixed(1));
        updateDayLog(selectedDate, { waterL: nextL });
        const crossedGoal = nextL >= THRESHOLDS.waterL && prev < THRESHOLDS.waterL;
        if (crossedGoal) playChime('celebrate', myProfile.soundMuted);
        return { chipLabel: '+0.5L', undoPatch: { waterL: prev }, crossedGoal };
      },
      onDecrement: () => {
        const prev = log.waterL;
        const nextL = Math.max(0, Number((prev - 0.5).toFixed(1)));
        updateDayLog(selectedDate, { waterL: nextL });
        return { chipLabel: '-0.5L', undoPatch: { waterL: prev }, crossedGoal: false };
      },
    },
    {
      id: 'gym',
      group: 'body',
      kind: 'toggle',
      title: 'Gym workout',
      rule: log.gymSplit ? log.gymSplit : 'Daily movement',
      valueLabel: log.gymDone ? 'Done today' : 'Not yet',
      pct: log.gymDone ? 100 : 0,
      met: log.gymDone,
      bgVar: 'var(--tile-gym-bg)',
      inkVar: 'var(--tile-gym-ink)',
      icon: Dumbbell,
      onIncrement: () => {
        const prev = log.gymDone;
        const next = !prev;
        updateDayLog(selectedDate, { gymDone: next });
        if (next) playChime('tick', myProfile.soundMuted);
        return { chipLabel: next ? 'Done' : 'Unmarked', undoPatch: { gymDone: prev }, crossedGoal: next };
      },
    },
    {
      id: 'nutrition',
      group: 'body',
      kind: 'toggle',
      title: 'Nutrition',
      rule: 'Clean meals',
      valueLabel: log.nutritionDone ? 'Done today' : 'Not yet',
      pct: log.nutritionDone ? 100 : 0,
      met: log.nutritionDone,
      bgVar: 'var(--tile-nutrition-bg)',
      inkVar: 'var(--tile-nutrition-ink)',
      icon: Utensils,
      onIncrement: () => {
        const prev = log.nutritionDone;
        const next = !prev;
        updateDayLog(selectedDate, { nutritionDone: next });
        if (next) playChime('tick', myProfile.soundMuted);
        return { chipLabel: next ? 'Done' : 'Unmarked', undoPatch: { nutritionDone: prev }, crossedGoal: next };
      },
    },
    {
      id: 'sleep',
      group: 'body',
      kind: 'stepper',
      title: 'Sleep',
      rule: 'Min 6.0 hours',
      valueLabel: `${log.sleepHours} / 6.0 h`,
      stepLabel: '0.5h',
      pct: Math.min(100, (log.sleepHours / THRESHOLDS.sleepHours) * 100),
      met: sleepMet,
      canDecrement: log.sleepHours > 0,
      bgVar: 'var(--tile-sleep-bg)',
      inkVar: 'var(--tile-sleep-ink)',
      icon: Moon,
      onIncrement: () => {
        const prev = log.sleepHours;
        const next = Math.min(24, prev + 0.5);
        updateDayLog(selectedDate, { sleepHours: next });
        const crossedGoal = next >= THRESHOLDS.sleepHours && prev < THRESHOLDS.sleepHours;
        if (crossedGoal) playChime('celebrate', myProfile.soundMuted);
        return { chipLabel: '+0.5h', undoPatch: { sleepHours: prev }, crossedGoal };
      },
      onDecrement: () => {
        const prev = log.sleepHours;
        const next = Math.max(0, prev - 0.5);
        updateDayLog(selectedDate, { sleepHours: next });
        return { chipLabel: '-0.5h', undoPatch: { sleepHours: prev }, crossedGoal: false };
      },
    },
    {
      id: 'college',
      group: 'study',
      kind: 'stepper',
      title: 'College study',
      rule: 'Min 1h',
      valueLabel: `${formatMinsToHm(log.collegeMin)} / 1h`,
      stepLabel: '15m',
      pct: Math.min(100, (log.collegeMin / THRESHOLDS.collegeMin) * 100),
      met: collegeMet,
      canDecrement: log.collegeMin > 0,
      bgVar: 'var(--tile-college-bg)',
      inkVar: 'var(--tile-college-ink)',
      icon: GraduationCap,
      onIncrement: () => {
        const prev = log.collegeMin;
        const next = prev + 15;
        updateDayLog(selectedDate, { collegeMin: next });
        const crossedGoal = next >= THRESHOLDS.collegeMin && prev < THRESHOLDS.collegeMin;
        if (crossedGoal) playChime('celebrate', myProfile.soundMuted);
        return { chipLabel: '+15m', undoPatch: { collegeMin: prev }, crossedGoal };
      },
      onDecrement: () => {
        const prev = log.collegeMin;
        const next = Math.max(0, prev - 15);
        updateDayLog(selectedDate, { collegeMin: next });
        return { chipLabel: '-15m', undoPatch: { collegeMin: prev }, crossedGoal: false };
      },
    },
    {
      id: 'extra',
      group: 'study',
      kind: 'stepper',
      title: 'Extra learning',
      rule: 'Min 3h',
      valueLabel: `${formatMinsToHm(log.extraMin)} / 3h`,
      stepLabel: '15m',
      pct: Math.min(100, (log.extraMin / THRESHOLDS.extraMin) * 100),
      met: extraMet,
      canDecrement: log.extraMin > 0,
      bgVar: 'var(--tile-extra-bg)',
      inkVar: 'var(--tile-extra-ink)',
      icon: Cpu,
      onIncrement: () => {
        const prev = log.extraMin;
        const next = prev + 15;
        updateDayLog(selectedDate, { extraMin: next });
        const crossedGoal = next >= THRESHOLDS.extraMin && prev < THRESHOLDS.extraMin;
        if (crossedGoal) playChime('celebrate', myProfile.soundMuted);
        return { chipLabel: '+15m', undoPatch: { extraMin: prev }, crossedGoal };
      },
      onDecrement: () => {
        const prev = log.extraMin;
        const next = Math.max(0, prev - 15);
        updateDayLog(selectedDate, { extraMin: next });
        return { chipLabel: '-15m', undoPatch: { extraMin: prev }, crossedGoal: false };
      },
    },
    {
      id: 'reading',
      group: 'study',
      kind: 'stepper',
      title: 'Reading books',
      rule: 'Min 10 pages',
      valueLabel: `${log.readingPages} / 10 pg`,
      stepLabel: '5 pg',
      pct: Math.min(100, (log.readingPages / THRESHOLDS.readingPages) * 100),
      met: readingMet,
      canDecrement: log.readingPages > 0,
      bgVar: 'var(--tile-reading-bg)',
      inkVar: 'var(--tile-reading-ink)',
      icon: BookMarked,
      onIncrement: () => {
        const prev = log.readingPages;
        const next = prev + 5;
        updateDayLog(selectedDate, { readingPages: next });
        const crossedGoal = next >= THRESHOLDS.readingPages && prev < THRESHOLDS.readingPages;
        if (crossedGoal) playChime('celebrate', myProfile.soundMuted);
        return { chipLabel: '+5 pg', undoPatch: { readingPages: prev }, crossedGoal };
      },
      onDecrement: () => {
        const prev = log.readingPages;
        const next = Math.max(0, prev - 5);
        updateDayLog(selectedDate, { readingPages: next });
        return { chipLabel: '-5 pg', undoPatch: { readingPages: prev }, crossedGoal: false };
      },
    },
    {
      id: 'meditation',
      group: 'mind',
      kind: 'stepper',
      title: 'Meditation',
      rule: 'Min 10m',
      valueLabel: `${log.meditationMin} / 10m`,
      stepLabel: '5m',
      pct: Math.min(100, (log.meditationMin / THRESHOLDS.meditationMin) * 100),
      met: medMet,
      canDecrement: log.meditationMin > 0,
      bgVar: 'var(--tile-meditate-bg)',
      inkVar: 'var(--tile-meditate-ink)',
      icon: Brain,
      onIncrement: () => {
        const prev = log.meditationMin;
        const next = prev + 5;
        updateDayLog(selectedDate, { meditationMin: next });
        const crossedGoal = next >= THRESHOLDS.meditationMin && prev < THRESHOLDS.meditationMin;
        if (crossedGoal) playChime('celebrate', myProfile.soundMuted);
        return { chipLabel: '+5m', undoPatch: { meditationMin: prev }, crossedGoal };
      },
      onDecrement: () => {
        const prev = log.meditationMin;
        const next = Math.max(0, prev - 5);
        updateDayLog(selectedDate, { meditationMin: next });
        return { chipLabel: '-5m', undoPatch: { meditationMin: prev }, crossedGoal: false };
      },
    },
    {
      id: 'phone',
      group: 'mind',
      kind: 'phone',
      title: 'Phone limit',
      rule: 'Max 1 hour',
      valueLabel: phoneExceeded
        ? `${formatMinsToHm(log.phoneMin)} · Limit Exceeded`
        : log.phoneLogged
          ? `${formatMinsToHm(log.phoneMin)} · Under 1h`
          : 'Not logged yet',
      stepLabel: '15m',
      pct: phoneMet ? 100 : phoneExceeded ? 100 : 0,
      met: phoneMet,
      warn: phoneExceeded,
      canDecrement: log.phoneLogged && log.phoneMin > 0,
      bgVar: 'var(--tile-phone-bg)',
      inkVar: 'var(--tile-phone-ink)',
      icon: Smartphone,
      onIncrement: () => {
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
      },
      onDecrement: () => {
        const prevLogged = log.phoneLogged;
        const prevMin = log.phoneMin;
        const next = Math.max(0, prevMin - 15);
        updateDayLog(selectedDate, { phoneLogged: true, phoneMin: next });
        return {
          chipLabel: '-15m',
          undoPatch: { phoneLogged: prevLogged, phoneMin: prevMin },
          crossedGoal: prevMin > THRESHOLDS.phoneMaxMin && next <= THRESHOLDS.phoneMaxMin,
        };
      },
    },
  ];

  const runHabitAction = (row: HabitRowDescriptor, fn: () => ActionResult) => {
    if (isReadOnly) return;
    const res = fn();
    setRowBurst({
      id: row.id,
      key: Date.now() + Math.random(),
      label: res.chipLabel,
      celebrated: res.crossedGoal,
    });
    if (burstTimerRef.current) window.clearTimeout(burstTimerRef.current);
    burstTimerRef.current = window.setTimeout(() => setRowBurst(null), 900);

    setLastUndo({
      label: `${row.title} · ${res.chipLabel}`,
      dateStr: selectedDate,
      patch: res.undoPatch,
    });
    if (undoTimerRef.current) window.clearTimeout(undoTimerRef.current);
    undoTimerRef.current = window.setTimeout(() => setLastUndo(null), 6000);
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

      {/* CLEAN 2-COLUMN WORKSPACE (LEFT: GROUPED TRACKER ROWS + TASKS + SCHEDULE | RIGHT: CHECK IN + SLEEP + THIS WEEK) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* LEFT 7 COLS */}
        <div className="lg:col-span-7 space-y-5">
          {/* 1. CALM GROUPED HORIZONTAL HABIT TRACKER (ZERO 9-BOX SQUARE WALL, DIRECT - / + ON EVERY ROW) */}
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 px-1">
              <div>
                <h2 className="font-editorial text-2xl font-semibold leading-tight">{habitSectionHeading}</h2>
                <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                  {todayEval.metCount} of {todayEval.totalCore} done · Direct − / + controls right on each row
                </p>
              </div>
              <div className="flex items-center gap-2">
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
                <span className="text-xs font-semibold tabular-nums" style={{ color: 'var(--accent)' }}>
                  {todayEval.corePct}%
                </span>
              </div>
            </div>

            {/* Living 9-Item Bloom / Trail Lantern Progress Ribbon */}
            <div
              className="flex items-center justify-between gap-1 px-3 py-2 rounded-full border"
              style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
              aria-label={`${todayEval.metCount} of ${todayEval.totalCore} habits completed`}
            >
              {habitRows.map((row) => (
                <div
                  key={`pip-${row.id}`}
                  title={`${row.title}: ${row.met ? 'Done' : row.valueLabel}`}
                  className="flex items-center justify-center flex-1"
                >
                  <span
                    className={`w-6 h-6 rounded-full flex items-center justify-center transition-all duration-300 ${
                      row.met ? 'met-pop' : ''
                    }`}
                    style={
                      row.met
                        ? {
                            background: activeTheme === 'summit' ? 'rgba(232, 164, 74, 0.2)' : 'var(--success-soft)',
                            color: activeTheme === 'summit' ? '#f5b85b' : 'var(--success)',
                          }
                        : {
                            background: 'var(--bg-elevated)',
                            color: 'var(--text-muted)',
                            opacity: 0.48,
                          }
                    }
                  >
                    {activeTheme === 'summit' ? (
                      <Flame className={`w-3.5 h-3.5 ${row.met ? 'lantern-glow' : ''}`} />
                    ) : activeTheme === 'plum-gold' ? (
                      <Sparkles className="w-3.5 h-3.5" />
                    ) : (
                      <Flower2 className="w-3.5 h-3.5" />
                    )}
                  </span>
                </div>
              ))}
            </div>

            {/* Unified Calm Grouped List Card — 3 Natural Sections (Body, Study, Mind) */}
            <SurfaceCard className="rounded-[24px] p-3.5 sm:p-5 space-y-5">
              <div data-testid="habits-tracker-list" className="space-y-5">
                {HABIT_GROUPS.map((grp) => {
                  const rows = habitRows.filter((r) => r.group === grp.id);
                  const grpDone = rows.filter((r) => r.met).length;
                  return (
                    <div key={grp.id} className="space-y-2">
                      <div className="flex items-center justify-between px-1">
                        <span
                          className="text-[10px] font-bold uppercase tracking-[0.16em]"
                          style={{ color: 'var(--text-muted)' }}
                        >
                          {grp.label}
                        </span>
                        <span className="text-[11px] font-semibold tabular-nums" style={{ color: 'var(--text-muted)' }}>
                          {grpDone}/{rows.length}
                        </span>
                      </div>

                      <div className="space-y-2">
                        {rows.map((row) => {
                          const Icon = row.icon;
                          const isOpen = editingHabit === row.id;
                          const activeBurst = rowBurst?.id === row.id ? rowBurst : null;

                          return (
                            <div
                              key={row.id}
                              data-habit-id={row.id}
                              data-met={String(row.met)}
                              className="relative rounded-2xl border px-3 sm:px-3.5 py-2.5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 transition-colors"
                              style={{
                                background: row.met
                                  ? 'color-mix(in srgb, var(--success) 7%, var(--bg-elevated))'
                                  : isOpen
                                    ? 'var(--accent-soft)'
                                    : 'var(--bg-elevated)',
                                borderColor: row.warn
                                  ? 'var(--danger)'
                                  : row.met
                                    ? 'color-mix(in srgb, var(--success) 38%, transparent)'
                                    : isOpen
                                      ? 'var(--accent)'
                                      : 'var(--border-subtle)',
                              }}
                            >
                              {activeBurst && (
                                <span
                                  key={activeBurst.key}
                                  aria-hidden="true"
                                  className="float-reward-chip"
                                  style={{
                                    background: row.warn
                                      ? 'var(--danger)'
                                      : activeBurst.celebrated
                                        ? 'var(--success)'
                                        : row.inkVar,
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

                              {/* Left: Soft Tinted Icon + Title + Inline Bar */}
                              <div className="flex items-center gap-3 flex-1 min-w-[170px]">
                                <span
                                  className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                                  style={{ background: row.bgVar, color: row.inkVar }}
                                >
                                  <Icon className="w-4 h-4" />
                                </span>

                                <div className="flex-1 min-w-0 space-y-1">
                                  <div className="flex items-baseline justify-between gap-2">
                                    <span className="text-[13.5px] font-semibold truncate">{row.title}</span>
                                    <span
                                      className="text-[11px] font-medium tabular-nums shrink-0"
                                      style={{ color: row.warn ? 'var(--danger)' : row.met ? 'var(--success)' : 'var(--text-muted)' }}
                                    >
                                      {row.valueLabel}
                                    </span>
                                  </div>
                                  <div className="flex items-center gap-2">
                                    <div
                                      className="flex-1 h-1.5 rounded-full overflow-hidden"
                                      style={{ background: 'var(--bg-surface)' }}
                                    >
                                      <div
                                        className="h-full rounded-full"
                                        style={{
                                          width: `${row.pct}%`,
                                          background: row.warn
                                            ? 'var(--danger)'
                                            : row.met
                                              ? 'var(--success)'
                                              : row.inkVar,
                                          transition: 'width 0.4s var(--ease-spring)',
                                        }}
                                      />
                                    </div>
                                    <span className="text-[10px] shrink-0" style={{ color: 'var(--text-muted)' }}>
                                      {row.rule}
                                    </span>
                                  </div>
                                </div>
                              </div>

                              {/* Right: Direct Inline - / + Controls (or 1-Tap Toggle) + Quiet Details */}
                              <div className="flex items-center gap-1.5 shrink-0 ml-auto">
                                {row.kind === 'toggle' && (
                                  <button
                                    type="button"
                                    disabled={isReadOnly}
                                    aria-label={`Log ${row.title}`}
                                    onClick={() => runHabitAction(row, row.onIncrement)}
                                    className={`tactile-btn h-9 px-3.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 border disabled:opacity-55 ${
                                      row.met ? 'met-pop' : ''
                                    }`}
                                    style={
                                      row.met
                                        ? { background: 'var(--success)', borderColor: 'var(--success)', color: '#ffffff' }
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
                                      onClick={() => row.onDecrement && runHabitAction(row, row.onDecrement)}
                                      className="tactile-btn w-8 h-8 rounded-full flex items-center justify-center disabled:opacity-35"
                                      style={{ color: 'var(--text-primary)' }}
                                    >
                                      <Minus className="w-3.5 h-3.5" />
                                    </button>
                                    <span
                                      className="px-1.5 text-[10px] font-semibold tabular-nums select-none"
                                      style={{ color: 'var(--text-muted)' }}
                                    >
                                      {row.stepLabel}
                                    </span>
                                    <button
                                      type="button"
                                      disabled={isReadOnly}
                                      aria-label={`Increase ${row.title}`}
                                      onClick={() => runHabitAction(row, row.onIncrement)}
                                      className="tactile-btn w-8 h-8 rounded-full flex items-center justify-center disabled:opacity-45"
                                      style={{
                                        background: row.met ? 'var(--success)' : 'var(--accent)',
                                        color: row.met ? '#ffffff' : 'var(--accent-ink)',
                                      }}
                                    >
                                      <Plus className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                )}

                                {row.kind === 'phone' && (
                                  <div className="inline-flex items-center gap-1.5">
                                    {!log.phoneLogged && (
                                      <button
                                        type="button"
                                        disabled={isReadOnly}
                                        aria-label="Confirm phone under 1 hour"
                                        onClick={() =>
                                          runHabitAction(row, () => {
                                            updateDayLog(selectedDate, { phoneLogged: true, phoneMin: 0 });
                                            playChime('tick', myProfile.soundMuted);
                                            return {
                                              chipLabel: '≤1h ok',
                                              undoPatch: { phoneLogged: false, phoneMin: 0 },
                                              crossedGoal: true,
                                            };
                                          })
                                        }
                                        className="tactile-btn h-8 px-2.5 rounded-full text-[11px] font-semibold border disabled:opacity-50"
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
                                        onClick={() => row.onDecrement && runHabitAction(row, row.onDecrement)}
                                        className="tactile-btn w-8 h-8 rounded-full flex items-center justify-center disabled:opacity-35"
                                        style={{ color: 'var(--text-primary)' }}
                                      >
                                        <Minus className="w-3.5 h-3.5" />
                                      </button>
                                      <span
                                        className="px-1.5 text-[10px] font-semibold tabular-nums select-none"
                                        style={{ color: 'var(--text-muted)' }}
                                      >
                                        15m
                                      </span>
                                      <button
                                        type="button"
                                        disabled={isReadOnly}
                                        aria-label="Add 15m phone"
                                        onClick={() => runHabitAction(row, row.onIncrement)}
                                        className="tactile-btn w-8 h-8 rounded-full flex items-center justify-center disabled:opacity-45"
                                        style={{
                                          background: row.warn ? 'var(--danger)' : 'var(--bg-elevated)',
                                          color: row.warn ? '#ffffff' : 'var(--text-primary)',
                                        }}
                                      >
                                        <Plus className="w-3.5 h-3.5" />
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
                                  className="tactile-btn w-8 h-8 rounded-full flex items-center justify-center border"
                                  style={
                                    isOpen
                                      ? { background: 'var(--accent)', borderColor: 'var(--accent)', color: 'var(--accent-ink)' }
                                      : { background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }
                                  }
                                  title={`Notes & exact details for ${row.title}`}
                                >
                                  <SlidersHorizontal className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </SurfaceCard>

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

          {/* 2. TASKS CARD */}
          <SurfaceCard bento tileIndex={3} className="p-5 rounded-[24px] space-y-3.5">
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
                  className="tactile-btn px-4 py-2 rounded-xl text-xs font-semibold"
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

          {/* 3. SCHEDULE BLOCKS CARD */}
          <SurfaceCard bento tileIndex={4} className="p-5 rounded-[24px] space-y-3.5">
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
                className="grid grid-cols-2 sm:grid-cols-12 gap-2 relative z-10"
              >
                <input
                  type="time"
                  aria-label="Block start time"
                  value={blockStart}
                  onChange={(e) => setBlockStart(e.target.value)}
                  className="sm:col-span-3 px-2.5 py-2 rounded-xl border text-xs tabular-nums outline-none"
                  style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
                />
                <input
                  type="time"
                  aria-label="Block end time"
                  value={blockEnd}
                  onChange={(e) => setBlockEnd(e.target.value)}
                  className="sm:col-span-3 px-2.5 py-2 rounded-xl border text-xs tabular-nums outline-none"
                  style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
                />
                <input
                  placeholder="Add a time block..."
                  value={blockTitle}
                  onChange={(e) => setBlockTitle(e.target.value)}
                  className="col-span-2 sm:col-span-4 px-3 py-2 rounded-xl border text-base sm:text-xs outline-none"
                  style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
                />
                <button
                  type="submit"
                  className="col-span-2 sm:col-span-2 tactile-btn py-2 px-3 rounded-xl text-xs font-semibold"
                  style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
                >
                  Add
                </button>
                <div className="col-span-2 sm:col-span-12 flex flex-wrap gap-1.5">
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

        {/* RIGHT 5 COLS: UNIFIED CHECK IN + SLEEP DIAL + THIS WEEK CURVE */}
        <div className="lg:col-span-5 space-y-5">
          <CheckInPanel
            waterL={log.waterL}
            mood={log.mood}
            dayRating={log.dayRating}
            dayNote={log.dayNote}
            disabled={isReadOnly}
            onChangeWater={(nextL) => {
              updateDayLog(selectedDate, { waterL: nextL });
              if (nextL >= THRESHOLDS.waterL && log.waterL < THRESHOLDS.waterL) {
                playChime('celebrate', myProfile.soundMuted);
              }
            }}
            onChangeMood={(moodId) => updateDayLog(selectedDate, { mood: moodId })}
            onChangeRating={(rating) => {
              updateDayLog(selectedDate, { dayRating: rating });
              playChime('tick', myProfile.soundMuted);
            }}
            onChangeNote={(dayNote) => updateDayLog(selectedDate, { dayNote })}
          />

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
