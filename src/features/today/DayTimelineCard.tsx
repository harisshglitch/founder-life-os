import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { ArrowRight, Check, Plus, Trash2, X } from 'lucide-react';
import { SurfaceCard } from '../../components/SurfaceCard';
import { CALENDAR_CATEGORIES } from '../../lib/constants';
import { resolveSkyPhase, todayDateStr } from '../../lib/dates';
import type { CalendarBlock, CalendarCategory, ResolvedSkyPhase, SkyMode } from '../../types/domain';

interface DayTimelineCardProps {
  selectedDate: string;
  blocks: CalendarBlock[];
  skyMode?: SkyMode;
  disabled: boolean;
  onAddBlock: (block: Omit<CalendarBlock, 'id'>) => void;
  onToggleBlock: (block: CalendarBlock) => void;
  onDeleteBlock: (id: string) => void;
  onOpenCalendar?: () => void;
}

const TIMELINE_START_MIN = 6 * 60; // 6:00 AM
const TIMELINE_END_MIN = 23 * 60; // 11:00 PM
const TIMELINE_SPAN = TIMELINE_END_MIN - TIMELINE_START_MIN;

const HOUR_TICKS = [
  { min: 9 * 60, label: '9 am' },
  { min: 12 * 60, label: '12 pm' },
  { min: 15 * 60, label: '3 pm' },
  { min: 18 * 60, label: '6 pm' },
  { min: 21 * 60, label: '9 pm' },
];

const SKY_STRIP_BG: Record<ResolvedSkyPhase, string> = {
  sunrise: 'linear-gradient(90deg, #5d4a6e 0%, #c87b88 34%, #f0c29e 68%, #98b2d0 100%)',
  daytime: 'linear-gradient(90deg, #7da8cf 0%, #a5cde8 42%, #cbe0f0 74%, #9bb2d4 100%)',
  sunset: 'linear-gradient(90deg, #3c3a6d 0%, #865788 36%, #d9877a 72%, #3a2d5a 100%)',
  night: 'linear-gradient(90deg, #172145 0%, #243366 44%, #2d3464 76%, #141a38 100%)',
};

