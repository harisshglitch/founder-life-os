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
import { LivingHeroBanner, type HeroPillarSummary } from '../../components/LivingHeroBanner';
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
import { applyCardTilt3D, resetCardTilt3D } from '../../lib/tilt3d';
import type { CalendarCategory, CoreHabitId, DailyLog } from '../../types/domain';
import { CheckInPanel } from './CheckInPanel';
import { SleepDial24, type SleepWeekDay } from './SleepDial24';
import { ThisWeekCard } from './ThisWeekCard';

interface TodayViewProps {
  onOpenCheckIn: () => void;
  onOpenSkills: () => void;
  onOpenLibrary: () => void;
}

interface QuickTapResult {
  chipLabel: string;
  undoPatch: Partial<DailyLog>;
  crossedGoal: boolean;
}

interface PastelHabitDescriptor {
  id: CoreHabitId;
  title: string;
  rule: string;
  valueLabel: string;
  tapHint: string;
  pct: number;
  met: boolean;
  warn?: boolean;
  bgVar: string;
  inkVar: string;
  icon: typeof Droplets;
  onQuickTap: () => QuickTapResult;
}

const SPARKLE_VECTORS: Array<{ x: number; y: number; color: string }> = [
  { x: 22, y: -18, color: '#5cb88a' },
  { x: -22, y: -14, color: '#f3b74d' },
  { x: 26, y: 8, color: '#6cb2e0' },
  { x: -20, y: 16, color: '#e086a0' },
  { x: 6, y: -26, color: '#b48ee0' },
  { x: -6, y: 22, color: '#5cb88a' },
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
  const [tileBurst, setTileBurst] = useState<{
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

  // Quick inline Schedule block form (mirrors Cobalt OS 00:05-00:06)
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

  // Real last-7-night sleep series for SleepDial24 M-T-W-T-F-S-S glowing bars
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
        : 'Habit garden';

  const waterMet = isCoreHabitMet(log, 'water');
  const sleepMet = isCoreHabitMet(log, 'sleep');
  const readingMet = isCoreHabitMet(log, 'reading');
  const collegeMet = isCoreHabitMet(log, 'college');
  const extraMet = isCoreHabitMet(log, 'extra');
  const medMet = isCoreHabitMet(log, 'meditation');
  const phoneMet = isCoreHabitMet(log, 'phone');
  const phoneExceeded = log.phoneLogged && log.phoneMin > THRESHOLDS.phoneMaxMin;

  // Live 4-pillar hero summary driving the 4 translucent 3D frosted glass tiles
  const heroPillars: HeroPillarSummary[] = useMemo(() => {
    const bodyDone = Number(waterMet) + Number(log.gymDone) + Number(log.nutritionDone) + Number(sleepMet);
    const studyDone = Number(collegeMet) + Number(readingMet) + Number(extraMet);
    const mindDone = Number(medMet) + Number(phoneMet);
    const tasksDone = log.tasks.filter((t) => t.done).length;
    return [
      { label: 'Body', done: bodyDone, total: 4, lit: bodyDone >= 3 },
      { label: 'Study', done: studyDone, total: 3, lit: studyDone >= 2 },
      { label: 'Mind', done: mindDone, total: 2, lit: mindDone >= 1 },
      {
        label: 'Tasks',
        done: tasksDone,
        total: log.tasks.length,
        lit: log.tasks.length > 0 && tasksDone === log.tasks.length,
      },
    ];
  }, [waterMet, log.gymDone, log.nutritionDone, sleepMet, collegeMet, readingMet, extraMet, medMet, phoneMet, log.tasks]);

  const skills = activeData.skills;

  const habitTiles: PastelHabitDescriptor[] = [
    {
      id: 'water',
      title: 'Drink water',
      rule: 'Min 3.0 L',
      valueLabel: `${log.waterL} / 3.0 L`,
      tapHint: '+0.5L',
      pct: Math.min(100, (log.waterL / THRESHOLDS.waterL) * 100),
      met: waterMet,
      bgVar: 'var(--tile-water-bg)',
      inkVar: 'var(--tile-water-ink)',
      icon: Droplets,
      onQuickTap: () => {
        const prev = log.waterL;
        const nextL = Number((prev + 0.5).toFixed(1));
        updateDayLog(selectedDate, { waterL: nextL });
        const crossedGoal = nextL >= THRESHOLDS.waterL && prev < THRESHOLDS.waterL;
        if (crossedGoal) playChime('celebrate', myProfile.soundMuted);
        return { chipLabel: '+0.5L', undoPatch: { waterL: prev }, crossedGoal };
      },
    },
    {
      id: 'gym',
      title: 'Gym workout',
      rule: log.gymSplit ? log.gymSplit : 'Daily movement',
      valueLabel: log.gymDone ? 'Done today' : 'Tap to mark',
      tapHint: log.gymDone ? 'Done' : 'Mark done',
      pct: log.gymDone ? 100 : 0,
      met: log.gymDone,
      bgVar: 'var(--tile-gym-bg)',
      inkVar: 'var(--tile-gym-ink)',
      icon: Dumbbell,
      onQuickTap: () => {
        const prev = log.gymDone;
        const next = !prev;
        updateDayLog(selectedDate, { gymDone: next });
        if (next) playChime('tick', myProfile.soundMuted);
        return { chipLabel: next ? 'Done' : 'Unmarked', undoPatch: { gymDone: prev }, crossedGoal: next };
      },
    },
    {
      id: 'nutrition',
      title: 'Nutrition',
      rule: 'Clean meals',
      valueLabel: log.nutritionDone ? 'Done today' : 'Tap to mark',
      tapHint: log.nutritionDone ? 'Done' : 'Mark done',
      pct: log.nutritionDone ? 100 : 0,
      met: log.nutritionDone,
      bgVar: 'var(--tile-nutrition-bg)',
      inkVar: 'var(--tile-nutrition-ink)',
      icon: Utensils,
      onQuickTap: () => {
        const prev = log.nutritionDone;
        const next = !prev;
        updateDayLog(selectedDate, { nutritionDone: next });
        if (next) playChime('tick', myProfile.soundMuted);
        return { chipLabel: next ? 'Done' : 'Unmarked', undoPatch: { nutritionDone: prev }, crossedGoal: next };
      },
    },
    {
      id: 'sleep',
      title: 'Sleep',
      rule: 'Min 6.0 hours',
      valueLabel: `${log.sleepHours} / 6.0 h`,
      tapHint: '+0.5h',
      pct: Math.min(100, (log.sleepHours / THRESHOLDS.sleepHours) * 100),
      met: sleepMet,
      bgVar: 'var(--tile-sleep-bg)',
      inkVar: 'var(--tile-sleep-ink)',
      icon: Moon,
      onQuickTap: () => {
        const prev = log.sleepHours;
        const next = Math.min(24, prev + 0.5);
        updateDayLog(selectedDate, { sleepHours: next });
        const crossedGoal = next >= THRESHOLDS.sleepHours && prev < THRESHOLDS.sleepHours;
        if (crossedGoal) playChime('celebrate', myProfile.soundMuted);
        return { chipLabel: '+0.5h', undoPatch: { sleepHours: prev }, crossedGoal };
      },
    },
    {
      id: 'college',
      title: 'College study',
      rule: 'Min 1h',
      valueLabel: `${formatMinsToHm(log.collegeMin)} / 1h`,
      tapHint: '+15m',
      pct: Math.min(100, (log.collegeMin / THRESHOLDS.collegeMin) * 100),
      met: collegeMet,
      bgVar: 'var(--tile-college-bg)',
      inkVar: 'var(--tile-college-ink)',
      icon: GraduationCap,
      onQuickTap: () => {
        const prev = log.collegeMin;
        const next = prev + 15;
        updateDayLog(selectedDate, { collegeMin: next });
        const crossedGoal = next >= THRESHOLDS.collegeMin && prev < THRESHOLDS.collegeMin;
        if (crossedGoal) playChime('celebrate', myProfile.soundMuted);
        return { chipLabel: '+15m', undoPatch: { collegeMin: prev }, crossedGoal };
      },
    },
    {
      id: 'extra',
      title: 'Extra learning',
      rule: 'Min 3h',
      valueLabel: `${formatMinsToHm(log.extraMin)} / 3h`,
      tapHint: '+15m',
      pct: Math.min(100, (log.extraMin / THRESHOLDS.extraMin) * 100),
      met: extraMet,
      bgVar: 'var(--tile-extra-bg)',
      inkVar: 'var(--tile-extra-ink)',
      icon: Cpu,
      onQuickTap: () => {
        const prev = log.extraMin;
        const next = prev + 15;
        updateDayLog(selectedDate, { extraMin: next });
        const crossedGoal = next >= THRESHOLDS.extraMin && prev < THRESHOLDS.extraMin;
        if (crossedGoal) playChime('celebrate', myProfile.soundMuted);
        return { chipLabel: '+15m', undoPatch: { extraMin: prev }, crossedGoal };
      },
    },
    {
      id: 'reading',
      title: 'Reading books',
      rule: 'Min 10 pages',
      valueLabel: `${log.readingPages} / 10 pg`,
      tapHint: '+5 pg',
      pct: Math.min(100, (log.readingPages / THRESHOLDS.readingPages) * 100),
      met: readingMet,
      bgVar: 'var(--tile-reading-bg)',
      inkVar: 'var(--tile-reading-ink)',
      icon: BookMarked,
      onQuickTap: () => {
        const prev = log.readingPages;
        const next = prev + 5;
        updateDayLog(selectedDate, { readingPages: next });
        const crossedGoal = next >= THRESHOLDS.readingPages && prev < THRESHOLDS.readingPages;
        if (crossedGoal) playChime('celebrate', myProfile.soundMuted);
        return { chipLabel: '+5 pg', undoPatch: { readingPages: prev }, crossedGoal };
      },
    },
    {
      id: 'meditation',
      title: 'Meditation',
      rule: 'Min 10m',
      valueLabel: `${log.meditationMin} / 10m`,
      tapHint: '+5m',
      pct: Math.min(100, (log.meditationMin / THRESHOLDS.meditationMin) * 100),
      met: medMet,
      bgVar: 'var(--tile-meditate-bg)',
      inkVar: 'var(--tile-meditate-ink)',
      icon: Brain,
      onQuickTap: () => {
        const prev = log.meditationMin;
        const next = prev + 5;
        updateDayLog(selectedDate, { meditationMin: next });
        const crossedGoal = next >= THRESHOLDS.meditationMin && prev < THRESHOLDS.meditationMin;
        if (crossedGoal) playChime('celebrate', myProfile.soundMuted);
        return { chipLabel: '+5m', undoPatch: { meditationMin: prev }, crossedGoal };
      },
    },
    {
      id: 'phone',
      title: 'Phone limit',
      rule: 'Max 1 hour',
      valueLabel: phoneExceeded
        ? `${formatMinsToHm(log.phoneMin)} · Limit Exceeded`
        : log.phoneLogged
          ? `${formatMinsToHm(log.phoneMin)} · Under 1h`
          : 'Tap to log ≤1h',
      tapHint: log.phoneLogged ? '+15m' : 'Confirm ≤1h',
      pct: phoneMet ? 100 : phoneExceeded ? 100 : 0,
      met: phoneMet,
      warn: phoneExceeded,
      bgVar: 'var(--tile-phone-bg)',
      inkVar: 'var(--tile-phone-ink)',
      icon: Smartphone,
      onQuickTap: () => {
        const prevLogged = log.phoneLogged;
        const prevMin = log.phoneMin;
        if (!prevLogged) {
          updateDayLog(selectedDate, { phoneLogged: true, phoneMin: 0 });
          playChime('tick', myProfile.soundMuted);
          return {
            chipLabel: '≤1h confirmed',
            undoPatch: { phoneLogged: false, phoneMin: prevMin },
            crossedGoal: true,
          };
        }
        const next = prevMin + 15;
        updateDayLog(selectedDate, { phoneLogged: true, phoneMin: next });
        if (next > THRESHOLDS.phoneMaxMin) playChime('warn', myProfile.soundMuted);
        return {
          chipLabel: '+15m',
          undoPatch: { phoneLogged: prevLogged, phoneMin: prevMin },
          crossedGoal: false,
        };
      },
    },
  ];

  const triggerQuickTap = (tile: PastelHabitDescriptor) => {
    if (isReadOnly) return;
    const res = tile.onQuickTap();
    setTileBurst({
      id: tile.id,
      key: Date.now() + Math.random(),
      label: res.chipLabel,
      celebrated: res.crossedGoal,
    });
    if (burstTimerRef.current) window.clearTimeout(burstTimerRef.current);
    burstTimerRef.current = window.setTimeout(() => setTileBurst(null), 920);

    setLastUndo({
      label: `${tile.title} · ${res.chipLabel}`,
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

  const addTaskText = (text: string) => {
    if (isReadOnly || !text.trim()) return;
    updateDayLog(selectedDate, (cur) => ({
      ...cur,
      tasks: [...cur.tasks, { id: makeUuid(), text: text.trim(), done: false }],
    }));
  };

  const handleAddTask = (e: FormEvent) => {
    e.preventDefault();
    if (!newTaskText.trim()) return;
    addTaskText(newTaskText);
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

  const editingDescriptor = editingHabit ? habitTiles.find((h) => h.id === editingHabit) ?? null : null;

  return (
    <div className="space-y-5">
      {/* 3-COLUMN ARCHITECTURAL HERO WITH FLOATING 3D GLASS DECK */}
      <LivingHeroBanner
        displayName={activeProfile.displayName}
        selectedDate={selectedDate}
        theme={myProfile.theme}
        todayEval={todayEval}
        dayOverDayDelta={dayDelta}
        isReadOnly={isReadOnly}
        pillars={heroPillars}
        onOpenCheckIn={onOpenCheckIn}
        onQuickAddPriority={addTaskText}
      />

      {/* 7-DAY HORIZONTAL WEEK STRIP (MON..SUN) */}
      <WeekStrip
        selectedDate={selectedDate}
        logsByDate={activeData.logsByDate}
        onSelectDate={setSelectedDate}
      />

      {/* CLEAN 2-COLUMN ORGANIZED WORKSPACE (LEFT: HABITS + TASKS + SCHEDULE | RIGHT: CHECK IN + SLEEP + THIS WEEK) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* LEFT 7 COLS */}
        <div className="lg:col-span-7 space-y-5">
          {/* 1. 9 CORE HABITS — 3x3 COMPACT FROSTED 3D GLASS TILES */}
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 px-1">
              <div>
                <h2 className="font-editorial text-2xl font-semibold leading-tight">{habitSectionHeading}</h2>
                <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                  {todayEval.metCount} of {todayEval.totalCore} done · Tap any card to log, or tap sliders to fine-tune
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
              {habitTiles.map((tile) => (
                <div
                  key={`pip-${tile.id}`}
                  title={`${tile.title}: ${tile.met ? 'Done' : tile.valueLabel}`}
                  className="flex items-center justify-center flex-1"
                >
                  <span
                    className={`w-6 h-6 rounded-full flex items-center justify-center transition-all duration-300 ${
                      tile.met ? 'met-pop' : ''
                    }`}
                    style={
                      tile.met
                        ? {
                            background: activeTheme === 'summit' ? 'rgba(235, 166, 78, 0.2)' : 'var(--success-soft)',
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
                      <Flame className={`w-3.5 h-3.5 ${tile.met ? 'lantern-glow' : ''}`} />
                    ) : activeTheme === 'plum-gold' ? (
                      <Sparkles className="w-3.5 h-3.5" />
                    ) : (
                      <Flower2 className="w-3.5 h-3.5" />
                    )}
                  </span>
                </div>
              ))}
            </div>

            <div
              data-testid="habits-bento-grid"
              className="grid grid-cols-2 sm:grid-cols-3 gap-3"
            >
              {habitTiles.map((tile, idx) => {
                const Icon = tile.icon;
                const isOpen = editingHabit === tile.id;
                const activeBurst = tileBurst?.id === tile.id ? tileBurst : null;
                const tileStyle = {
                  '--tile-bg': tile.bgVar,
                  '--tile-ink': tile.inkVar,
                  '--tile-i': idx,
                } as CSSProperties;

                return (
                  <article
                    key={tile.id}
                    data-met={String(tile.met)}
                    data-selected={String(isOpen)}
                    style={tileStyle}
                    onPointerMove={(e) => applyCardTilt3D(e, 6.5)}
                    onPointerLeave={resetCardTilt3D}
                    onClick={() => {
                      if (!isReadOnly) triggerQuickTap(tile);
                    }}
                    className={`pastel-habit-tile p-3.5 flex flex-col justify-between gap-2.5 min-h-[140px] ${
                      isReadOnly ? '' : 'cursor-pointer select-none'
                    } ${activeBurst?.celebrated ? 'tile-celebrate' : ''}`}
                  >
                    {activeBurst && (
                      <span
                        key={activeBurst.key}
                        aria-hidden="true"
                        className="float-reward-chip"
                        style={{
                          background: tile.warn
                            ? 'var(--danger)'
                            : activeBurst.celebrated
                              ? 'var(--success)'
                              : tile.inkVar,
                          color: '#ffffff',
                        }}
                      >
                        {activeBurst.label}
                      </span>
                    )}

                    {activeBurst?.celebrated && (
                      <span key={`sp-${activeBurst.key}`} aria-hidden="true" className="sparkle-burst">
                        <span
                          className="golden-ring-burst absolute left-0 top-0 w-10 h-10 rounded-full border-2"
                          style={{ borderColor: activeTheme === 'summit' ? '#f5b85b' : 'var(--success)' }}
                        />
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

                    <div className="flex items-start justify-between gap-1.5 relative z-10">
                      <div
                        className="depth-3d-mid w-9 h-9 rounded-2xl flex items-center justify-center shrink-0 shadow-sm border"
                        style={{
                          background: 'var(--tile-badge-bg)',
                          borderColor: `color-mix(in srgb, ${tile.inkVar} 20%, transparent)`,
                          color: tile.inkVar,
                        }}
                      >
                        <Icon className="w-4 h-4" />
                      </div>

                      <div className="flex items-center gap-1 depth-3d-mid">
                        <button
                          type="button"
                          aria-label={`Adjust ${tile.title}`}
                          aria-expanded={isOpen}
                          aria-controls={isOpen ? 'habit-inline-editor' : undefined}
                          onClick={(e) => {
                            e.stopPropagation();
                            setEditingHabit((cur) => (cur === tile.id ? null : tile.id));
                          }}
                          className="tactile-btn w-8 h-8 rounded-full flex items-center justify-center opacity-80 hover:opacity-100 border"
                          style={{
                            background: isOpen ? 'var(--accent)' : 'var(--tile-ctrl-bg)',
                            borderColor: isOpen
                              ? 'var(--accent)'
                              : `color-mix(in srgb, ${tile.inkVar} 22%, transparent)`,
                            color: isOpen ? 'var(--accent-ink)' : tile.inkVar,
                          }}
                          title={`Fine-tune ${tile.title}`}
                        >
                          <SlidersHorizontal className="w-3.5 h-3.5" />
                        </button>

                        <button
                          type="button"
                          disabled={isReadOnly}
                          onClick={(e) => {
                            e.stopPropagation();
                            triggerQuickTap(tile);
                          }}
                          aria-label={`Log ${tile.title}`}
                          className={`tactile-btn w-8 h-8 rounded-full flex items-center justify-center disabled:opacity-65 ${tile.met ? 'met-pop' : ''}`}
                          style={
                            tile.warn
                              ? { background: 'var(--danger)', color: '#ffffff' }
                              : tile.met
                                ? { background: 'var(--success)', color: '#ffffff' }
                                : {
                                    background: 'var(--tile-ctrl-bg)',
                                    border: `1.5px solid color-mix(in srgb, ${tile.inkVar} 42%, transparent)`,
                                    color: tile.inkVar,
                                  }
                          }
                        >
                          {tile.met ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    </div>

                    <div className="text-left min-h-[40px] flex flex-col justify-center space-y-0.5 relative z-10">
                      <p className="text-[13.5px] font-semibold leading-snug">{tile.title}</p>
                      <p
                        className="text-[11px] font-medium tabular-nums truncate"
                        style={{ color: tile.warn ? 'var(--danger)' : tile.inkVar }}
                      >
                        {tile.valueLabel}
                      </p>
                    </div>

                    <div className="space-y-1 relative z-10">
                      <div
                        className="w-full h-1.5 rounded-full overflow-hidden"
                        style={{ background: 'var(--tile-track-bg)' }}
                      >
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${tile.pct}%`,
                            background: tile.warn
                              ? 'var(--danger)'
                              : tile.met
                                ? 'var(--success)'
                                : tile.inkVar,
                            transition: 'width 0.45s var(--ease-spring)',
                          }}
                        />
                      </div>
                      <div className="flex items-center justify-between text-[10px]" style={{ color: 'var(--text-muted)' }}>
                        <span>{tile.rule}</span>
                        <span className="font-semibold" style={{ color: tile.inkVar }}>
                          {tile.tapHint}
                        </span>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>

            {/* SINGLE INLINE ADJUST DRAWER — ONLY 1 OPEN AT A TIME */}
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
                      <button
                        type="button"
                        disabled={isReadOnly}
                        onClick={() => updateDayLog(selectedDate, { waterL: Math.max(0, Number((log.waterL - 0.5).toFixed(1))) })}
                        className="tactile-btn px-3 py-2 rounded-xl text-xs font-semibold"
                        style={{ background: 'var(--bg-elevated)' }}
                      >
                        -0.5L
                      </button>
                      <input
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
                      <button
                        type="button"
                        disabled={isReadOnly}
                        onClick={() => updateDayLog(selectedDate, { waterL: Number((log.waterL + 0.5).toFixed(1)) })}
                        className="tactile-btn px-3 py-2 rounded-xl text-xs font-semibold"
                        style={{ background: 'var(--water-btn)', color: '#fff' }}
                      >
                        +0.5L
                      </button>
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
                      <button
                        type="button"
                        disabled={isReadOnly}
                        onClick={() => updateDayLog(selectedDate, { sleepHours: Math.max(0, log.sleepHours - 0.5) })}
                        className="tactile-btn px-3 py-2 rounded-xl text-xs font-semibold"
                        style={{ background: 'var(--bg-elevated)' }}
                      >
                        -0.5h
                      </button>
                      <input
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
                      <button
                        type="button"
                        disabled={isReadOnly}
                        onClick={() => updateDayLog(selectedDate, { sleepHours: Math.min(24, log.sleepHours + 0.5) })}
                        className="tactile-btn px-3 py-2 rounded-xl text-xs font-semibold"
                        style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
                      >
                        +0.5h
                      </button>
                    </div>
                  )}

                  {editingHabit === 'college' && (
                    <div className="space-y-2.5">
                      <div className="flex flex-wrap items-center gap-2">
                        {[-15, 15, 30, 60].map((d) => (
                          <button
                            key={d}
                            type="button"
                            disabled={isReadOnly}
                            onClick={() => updateDayLog(selectedDate, { collegeMin: Math.max(0, log.collegeMin + d) })}
                            className="tactile-btn px-3 py-1.5 rounded-xl text-xs font-semibold"
                            style={
                              d > 0
                                ? { background: 'var(--accent-soft)', color: 'var(--accent)' }
                                : { background: 'var(--bg-elevated)' }
                            }
                          >
                            {d > 0 ? `+${d}m` : `${d}m`}
                          </button>
                        ))}
                        <input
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
                        {[-15, 15, 30, 60].map((d) => (
                          <button
                            key={d}
                            type="button"
                            disabled={isReadOnly}
                            onClick={() => updateDayLog(selectedDate, { extraMin: Math.max(0, log.extraMin + d) })}
                            className="tactile-btn px-3 py-1.5 rounded-xl text-xs font-semibold"
                            style={
                              d > 0
                                ? { background: 'var(--accent-soft)', color: 'var(--accent)' }
                                : { background: 'var(--bg-elevated)' }
                            }
                          >
                            {d > 0 ? `+${d}m` : `${d}m`}
                          </button>
                        ))}
                        <input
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
                        {[-5, -1, 1, 5, 10].map((d) => (
                          <button
                            key={d}
                            type="button"
                            disabled={isReadOnly}
                            onClick={() => updateDayLog(selectedDate, { readingPages: Math.max(0, log.readingPages + d) })}
                            className="tactile-btn px-2.5 py-1.5 rounded-xl text-xs font-semibold"
                            style={
                              d > 0
                                ? { background: 'var(--accent-soft)', color: 'var(--accent)' }
                                : { background: 'var(--bg-elevated)' }
                            }
                          >
                            {d > 0 ? `+${d}` : d}
                          </button>
                        ))}
                        <input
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
                      {[-5, 5, 10, 15].map((d) => (
                        <button
                          key={d}
                          type="button"
                          disabled={isReadOnly}
                          onClick={() => updateDayLog(selectedDate, { meditationMin: Math.max(0, log.meditationMin + d) })}
                          className="tactile-btn px-3 py-1.5 rounded-xl text-xs font-semibold"
                          style={
                            d > 0
                              ? { background: 'var(--accent-soft)', color: 'var(--accent)' }
                              : { background: 'var(--bg-elevated)' }
                          }
                        >
                          {d > 0 ? `+${d}m` : `${d}m`}
                        </button>
                      ))}
                      <input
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
                        aria-label="Subtract 15m phone"
                        disabled={isReadOnly}
                        onClick={() =>
                          updateDayLog(selectedDate, { phoneLogged: true, phoneMin: Math.max(0, log.phoneMin - 15) })
                        }
                        className="tactile-btn px-3 py-1.5 rounded-xl text-xs font-semibold"
                        style={{ background: 'var(--bg-elevated)' }}
                      >
                        -15m
                      </button>
                      <button
                        type="button"
                        aria-label="Add 15m phone"
                        disabled={isReadOnly}
                        onClick={() => {
                          const next = log.phoneMin + 15;
                          updateDayLog(selectedDate, { phoneLogged: true, phoneMin: next });
                          if (next > THRESHOLDS.phoneMaxMin) playChime('warn', myProfile.soundMuted);
                        }}
                        className="tactile-btn px-3 py-1.5 rounded-xl text-xs font-semibold"
                        style={{ background: 'var(--bg-elevated)' }}
                      >
                        +15m
                      </button>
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
                        Confirm Under 1h (0m)
                      </button>
                    </div>
                  )}
                </SurfaceCard>
              </div>
            )}
          </section>

          {/* 2. TASKS CARD (Cobalt OS 00:05-00:06) */}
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

          {/* 3. SCHEDULE BLOCKS CARD (Cobalt OS 00:05-00:06 — synced to Calendar) */}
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
