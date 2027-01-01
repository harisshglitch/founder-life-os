import { createBlankDayLog } from './constants';
import type {
  Book,
  BookStatus,
  BucketListItem,
  CalendarBlock,
  CalendarCategory,
  CustomHabit,
  CustomHabitType,
  DailyLog,
  Goal,
  GoalStatus,
  GoalStep,
  JournalEntry,
  MoneyEntry,
  MoneyEntryType,
  Profile,
  SavingsJar,
  Skill,
  SlipReasonId,
  Squad,
  SquadMember,
  SundayReset,
  TaskItem,
  ThemeId,
  WeeklyTask,
  WorldSceneId,
  SkyMode,
} from '../types/domain';

type Row = Record<string, unknown>;

const VALID_THEMES: ReadonlySet<string> = new Set([
  'meadow',
  'mocha',
  'blush',
  'summit',
  'plum-gold',
  'midnight',
]);
const VALID_WORLDS: ReadonlySet<string> = new Set([
  'fuji',
  'night_sky',
  'meadow',
  'koi',
  'aurora',
  'rain',
]);
const VALID_SKY_MODES: ReadonlySet<string> = new Set(['auto', 'sunrise', 'daytime', 'sunset', 'night']);
const VALID_SLIP_REASONS: ReadonlySet<string> = new Set([
  '',
  'college_load',
  'low_sleep',
  'phone',
  'low_energy',
  'over_scoped',
  'external',
]);

export function rowToProfile(r: Row): Profile {
  const theme = typeof r.theme === 'string' && VALID_THEMES.has(r.theme) ? (r.theme as ThemeId) : 'meadow';
  const worldScene = (
    typeof r.world_scene === 'string' && VALID_WORLDS.has(r.world_scene) ? r.world_scene : 'fuji'
  ) as WorldSceneId;
  const skyMode = (
    typeof r.sky_mode === 'string' && VALID_SKY_MODES.has(r.sky_mode) ? r.sky_mode : 'auto'
  ) as SkyMode;
  return {
    userId: String(r.user_id),
    displayName: typeof r.display_name === 'string' && r.display_name ? r.display_name : 'Founder',
    username: typeof r.username === 'string' ? r.username : null,
    avatarUrl: typeof r.avatar_url === 'string' ? r.avatar_url : null,
    theme,
    worldScene,
    skyMode,
    countdownTitle: typeof r.countdown_title === 'string' ? r.countdown_title.slice(0, 80) : '',
    countdownDate:
      typeof r.countdown_date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(r.countdown_date)
        ? r.countdown_date
        : '',
    currency: typeof r.currency === 'string' && r.currency ? r.currency : '₹',
    soundMuted: Boolean(r.sound_muted),
    shareJournal: Boolean(r.share_journal),
    shareMoney: Boolean(r.share_money),
    createdAt: typeof r.created_at === 'string' ? r.created_at : undefined,
    updatedAt: typeof r.updated_at === 'string' ? r.updated_at : undefined,
  };
}

export function profileToRow(p: Profile): Row {
  return {
    user_id: p.userId,
    display_name: p.displayName.trim() || 'Founder',
    username: p.username,
    avatar_url: p.avatarUrl,
    theme: p.theme,
    world_scene: VALID_WORLDS.has(p.worldScene || '') ? p.worldScene : 'fuji',
    sky_mode: VALID_SKY_MODES.has(p.skyMode || '') ? p.skyMode : 'auto',
    countdown_title: (p.countdownTitle || '').slice(0, 80),
    countdown_date: /^\d{4}-\d{2}-\d{2}$/.test(p.countdownDate || '') ? p.countdownDate : '',
    currency: p.currency,
    sound_muted: p.soundMuted,
    share_journal: p.shareJournal,
    share_money: p.shareMoney,
    updated_at: new Date().toISOString(),
  };
}

export function rowToSquad(r: Row): Squad {
  return {
    id: String(r.id),
    code: String(r.code),
    ownerId: String(r.owner_id),
    createdAt: typeof r.created_at === 'string' ? r.created_at : undefined,
  };
}

