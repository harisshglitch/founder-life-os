import { useMemo, useState, type FormEvent } from 'react';
import { CalendarClock, Check, Pencil, X } from 'lucide-react';
import { formatHumanDate, parseDateStr, todayDateStr } from '../../lib/dates';

interface CountdownCardProps {
  title?: string;
  targetDate?: string;
  disabled: boolean;
  onSave: (title: string, targetDate: string) => void;
}

function getDefaultNewYear(): { title: string; dateStr: string } {
  const today = parseDateStr(todayDateStr());
  const nextYear = today.getFullYear() + 1;
  return {
    title: 'New Year',
    dateStr: `${nextYear}-01-01`,
  };
}

export function CountdownCard({ title, targetDate, disabled, onSave }: CountdownCardProps) {
  const fallback = useMemo(() => getDefaultNewYear(), []);
  const effectiveTitle = title?.trim() || fallback.title;
  const effectiveDate = targetDate && /^\d{4}-\d{2}-\d{2}$/.test(targetDate) ? targetDate : fallback.dateStr;

  const [editing, setEditing] = useState(false);
  const [draftTitle, setDraftTitle] = useState(effectiveTitle);
  const [draftDate, setDraftDate] = useState(effectiveDate);

  const daysDiff = useMemo(() => {
    const today = parseDateStr(todayDateStr());
    const target = parseDateStr(effectiveDate);
    const msPerDay = 86_400_000;
    return Math.round((target.getTime() - today.getTime()) / msPerDay);
  }, [effectiveDate]);

  const handleOpenEdit = () => {
    setDraftTitle(effectiveTitle);
    setDraftDate(effectiveDate);
    setEditing(true);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (disabled) return;
    const cleanTitle = draftTitle.trim().slice(0, 80);
    const cleanDate = /^\d{4}-\d{2}-\d{2}$/.test(draftDate) ? draftDate : '';
    onSave(cleanTitle, cleanDate);
    setEditing(false);
  };

  return (
    <article
      data-testid="countdown-card"
      className="relative overflow-hidden rounded-[24px] p-5 border flex flex-col justify-between gap-3"
      style={{
        background: 'linear-gradient(135deg, #c27852 0%, #9b5539 58%, #773f2c 100%)',
        borderColor: 'rgba(255, 224, 194, 0.28)',
        color: '#fff8f0',
        boxShadow: '0 14px 32px rgba(96, 42, 22, 0.28), inset 0 1px 0 rgba(255, 240, 224, 0.32)',
      }}
    >
      {/* Subtle warm radial bloom */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-10 -right-10 w-36 h-36 rounded-full"
        style={{ background: 'radial-gradient(circle, rgba(255, 228, 178, 0.34), transparent 70%)' }}
      />

      <div className="flex items-start justify-between gap-2 relative z-10">
        <div className="min-w-0">
          <p className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-[0.16em] text-[#ffe2c4]/85">
            <CalendarClock className="w-3 h-3" /> Pinned Milestone
          </p>
          <h3 className="font-editorial text-xl font-semibold leading-tight truncate mt-0.5">
            {effectiveTitle}
          </h3>
          <p className="text-[11px] text-[#ffe6cc]/80 mt-0.5">
            {formatHumanDate(effectiveDate)}
          </p>
        </div>

        {!disabled && !editing && (
          <button
            type="button"
            aria-label="Edit countdown milestone"
            onClick={handleOpenEdit}
            className="tactile-btn w-7 h-7 rounded-full flex items-center justify-center bg-black/20 hover:bg-black/30 text-[#fff3e4] shrink-0"
          >
            <Pencil className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {editing ? (
        <form onSubmit={handleSubmit} className="space-y-2 relative z-10 pt-1">
          <input
            aria-label="Milestone title"
            maxLength={80}
            placeholder="e.g. MVP Launch, Exam Day..."
            value={draftTitle}
            onChange={(e) => setDraftTitle(e.target.value)}
            className="w-full px-3 py-1.5 rounded-xl bg-black/25 border border-white/25 text-xs text-white placeholder:text-white/60 outline-none"
          />
          <input
            type="date"
            aria-label="Milestone target date"
            value={draftDate}
            onChange={(e) => setDraftDate(e.target.value)}
            className="w-full px-3 py-1.5 rounded-xl bg-black/25 border border-white/25 text-xs text-white outline-none"
          />
          <div className="flex items-center gap-1.5">
            <button
              type="submit"
              className="tactile-btn flex-1 py-1.5 rounded-xl bg-[#fff4e4] text-[#5e2d1c] text-xs font-bold inline-flex items-center justify-center gap-1"
            >
              <Check className="w-3.5 h-3.5" /> Save
            </button>
            <button
              type="button"
              aria-label="Cancel milestone edit"
              onClick={() => setEditing(false)}
              className="tactile-btn px-2.5 py-1.5 rounded-xl bg-black/25 text-white text-xs"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </form>
      ) : (
        <div className="flex items-baseline justify-between gap-2 relative z-10 pt-1">
          <p className="font-editorial text-4xl font-semibold tabular-nums leading-none">
            {daysDiff > 0 ? daysDiff : daysDiff === 0 ? 'Today' : `${Math.abs(daysDiff)}`}
          </p>
          <span className="text-xs font-semibold text-[#ffe8ce]/90">
            {daysDiff > 1
              ? 'days left'
              : daysDiff === 1
                ? 'day left'
                : daysDiff === 0
                  ? 'milestone day'
                  : 'days since'}
          </span>
        </div>
      )}
    </article>
  );
}
