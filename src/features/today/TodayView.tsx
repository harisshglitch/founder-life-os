import { useMemo, useState, type FormEvent } from 'react';
import {
  BookMarked,
  Brain,
  Check,
  Cpu,
  Dumbbell,
  GraduationCap,
  Smartphone,
  Star,
  Trash2,
  Utensils,
} from 'lucide-react';
import { LivingHeroBanner } from '../../components/LivingHeroBanner';
import { ProgressRing } from '../../components/ProgressRing';
import { SurfaceCard } from '../../components/SurfaceCard';
import { useWorkspace } from '../../context/WorkspaceContext';
import { playChime } from '../../lib/audio';
import { makeUuid } from '../../lib/backup';
import {
  GYM_SPLITS,
  MOOD_OPTIONS,
  SKILL_CATEGORIES,
  THRESHOLDS,
} from '../../lib/constants';
import { formatHumanDate, shiftDateStr } from '../../lib/dates';
import {
  calcDeltaPct,
  computeWeeklyAnalytics,
  evaluateDay,
  formatMinsToHm,
  getDayLogSafe,
  isCoreHabitMet,
} from '../../lib/scoring';
import { BreatheWidget } from './BreatheWidget';
import { FocusTreeCard } from './FocusTreeCard';
import { SleepDial24 } from './SleepDial24';
import { WaterGlassCard } from './WaterGlassCard';

interface TodayViewProps {
  onOpenCheckIn: () => void;
  onOpenSkills: () => void;
  onOpenLibrary: () => void;
}