export function rowToSquadMember(r: Row): SquadMember {
  return {
    squadId: String(r.squad_id),
    userId: String(r.user_id),
    role: r.role === 'owner' ? 'owner' : 'member',
    joinedAt: typeof r.joined_at === 'string' ? r.joined_at : undefined,
  };
}

export function rowToDailyLog(r: Row): DailyLog {
  const logDate = String(r.log_date);
  return {
    ...createBlankDayLog(logDate),
    id: typeof r.id === 'string' ? r.id : undefined,
    userId: typeof r.user_id === 'string' ? r.user_id : undefined,
    logDate,
    waterL: Number(r.water_l) || 0,
    nutritionDone: Boolean(r.nutrition_done),
    nutritionNote: typeof r.nutrition_note === 'string' ? r.nutrition_note : '',
    gymDone: Boolean(r.gym_done),
    gymSplit: typeof r.gym_split === 'string' ? r.gym_split : '',
    gymNote: typeof r.gym_note === 'string' ? r.gym_note : '',
    coldShowerDone: Boolean(r.cold_shower_done),
    sleepHours: Number(r.sleep_hours) || 0,
    readingPages: Number(r.reading_pages) || 0,
    collegeMin: Number(r.college_min) || 0,
    collegeNote: typeof r.college_note === 'string' ? r.college_note : '',
    extraMin: Number(r.extra_min) || 0,
    extraSkillId: typeof r.extra_skill_id === 'string' ? r.extra_skill_id : null,
    extraNote: typeof r.extra_note === 'string' ? r.extra_note : '',
    languageMin: Number(r.language_min) || 0,
    languageNote: typeof r.language_note === 'string' ? r.language_note : '',
    meditationMin: Number(r.meditation_min) || 0,
    phoneMin: Number(r.phone_min) || 0,
    phoneLogged: Boolean(r.phone_logged),
    dayRating: Number(r.day_rating) || 0,
    energyLevel: Number(r.energy_level) || 0,
    mood: typeof r.mood === 'string' ? r.mood : '',
    slipReason: (typeof r.slip_reason === 'string' && VALID_SLIP_REASONS.has(r.slip_reason)
      ? r.slip_reason
      : '') as SlipReasonId,
    dayNote: typeof r.day_note === 'string' ? r.day_note : '',
    tasks: Array.isArray(r.tasks) ? (r.tasks as TaskItem[]) : [],
    customHabitValues:
      r.custom_habit_values && typeof r.custom_habit_values === 'object'
        ? (r.custom_habit_values as Record<string, number>)
        : {},
    updatedAt: typeof r.updated_at === 'string' ? r.updated_at : undefined,
  };
}

export function dailyLogToRow(userId: string, log: DailyLog): Row {
  const clampInt = (v: unknown, max = 100000) =>
    Math.min(max, Math.max(0, Math.round(Number(v) || 0)));
  return {
    user_id: userId,
    log_date: log.logDate,
    water_l: Math.min(99.9, Math.max(0, Number((Number(log.waterL) || 0).toFixed(2)))),
    nutrition_done: Boolean(log.nutritionDone),
    nutrition_note: (log.nutritionNote || '').slice(0, 500),
    gym_done: Boolean(log.gymDone),
    gym_split: (log.gymSplit || '').slice(0, 60),
    gym_note: (log.gymNote || '').slice(0, 500),
    cold_shower_done: Boolean(log.coldShowerDone),
    sleep_hours: Math.min(24, Math.max(0, Number(log.sleepHours) || 0)),
    reading_pages: clampInt(log.readingPages),
    college_min: clampInt(log.collegeMin, 1440),
    college_note: (log.collegeNote || '').slice(0, 500),
    extra_min: clampInt(log.extraMin, 1440),
    extra_skill_id: log.extraSkillId || null,
    extra_note: (log.extraNote || '').slice(0, 500),
    language_min: clampInt(log.languageMin, 1440),
    language_note: (log.languageNote || '').slice(0, 500),
    meditation_min: clampInt(log.meditationMin, 1440),
    phone_min: clampInt(log.phoneMin, 1440),
    phone_logged: Boolean(log.phoneLogged),
    day_rating: Math.min(5, Math.max(0, Math.round(Number(log.dayRating) || 0))),
    energy_level: Math.min(5, Math.max(0, Math.round(Number(log.energyLevel) || 0))),
    mood: (log.mood || '').slice(0, 40),
    slip_reason: VALID_SLIP_REASONS.has(log.slipReason || '') ? (log.slipReason || '') : '',
    day_note: (log.dayNote || '').slice(0, 1000),
    tasks: (log.tasks || []).slice(0, 100),
    custom_habit_values: log.customHabitValues || {},
    updated_at: new Date().toISOString(),
  };
}