function parseTimeToMin(val: string): number {
  const [h, m] = val.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

function formatClockShort(min: number): string {
  const h24 = Math.floor(min / 60);
  const m = min % 60;
  const suffix = h24 >= 12 ? 'pm' : 'am';
  const h12 = h24 % 12 || 12;
  return m === 0 ? `${h12}${suffix}` : `${h12}:${String(m).padStart(2, '0')}${suffix}`;
}

export function DayTimelineCard({
  selectedDate,
  blocks,
  skyMode = 'auto',
  disabled,
  onAddBlock,
  onToggleBlock,
  onDeleteBlock,
  onOpenCalendar,
}: DayTimelineCardProps) {
  const [showAdd, setShowAdd] = useState(false);
  const [title, setTitle] = useState('');
  const [startStr, setStartStr] = useState('09:00');
  const [endStr, setEndStr] = useState('10:30');
  const [category, setCategory] = useState<CalendarCategory>('deep_work');
  const [error, setError] = useState<string | null>(null);
  const [nowMin, setNowMin] = useState(() => {
    const d = new Date();
    return d.getHours() * 60 + d.getMinutes();
  });

  useEffect(() => {
    const id = window.setInterval(() => {
      const d = new Date();
      setNowMin(d.getHours() * 60 + d.getMinutes());
    }, 60_000);
    return () => window.clearInterval(id);
  }, []);

  const skyPhase = useMemo(() => resolveSkyPhase(skyMode), [skyMode]);
  const isToday = selectedDate === todayDateStr();
  const nowPct = Math.min(98, Math.max(2, ((nowMin - TIMELINE_START_MIN) / TIMELINE_SPAN) * 100));
  const sorted = useMemo(() => [...blocks].sort((a, b) => a.startMin - b.startMin), [blocks]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (disabled || !title.trim()) return;
    const startMin = parseTimeToMin(startStr);
    const endMin = parseTimeToMin(endStr);
    if (!(endMin > startMin) || endMin > 1440) {
      setError('End time must be after start time.');
      return;
    }
    setError(null);
    onAddBlock({
      blockDate: selectedDate,
      startMin,
      endMin,
      title: title.trim(),
      category,
      done: false,
      notes: '',
    });
    setTitle('');
    setShowAdd(false);
  };

  return (
    <SurfaceCard className="p-5 rounded-[24px] flex flex-col justify-between gap-3.5 h-full">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="font-editorial text-xl font-semibold leading-tight">Day timeline</h2>
          <p className="text-xs mt-0.5 tabular-nums" style={{ color: 'var(--text-muted)' }}>
            {sorted.length === 0 ? 'Unscheduled canvas' : `${sorted.filter((b) => b.done).length}/${sorted.length} blocks done`}
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          {!disabled && (
            <button
              type="button"
              aria-label={showAdd ? 'Close add block form' : 'Add time block'}
              onClick={() => setShowAdd((v) => !v)}
              className="tactile-btn w-7 h-7 rounded-full border flex items-center justify-center"
              style={{
                background: showAdd ? 'var(--accent)' : 'var(--bg-elevated)',
                borderColor: showAdd ? 'var(--accent)' : 'var(--border-subtle)',
                color: showAdd ? 'var(--accent-ink)' : 'var(--text-primary)',
              }}
            >
              {showAdd ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
            </button>
          )}
          {onOpenCalendar && (
            <button
              type="button"
              onClick={onOpenCalendar}
              className="tactile-btn text-[11px] font-semibold inline-flex items-center gap-0.5 hover:underline"
              style={{ color: 'var(--accent)' }}
            >
              Open day <ArrowRight className="w-3 h-3" />
            </button>
          )}
        </div>
      </div>

      {/* SoftHour Painted Horizontal Sky Strip + Glowing "Now" Needle + Floating Block Pills */}
      <div
        className="relative flex-1 rounded-2xl overflow-hidden border min-h-[126px] flex flex-col justify-between p-3.5"
        style={{
          background: SKY_STRIP_BG[skyPhase],
          borderColor: 'var(--border-subtle)',
        }}
      >
        {/* Subtle distant hillside silhouette */}
        <svg
          viewBox="0 0 400 70"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-x-0 bottom-0 w-full h-14 opacity-35"
          aria-hidden="true"
        >
          <path d="M0 70 L0 44 Q75 18 150 38 T310 30 T400 42 L400 70 Z" fill="#101830" />
          <path d="M0 70 L0 54 Q110 36 220 50 T400 46 L400 70 Z" fill="#0b1124" opacity="0.7" />
        </svg>

        {/* Vertical hour guides */}
        <div className="pointer-events-none absolute inset-0">
          {HOUR_TICKS.map((tick) => {
            const leftPct = ((tick.min - TIMELINE_START_MIN) / TIMELINE_SPAN) * 100;
            return (
              <div
                key={tick.label}
                className="absolute top-0 bottom-6 border-l border-dashed"
                style={{ left: `${leftPct}%`, borderColor: 'rgba(255,255,255,0.18)' }}
              />
            );
          })}
        </div>

        {/* Glowing vertical "Now" needle */}
        {isToday && (
          <div
            aria-label="Current time marker"
            className="pointer-events-none absolute top-2 bottom-6 w-[2px] z-10"
            style={{
              left: `${nowPct}%`,
              background: '#f9d78b',
              boxShadow: '0 0 10px rgba(249, 215, 139, 0.9)',
            }}
          >
            <span
              className="absolute -top-1 -left-[4px] w-2.5 h-2.5 rounded-full"
              style={{ background: '#fff4cf', boxShadow: '0 0 8px #f9d78b' }}
            />
          </div>
        )}

        {/* Positioned floating event pills */}
        <div className="relative z-10 flex flex-col gap-1.5 min-h-[72px] justify-center">
          {sorted.length === 0 ? (
            <div className="flex justify-center py-3">
              <p className="inline-block px-3.5 py-1.5 rounded-full text-[11px] font-medium text-white bg-slate-900/35 backdrop-blur-sm border border-white/15 shadow-sm text-center">
                Tap + to drop a deep-work, college, or workout block onto today&apos;s sky.
              </p>
            </div>
          ) : (
            sorted.slice(0, 4).map((b) => {
              const cat = CALENDAR_CATEGORIES[b.category];
              const clampedStart = Math.max(TIMELINE_START_MIN, Math.min(TIMELINE_END_MIN - 60, b.startMin));
              const clampedEnd = Math.max(clampedStart + 45, Math.min(TIMELINE_END_MIN, b.endMin));
              const leftPct = Math.min(72, Math.max(0, ((clampedStart - TIMELINE_START_MIN) / TIMELINE_SPAN) * 100));
              const widthPct = Math.max(26, Math.min(100 - leftPct, ((clampedEnd - clampedStart) / TIMELINE_SPAN) * 100));
              return (
                <div
                  key={b.id}
                  className="relative flex items-center"
                  style={{ paddingLeft: `${leftPct}%` }}
                >
                  <div
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border backdrop-blur-md text-[11px] text-white shadow-sm max-w-full"
                    style={{
                      minWidth: `${Math.min(100, widthPct)}%`,
                      background: b.done ? 'rgba(20, 32, 48, 0.56)' : 'rgba(18, 24, 46, 0.72)',
                      borderColor: b.done ? 'rgba(124, 214, 168, 0.55)' : 'rgba(255,255,255,0.22)',
                    }}
                  >
                    <button
                      type="button"
                      disabled={disabled}
                      aria-label={`Toggle block ${b.title}`}
                      onClick={() => onToggleBlock(b)}
                      className="w-3.5 h-3.5 rounded-full flex items-center justify-center shrink-0"
                      style={{ background: b.done ? '#6fd4a2' : cat.color }}
                    >
                      {b.done && <Check className="w-2.5 h-2.5 text-[#0f1826]" />}
                    </button>
                    <span className={`font-semibold truncate ${b.done ? 'line-through opacity-65' : ''}`}>
                      {b.title}
                    </span>
                    <span className="text-[9.5px] opacity-75 tabular-nums shrink-0">
                      {formatClockShort(b.startMin)}
                    </span>
                    {!disabled && (
                      <button
                        type="button"
                        aria-label={`Delete block ${b.title}`}
                        onClick={() => onDeleteBlock(b.id)}
                        className="opacity-65 hover:opacity-100 shrink-0 ml-auto"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Bottom hour ticks */}
        <div className="relative z-10 flex items-center justify-between text-[9.5px] font-semibold text-white/80 pt-2 mt-1 border-t border-white/15 tabular-nums">
          {HOUR_TICKS.map((tick) => (
            <span key={tick.label}>{tick.label}</span>
          ))}
        </div>
      </div>

      {/* Inline Quick Add Form */}
      {showAdd && !disabled && (
        <form onSubmit={handleSubmit} className="drawer-reveal space-y-2 pt-1">
          <input
            placeholder="Block title (e.g. Deep work sprint, Lectures)..."
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full px-3 py-1.5 rounded-xl border text-base sm:text-xs outline-none"
            style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
          />
          <div className="grid grid-cols-3 gap-1.5">
            <input
              type="time"
              aria-label="Block start time"
              value={startStr}
              onChange={(e) => setStartStr(e.target.value)}
              className="px-2 py-1.5 rounded-xl border text-xs outline-none"
              style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
            />
            <input
              type="time"
              aria-label="Block end time"
              value={endStr}
              onChange={(e) => setEndStr(e.target.value)}
              className="px-2 py-1.5 rounded-xl border text-xs outline-none"
              style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
            />
            <select
              aria-label="Block category"
              value={category}
              onChange={(e) => setCategory(e.target.value as CalendarCategory)}
              className="px-2 py-1.5 rounded-xl border text-xs outline-none"
              style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
            >
              {(Object.keys(CALENDAR_CATEGORIES) as CalendarCategory[]).map((k) => (
                <option key={k} value={k}>
                  {CALENDAR_CATEGORIES[k].label}
                </option>
              ))}
            </select>
          </div>
          {error && (
            <p role="alert" className="text-[11px] font-semibold" style={{ color: 'var(--danger)' }}>
              {error}
            </p>
          )}
          <button
            type="submit"
            className="tactile-btn w-full py-1.5 rounded-xl text-xs font-semibold"
            style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
          >
            Place on Timeline
          </button>
        </form>
      )}
    </SurfaceCard>
  );
}