export function TodayView({ onOpenCheckIn, onOpenSkills, onOpenLibrary }: TodayViewProps) {
  const {
    activeData,
    activeProfile,
    myProfile,
    selectedDate,
    isReadOnly,
    updateDayLog,
    addCustomHabit,
    deleteCustomHabit,
    upsertSkill,
    toggleSkill,
    deleteSkill,
  } = useWorkspace();

  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [newTaskText, setNewTaskText] = useState('');
  const [showCustomForm, setShowCustomForm] = useState(false);
  const [customForm, setCustomForm] = useState({ name: '', habitType: 'check' as 'check' | 'counter', unit: '', target: 1 });
  const [quickSkillName, setQuickSkillName] = useState('');
  const [quickSkillCat, setQuickSkillCat] = useState<string>(SKILL_CATEGORIES[0]);

  const log = useMemo(() => getDayLogSafe(activeData.logsByDate, selectedDate), [activeData.logsByDate, selectedDate]);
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
  const weekly = useMemo(
    () => computeWeeklyAnalytics(activeData.logsByDate, selectedDate),
    [activeData.logsByDate, selectedDate]
  );

  const readingMet = isCoreHabitMet(log, 'reading');
  const collegeMet = isCoreHabitMet(log, 'college');
  const extraMet = isCoreHabitMet(log, 'extra');
  const medMet = isCoreHabitMet(log, 'meditation');
  const phoneMet = isCoreHabitMet(log, 'phone');
  const phoneExceeded = log.phoneLogged && log.phoneMin > THRESHOLDS.phoneMaxMin;

  const skills = activeData.skills;
  const masteredCount = skills.filter((s) => s.completed).length;
  const skillsPct = skills.length ? Math.round((masteredCount / skills.length) * 100) : 0;

  const handleAddTask = (e: FormEvent) => {
    e.preventDefault();
    if (isReadOnly || !newTaskText.trim()) return;
    updateDayLog(selectedDate, (cur) => ({
      ...cur,
      tasks: [...cur.tasks, { id: makeUuid(), text: newTaskText.trim(), done: false }],
    }));
    setNewTaskText('');
  };

  const handleQuickSkill = (e: FormEvent) => {
    e.preventDefault();
    if (isReadOnly || !quickSkillName.trim()) return;
    upsertSkill({
      name: quickSkillName.trim(),
      category: quickSkillCat,
      targetDate: null,
      notes: '',
      completed: false,
      completedAt: null,
    });
    setQuickSkillName('');
    playChime('tick', myProfile.soundMuted);
  };

  return (
    <div className="space-y-3.5">
      <LivingHeroBanner
        displayName={activeProfile.displayName}
        selectedDate={selectedDate}
        theme={myProfile.theme}
        todayEval={todayEval}
        dayOverDayDelta={dayDelta}
        isReadOnly={isReadOnly}
        onOpenCheckIn={onOpenCheckIn}
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-start">
        {/* LEFT 8 COLS: COMPACT 3x3 SQUARE BENTO HABIT GRID + RATING/TASKS PAIR */}
        <div className="lg:col-span-8 space-y-3.5">
          <div
            data-testid="habits-bento-grid"
            className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3"
          >
            {/* 1. WATER */}
            <WaterGlassCard
              waterL={log.waterL}
              disabled={isReadOnly}
              onChange={(nextL) => {
                updateDayLog(selectedDate, { waterL: nextL });
                if (nextL >= THRESHOLDS.waterL && log.waterL < THRESHOLDS.waterL) {
                  playChime('tick', myProfile.soundMuted);
                }
              }}
            />

            {/* 2. SLEEP 24H DIAL */}
            <SleepDial24
              hours={log.sleepHours}
              disabled={isReadOnly}
              onChange={(h) => updateDayLog(selectedDate, { sleepHours: h })}
            />

            {/* 3. GYM WORKOUT */}
            <SurfaceCard
              bento
              met={log.gymDone}
              tileIndex={2}
              className="p-3.5 flex flex-col justify-between gap-2 min-h-[192px]"
            >
              <div className="flex items-start justify-between gap-1.5">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span
                    className="w-7 h-7 rounded-xl flex items-center justify-center shrink-0"
                    style={{ background: 'rgba(201, 151, 76, 0.15)', color: '#c9974c' }}
                  >
                    <Dumbbell className="w-3.5 h-3.5" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold uppercase tracking-[0.12em] truncate" style={{ color: 'var(--accent)' }}>
                      Gym
                    </p>
                    <p className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                      Workout
                    </p>
                  </div>
                </div>
                {log.gymSplit && (
                  <span
                    className="px-2 py-0.5 rounded-full text-[9px] font-bold"
                    style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}
                  >
                    {log.gymSplit}
                  </span>
                )}
              </div>

              <button
                type="button"
                disabled={isReadOnly}
                onClick={() => {
                  const next = !log.gymDone;
                  updateDayLog(selectedDate, { gymDone: next });
                  if (next) playChime('tick', myProfile.soundMuted);
                }}
                className="tactile-btn w-full flex-1 min-h-[74px] rounded-2xl border flex flex-col items-center justify-center gap-1.5 text-xs font-bold disabled:opacity-60"
                style={
                  log.gymDone
                    ? { background: 'var(--success)', color: '#fff', borderColor: 'var(--success)' }
                    : { background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }
                }
              >
                <span
                  className={`w-7 h-7 rounded-full flex items-center justify-center ${log.gymDone ? 'met-pop' : ''}`}
                  style={{
                    background: log.gymDone ? 'rgba(255,255,255,0.22)' : 'var(--bg-surface)',
                    color: log.gymDone ? '#fff' : 'var(--text-muted)',
                  }}
                >
                  {log.gymDone ? <Check className="w-4 h-4" /> : <Dumbbell className="w-3.5 h-3.5" />}
                </span>
                <span>{log.gymDone ? 'Gym Done' : 'Mark Gym Done'}</span>
              </button>

              <div className="flex items-center justify-between text-[10px]" style={{ color: 'var(--text-muted)' }}>
                <button
                  type="button"
                  onClick={() => setExpanded((p) => ({ ...p, gymSplit: !p.gymSplit }))}
                  className="hover:underline font-medium"
                >
                  {expanded.gymSplit ? '− Split' : '+ Split'}
                </button>
                <button
                  type="button"
                  onClick={() => setExpanded((p) => ({ ...p, gymNote: !p.gymNote }))}
                  className="hover:underline font-medium"
                >
                  {expanded.gymNote ? '− Note' : '+ Note'}
                </button>
              </div>

              {expanded.gymSplit && (
                <div className="flex flex-wrap gap-1">
                  {GYM_SPLITS.map((sp) => (
                    <button
                      key={sp}
                      type="button"
                      disabled={isReadOnly}
                      onClick={() => updateDayLog(selectedDate, { gymSplit: log.gymSplit === sp ? '' : sp })}
                      className="px-2 py-0.5 rounded-full text-[9px] font-semibold border disabled:opacity-60"
                      style={
                        log.gymSplit === sp
                          ? { background: 'var(--accent)', color: 'var(--accent-ink)', borderColor: 'var(--accent)' }
                          : { borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }
                      }
                    >
                      {sp}
                    </button>
                  ))}
                </div>
              )}

              {expanded.gymNote && (
                <input
                  disabled={isReadOnly}
                  placeholder="Quick gym note..."
                  value={log.gymNote}
                  onChange={(e) => updateDayLog(selectedDate, { gymNote: e.target.value })}
                  className="w-full px-2.5 py-1 rounded-lg border text-[11px] outline-none disabled:opacity-60"
                  style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
                />
              )}
            </SurfaceCard>

            {/* 4. PROPER NUTRITION */}
            <SurfaceCard
              bento
              met={log.nutritionDone}
              tileIndex={3}
              className="p-3.5 flex flex-col justify-between gap-2 min-h-[192px]"
            >
              <div className="flex items-center gap-1.5 min-w-0">
                <span
                  className="w-7 h-7 rounded-xl flex items-center justify-center shrink-0"
                  style={{ background: 'rgba(77, 168, 122, 0.15)', color: '#4da87a' }}
                >
                  <Utensils className="w-3.5 h-3.5" />
                </span>
                <div className="min-w-0">
                  <p className="text-[11px] font-bold uppercase tracking-[0.12em] truncate" style={{ color: 'var(--accent)' }}>
                    Nutrition
                  </p>
                  <p className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                    Clean meals
                  </p>
                </div>
              </div>

              <button
                type="button"
                disabled={isReadOnly}
                onClick={() => {
                  const next = !log.nutritionDone;
                  updateDayLog(selectedDate, { nutritionDone: next });
                  if (next) playChime('tick', myProfile.soundMuted);
                }}
                className="tactile-btn w-full flex-1 min-h-[74px] rounded-2xl border flex flex-col items-center justify-center gap-1.5 text-xs font-bold disabled:opacity-60"
                style={
                  log.nutritionDone
                    ? { background: 'var(--success)', color: '#fff', borderColor: 'var(--success)' }
                    : { background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }
                }
              >
                <span
                  className={`w-7 h-7 rounded-full flex items-center justify-center ${log.nutritionDone ? 'met-pop' : ''}`}
                  style={{
                    background: log.nutritionDone ? 'rgba(255,255,255,0.22)' : 'var(--bg-surface)',
                    color: log.nutritionDone ? '#fff' : 'var(--text-muted)',
                  }}
                >
                  {log.nutritionDone ? <Check className="w-4 h-4" /> : <Utensils className="w-3.5 h-3.5" />}
                </span>
                <span>{log.nutritionDone ? 'Nutrition Done' : 'Mark Nutrition Done'}</span>
              </button>

              <button
                type="button"
                onClick={() => setExpanded((p) => ({ ...p, nutrition: !p.nutrition }))}
                className="text-left text-[10px] hover:underline font-medium"
                style={{ color: 'var(--text-muted)' }}
              >
                {expanded.nutrition ? '− Note' : '+ Note'}
              </button>

              {expanded.nutrition && (
                <input
                  disabled={isReadOnly}
                  placeholder="Meals note..."
                  value={log.nutritionNote}
                  onChange={(e) => updateDayLog(selectedDate, { nutritionNote: e.target.value })}
                  className="w-full px-2.5 py-1 rounded-lg border text-[11px] outline-none disabled:opacity-60"
                  style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
                />
              )}
            </SurfaceCard>

            {/* 5. COLLEGE STUDY */}
            <SurfaceCard
              bento
              met={collegeMet}
              tileIndex={4}
              className="p-3.5 flex flex-col justify-between gap-2 min-h-[192px]"
            >
              <div className="flex items-start justify-between gap-1">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span
                    className="w-7 h-7 rounded-xl flex items-center justify-center shrink-0"
                    style={{ background: 'rgba(68, 158, 147, 0.15)', color: '#449e93' }}
                  >
                    <GraduationCap className="w-3.5 h-3.5" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold uppercase tracking-[0.12em] truncate" style={{ color: 'var(--accent)' }}>
                      College
                    </p>
                    <p className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                      Min 1h
                    </p>
                  </div>
                </div>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${collegeMet ? 'met-pop' : ''}`}
                  style={{
                    background: collegeMet ? 'var(--success-soft)' : 'var(--bg-elevated)',
                    color: collegeMet ? 'var(--success)' : 'var(--text-muted)',
                  }}
                >
                  {log.collegeMin > THRESHOLDS.collegeMin ? 'Beyond' : collegeMet ? 'Met' : '1h goal'}
                </span>
              </div>

              <div className="text-center py-0.5">
                <p className="font-editorial text-2xl font-bold tabular-nums leading-none">
                  {formatMinsToHm(log.collegeMin)}
                </p>
                <div className="mt-1.5 flex items-center justify-center gap-1">
                  <input
                    type="number"
                    aria-label="College hours"
                    min="0"
                    disabled={isReadOnly}
                    value={Math.floor(log.collegeMin / 60)}
                    onChange={(e) => {
                      const h = Math.max(0, Number(e.target.value) || 0);
                      updateDayLog(selectedDate, { collegeMin: h * 60 + (log.collegeMin % 60) });
                    }}
                    className="w-10 text-center py-0.5 rounded-md border text-[11px] tabular-nums outline-none disabled:opacity-60"
                    style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
                  />
                  <span className="text-[10px]" style={{ color: 'var(--text-muted)' }}>h</span>
                  <input
                    type="number"
                    aria-label="College minutes"
                    min="0"
                    max="59"
                    disabled={isReadOnly}
                    value={log.collegeMin % 60}
                    onChange={(e) => {
                      const m = Math.min(59, Math.max(0, Number(e.target.value) || 0));
                      updateDayLog(selectedDate, { collegeMin: Math.floor(log.collegeMin / 60) * 60 + m });
                    }}
                    className="w-10 text-center py-0.5 rounded-md border text-[11px] tabular-nums outline-none disabled:opacity-60"
                    style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
                  />
                  <span className="text-[10px]" style={{ color: 'var(--text-muted)' }}>m</span>
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    disabled={isReadOnly}
                    onClick={() => updateDayLog(selectedDate, { collegeMin: Math.max(0, log.collegeMin - 15) })}
                    className="tactile-btn py-1.5 rounded-lg text-[11px] font-bold disabled:opacity-40"
                    style={{ background: 'var(--bg-elevated)' }}
                  >
                    -15m
                  </button>
                  <button
                    type="button"
                    disabled={isReadOnly}
                    onClick={() => {
                      const next = log.collegeMin + 15;
                      updateDayLog(selectedDate, { collegeMin: next });
                      if (next === THRESHOLDS.collegeMin) playChime('tick', myProfile.soundMuted);
                    }}
                    className="tactile-btn py-1.5 rounded-lg text-[11px] font-bold disabled:opacity-40"
                    style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
                  >
                    +15m
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setExpanded((p) => ({ ...p, college: !p.college }))}
                  className="text-[10px] hover:underline font-medium block"
                  style={{ color: 'var(--text-muted)' }}
                >
                  {expanded.college ? '− Note' : '+ Note'}
                </button>
              </div>

              {expanded.college && (
                <input
                  disabled={isReadOnly}
                  placeholder="Subjects studied..."
                  value={log.collegeNote}
                  onChange={(e) => updateDayLog(selectedDate, { collegeNote: e.target.value })}
                  className="w-full px-2.5 py-1 rounded-lg border text-[11px] outline-none disabled:opacity-60"
                  style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
                />
              )}
            </SurfaceCard>

            {/* 6. EXTRA LEARNING */}
            <SurfaceCard
              bento
              met={extraMet}
              tileIndex={5}
              className="p-3.5 flex flex-col justify-between gap-2 min-h-[192px]"
            >
              <div className="flex items-start justify-between gap-1">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span
                    className="w-7 h-7 rounded-xl flex items-center justify-center shrink-0"
                    style={{ background: 'rgba(217, 164, 61, 0.15)', color: '#d9a43d' }}
                  >
                    <Cpu className="w-3.5 h-3.5" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold uppercase tracking-[0.12em] truncate" style={{ color: 'var(--accent)' }}>
                      Extra Skill
                    </p>
                    <p className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                      Min 3h
                    </p>
                  </div>
                </div>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${extraMet ? 'met-pop' : ''}`}
                  style={{
                    background: extraMet ? 'var(--success-soft)' : 'var(--bg-elevated)',
                    color: extraMet ? 'var(--success)' : 'var(--text-muted)',
                  }}
                >
                  {log.extraMin > THRESHOLDS.extraMin ? 'Beyond' : extraMet ? 'Met' : '3h goal'}
                </span>
              </div>

              <div className="text-center py-0.5">
                <p className="font-editorial text-2xl font-bold tabular-nums leading-none">
                  {formatMinsToHm(log.extraMin)}
                </p>
                <div className="mt-1.5 flex items-center justify-center gap-1">
                  <input
                    type="number"
                    aria-label="Extra hours"
                    min="0"
                    disabled={isReadOnly}
                    value={Math.floor(log.extraMin / 60)}
                    onChange={(e) => {
                      const h = Math.max(0, Number(e.target.value) || 0);
                      updateDayLog(selectedDate, { extraMin: h * 60 + (log.extraMin % 60) });
                    }}
                    className="w-10 text-center py-0.5 rounded-md border text-[11px] tabular-nums outline-none disabled:opacity-60"
                    style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
                  />
                  <span className="text-[10px]" style={{ color: 'var(--text-muted)' }}>h</span>
                  <input
                    type="number"
                    aria-label="Extra minutes"
                    min="0"
                    max="59"
                    disabled={isReadOnly}
                    value={log.extraMin % 60}
                    onChange={(e) => {
                      const m = Math.min(59, Math.max(0, Number(e.target.value) || 0));
                      updateDayLog(selectedDate, { extraMin: Math.floor(log.extraMin / 60) * 60 + m });
                    }}
                    className="w-10 text-center py-0.5 rounded-md border text-[11px] tabular-nums outline-none disabled:opacity-60"
                    style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
                  />
                  <span className="text-[10px]" style={{ color: 'var(--text-muted)' }}>m</span>
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    disabled={isReadOnly}
                    onClick={() => updateDayLog(selectedDate, { extraMin: Math.max(0, log.extraMin - 15) })}
                    className="tactile-btn py-1.5 rounded-lg text-[11px] font-bold disabled:opacity-40"
                    style={{ background: 'var(--bg-elevated)' }}
                  >
                    -15m
                  </button>
                  <button
                    type="button"
                    disabled={isReadOnly}
                    onClick={() => {
                      const next = log.extraMin + 15;
                      updateDayLog(selectedDate, { extraMin: next });
                      if (next === THRESHOLDS.extraMin) playChime('tick', myProfile.soundMuted);
                    }}
                    className="tactile-btn py-1.5 rounded-lg text-[11px] font-bold disabled:opacity-40"
                    style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
                  >
                    +15m
                  </button>
                </div>

                {skills.length > 0 && (
                  <select
                    aria-label="Link skill to extra learning"
                    disabled={isReadOnly}
                    value={log.extraSkillId ?? ''}
                    onChange={(e) => updateDayLog(selectedDate, { extraSkillId: e.target.value || null })}
                    className="w-full px-2 py-1 rounded-lg border text-[10px] outline-none disabled:opacity-60"
                    style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
                  >
                    <option value="">Link skill...</option>
                    {skills.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                )}

                <button
                  type="button"
                  onClick={() => setExpanded((p) => ({ ...p, extra: !p.extra }))}
                  className="text-[10px] hover:underline font-medium block"
                  style={{ color: 'var(--text-muted)' }}
                >
                  {expanded.extra ? '− Note' : '+ Note'}
                </button>
              </div>

              {expanded.extra && (
                <input
                  disabled={isReadOnly}
                  placeholder="What did you build or learn?"
                  value={log.extraNote}
                  onChange={(e) => updateDayLog(selectedDate, { extraNote: e.target.value })}
                  className="w-full px-2.5 py-1 rounded-lg border text-[11px] outline-none disabled:opacity-60"
                  style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
                />
              )}
            </SurfaceCard>

            {/* 7. READING BOOKS */}
            <SurfaceCard
              bento
              met={readingMet}
              tileIndex={6}
              className="p-3.5 flex flex-col justify-between gap-2 min-h-[192px]"
            >
              <div className="flex items-start justify-between gap-1">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span
                    className="w-7 h-7 rounded-xl flex items-center justify-center shrink-0"
                    style={{ background: 'rgba(212, 141, 63, 0.15)', color: '#d48d3f' }}
                  >
                    <BookMarked className="w-3.5 h-3.5" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold uppercase tracking-[0.12em] truncate" style={{ color: 'var(--accent)' }}>
                      Reading
                    </p>
                    <p className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                      Min 10 pages
                    </p>
                  </div>
                </div>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold tabular-nums shrink-0 ${readingMet ? 'met-pop' : ''}`}
                  style={{
                    background: readingMet ? 'var(--success-soft)' : 'var(--bg-elevated)',
                    color: readingMet ? 'var(--success)' : 'var(--text-muted)',
                  }}
                >
                  {readingMet ? 'Met' : `${log.readingPages}/10`}
                </span>
              </div>

              <div className="text-center py-1">
                <p className="font-editorial text-2xl font-bold tabular-nums leading-none">
                  {log.readingPages} <span className="text-xs font-sans font-semibold" style={{ color: 'var(--text-muted)' }}>pg</span>
                </p>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={isReadOnly}
                    onClick={() => updateDayLog(selectedDate, { readingPages: Math.max(0, log.readingPages - 1) })}
                    className="tactile-btn px-2.5 py-1.5 rounded-lg text-[11px] font-bold disabled:opacity-40"
                    style={{ background: 'var(--bg-elevated)' }}
                  >
                    -1
                  </button>
                  <input
                    type="number"
                    aria-label="Reading pages"
                    min="0"
                    disabled={isReadOnly}
                    value={log.readingPages}
                    onChange={(e) =>
                      updateDayLog(selectedDate, { readingPages: Math.max(0, Math.round(Number(e.target.value) || 0)) })
                    }
                    className="flex-1 min-w-0 text-center py-1.5 rounded-lg border text-xs font-bold tabular-nums outline-none disabled:opacity-60"
                    style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
                  />
                  <button
                    type="button"
                    disabled={isReadOnly}
                    onClick={() => {
                      const next = log.readingPages + 1;
                      updateDayLog(selectedDate, { readingPages: next });
                      if (next === THRESHOLDS.readingPages) playChime('tick', myProfile.soundMuted);
                    }}
                    className="tactile-btn px-2.5 py-1.5 rounded-lg text-[11px] font-bold disabled:opacity-40"
                    style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
                  >
                    +1
                  </button>
                </div>
                <button
                  type="button"
                  onClick={onOpenLibrary}
                  className="text-[10px] font-semibold hover:underline block"
                  style={{ color: 'var(--accent)' }}
                >
                  Bookshelf ({activeData.books.length}) →
                </button>
              </div>
            </SurfaceCard>

            {/* 8. MEDITATION */}
            <SurfaceCard
              bento
              met={medMet}
              tileIndex={7}
              className="p-3.5 flex flex-col justify-between gap-2 min-h-[192px]"
            >
              <div className="flex items-start justify-between gap-1">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span
                    className="w-7 h-7 rounded-xl flex items-center justify-center shrink-0"
                    style={{ background: 'rgba(181, 107, 181, 0.15)', color: '#b56bb5' }}
                  >
                    <Brain className="w-3.5 h-3.5" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold uppercase tracking-[0.12em] truncate" style={{ color: 'var(--accent)' }}>
                      Meditate
                    </p>
                    <p className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                      Min 10m
                    </p>
                  </div>
                </div>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold tabular-nums shrink-0 ${medMet ? 'met-pop' : ''}`}
                  style={{
                    background: medMet ? 'var(--success-soft)' : 'var(--bg-elevated)',
                    color: medMet ? 'var(--success)' : 'var(--text-muted)',
                  }}
                >
                  {medMet ? 'Met' : `${log.meditationMin}m`}
                </span>
              </div>

              <div className="text-center py-1">
                <p className="font-editorial text-2xl font-bold tabular-nums leading-none">
                  {log.meditationMin}<span className="text-xs font-sans font-semibold" style={{ color: 'var(--text-muted)' }}>m</span>
                </p>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={isReadOnly}
                  onClick={() => updateDayLog(selectedDate, { meditationMin: Math.max(0, log.meditationMin - 5) })}
                  className="tactile-btn px-2 py-1.5 rounded-lg text-[11px] font-bold disabled:opacity-40"
                  style={{ background: 'var(--bg-elevated)' }}
                >
                  -5m
                </button>
                <input
                  type="number"
                  aria-label="Meditation minutes"
                  min="0"
                  disabled={isReadOnly}
                  value={log.meditationMin}
                  onChange={(e) =>
                    updateDayLog(selectedDate, { meditationMin: Math.max(0, Math.round(Number(e.target.value) || 0)) })
                  }
                  className="flex-1 min-w-0 text-center py-1.5 rounded-lg border text-xs font-bold tabular-nums outline-none disabled:opacity-60"
                  style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
                />
                <button
                  type="button"
                  disabled={isReadOnly}
                  onClick={() => {
                    const next = log.meditationMin + 5;
                    updateDayLog(selectedDate, { meditationMin: next });
                    if (next >= THRESHOLDS.meditationMin && log.meditationMin < THRESHOLDS.meditationMin) {
                      playChime('tick', myProfile.soundMuted);
                    }
                  }}
                  className="tactile-btn px-2 py-1.5 rounded-lg text-[11px] font-bold disabled:opacity-40"
                  style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
                >
                  +5m
                </button>
              </div>
            </SurfaceCard>

            {/* 9. PHONE USAGE (MAX 1H) */}
            <SurfaceCard
              bento
              met={phoneMet}
              tileIndex={8}
              className="p-3.5 flex flex-col justify-between gap-2 min-h-[192px]"
            >
              <div className="flex items-start justify-between gap-1">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span
                    className="w-7 h-7 rounded-xl flex items-center justify-center shrink-0"
                    style={{ background: 'rgba(197, 48, 48, 0.14)', color: 'var(--danger)' }}
                  >
                    <Smartphone className="w-3.5 h-3.5" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold uppercase tracking-[0.12em] truncate" style={{ color: 'var(--accent)' }}>
                      Phone
                    </p>
                    <p className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                      Max 1 hour
                    </p>
                  </div>
                </div>
                <span
                  className={`px-2 py-0.5 rounded-full text-[9px] font-bold shrink-0 ${phoneMet ? 'met-pop' : ''}`}
                  style={{
                    background: phoneExceeded
                      ? 'rgba(197, 48, 48, 0.16)'
                      : phoneMet
                        ? 'var(--success-soft)'
                        : 'var(--bg-elevated)',
                    color: phoneExceeded ? 'var(--danger)' : phoneMet ? 'var(--success)' : 'var(--text-muted)',
                  }}
                >
                  {phoneExceeded ? 'Limit Exceeded' : phoneMet ? 'Under 1h' : 'Log'}
                </span>
              </div>

              <div className="text-center py-0.5">
                <p
                  className="font-editorial text-2xl font-bold tabular-nums leading-none"
                  style={{ color: phoneExceeded ? 'var(--danger)' : 'var(--text-primary)' }}
                >
                  {formatMinsToHm(log.phoneMin)}
                </p>
              </div>

              <div className="space-y-1.5">
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    aria-label="Subtract 15m phone"
                    disabled={isReadOnly}
                    onClick={() =>
                      updateDayLog(selectedDate, { phoneLogged: true, phoneMin: Math.max(0, log.phoneMin - 15) })
                    }
                    className="tactile-btn py-1.5 rounded-lg text-[11px] font-bold disabled:opacity-40"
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
                    className="tactile-btn py-1.5 rounded-lg text-[11px] font-bold disabled:opacity-40"
                    style={{ background: 'var(--bg-elevated)' }}
                  >
                    +15m
                  </button>
                </div>

                {!isReadOnly && !log.phoneLogged && (
                  <button
                    type="button"
                    onClick={() => {
                      updateDayLog(selectedDate, { phoneLogged: true, phoneMin: 0 });
                      playChime('tick', myProfile.soundMuted);
                    }}
                    className="tactile-btn w-full py-1 rounded-lg text-[10px] font-semibold border"
                    style={{
                      background: 'var(--success-soft)',
                      borderColor: 'var(--success)',
                      color: 'var(--success)',
                    }}
                  >
                    Confirm Under 1h (0m)
                  </button>
                )}
              </div>
            </SurfaceCard>
          </div>

          {/* BOTTOM BENTO PAIR: DAY RATING + TODAY'S TASKS SIDE BY SIDE */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {/* ENTIRE DAY RATING + MOOD */}
            <SurfaceCard bento tileIndex={9} className="p-4 flex flex-col justify-between gap-3">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-[0.14em]" style={{ color: 'var(--accent)' }}>
                    Entire Day Rating
                  </p>
                  <p className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                    1–5 stars &amp; mood
                  </p>
                </div>
                <span className="text-xs font-bold tabular-nums" style={{ color: 'var(--accent)' }}>
                  {log.dayRating} / 5
                </span>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-0.5">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      disabled={isReadOnly}
                      aria-label={`Day rating ${n}`}
                      onClick={() => {
                        updateDayLog(selectedDate, { dayRating: n });
                        playChime('tick', myProfile.soundMuted);
                      }}
                      className="tactile-btn p-0.5 disabled:opacity-60"
                    >
                      <Star
                        className="w-5 h-5"
                        style={{
                          fill: n <= log.dayRating ? 'var(--accent)' : 'none',
                          color: n <= log.dayRating ? 'var(--accent)' : 'var(--border-strong)',
                        }}
                      />
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-1">
                  {MOOD_OPTIONS.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      disabled={isReadOnly}
                      title={m.label}
                      aria-label={`Mood ${m.label}`}
                      onClick={() => updateDayLog(selectedDate, { mood: log.mood === m.id ? '' : m.id })}
                      className="tactile-btn w-7 h-7 rounded-full text-sm flex items-center justify-center disabled:opacity-60"
                      style={{
                        background: log.mood === m.id ? 'var(--accent-soft)' : 'transparent',
                        outline: log.mood === m.id ? '1.5px solid var(--accent)' : 'none',
                      }}
                    >
                      {m.emoji}
                    </button>
                  ))}
                </div>
              </div>

              <input
                disabled={isReadOnly}
                placeholder="1-line summary of today..."
                value={log.dayNote}
                onChange={(e) => updateDayLog(selectedDate, { dayNote: e.target.value })}
                className="w-full px-3 py-1.5 rounded-xl border text-xs outline-none disabled:opacity-60"
                style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
              />
            </SurfaceCard>

            {/* TODAY'S TASKS & CUSTOM HABITS */}
            <SurfaceCard bento tileIndex={10} className="p-4 flex flex-col justify-between gap-2.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-bold uppercase tracking-[0.14em]" style={{ color: 'var(--accent)' }}>
                  Today&apos;s Tasks ({log.tasks.filter((t) => t.done).length}/{log.tasks.length})
                </p>
                {!isReadOnly && (
                  <button
                    type="button"
                    onClick={() => setShowCustomForm((v) => !v)}
                    className="text-[11px] font-semibold hover:underline"
                    style={{ color: 'var(--accent)' }}
                  >
                    {showCustomForm ? 'Close' : '+ Custom'}
                  </button>
                )}
              </div>

              {!isReadOnly && (
                <form onSubmit={handleAddTask} className="flex gap-1.5">
                  <input
                    placeholder="Add a concrete task for today..."
                    value={newTaskText}
                    onChange={(e) => setNewTaskText(e.target.value)}
                    className="flex-1 min-w-0 px-3 py-1.5 rounded-xl border text-xs outline-none"
                    style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
                  />
                  <button
                    type="submit"
                    className="tactile-btn px-3 py-1.5 rounded-xl text-xs font-bold"
                    style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
                  >
                    Add
                  </button>
                </form>
              )}

              {log.tasks.length === 0 ? (
                <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  No tasks logged for {formatHumanDate(selectedDate)}.
                </p>
              ) : (
                <div className="space-y-1.5 max-h-[132px] overflow-y-auto custom-scroll pr-1">
                  {log.tasks.map((t) => (
                    <div
                      key={t.id}
                      className="flex items-center justify-between px-2.5 py-1.5 rounded-xl border"
                      style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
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
                        className="flex items-center gap-2 text-left flex-1 min-w-0 disabled:opacity-75"
                      >
                        <span
                          className="w-4 h-4 rounded border flex items-center justify-center shrink-0"
                          style={
                            t.done
                              ? { background: 'var(--success)', borderColor: 'var(--success)', color: '#fff' }
                              : { borderColor: 'var(--border-strong)' }
                          }
                        >
                          {t.done && <Check className="w-3 h-3" />}
                        </span>
                        <span className={`text-xs truncate ${t.done ? 'line-through opacity-55' : ''}`}>{t.text}</span>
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
                  className="pt-2 border-t grid grid-cols-3 gap-1.5"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  <input
                    placeholder="Habit name..."
                    value={customForm.name}
                    onChange={(e) => setCustomForm({ ...customForm, name: e.target.value })}
                    className="col-span-3 px-2.5 py-1 rounded-lg border text-xs outline-none"
                    style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
                  />
                  <select
                    value={customForm.habitType}
                    onChange={(e) =>
                      setCustomForm({ ...customForm, habitType: e.target.value as 'check' | 'counter' })
                    }
                    className="col-span-2 px-2 py-1 rounded-lg border text-xs outline-none"
                    style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
                  >
                    <option value="check">Check-off</option>
                    <option value="counter">Counter</option>
                  </select>
                  <button
                    type="submit"
                    className="tactile-btn px-2 py-1 rounded-lg text-xs font-bold"
                    style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
                  >
                    Save
                  </button>
                </form>
              )}

              {activeData.customHabits.length > 0 && (
                <div className="pt-2 border-t space-y-1.5" style={{ borderColor: 'var(--border-subtle)' }}>
                  <p className="text-[9px] font-bold uppercase tracking-[0.14em]" style={{ color: 'var(--text-muted)' }}>
                    Custom Habits (Bonus)
                  </p>
                  {activeData.customHabits.map((ch) => {
                    const val = log.customHabitValues[ch.id] ?? 0;
                    const done = ch.habitType === 'check' ? val >= 1 : val >= ch.target;
                    return (
                      <div
                        key={ch.id}
                        className="flex items-center justify-between px-2.5 py-1.5 rounded-lg"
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
                              className="tactile-btn px-2.5 py-0.5 rounded-md text-[10px] font-bold disabled:opacity-60"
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
                                className="px-1.5 py-0.5 rounded text-[11px] disabled:opacity-50"
                                style={{ background: 'var(--bg-surface)' }}
                              >
                                -
                              </button>
                              <span className="text-[11px] font-bold tabular-nums">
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
                                className="px-1.5 py-0.5 rounded text-[11px] font-bold disabled:opacity-50"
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
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </SurfaceCard>
          </div>
        </div>

        {/* RIGHT 4 COLS: COMPACT SKILLS + FOCUS FOREST & BREATHE PAIR */}
        <div className="lg:col-span-4 space-y-3.5">
          <SurfaceCard bento tileIndex={9} className="p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.16em]" style={{ color: 'var(--accent)' }}>
                  Founder Skills
                </p>
                <h2 className="font-editorial text-xl font-semibold">Skills</h2>
                <p className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                  {masteredCount} / {skills.length} Mastered
                </p>
              </div>
              <ProgressRing pct={skillsPct} size={52} stroke={5} />
            </div>

            {!isReadOnly && (
              <form onSubmit={handleQuickSkill} className="space-y-1.5">
                <input
                  placeholder="Add skill (e.g., System Design, Sales...)"
                  value={quickSkillName}
                  onChange={(e) => setQuickSkillName(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-xl border text-xs outline-none"
                  style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
                />
                <div className="flex gap-1.5">
                  <select
                    value={quickSkillCat}
                    onChange={(e) => setQuickSkillCat(e.target.value)}
                    className="flex-1 min-w-0 px-2 py-1.5 rounded-xl border text-[11px] outline-none"
                    style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
                  >
                    {SKILL_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                  <button
                    type="submit"
                    className="tactile-btn px-3 py-1.5 rounded-xl text-xs font-bold"
                    style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
                  >
                    + Add
                  </button>
                </div>
              </form>
            )}

            {skills.length === 0 ? (
              <p className="text-[11px] text-center py-2.5" style={{ color: 'var(--text-muted)' }}>
                No skills added yet. Track technical, business, and founder skills here.
              </p>
            ) : (
              <div className="space-y-1.5 max-h-[210px] overflow-y-auto custom-scroll pr-1">
                {skills.map((sk) => (
                  <div
                    key={sk.id}
                    className="p-2.5 rounded-xl border flex items-start justify-between gap-2"
                    style={{
                      background: sk.completed ? 'var(--success-soft)' : 'var(--bg-elevated)',
                      borderColor: sk.completed ? 'var(--success)' : 'var(--border-subtle)',
                    }}
                  >
                    <button
                      type="button"
                      disabled={isReadOnly}
                      onClick={() => {
                        toggleSkill(sk.id);
                        playChime(sk.completed ? 'tick' : 'celebrate', myProfile.soundMuted);
                      }}
                      className="flex items-start gap-2 text-left flex-1 min-w-0"
                    >
                      <span
                        className="mt-0.5 w-4 h-4 rounded border flex items-center justify-center shrink-0"
                        style={
                          sk.completed
                            ? { background: 'var(--accent)', borderColor: 'var(--accent)', color: 'var(--accent-ink)' }
                            : { borderColor: 'var(--border-strong)' }
                        }
                      >
                        {sk.completed && <Check className="w-3 h-3" />}
                      </span>
                      <div className="min-w-0">
                        <p className={`text-xs font-semibold truncate ${sk.completed ? 'line-through opacity-75' : ''}`}>
                          {sk.name}
                        </p>
                        <p className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                          {sk.category}
                          {sk.completedAt ? ` · ${sk.completedAt}` : ''}
                        </p>
                      </div>
                    </button>
                    {!isReadOnly && (
                      <button
                        type="button"
                        aria-label={`Delete skill ${sk.name}`}
                        onClick={() => deleteSkill(sk.id)}
                        style={{ color: 'var(--danger)' }}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}

            <button
              type="button"
              onClick={onOpenSkills}
              className="tactile-btn w-full py-2 rounded-xl text-xs font-semibold"
              style={{ background: 'var(--bg-elevated)', color: 'var(--accent)' }}
            >
              Open Full Skills Roadmap →
            </button>
          </SurfaceCard>

          {/* Compact 2-Up Square Mini Bento Pair: Focus Forest + Breathe */}
          <div className="grid grid-cols-2 lg:grid-cols-1 xl:grid-cols-2 gap-3">
            <FocusTreeCard avgCorePct7d={weekly.avgCorePct} />

            <BreatheWidget
              disabled={isReadOnly}
              onLogMinutes={(mins) => {
                updateDayLog(selectedDate, (cur) => ({ ...cur, meditationMin: cur.meditationMin + mins }));
                playChime('celebrate', myProfile.soundMuted);
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
