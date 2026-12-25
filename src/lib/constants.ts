import type {
  CalendarCategory,
  CoreHabitId,
  DailyLog,
  ThemeId,
} from '../types/domain';

export const THRESHOLDS = {
  waterL: 3.0,
  sleepHours: 6.0,
  readingPages: 10,
  collegeMin: 60,
  extraMin: 180,
  meditationMin: 10,
  phoneMaxMin: 60,
} as const;

export interface CoreHabitMeta {
  id: CoreHabitId;
  label: string;
  short: string;
  rule: string;
  unit: string;
  color: string;
}

export const CORE_HABITS_META: readonly CoreHabitMeta[] = [
  { id: 'water', label: 'Water Intake', short: 'Water', rule: 'Min 3.0 L', unit: 'L', color: '#4c9ad4' },
  { id: 'nutrition', label: 'Proper Nutrition', short: 'Nutrition', rule: 'Done / Not Done', unit: '', color: '#4da87a' },
  { id: 'gym', label: 'Gym Workout', short: 'Gym', rule: 'Done / Not Done', unit: '', color: '#c9974c' },
  { id: 'sleep', label: 'Sleep', short: 'Sleep', rule: 'Min 6.0 h', unit: 'h', color: '#8f72d4' },
  { id: 'reading', label: 'Reading Books', short: 'Reading', rule: 'Min 10 pg', unit: 'pg', color: '#d48d3f' },
  { id: 'college', label: 'College Study', short: 'College', rule: 'Min 1h (60m)', unit: 'm', color: '#449e93' },
  { id: 'extra', label: 'Extra Learning', short: 'Extra', rule: 'Min 3h (180m)', unit: 'm', color: '#d9a43d' },
  { id: 'meditation', label: 'Meditation', short: 'Meditate', rule: 'Min 10m', unit: 'm', color: '#b56bb5' },
  { id: 'phone', label: 'Phone Usage', short: 'Phone ≤1h', rule: 'Max 1h (60m)', unit: 'm', color: '#cf5a5a' },
] as const;

export const GYM_SPLITS = [
  'Push',
  'Pull',
  'Legs',
  'Upper',
  'Lower',
  'Cardio',
  'Full Body',
] as const;

export const SKILL_CATEGORIES = [
  'Tech & Engineering',
  'Business & Sales',
  'Finance & Quant',
  'Design & Product',
  'Core',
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
  college: { label: 'College', color: '#449e93' },
  extra: { label: 'Extra Learning', color: '#d9a43d' },
  gym: { label: 'Gym', color: '#c9974c' },
  deep_work: { label: 'Deep Work', color: '#4c9ad4' },
  personal: { label: 'Personal', color: '#b56bb5' },
  rest: { label: 'Rest', color: '#8f72d4' },
};

export const MONEY_CATEGORIES = [
  'Food & Dining',
  'Transport',
  'Books & Learning',
  'Tech & Tools',
  'Health & Gym',
  'Rent & Bills',
  'Savings',
  'Other',
] as const;

export const MOOD_OPTIONS = [
  { id: 'rough', label: 'Rough', emoji: '😣' },
  { id: 'low', label: 'Low', emoji: '😕' },
  { id: 'okay', label: 'Okay', emoji: '😐' },
  { id: 'good', label: 'Good', emoji: '🙂' },
  { id: 'great', label: 'Great', emoji: '😊' },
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

export const THEMES_META: readonly ThemeMeta[] = [
  {
    id: 'meadow',
    name: 'Meadow',
    tagline: 'Daylight hills and wildflowers that bloom as habits complete',
    scheme: 'light',
    swatches: ['#f5f1e6', '#4a7c59', '#75a9d6'],
  },
  {
    id: 'blush',
    name: 'Blush',
    tagline: 'Warm rose-cream bullet notebook with editorial serif ink',
    scheme: 'light',
    swatches: ['#fbf4f2', '#8c3b54', '#d49aa8'],
  },
  {
    id: 'summit',
    name: 'Summit',
    tagline: 'Alpine night sky with glowing amber trail beacons',
    scheme: 'dark',
    swatches: ['#101826', '#e69d45', '#4f7ea8'],
  },
  {
    id: 'plum-gold',
    name: 'Plum & Gold',
    tagline: 'Deep espresso-plum glass with warm champagne gold accents',
    scheme: 'dark',
    swatches: ['#1a1118', '#e6d3b3', '#7cc49e'],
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
    sleepHours: 0,
    readingPages: 0,
    collegeMin: 0,
    collegeNote: '',
    extraMin: 0,
    extraSkillId: null,
    extraNote: '',
    meditationMin: 0,
    phoneMin: 0,
    phoneLogged: false,
    dayRating: 0,
    mood: '',
    dayNote: '',
    tasks: [],
    customHabitValues: {},
  };
}
