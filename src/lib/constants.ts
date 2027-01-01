import type {
  CalendarCategory,
  CoreHabitId,
  DailyLog,
  SlipReasonId,
  ThemeId,
} from '../types/domain';

export const THRESHOLDS = {
  waterL: 3.0,
  sleepHours: 6.0,
  readingPages: 10,
  collegeMin: 60,
  extraMin: 180,
  languageMin: 15,
  meditationMin: 10,
  phoneMaxMin: 60,
} as const;

/** A day counts as a "strong day" for streaks once at least 8 of 11 core habits (73%) are met. */
export const STRONG_DAY_MIN_MET = 8;

/** Minimum active logged days before showing cross-habit pattern correlations (prevents small-sample noise). */
export const CORRELATION_MIN_ACTIVE_DAYS = 14;

export const HABIT_COLORS: Record<CoreHabitId, string> = {
  water: '#3698dc',
  nutrition: '#2fb87a',
  gym: '#e86a38',
  coldShower: '#1497b8',
  sleep: '#8563e6',
  reading: '#e08b32',
  college: '#26a69a',
  extra: '#df9d2e',
  language: '#d95fa8',
  meditation: '#b05ce6',
  phone: '#df5673',
};

export interface CoreHabitMeta {
  id: CoreHabitId;
  label: string;
  short: string;
  rule: string;
  unit: string;
  color: string;
}

export const CORE_HABITS_META: readonly CoreHabitMeta[] = [
  { id: 'water', label: 'Water Intake', short: 'Water', rule: 'Min 3.0 L', unit: 'L', color: HABIT_COLORS.water },
  { id: 'nutrition', label: 'Proper Nutrition', short: 'Nutrition', rule: 'Done / Not Done', unit: '', color: HABIT_COLORS.nutrition },
  { id: 'gym', label: 'Daily Fitness', short: 'Fitness', rule: 'Done / Not Done', unit: '', color: HABIT_COLORS.gym },
  { id: 'coldShower', label: 'Cold Shower', short: 'Cold Shower', rule: 'Done / Not Done', unit: '', color: HABIT_COLORS.coldShower },
  { id: 'sleep', label: 'Sleep', short: 'Sleep', rule: 'Min 6.0 h', unit: 'h', color: HABIT_COLORS.sleep },
  { id: 'reading', label: 'Reading Books', short: 'Reading', rule: 'Min 10 pg', unit: 'pg', color: HABIT_COLORS.reading },
  { id: 'college', label: 'College Study', short: 'College', rule: 'Min 1h (60m)', unit: 'm', color: HABIT_COLORS.college },
  { id: 'extra', label: 'Extra Learning', short: 'Extra', rule: 'Min 3h (180m)', unit: 'm', color: HABIT_COLORS.extra },
  { id: 'language', label: 'New Language', short: 'Language', rule: 'Min 15m', unit: 'm', color: HABIT_COLORS.language },
  { id: 'meditation', label: 'Meditation', short: 'Meditate', rule: 'Min 10m', unit: 'm', color: HABIT_COLORS.meditation },
  { id: 'phone', label: 'Phone Usage', short: 'Phone ≤1h', rule: 'Max 1h (60m)', unit: 'm', color: HABIT_COLORS.phone },
] as const;

export const SLIP_REASONS: readonly { id: Exclude<SlipReasonId, ''>; label: string }[] = [
  { id: 'college_load', label: 'College load' },
  { id: 'low_sleep', label: 'Low sleep' },
  { id: 'phone', label: 'Phone' },
  { id: 'low_energy', label: 'Low energy' },
  { id: 'over_scoped', label: 'Over-scoped' },
  { id: 'external', label: 'Travel / Sick' },
] as const;

export const GYM_SPLITS = [
  'Push',
  'Pull',
  'Legs',
  'Upper',
  'Lower',
  'Cardio',
  'Mobility',
  'Full Body',
] as const;

export const BOOK_SPINES = [
  { name: 'Burgundy', bg: 'linear-gradient(135deg, #742843 0%, #3b1221 100%)', ink: '#fdf4e7' },
  { name: 'Espresso', bg: 'linear-gradient(135deg, #624130 0%, #2d1c14 100%)', ink: '#fdf4e7' },
  { name: 'Midnight', bg: 'linear-gradient(135deg, #2b4469 0%, #142136 100%)', ink: '#eef4ff' },
  { name: 'Emerald', bg: 'linear-gradient(135deg, #275c48 0%, #122e24 100%)', ink: '#eefbf4' },
  { name: 'Plum', bg: 'linear-gradient(135deg, #623769 0%, #2d1831 100%)', ink: '#faf0fc' },
  { name: 'Champagne', bg: 'linear-gradient(135deg, #a6875c 0%, #5c482c 100%)', ink: '#fffaf0' },
] as const;

export const CALENDAR_CATEGORIES: Record<
  CalendarCategory,
  { label: string; color: string }
> = {
  college: { label: 'College', color: HABIT_COLORS.college },
  extra: { label: 'Extra Learning', color: HABIT_COLORS.extra },
  gym: { label: 'Fitness', color: HABIT_COLORS.gym },
  deep_work: { label: 'Deep Work', color: HABIT_COLORS.water },
  personal: { label: 'Personal', color: HABIT_COLORS.meditation },
  rest: { label: 'Rest', color: HABIT_COLORS.sleep },
};