export function rowToCustomHabit(r: Row): CustomHabit {
  return {
    id: String(r.id),
    userId: typeof r.user_id === 'string' ? r.user_id : undefined,
    name: String(r.name),
    habitType: (r.habit_type === 'counter' ? 'counter' : 'check') as CustomHabitType,
    unit: typeof r.unit === 'string' ? r.unit : '',
    target: Math.max(1, Number(r.target) || 1),
    sortOrder: Number(r.sort_order) || 0,
    archived: Boolean(r.archived),
  };
}

export function customHabitToRow(userId: string, h: CustomHabit): Row {
  return {
    id: h.id,
    user_id: userId,
    name: h.name,
    habit_type: h.habitType,
    unit: h.unit,
    target: Math.max(1, Math.round(h.target)),
    sort_order: h.sortOrder,
    archived: h.archived,
  };
}

export function rowToWeeklyTask(r: Row): WeeklyTask {
  return {
    id: String(r.id),
    userId: typeof r.user_id === 'string' ? r.user_id : undefined,
    weekKey: String(r.week_key),
    text: String(r.text),
    done: Boolean(r.done),
    sortOrder: Number(r.sort_order) || 0,
  };
}

export function weeklyTaskToRow(userId: string, t: WeeklyTask): Row {
  return {
    id: t.id,
    user_id: userId,
    week_key: t.weekKey,
    text: t.text,
    done: t.done,
    sort_order: t.sortOrder,
  };
}

export function rowToSkill(r: Row): Skill {
  return {
    id: String(r.id),
    userId: typeof r.user_id === 'string' ? r.user_id : undefined,
    name: String(r.name),
    category: typeof r.category === 'string' ? r.category : 'Core',
    targetDate: typeof r.target_date === 'string' ? r.target_date : null,
    notes: typeof r.notes === 'string' ? r.notes : '',
    completed: Boolean(r.completed),
    completedAt: typeof r.completed_at === 'string' ? r.completed_at : null,
    createdAt: typeof r.created_at === 'string' ? r.created_at : undefined,
    updatedAt: typeof r.updated_at === 'string' ? r.updated_at : undefined,
  };
}

export function skillToRow(userId: string, s: Skill): Row {
  return {
    id: s.id,
    user_id: userId,
    name: s.name,
    category: s.category,
    target_date: s.targetDate || null,
    notes: s.notes || '',
    completed: s.completed,
    completed_at: s.completedAt || null,
    updated_at: new Date().toISOString(),
  };
}

export function rowToBook(r: Row): Book {
  const status = (r.status === 'want' || r.status === 'finished' ? r.status : 'reading') as BookStatus;
  return {
    id: String(r.id),
    userId: typeof r.user_id === 'string' ? r.user_id : undefined,
    title: String(r.title),
    author: typeof r.author === 'string' ? r.author : '',
    totalPages: Math.max(1, Number(r.total_pages) || 100),
    currentPages: Math.max(0, Number(r.current_pages) || 0),
    status,
    spineIdx: Math.max(0, Math.min(5, Number(r.spine_idx) || 0)),
    rating: Math.max(0, Math.min(5, Number(r.rating) || 0)),
    takeaway: typeof r.takeaway === 'string' ? r.takeaway : '',
    finishedAt: typeof r.finished_at === 'string' ? r.finished_at : null,
  };
}

