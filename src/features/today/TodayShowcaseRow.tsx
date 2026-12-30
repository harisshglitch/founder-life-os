import { useMemo } from 'react';
import { BookMarked } from 'lucide-react';
import { SurfaceCard } from '../../components/SurfaceCard';
import { BOOK_SPINES, CORE_HABITS_META } from '../../lib/constants';
import { getLastNDates } from '../../lib/dates';
import { evaluateDay, getDayLogSafe } from '../../lib/scoring';
import type { Book, DailyLog } from '../../types/domain';
import { LifeBalanceCard } from './LifeBalanceCard';

interface TodayShowcaseRowProps {
  selectedDate: string;
  logsByDate: Record<string, DailyLog>;
  books: Book[];
  onSelectDate: (dateStr: string) => void;
  onOpenLibrary: () => void;
}

export function TodayShowcaseRow({
  selectedDate,
  logsByDate,
  books,
  onSelectDate,
  onOpenLibrary,
}: TodayShowcaseRowProps) {
  // Last 30 days consistency grid
  const last30 = useMemo(() => {
    return getLastNDates(selectedDate, 30, 0).map((d) => {
      const ev = evaluateDay(getDayLogSafe(logsByDate, d));
      return { dateStr: d, pct: ev.corePct, met: ev.metCount };
    });
  }, [logsByDate, selectedDate]);

  const activeDays30 = last30.filter((d) => d.met > 0).length;
  const shelfBooks = books.slice(0, 8);

  return (
    <div className="space-y-5">
      {/* Life Balance + 30-Day Consistency Pair */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <LifeBalanceCard selectedDate={selectedDate} logsByDate={logsByDate} />

        <SurfaceCard bento tilt3d tileIndex={7} className="p-5 rounded-[24px] flex flex-col justify-between gap-3">
          <div className="flex items-start justify-between gap-2 relative z-10">
            <div>
              <h3 className="font-editorial text-lg font-semibold leading-tight">
                Consistency, last 30 days
              </h3>
              <p className="text-xs mt-0.5 tabular-nums" style={{ color: 'var(--text-muted)' }}>
                {activeDays30} active {activeDays30 === 1 ? 'day' : 'days'} logged
              </p>
            </div>
          </div>

          <div className="grid grid-cols-10 gap-1.5 relative z-10" aria-label="Last 30 days consistency">
            {last30.map((cell) => {
              const isSel = cell.dateStr === selectedDate;
              const bg =
                cell.pct >= 80
                  ? 'var(--success)'
                  : cell.pct >= 45
                    ? 'color-mix(in srgb, var(--success) 55%, var(--bg-elevated))'
                    : cell.pct > 0
                      ? 'color-mix(in srgb, var(--accent) 34%, var(--bg-elevated))'
                      : 'var(--bg-elevated)';
              return (
                <button
                  key={cell.dateStr}
                  type="button"
                  title={`${cell.dateStr}: ${cell.met}/${CORE_HABITS_META.length} habits (${cell.pct}%)`}
                  aria-label={`Jump to ${cell.dateStr} (${cell.pct}%)`}
                  onClick={() => onSelectDate(cell.dateStr)}
                  className="tactile-btn aspect-square rounded-md"
                  style={{
                    background: bg,
                    outline: isSel ? '2px solid var(--accent)' : 'none',
                    outlineOffset: '1px',
                  }}
                />
              );
            })}
          </div>

          <div className="flex items-center justify-between text-[10px] relative z-10" style={{ color: 'var(--text-muted)' }}>
            <span>30 days ago</span>
            <span>Tap any square to inspect day</span>
            <span>Today</span>
          </div>
        </SurfaceCard>
      </div>

      {/* Warm Walnut 3D Bookshelf Preview (SoftHour 00:08-00:09) */}
      <section
        className="rounded-[24px] p-5 border space-y-3"
        style={{
          background: 'linear-gradient(180deg, #4b3123 0%, #331f15 100%)',
          borderColor: 'rgba(222, 188, 144, 0.25)',
          boxShadow: 'inset 0 8px 24px rgba(0, 0, 0, 0.35), var(--shadow-card)',
        }}
      >
        <div className="flex items-center justify-between gap-2 text-[#f4e6d0]">
          <div className="flex items-center gap-2">
            <BookMarked className="w-4 h-4 opacity-80" />
            <h3 className="font-editorial text-lg font-semibold leading-tight">Library</h3>
            <span className="text-xs opacity-70 tabular-nums">
              · {books.filter((b) => b.status === 'finished').length} finished
            </span>
          </div>
          <button
            type="button"
            onClick={onOpenLibrary}
            className="tactile-btn px-3 py-1 rounded-full text-[11px] font-semibold"
            style={{ background: 'rgba(244, 230, 208, 0.14)', color: '#f8ecda' }}
          >
            Open Shelf →
          </button>
        </div>

        {shelfBooks.length === 0 ? (
          <div className="py-5 text-center">
            <p className="text-xs text-[#e5d2b8]/75">
              Your wooden shelf is ready. Add a book in Library and every page updates Today&apos;s reading habit.
            </p>
          </div>
        ) : (
          <div className="flex items-end gap-2.5 overflow-x-auto custom-scroll pt-3 pb-1 min-h-[124px]">
            {shelfBooks.map((book) => {
              const spine = BOOK_SPINES[book.spineIdx % BOOK_SPINES.length];
              const pct = Math.round((book.currentPages / Math.max(1, book.totalPages)) * 100);
              return (
                <button
                  key={book.id}
                  type="button"
                  onClick={onOpenLibrary}
                  title={`${book.title} (${pct}%)`}
                  className="book-spine-3d relative flex flex-col justify-between items-center rounded-t-md rounded-b-sm px-2 py-2.5 shrink-0"
                  style={{
                    width: 44,
                    height: 108 + (book.title.length % 3) * 8,
                    background: spine.bg,
                    color: spine.ink,
                    boxShadow: 'inset -3px 0 6px rgba(0,0,0,0.38), 2px 6px 12px rgba(0,0,0,0.45)',
                  }}
                >
                  <span className="w-full h-[2px] rounded-full opacity-40" style={{ background: '#f5dca8' }} />
                  <span
                    className="text-[10px] font-bold tracking-wide overflow-hidden text-ellipsis whitespace-nowrap"
                    style={{ writingMode: 'vertical-rl', maxHeight: 72 }}
                  >
                    {book.title}
                  </span>
                  <span className="w-full h-[2px] rounded-full opacity-40" style={{ background: '#f5dca8' }} />
                </button>
              );
            })}
          </div>
        )}

        {/* Solid Walnut Shelf Plank */}
        <div
          className="h-3 rounded-full"
          style={{
            background: 'linear-gradient(180deg, #8e6141 0%, #5e3d27 100%)',
            boxShadow: '0 4px 10px rgba(0, 0, 0, 0.48)',
          }}
        />
      </section>
    </div>
  );
}