export const MONEY_CATEGORIES = [
  'Food & Dining',
  'Transport',
  'Books & Learning',
  'Tech & Tools',
  'Health & Fitness',
  'Rent & Bills',
  'Savings',
  'Other',
] as const;

export const CURRENCIES = ['₹', '$', '€', '£'] as const;

export const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

export interface ThemeMeta {
  id: ThemeId;
  name: string;
  tagline: string;
  scheme: 'light' | 'dark';
  swatches: [string, string, string];
}

export interface WorldSceneMeta {
  id: 'fuji' | 'night_sky' | 'meadow' | 'koi' | 'aurora' | 'rain';
  name: string;
  subtitle: string;
  imageFile: string;
  badgeColor: string;
  defaultNightBias?: boolean;
}

export const WORLD_SCENES_META: readonly WorldSceneMeta[] = [
  {
    id: 'fuji',
    name: 'Fuji in blossom',
    subtitle: 'Lantern lake & blooming sakura',
    imageFile: 'worlds/fuji.webp',
    badgeColor: '#f5b7c8',
  },
  {
    id: 'night_sky',
    name: 'Starry night',
    subtitle: 'Campfire ridge & constellation stars',
    imageFile: 'worlds/night_sky.webp',
    badgeColor: '#f5d98e',
    defaultNightBias: true,
  },
  {
    id: 'meadow',
    name: 'Meadow garden',
    subtitle: 'Sunlit hills, sailboat & wildflowers',
    imageFile: 'worlds/meadow.webp',
    badgeColor: '#88c99a',
  },
  {
    id: 'koi',
    name: 'Koi pond',
    subtitle: 'Swimming koi & blooming lotuses',
    imageFile: 'worlds/koi.webp',
    badgeColor: '#f2a460',
  },
  {
    id: 'aurora',
    name: 'Alpine aurora',
    subtitle: 'Northern lights over snowy fjord',
    imageFile: 'worlds/aurora.webp',
    badgeColor: '#6de3c2',
    defaultNightBias: true,
  },
  {
    id: 'rain',
    name: 'Kyoto rain',
    subtitle: 'Warm shoji lanterns & falling rain',
    imageFile: 'worlds/rain.webp',
    badgeColor: '#e8b474',
    defaultNightBias: true,
  },
] as const;

export function resolveWorldImageFile(
  world: 'fuji' | 'night_sky' | 'meadow' | 'koi' | 'aurora' | 'rain',
  sky: 'sunrise' | 'daytime' | 'sunset' | 'night'
): string {
  if (world === 'fuji') {
    if (sky === 'sunrise') return 'worlds/fuji_sunrise.webp';
    if (sky === 'daytime') return 'worlds/fuji_daytime.webp';
    if (sky === 'sunset') return 'worlds/fuji_sunset.webp';
    return 'worlds/fuji.webp';
  }
  return WORLD_SCENES_META.find((w) => w.id === world)?.imageFile ?? 'worlds/fuji.webp';
}

export const THEMES_META: readonly ThemeMeta[] = [
  {
    id: 'meadow',
    name: 'Sage Morning',
    tagline: 'Windows open — botanical sage ivory & forest ink',
    scheme: 'light',
    swatches: ['#e9eee4', '#a9c2a4', '#557d5c'],
  },
  {
    id: 'mocha',
    name: 'Mocha Cream',
    tagline: 'Sunday coffee — warm parchment cream & espresso',
    scheme: 'light',
    swatches: ['#f3ebe0', '#c9a07e', '#8b5e3c'],
  },
  {
    id: 'blush',
    name: 'Blush',
    tagline: 'Golden hour — soft rose cream & berry ink',
    scheme: 'light',
    swatches: ['#f9ebea', '#f0b8c4', '#ad4a67'],
  },
  {
    id: 'plum-gold',
    name: 'Plum Night',
    tagline: 'City lights, rain — deep plum velvet & lavender glow',
    scheme: 'dark',
    swatches: ['#150c1e', '#6b3a96', '#c99bff'],
  },
  {
    id: 'midnight',
    name: 'Midnight',
    tagline: "Everyone's asleep — matte slate obsidian & periwinkle",
    scheme: 'dark',
    swatches: ['#0a0b0e', '#1c1f27', '#8aa6ff'],
  },
  {
    id: 'summit',
    name: 'Summit',
    tagline: 'Alpine dusk — deep navy canvas & warm amber glow',
    scheme: 'dark',
    swatches: ['#101826', '#4f7ea8', '#e69d45'],
  },
] as const;

export function createBlankDayLog(logDate: string): DailyLog {
  return {
    logDate,
    waterL: 0,
    nutritionDone: false,
    nutritionNote: '',
    gymDone: false,
    gymSplit: '',
    gymNote: '',
    coldShowerDone: false,
    sleepHours: 0,
    readingPages: 0,
    collegeMin: 0,
    collegeNote: '',
    extraMin: 0,
    extraSkillId: null,
    extraNote: '',
    languageMin: 0,
    languageNote: '',
    meditationMin: 0,
    phoneMin: 0,
    phoneLogged: false,
    dayRating: 0,
    energyLevel: 0,
    mood: '',
    slipReason: '',
    dayNote: '',
    tasks: [],
    customHabitValues: {},
  };
}
