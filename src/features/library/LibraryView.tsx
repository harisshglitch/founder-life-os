import { useEffect, useState, type FormEvent } from 'react';
import { Check, ChevronDown, ChevronUp, Plus, Star, Trash2 } from 'lucide-react';
import { SurfaceCard } from '../../components/SurfaceCard';
import { useWorkspace } from '../../context/WorkspaceContext';
import { playChime } from '../../lib/audio';
import { BOOK_SPINES } from '../../lib/constants';
import type { Book, BookStatus } from '../../types/domain';
import { Bookshelf3DCard } from '../today/Bookshelf3DCard';

interface LibraryViewProps {
  embedded?: boolean;
}

/**
 * Tactile Wooden Bookshelf + 1-Line Quick Add + 1-Tap Finished Tick-Off:
 * - Type any book title (e.g. Atomic Habits, Deep Work, Deep Learning) to add right onto the shelf
 * - Tick books finished/reading in 1 tap and see total finished books live
 * - Optional page tracking syncs automatically to Today's Reading habit
 */
export function LibraryView({ embedded = false }: LibraryViewProps) {
  const {
    activeData,
    myProfile,
    selectedDate,
    isReadOnly,
    upsertBook,
    adjustBookPages,
    deleteBook,
  } = useWorkspace();

  const [selectedBookId, setSelectedBookId] = useState<string | null>(null);
  const [filter, setFilter] = useState<'all' | 'reading' | 'finished'>('all');
  const [showDetails, setShowDetails] = useState(false);
  const [jumpInput, setJumpInput] = useState('');
  const [form, setForm] = useState({
    title: '',
    author: '',
    totalPages: '250',
    status: 'reading' as BookStatus,
    spineIdx: 0,
  });

  const books = activeData.books;
  const finishedCount = books.filter((b) => b.status === 'finished').length;
  const readingCount = books.filter((b) => b.status !== 'finished').length;
  const visibleBooks = books.filter((b) =>
    filter === 'finished' ? b.status === 'finished' : filter === 'reading' ? b.status !== 'finished' : true
  );
  const selectedBook: Book | null =
    books.find((b) => b.id === selectedBookId) ?? visibleBooks[0] ?? books[0] ?? null;

  // Keep the "Set page" box in sync with the selected book so an untouched submit never wipes progress
  useEffect(() => {
    setJumpInput(selectedBook ? String(selectedBook.currentPages) : '');
  }, [selectedBook?.id, selectedBook?.currentPages]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleAddBook = (e: FormEvent) => {
    e.preventDefault();
    if (isReadOnly || !form.title.trim()) return;
    const total = Math.max(1, Math.round(Number(form.totalPages) || 250));
    upsertBook({
      title: form.title.trim(),
      author: form.author.trim(),
      totalPages: total,
      currentPages: form.status === 'finished' ? total : 0,
      status: form.status,
      spineIdx: form.spineIdx,
      rating: 0,
      takeaway: '',
      finishedAt: form.status === 'finished' ? selectedDate : null,
    });
    setForm({
      title: '',
      author: '',
      totalPages: '250',
      status: 'reading',
      spineIdx: (form.spineIdx + 1) % BOOK_SPINES.length,
    });
    setShowDetails(false);
    playChime('tick', myProfile.soundMuted);
  };

  const toggleBookFinished = (book: Book) => {
    if (isReadOnly) return;
    const markingFinished = book.status !== 'finished';
    const remaining = book.totalPages - book.currentPages;
    // If the founder was tracking pages, finishing logs the remaining pages to today's Reading habit.
    // Books never page-tracked (page 0) are just ticked off, so today's Reading is not inflated.
    if (markingFinished && book.currentPages > 0 && remaining > 0) {
      adjustBookPages(book.id, remaining, selectedDate);
      playChime('celebrate', myProfile.soundMuted);
      return;
    }
    upsertBook({
      ...book,
      status: markingFinished ? 'finished' : 'reading',
      currentPages: markingFinished ? book.totalPages : Math.min(book.currentPages, Math.max(0, book.totalPages - 1)),
      finishedAt: markingFinished ? selectedDate : null,
    });
    playChime(markingFinished ? 'celebrate' : 'tick', myProfile.soundMuted);
  };

  const applyDelta = (book: Book, delta: number) => {
    if (isReadOnly || delta === 0) return;
    const res = adjustBookPages(book.id, delta, selectedDate);
    if (res.actualDelta !== 0) {
      playChime(res.newlyFinished ? 'celebrate' : 'tick', myProfile.soundMuted);
    }
  };

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          {!embedded && (
            <p className="text-[10px] font-bold uppercase tracking-[0.18em]" style={{ color: 'var(--accent)' }}>
              Personal Bookshelf · Synced with Today&apos;s Reading
            </p>
          )}
          <h2 className={`font-editorial font-semibold leading-tight ${embedded ? 'text-2xl' : 'text-3xl'}`}>
            Bookshelf
          </h2>
          <p className="text-xs mt-0.5 tabular-nums" style={{ color: 'var(--text-muted)' }}>
            {finishedCount} finished · {books.length} {books.length === 1 ? 'book' : 'books'} on shelf
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: 'all', label: `All (${books.length})` },
              { id: 'reading', label: `Reading (${readingCount})` },
              { id: 'finished', label: `Finished (${finishedCount})` },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              className="tactile-btn px-3 py-1 rounded-full text-xs font-semibold"
              style={
                filter === f.id
                  ? { background: 'var(--accent)', color: 'var(--accent-ink)' }
                  : { background: 'var(--bg-surface)', color: 'var(--text-muted)' }
              }
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* 1-Line Quick Add Book Bar (e.g. Atomic Habits, Deep Work, Deep Learning) */}
      {!isReadOnly && (
        <SurfaceCard className="p-4 rounded-[22px] space-y-3">
          <form onSubmit={handleAddBook} className="space-y-3">
            <div className="flex flex-wrap sm:flex-nowrap gap-2">
              <input
                placeholder="Add a book (e.g. Atomic Habits, Deep Work, Deep Learning)..."
                aria-label="New book title"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                className="flex-1 min-w-0 px-4 py-2.5 rounded-xl border text-base sm:text-sm outline-none"
                style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
              />
              <button
                type="button"
                onClick={() => setShowDetails((v) => !v)}
                className="tactile-btn px-3 py-2.5 rounded-xl border text-xs font-medium inline-flex items-center gap-1 shrink-0"
                style={{
                  background: 'var(--bg-elevated)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-muted)',
                }}
              >
                Details
                {showDetails ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </button>
              <button
                type="submit"
                className="tactile-btn px-4 py-2.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 shrink-0"
                style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
              >
                <Plus className="w-4 h-4" />
                Add Book
              </button>
            </div>

            {showDetails && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
                <input
                  placeholder="Author (optional)"
                  value={form.author}
                  onChange={(e) => setForm({ ...form, author: e.target.value })}
                  className="px-3 py-2 rounded-xl border text-base sm:text-xs outline-none"
                  style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
                />
                <input
                  type="number"
                  min="1"
                  placeholder="Total pages"
                  value={form.totalPages}
                  onChange={(e) => setForm({ ...form, totalPages: e.target.value })}
                  className="px-3 py-2 rounded-xl border text-base sm:text-xs outline-none"
                  style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
                />
                <select
                  aria-label="Book shelf status"
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value as BookStatus })}
                  className="px-3 py-2 rounded-xl border text-xs outline-none"
                  style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
                >
                  <option value="reading">Reading now</option>
                  <option value="finished">Already finished</option>
                  <option value="want">Want to read</option>
                </select>
                <div className="sm:col-span-3 flex items-center gap-2">
                  <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                    Spine color:
                  </span>
                  {BOOK_SPINES.map((sp, i) => (
                    <button
                      key={sp.name}
                      type="button"
                      aria-label={sp.name}
                      onClick={() => setForm({ ...form, spineIdx: i })}
                      className="w-6 h-6 rounded-md border-2"
                      style={{
                        background: sp.bg,
                        borderColor: form.spineIdx === i ? 'var(--accent)' : 'transparent',
                      }}
                    />
                  ))}
                </div>
              </div>
            )}
          </form>
        </SurfaceCard>
      )}

      {/* SoftHour Warm Walnut 2-Tier Bookcase + 3D Hinged Book-Opening Modal */}
      <Bookshelf3DCard
        embedded
        books={visibleBooks}
        selectedDate={selectedDate}
        disabled={isReadOnly}
        onAdjustPages={(bookId, delta, dateStr) => {
          const res = adjustBookPages(bookId, delta, dateStr);
          if (res.actualDelta !== 0) {
            playChime(res.newlyFinished ? 'celebrate' : 'tick', myProfile.soundMuted);
          }
        }}
        onOpenLibrary={() => {}}
      />

      {/* Tick-Off Book List + Selected Book Page Controls */}
      {books.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Direct 1-Tap Tick-Off Checklist */}
          <SurfaceCard className="lg:col-span-7 rounded-[24px] p-3.5 sm:p-4 space-y-2">
            {visibleBooks.map((book) => {
              const isFinished = book.status === 'finished';
              const isSel = selectedBook?.id === book.id;
              return (
                <div
                  key={`row-${book.id}`}
                  className="flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-2xl border transition-colors"
                  style={{
                    background: isFinished
                      ? 'color-mix(in srgb, var(--success) 7%, var(--bg-elevated))'
                      : isSel
                        ? 'var(--accent-soft)'
                        : 'var(--bg-elevated)',
                    borderColor: isFinished
                      ? 'color-mix(in srgb, var(--success) 35%, transparent)'
                      : isSel
                        ? 'var(--accent)'
                        : 'var(--border-subtle)',
                  }}
                >
                  <button
                    type="button"
                    disabled={isReadOnly}
                    aria-label={isFinished ? `Unmark ${book.title} finished` : `Mark ${book.title} finished`}
                    onClick={() => toggleBookFinished(book)}
                    className="tactile-btn w-6 h-6 rounded-full border flex items-center justify-center shrink-0 disabled:opacity-60"
                    style={
                      isFinished
                        ? { background: 'var(--success)', borderColor: 'var(--success)', color: '#ffffff' }
                        : { background: 'var(--bg-surface)', borderColor: 'var(--border-strong)' }
                    }
                  >
                    {isFinished && <Check className="w-3.5 h-3.5" />}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setSelectedBookId(book.id);
                      setJumpInput(String(book.currentPages));
                    }}
                    className="flex-1 min-w-0 text-left"
                  >
                    <span className={`block text-sm font-medium truncate ${isFinished ? 'line-through opacity-65' : ''}`}>
                      {book.title}
                    </span>
                    <span className="text-[11px] tabular-nums" style={{ color: 'var(--text-muted)' }}>
                      {isFinished
                        ? `Finished${book.finishedAt ? ` · ${book.finishedAt}` : ''}`
                        : `Page ${book.currentPages} of ${book.totalPages}`}
                    </span>
                  </button>

                  {!isReadOnly && (
                    <button
                      type="button"
                      aria-label={`Delete ${book.title}`}
                      onClick={() => {
                        deleteBook(book.id);
                        if (selectedBookId === book.id) setSelectedBookId(null);
                      }}
                      className="tactile-btn p-1.5 rounded-lg opacity-70 hover:opacity-100 shrink-0"
                      style={{ color: 'var(--danger)' }}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              );
            })}
          </SurfaceCard>

          {/* Selected Book Page Sync & Notes */}
          {selectedBook && (
            <SurfaceCard className="lg:col-span-5 p-5 rounded-[24px] space-y-3.5">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--accent)' }}>
                  {selectedBook.status === 'finished' ? 'Finished' : 'Currently Reading'}
                </p>
                <h3 className="font-editorial text-xl font-semibold mt-0.5">{selectedBook.title}</h3>
                {selectedBook.author && (
                  <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                    by {selectedBook.author}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <div className="flex justify-between text-xs font-semibold tabular-nums">
                  <span>
                    Page {selectedBook.currentPages} / {selectedBook.totalPages}
                  </span>
                  <span style={{ color: 'var(--accent)' }}>
                    {Math.round((selectedBook.currentPages / Math.max(1, selectedBook.totalPages)) * 100)}%
                  </span>
                </div>
                <div className="h-2 rounded-full overflow-hidden" style={{ background: 'var(--bg-elevated)' }}>
                  <div
                    className="h-full transition-all duration-300"
                    style={{
                      width: `${Math.min(100, (selectedBook.currentPages / Math.max(1, selectedBook.totalPages)) * 100)}%`,
                      background: selectedBook.status === 'finished' ? 'var(--success)' : 'var(--accent)',
                    }}
                  />
                </div>
              </div>

              {!isReadOnly && (
                <div className="space-y-2">
                  <div className="flex items-center gap-1.5">
                    {[-5, 1, 5, 10].map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => applyDelta(selectedBook, d)}
                        className="tactile-btn flex-1 py-1.5 rounded-xl text-xs font-bold"
                        style={
                          d > 0
                            ? { background: 'var(--accent)', color: 'var(--accent-ink)' }
                            : { background: 'var(--bg-elevated)' }
                        }
                      >
                        {d > 0 ? `+${d}` : d}
                      </button>
                    ))}
                  </div>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (jumpInput.trim() === '' || !Number.isFinite(Number(jumpInput))) return;
                      const target = Math.min(selectedBook.totalPages, Math.max(0, Math.round(Number(jumpInput))));
                      applyDelta(selectedBook, target - selectedBook.currentPages);
                    }}
                    className="flex gap-2"
                  >
                    <input
                      type="number"
                      min="0"
                      max={selectedBook.totalPages}
                      placeholder="Jump to page..."
                      value={jumpInput}
                      onChange={(e) => setJumpInput(e.target.value)}
                      className="flex-1 min-w-0 px-3 py-1.5 rounded-xl border text-base sm:text-xs outline-none"
                      style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
                    />
                    <button
                      type="submit"
                      className="tactile-btn px-3 py-1.5 rounded-xl text-xs font-semibold shrink-0"
                      style={{ background: 'var(--bg-elevated)' }}
                    >
                      Set Page
                    </button>
                  </form>
                </div>
              )}

              <div className="space-y-2 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold">Rating</span>
                  <div className="flex gap-1">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button
                        key={n}
                        type="button"
                        disabled={isReadOnly}
                        onClick={() => upsertBook({ ...selectedBook, rating: n })}
                      >
                        <Star
                          className="w-4 h-4"
                          style={{
                            fill: n <= selectedBook.rating ? 'var(--accent)' : 'none',
                            color: n <= selectedBook.rating ? 'var(--accent)' : 'var(--border-strong)',
                          }}
                        />
                      </button>
                    ))}
                  </div>
                </div>
                <textarea
                  rows={2}
                  disabled={isReadOnly}
                  placeholder="Key takeaway or quote..."
                  value={selectedBook.takeaway}
                  onChange={(e) => upsertBook({ ...selectedBook, takeaway: e.target.value })}
                  className="w-full p-2.5 rounded-xl border text-base sm:text-xs outline-none resize-none disabled:opacity-65"
                  style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
                />
              </div>
            </SurfaceCard>
          )}
        </div>
      )}
    </section>
  );
}
