import { useMemo, useState, type FormEvent } from 'react';
import { Check, ChevronLeft, ChevronRight, Trash2 } from 'lucide-react';
import { SurfaceCard } from '../../components/SurfaceCard';
import { useWorkspace } from '../../context/WorkspaceContext';
import { playChime } from '../../lib/audio';
import { CALENDAR_CATEGORIES } from '../../lib/constants';
import { formatShortDay, getWeekDatesMonSun, shiftDateStr, todayDateStr } from '../../lib/dates';
import { evaluateDay, getDayLogSafe } from '../../lib/scoring';
import type { CalendarCategory } from '../../types/domain';

function timeStrToMin(t: string): number {
  const [h, m] = t.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

function minToTimeLabel(min: number): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function CalendarView() {
  const {
    activeData,
    myProfile,
    selectedDate,
    setSelectedDate,
    isReadOnly,
    upsertCalendarBlock,
    deleteCalendarBlock,
  } = useWorkspace();

  const weekDates = useMemo(() => getWeekDatesMonSun(selectedDate), [selectedDate]);
  const [blockDate, setBlockDate] = useState(selectedDate);
  const effectiveBlockDate = weekDates.includes(blockDate) ? blockDate : weekDates[0];
  const [title, setTitle] = useState('');
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('10:30');
  const [category, setCategory] = useState<CalendarCategory>('deep_work');
  const [error, setError] = useState<string | null>(null);

  const handleAdd = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (isReadOnly) return;
    if (!title.trim()) {
      setError('Enter a block title.');
      return;
    }
    const startMin = timeStrToMin(startTime);
    const endMin = timeStrToMin(endTime);
    if (endMin <= startMin) {
      setError('End time must be after start time.');
      return;
    }
    upsertCalendarBlock({
      blockDate: effectiveBlockDate,
      startMin,
      endMin,
      title: title.trim(),
      category,
      done: false,
      notes: '',
    });
    setTitle('');
    playChime('tick', myProfile.soundMuted);
  };

  const firstDay = formatShortDay(weekDates[0]);
  const lastDay = formatShortDay(weekDates[6]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.18em]" style={{ color: 'var(--accent)' }}>
            Weekly Time-Blocking
          </p>
          <h1 className="font-editorial text-3xl font-semibold">
            {firstDay.dayNum} {firstDay.monthShort} – {lastDay.dayNum} {lastDay.monthShort}
          </h1>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSelectedDate(shiftDateStr(selectedDate, -7))}
            aria-label="Previous week"
            className="p-2 rounded-xl border"
            style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setSelectedDate(todayDateStr())}
            className="px-3.5 py-2 rounded-xl text-xs font-bold border"
            style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
          >
            This Week
          </button>
          <button
            type="button"
            onClick={() => setSelectedDate(shiftDateStr(selectedDate, 7))}
            aria-label="Next week"
            className="p-2 rounded-xl border"
            style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {!isReadOnly && (
        <SurfaceCard className="p-4 space-y-2.5">
          <form onSubmit={handleAdd} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 items-end">
            <div className="lg:col-span-2">
              <label className="block text-[10px] font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>
                Title
              </label>
              <input
                placeholder="Block title (e.g., Extra Learning Sprint)"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border text-xs outline-none"
                style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
              />
            </div>
            <div>
              <label className="block text-[10px] font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>
                Day
              </label>
              <select
                aria-label="Block day"
                value={effectiveBlockDate}
                onChange={(e) => setBlockDate(e.target.value)}
                className="w-full px-2.5 py-2 rounded-xl border text-xs outline-none"
                style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
              >
                {weekDates.map((d) => {
                  const s = formatShortDay(d);
                  return (
                    <option key={d} value={d}>
                      {s.weekday} {s.dayNum}
                    </option>
                  );
                })}
              </select>
            </div>
            <div className="flex gap-1.5">
              <div className="flex-1">
                <label
                  htmlFor="cal-start"
                  className="block text-[10px] font-semibold mb-1"
                  style={{ color: 'var(--text-muted)' }}
                >
                  Start time
                </label>
                <input
                  id="cal-start"
                  type="time"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="w-full px-2 py-2 rounded-xl border text-xs outline-none"
                  style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
                />
              </div>
              <div className="flex-1">
                <label
                  htmlFor="cal-end"
                  className="block text-[10px] font-semibold mb-1"
                  style={{ color: 'var(--text-muted)' }}
                >
                  End time
                </label>
                <input
                  id="cal-end"
                  type="time"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  className="w-full px-2 py-2 rounded-xl border text-xs outline-none"
                  style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
                />
              </div>
            </div>
            <div>
              <label className="block text-[10px] font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>
                Category
              </label>
              <select
                aria-label="Block category"
                value={category}
                onChange={(e) => setCategory(e.target.value as CalendarCategory)}
                className="w-full px-2.5 py-2 rounded-xl border text-xs outline-none"
                style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
              >
                {Object.entries(CALENDAR_CATEGORIES).map(([k, meta]) => (
                  <option key={k} value={k}>
                    {meta.label}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="submit"
              className="py-2 px-4 rounded-xl text-xs font-bold"
              style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
            >
              Add Block
            </button>
          </form>
          {error && (
            <p role="alert" className="text-xs font-semibold" style={{ color: 'var(--danger)' }}>
              {error}
            </p>
          )}
        </SurfaceCard>
      )}

      {/* 7-Day Columns */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-7 gap-3">
        {weekDates.map((d) => {
          const info = formatShortDay(d);
          const isToday = d === todayDateStr();
          const dayBlocks = activeData.calendarBlocks
            .filter((b) => b.blockDate === d)
            .sort((a, b) => a.startMin - b.startMin);
          const corePct = evaluateDay(getDayLogSafe(activeData.logsByDate, d)).corePct;

          return (
            <SurfaceCard key={d} className="p-3.5 flex flex-col gap-3 min-h-[260px]">
              <div
                className="flex items-center justify-between pb-2 border-b"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                <div>
                  <p
                    className="text-[10px] font-bold uppercase tracking-wider"
                    style={{ color: isToday ? 'var(--accent)' : 'var(--text-muted)' }}
                  >
                    {info.weekday}
                  </p>
                  <p className="font-editorial text-xl font-semibold leading-tight">{info.dayNum}</p>
                </div>
                <span
                  className="px-2 py-0.5 rounded-full text-[10px] font-bold tabular-nums"
                  style={{
                    background: corePct >= 80 ? 'rgba(47, 133, 90, 0.16)' : 'var(--bg-elevated)',
                    color: corePct >= 80 ? 'var(--success)' : 'var(--text-muted)',
                  }}
                >
                  {corePct}%
                </span>
              </div>

              {dayBlocks.length === 0 ? (
                <p className="text-[11px] flex-1 flex items-center justify-center" style={{ color: 'var(--text-muted)' }}>
                  Open day
                </p>
              ) : (
                <div className="space-y-2 flex-1">
                  {dayBlocks.map((b) => {
                    const cat = CALENDAR_CATEGORIES[b.category] ?? CALENDAR_CATEGORIES.deep_work;
                    return (
                      <div
                        key={b.id}
                        className="p-2.5 rounded-xl border-l-4 space-y-1"
                        style={{
                          background: 'var(--bg-elevated)',
                          borderLeftColor: cat.color,
                          opacity: b.done ? 0.65 : 1,
                        }}
                      >
                        <div className="flex items-start justify-between gap-1.5">
                          <button
                            type="button"
                            disabled={isReadOnly}
                            onClick={() => upsertCalendarBlock({ ...b, done: !b.done })}
                            className="flex items-start gap-1.5 text-left flex-1 min-w-0"
                          >
                            <span
                              className="mt-0.5 w-3.5 h-3.5 rounded border flex items-center justify-center shrink-0"
                              style={
                                b.done
                                  ? { background: cat.color, borderColor: cat.color, color: '#fff' }
                                  : { borderColor: 'var(--border-strong)' }
                              }
                            >
                              {b.done && <Check className="w-2.5 h-2.5" />}
                            </span>
                            <span className={`text-xs font-semibold leading-snug ${b.done ? 'line-through' : ''}`}>
                              {b.title}
                            </span>
                          </button>
                          {!isReadOnly && (
                            <button
                              type="button"
                              aria-label={`Delete ${b.title}`}
                              onClick={() => deleteCalendarBlock(b.id)}
                              style={{ color: 'var(--danger)' }}
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                        <p className="text-[10px] font-mono-num" style={{ color: 'var(--text-muted)' }}>
                          {minToTimeLabel(b.startMin)} – {minToTimeLabel(b.endMin)} · {cat.label}
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}
            </SurfaceCard>
          );
        })}
      </div>
    </div>
  );
}