export function bookToRow(userId: string, b: Book): Row {
  const totalPages = Math.max(1, Math.round(b.totalPages));
  return {
    id: b.id,
    user_id: userId,
    title: b.title,
    author: b.author || '',
    total_pages: totalPages,
    current_pages: Math.min(totalPages, Math.max(0, Math.round(b.currentPages))),
    status: b.status,
    spine_idx: Math.max(0, Math.min(5, Math.round(b.spineIdx))),
    rating: Math.max(0, Math.min(5, Math.round(b.rating))),
    takeaway: b.takeaway || '',
    finished_at: b.finishedAt || null,
    updated_at: new Date().toISOString(),
  };
}

export function rowToCalendarBlock(r: Row): CalendarBlock {
  return {
    id: String(r.id),
    userId: typeof r.user_id === 'string' ? r.user_id : undefined,
    blockDate: String(r.block_date),
    startMin: Number(r.start_min) || 0,
    endMin: Number(r.end_min) || 60,
    title: String(r.title),
    category: (typeof r.category === 'string' ? r.category : 'deep_work') as CalendarCategory,
    done: Boolean(r.done),
    notes: typeof r.notes === 'string' ? r.notes : '',
  };
}

export function calendarBlockToRow(userId: string, b: CalendarBlock): Row {
  return {
    id: b.id,
    user_id: userId,
    block_date: b.blockDate,
    start_min: Math.round(b.startMin),
    end_min: Math.round(b.endMin),
    title: b.title,
    category: b.category,
    done: b.done,
    notes: b.notes || '',
  };
}

export function rowToGoal(r: Row): Goal {
  return {
    id: String(r.id),
    userId: typeof r.user_id === 'string' ? r.user_id : undefined,
    year: Number(r.year) || new Date().getFullYear(),
    quarter: (Math.min(4, Math.max(1, Number(r.quarter) || 1)) as 1 | 2 | 3 | 4),
    title: String(r.title),
    category: typeof r.category === 'string' ? r.category : 'Personal',
    status: (r.status === 'completed' || r.status === 'paused' ? r.status : 'active') as GoalStatus,
    progressPct: Math.min(100, Math.max(0, Number(r.progress_pct) || 0)),
    nextSteps: Array.isArray(r.next_steps) ? (r.next_steps as GoalStep[]) : [],
    notes: typeof r.notes === 'string' ? r.notes : '',
  };
}

export function goalToRow(userId: string, g: Goal): Row {
  return {
    id: g.id,
    user_id: userId,
    year: g.year,
    quarter: g.quarter,
    title: g.title,
    category: g.category,
    status: g.status,
    progress_pct: Math.min(100, Math.max(0, Math.round(g.progressPct))),
    next_steps: g.nextSteps || [],
    notes: g.notes || '',
    updated_at: new Date().toISOString(),
  };
}

export function rowToBucketItem(r: Row): BucketListItem {
  return {
    id: String(r.id),
    userId: typeof r.user_id === 'string' ? r.user_id : undefined,
    year: Number(r.year) || new Date().getFullYear(),
    position: Math.max(1, Number(r.position) || 1),
    title: String(r.title),
    completed: Boolean(r.completed),
    completedAt: typeof r.completed_at === 'string' ? r.completed_at : null,
    memoryNote: typeof r.memory_note === 'string' ? r.memory_note : '',
  };
}

export function bucketItemToRow(userId: string, item: BucketListItem): Row {
  return {
    id: item.id,
    user_id: userId,
    year: item.year,
    position: item.position,
    title: item.title,
    completed: item.completed,
    completed_at: item.completedAt || null,
    memory_note: item.memoryNote || '',
  };
}

export function rowToSundayReset(r: Row): SundayReset {
  return {
    id: typeof r.id === 'string' ? r.id : undefined,
    userId: typeof r.user_id === 'string' ? r.user_id : undefined,
    weekKey: String(r.week_key),
    wins: typeof r.wins === 'string' ? r.wins : '',
    slipped: typeof r.slipped === 'string' ? r.slipped : '',
    adjustments: typeof r.adjustments === 'string' ? r.adjustments : '',
    topPriorities: Array.isArray(r.top_priorities) ? (r.top_priorities as string[]) : [],
    completedAt: typeof r.completed_at === 'string' ? r.completed_at : null,
    updatedAt: typeof r.updated_at === 'string' ? r.updated_at : undefined,
  };
}

