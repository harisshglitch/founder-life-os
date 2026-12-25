export const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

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
  if (!str || !DATE_RE.test(str)) return new Date();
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
  // Jan 4 is always in ISO Week 1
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
  const dayNum = d.getDay() || 7; // Mon=1 .. Sun=7
  const monday = shiftDateStr(anchorStr, -(dayNum - 1));
  return Array.from({ length: 7 }, (_, i) => shiftDateStr(monday, i));
}

export function getTimeOfDayBucket(d: Date = new Date()): 'morning' | 'afternoon' | 'evening' | 'night' {
  const h = d.getHours();
  if (h >= 5 && h < 12) return 'morning';
  if (h >= 12 && h < 17) return 'afternoon';
  if (h >= 17 && h < 21) return 'evening';
  return 'night';
}
