import type { ResolvedSkyPhase, SkyMode } from '../types/domain';

export const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
export const WEEK_KEY_RE = /^\d{4}-W\d{2}$/;

export function isValidDateStr(str: string): boolean {
  if (!str || !DATE_RE.test(str)) return false;
  const [y, m, d] = str.split('-').map(Number);
  if (y < 1970 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(y, m - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
}

export function isValidISOWeekKey(wk: string): boolean {
  if (!wk || !WEEK_KEY_RE.test(wk)) return false;
  const weekNum = Number(wk.slice(6, 8));
  return weekNum >= 1 && weekNum <= 53;
}

export function toDateStr(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function todayDateStr(): string {
  return toDateStr(new Date());
}

export function parseDateStr(str: string): Date {
  if (!isValidDateStr(str)) return new Date();
  const [y, m, d] = str.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function shiftDateStr(str: string, deltaDays: number): string {
  const d = parseDateStr(str);
  d.setDate(d.getDate() + deltaDays);
  return toDateStr(d);
}

export function formatHumanDate(str: string): string {
  return parseDateStr(str).toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatHeroDate(str: string): string {
  return parseDateStr(str).toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });
}

export function formatLiveClock(d: Date = new Date()): string {
  return d.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function formatShortDay(str: string): { weekday: string; dayNum: number; monthShort: string } {
  const d = parseDateStr(str);
  return {
    weekday: d.toLocaleDateString('en-US', { weekday: 'short' }),
    dayNum: d.getDate(),
    monthShort: d.toLocaleDateString('en-US', { month: 'short' }),
  };
}

export function getISOWeekKey(dateStr: string): string {
  const d = parseDateStr(dateStr);
  const tmp = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const dayNum = tmp.getDay() || 7;
  tmp.setDate(tmp.getDate() + 4 - dayNum);
  const yearStart = new Date(tmp.getFullYear(), 0, 1);
  const diffDays = Math.round((tmp.getTime() - yearStart.getTime()) / 86400000);
  const weekNo = Math.floor(diffDays / 7) + 1;
  return `${tmp.getFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

export function getMondayOfISOWeek(weekKey: string): string {
  const match = /^(\d{4})-W(\d{2})$/.exec(weekKey);
  if (!match) return getWeekDatesMonSun(todayDateStr())[0];
  const year = Number(match[1]);
  const week = Number(match[2]);
  const jan4 = new Date(year, 0, 4);
  const jan4Day = jan4.getDay() || 7;
  const week1Monday = new Date(year, 0, 4 - (jan4Day - 1));
  week1Monday.setDate(week1Monday.getDate() + (week - 1) * 7);
  return toDateStr(week1Monday);
}

export function getNextISOWeekKey(weekKey: string): string {
  const monday = getMondayOfISOWeek(weekKey);
  return getISOWeekKey(shiftDateStr(monday, 7));
}

export function getPrevISOWeekKey(weekKey: string): string {
  const monday = getMondayOfISOWeek(weekKey);
  return getISOWeekKey(shiftDateStr(monday, -7));
}

export function getDaysInMonth(year: number, month0: number): number {
  return new Date(year, month0 + 1, 0).getDate();
}

export function getMonthDates(year: number, month0: number): string[] {
  const count = getDaysInMonth(year, month0);
  return Array.from({ length: count }, (_, i) => toDateStr(new Date(year, month0, i + 1)));
}

export function getLastNDates(anchorStr: string, n: number, offsetDays = 0): string[] {
  return Array.from({ length: n }, (_, i) => shiftDateStr(anchorStr, -(n - 1 - i) - offsetDays));
}

export function getWeekDatesMonSun(anchorStr: string): string[] {
  const d = parseDateStr(anchorStr);
  const dayNum = d.getDay() || 7;
  const monday = shiftDateStr(anchorStr, -(dayNum - 1));
  return Array.from({ length: 7 }, (_, i) => shiftDateStr(monday, i));
}

export function resolveSkyPhase(mode: SkyMode = 'auto', d: Date = new Date()): ResolvedSkyPhase {
  if (mode !== 'auto') return mode;
  const h = d.getHours();
  if (h >= 5 && h < 9) return 'sunrise';
  if (h >= 9 && h < 17) return 'daytime';
  if (h >= 17 && h < 20) return 'sunset';
  return 'night';
}

export function getTimeOfDayBucket(d: Date = new Date()): 'morning' | 'afternoon' | 'evening' | 'night' {
  const h = d.getHours();
  if (h >= 5 && h < 12) return 'morning';
  if (h >= 12 && h < 17) return 'afternoon';
  if (h >= 17 && h < 21) return 'evening';
  return 'night';
}

export function getAutoGreeting(d: Date = new Date()): 'Good morning' | 'Good afternoon' | 'Good evening' {
  const h = d.getHours();
  if (h >= 5 && h < 12) return 'Good morning';
  if (h >= 12 && h < 17) return 'Good afternoon';
  return 'Good evening';
}

export const SKY_OVERRIDE_DAY_KEY = 'flos_sky_override_day';
export const ROOM_CUSTOM_KEY = 'flos_room_custom';

let memorySkyOverrideDay: string | null = null;
let memoryRoomCustom = false;

export function getRoomCustomMode(): boolean {
  try {
    if (typeof window !== 'undefined' && typeof window.localStorage?.getItem === 'function') {
      return window.localStorage.getItem(ROOM_CUSTOM_KEY) === '1';
    }
  } catch {
    // Fallback below
  }
  return memoryRoomCustom;
}

export function setRoomCustomMode(enabled: boolean): void {
  memoryRoomCustom = enabled;
  try {
    if (typeof window !== 'undefined' && typeof window.localStorage?.setItem === 'function') {
      if (enabled) {
        window.localStorage.setItem(ROOM_CUSTOM_KEY, '1');
      } else {
        window.localStorage.removeItem(ROOM_CUSTOM_KEY);
      }
    }
  } catch {
    // Ignore storage restrictions
  }
  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('data-room-custom', enabled ? 'true' : 'false');
  }
}

export function getSkyOverrideDay(): string | null {
  try {
    if (typeof window !== 'undefined' && typeof window.localStorage?.getItem === 'function') {
      return window.localStorage.getItem(SKY_OVERRIDE_DAY_KEY);
    }
  } catch {
    // Fallback to in-memory state when storage is restricted
  }
  return memorySkyOverrideDay;
}

export function recordSkyModeChoice(mode: SkyMode): void {
  const val = mode === 'auto' ? null : todayDateStr();
  memorySkyOverrideDay = val;
  try {
    if (typeof window !== 'undefined' && typeof window.localStorage?.setItem === 'function') {
      if (val === null) {
        window.localStorage.removeItem(SKY_OVERRIDE_DAY_KEY);
      } else {
        window.localStorage.setItem(SKY_OVERRIDE_DAY_KEY, val);
      }
    }
  } catch {
    // Ignore storage restrictions
  }
}

export function getSelectableYears(dateStrings: Iterable<string> = [], extraYears: number[] = []): number[] {
  const curYear = new Date().getFullYear();
  let minY = curYear - 2;
  let maxY = curYear + 4;
  for (const ds of dateStrings) {
    const y = Number(ds.slice(0, 4));
    if (Number.isFinite(y) && y >= 2020 && y <= 2100) {
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }
  for (const y of extraYears) {
    if (Number.isFinite(y) && y >= 2020 && y <= 2100) {
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }
  const out: number[] = [];
  for (let y = minY; y <= maxY; y++) out.push(y);
  return out;
}
