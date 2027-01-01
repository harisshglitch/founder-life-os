export type ThemeId = 'meadow' | 'mocha' | 'blush' | 'summit' | 'plum-gold' | 'midnight';
export type WorldSceneId = 'fuji' | 'night_sky' | 'meadow' | 'koi' | 'aurora' | 'rain';
export type SkyMode = 'auto' | 'sunrise' | 'daytime' | 'sunset' | 'night';
export type ResolvedSkyPhase = 'sunrise' | 'daytime' | 'sunset' | 'night';

export type CoreHabitId =
  | 'water'
  | 'nutrition'
  | 'gym'
  | 'coldShower'
  | 'sleep'
  | 'reading'
  | 'college'
  | 'extra'
  | 'language'
  | 'meditation'
  | 'phone';

export type SlipReasonId =
  | ''
  | 'college_load'
  | 'low_sleep'
  | 'phone'
  | 'low_energy'
  | 'over_scoped'
  | 'external';

export type NavTab =
  | 'today'
  | 'calendar'
  | 'skills'
  | 'wellness'
  | 'goals'
  | 'progress'
  | 'reset'
  | 'review'
  | 'library'
  | 'money'
  | 'journal'
  | 'squad'
  | 'settings';

export type CalendarCategory =
  | 'college'
  | 'extra'
  | 'gym'
  | 'deep_work'
  | 'personal'
  | 'rest';

export type BookStatus = 'want' | 'reading' | 'finished';
export type GoalStatus = 'active' | 'completed' | 'paused';
export type CustomHabitType = 'check' | 'counter';
export type MoneyEntryType = 'expense' | 'income';

export interface Profile {
  userId: string;
  displayName: string;
  username: string | null;
  avatarUrl: string | null;
  theme: ThemeId;
  worldScene?: WorldSceneId;
  skyMode?: SkyMode;
  countdownTitle?: string;
  countdownDate?: string;
  currency: string;
  soundMuted: boolean;
  shareJournal: boolean;
  shareMoney: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface Squad {
  id: string;
  code: string;
  ownerId: string;
  createdAt?: string;
}

export interface SquadMember {
  squadId: string;
  userId: string;
  role: 'owner' | 'member';
  joinedAt?: string;
}

export interface TaskItem {
  id: string;
  text: string;
  done: boolean;
}

export interface DailyLog {
  id?: string;
  userId?: string;
  logDate: string;
  waterL: number;
  nutritionDone: boolean;
  nutritionNote: string;
  gymDone: boolean;
  gymSplit: string;
  gymNote: string;
  coldShowerDone?: boolean;
  sleepHours: number;
  readingPages: number;
  collegeMin: number;
  collegeNote: string;
  extraMin: number;
  extraSkillId: string | null;
  extraNote: string;
  languageMin?: number;
  languageNote?: string;
  meditationMin: number;
  phoneMin: number;
  phoneLogged: boolean;
  dayRating: number;
  energyLevel?: number;
  mood: string;
  slipReason?: SlipReasonId;
  dayNote: string;
  tasks: TaskItem[];
  customHabitValues: Record<string, number>;
  updatedAt?: string;
}

export interface CustomHabit {
  id: string;
  userId?: string;
  name: string;
  habitType: CustomHabitType;
  unit: string;
  target: number;
  sortOrder: number;
  archived: boolean;
}

export interface WeeklyTask {
  id: string;
  userId?: string;
  weekKey: string;
  text: string;
  done: boolean;
  sortOrder: number;
}

export interface Skill {
  id: string;
  userId?: string;
  name: string;
  category: string;
  targetDate: string | null;
  notes: string;
  completed: boolean;
  completedAt: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface Book {
  id: string;
  userId?: string;
  title: string;
  author: string;
  totalPages: number;
  currentPages: number;
  status: BookStatus;
  spineIdx: number;
  rating: number;
  takeaway: string;
  finishedAt: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface CalendarBlock {
  id: string;
  userId?: string;
  blockDate: string;
  startMin: number;
  endMin: number;
  title: string;
  category: CalendarCategory;
  done: boolean;
  notes: string;
}

export interface GoalStep {
  id: string;
  text: string;
  done: boolean;
}

export interface Goal {
  id: string;
  userId?: string;
  year: number;
  quarter: 1 | 2 | 3 | 4;
  title: string;
  category: string;
  status: GoalStatus;
  progressPct: number;
  nextSteps: GoalStep[];
  notes: string;
}

export interface BucketListItem {
  id: string;
  userId?: string;
  year: number;
  position: number;
  title: string;
  completed: boolean;
  completedAt: string | null;
  memoryNote: string;
}

export interface SundayReset {
  id?: string;
  userId?: string;
  weekKey: string;
  wins: string;
  slipped: string;
  adjustments: string;
  topPriorities: string[];
  completedAt: string | null;
  updatedAt?: string;
}

export interface JournalEntry {
  id?: string;
  userId?: string;
  entryDate: string;
  mood: string;
  needle: string;
  lesson: string;
  priority: string;
  threeGoodThings: string[];
  freeText: string;
  updatedAt?: string;
}

export interface MoneyEntry {
  id: string;
  userId?: string;
  entryDate: string;
  entryType: MoneyEntryType;
  amount: number;
  category: string;
  note: string;
}

export interface SavingsJar {
  id: string;
  userId?: string;
  name: string;
  targetAmount: number;
  currentAmount: number;
  color: string;
}

export interface UserDataset {
  profile: Profile;
  logsByDate: Record<string, DailyLog>;
  customHabits: CustomHabit[];
  weeklyTasks: WeeklyTask[];
  skills: Skill[];
  books: Book[];
  calendarBlocks: CalendarBlock[];
  goals: Goal[];
  bucketListItems: BucketListItem[];
  sundayResets: Record<string, SundayReset>;
  journalByDate: Record<string, JournalEntry>;
  moneyEntries: MoneyEntry[];
  savingsJars: SavingsJar[];
  noSpendDays: string[];
}

export interface BackupV4 {
  version: 4;
  exportedAt: string;
  dataset: UserDataset;
}

export interface BackupV3 {
  version: 3;
  exportedAt?: string;
  userData: {
    accountId?: string;
    displayName?: string;
    username?: string;
    squadCode?: string;
    updatedAt?: number;
    logsByDate?: Record<string, Record<string, unknown>>;
    weeklyTasks?: Record<string, Array<{ id?: string; text?: string; done?: boolean }>>;
    skills?: Array<Record<string, unknown>>;
    books?: Array<Record<string, unknown>>;
    customHabits?: Array<Record<string, unknown>>;
  };
  journalMap?: Record<string, Record<string, unknown>>;
}