export function sundayResetToRow(userId: string, sr: SundayReset): Row {
  return {
    user_id: userId,
    week_key: sr.weekKey,
    wins: sr.wins || '',
    slipped: sr.slipped || '',
    adjustments: sr.adjustments || '',
    top_priorities: sr.topPriorities || [],
    completed_at: sr.completedAt,
    updated_at: new Date().toISOString(),
  };
}

export function rowToJournal(r: Row): JournalEntry {
  return {
    id: typeof r.id === 'string' ? r.id : undefined,
    userId: typeof r.user_id === 'string' ? r.user_id : undefined,
    entryDate: String(r.entry_date),
    mood: typeof r.mood === 'string' ? r.mood : '',
    needle: typeof r.needle === 'string' ? r.needle : '',
    lesson: typeof r.lesson === 'string' ? r.lesson : '',
    priority: typeof r.priority === 'string' ? r.priority : '',
    threeGoodThings: Array.isArray(r.three_good_things) ? (r.three_good_things as string[]) : [],
    freeText: typeof r.free_text === 'string' ? r.free_text : '',
    updatedAt: typeof r.updated_at === 'string' ? r.updated_at : undefined,
  };
}

export function journalToRow(userId: string, j: JournalEntry): Row {
  return {
    user_id: userId,
    entry_date: j.entryDate,
    mood: j.mood || '',
    needle: j.needle || '',
    lesson: j.lesson || '',
    priority: j.priority || '',
    three_good_things: j.threeGoodThings || [],
    free_text: j.freeText || '',
    updated_at: new Date().toISOString(),
  };
}

export function rowToMoneyEntry(r: Row): MoneyEntry {
  return {
    id: String(r.id),
    userId: typeof r.user_id === 'string' ? r.user_id : undefined,
    entryDate: String(r.entry_date),
    entryType: (r.entry_type === 'income' ? 'income' : 'expense') as MoneyEntryType,
    amount: Number(r.amount) || 0,
    category: typeof r.category === 'string' ? r.category : 'Other',
    note: typeof r.note === 'string' ? r.note : '',
  };
}

export function moneyEntryToRow(userId: string, m: MoneyEntry): Row {
  const safeAmt = Number.isFinite(Number(m.amount)) ? Math.min(9999999999.99, Math.max(0, Number(m.amount))) : 0;
  return {
    id: m.id,
    user_id: userId,
    entry_date: m.entryDate,
    entry_type: m.entryType,
    amount: Number(safeAmt.toFixed(2)),
    category: m.category || 'Other',
    note: (m.note || '').slice(0, 500),
  };
}

export function rowToSavingsJar(r: Row): SavingsJar {
  return {
    id: String(r.id),
    userId: typeof r.user_id === 'string' ? r.user_id : undefined,
    name: String(r.name),
    targetAmount: Math.max(1, Number(r.target_amount) || 100),
    currentAmount: Math.max(0, Number(r.current_amount) || 0),
    color: typeof r.color === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(r.color) ? r.color : '#4da87a',
  };
}

export function savingsJarToRow(userId: string, j: SavingsJar): Row {
  const safeTarget = Number.isFinite(Number(j.targetAmount))
    ? Math.min(9999999999.99, Math.max(1, Number(j.targetAmount)))
    : 100;
  const safeCur = Number.isFinite(Number(j.currentAmount))
    ? Math.min(9999999999.99, Math.max(0, Number(j.currentAmount)))
    : 0;
  return {
    id: j.id,
    user_id: userId,
    name: j.name.slice(0, 120),
    target_amount: Number(safeTarget.toFixed(2)),
    current_amount: Number(safeCur.toFixed(2)),
    color: /^#[0-9a-fA-F]{3,8}$/.test(j.color || '') ? j.color : '#4da87a',
    updated_at: new Date().toISOString(),
  };
}
