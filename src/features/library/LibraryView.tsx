import { useState, type FormEvent } from 'react';
import { BookMarked, Plus, Star, Trash2 } from 'lucide-react';
import { SurfaceCard } from '../../components/SurfaceCard';
import { useWorkspace } from '../../context/WorkspaceContext';
import { playChime } from '../../lib/audio';
import { BOOK_SPINES } from '../../lib/constants';
import type { Book, BookStatus } from '../../types/domain';

const SHELVES: Array<{ status: BookStatus; label: string }> = [
  { status: 'reading', label: 'Currently Reading' },
  { status: 'finished', label: 'Finished' },
  { status: 'want', label: 'Want to Read' },
];

export function LibraryView() {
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
  const [showAdd, setShowAdd] = useState(false);
  const [jumpInput, setJumpInput] = useState('');
  const [form, setForm] = useState({
    title: '',
    author: '',
    totalPages: '250',
    status: 'reading' as BookStatus,
    spineIdx: 0,
  });

  const books = activeData.books;
  const selectedBook: Book | null =
    books.find((b) => b.id === selectedBookId) ?? books[0] ?? null;

  const handleAddBook = (e: FormEvent) => {
    e.preventDefault();
    if (isReadOnly || !form.title.trim()) return;
    const total = Math.max(1, Math.round(Number(form.totalPages) || 200));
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
    setForm({ title: '', author: '', totalPages: '250', status: 'reading', spineIdx: (form.spineIdx + 1) % BOOK_SPINES.length });
    setShowAdd(false);
    playChime('tick', myProfile.soundMuted);
  };

  const applyDelta = (book: Book, delta: number) => {
    if (isReadOnly || delta === 0) return;
    const res = adjustBookPages(book.id, delta, selectedDate);
    if (res.actualDelta !== 0) {
      playChime(res.newlyFinished ? 'celebrate' : 'tick', myProfile.soundMuted);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.18em]" style={{ color: 'var(--accent)' }}>
            Personal Bookshelf · Synced with Today&apos;s Reading
          </p>
          <h1 className="font-editorial text-3xl font-semibold">Library</h1>
        </div>
        {!isReadOnly && (
          <button
            type="button"
            onClick={() => setShowAdd((v) => !v)}
            className="px-4 py-2 rounded-full text-xs font-bold flex items-center gap-1.5"
            style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
          >
            <Plus className="w-3.5 h-3.5" /> Add Book
          </button>
        )}
      </div>

      {showAdd && !isReadOnly && (
        <SurfaceCard className="p-5">
          <form onSubmit={handleAddBook} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
            <input
              placeholder="Book title..."
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="lg:col-span-2 px-3.5 py-2 rounded-xl border text-xs outline-none"
              style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
            />
            <input
              placeholder="Author"
              value={form.author}
              onChange={(e) => setForm({ ...form, author: e.target.value })}
              className="px-3 py-2 rounded-xl border text-xs outline-none"
              style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
            />
            <input
              type="number"
              min="1"
              placeholder="Total pages"
              value={form.totalPages}
              onChange={(e) => setForm({ ...form, totalPages: e.target.value })}
              className="px-3 py-2 rounded-xl border text-xs outline-none"
              style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
            />
            <select
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value as BookStatus })}
              className="px-3 py-2 rounded-xl border text-xs outline-none"
              style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
            >
              <option value="reading">Currently Reading</option>
              <option value="want">Want to Read</option>
              <option value="finished">Finished</option>
            </select>
            <div className="sm:col-span-2 lg:col-span-4 flex items-center gap-2">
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
            <button
              type="submit"
              className="px-4 py-2 rounded-xl text-xs font-bold"
              style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
            >
              Place on Shelf
            </button>
          </form>
        </SurfaceCard>
      )}

      {/* Illustrated Wooden Bookshelf */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        <div className="xl:col-span-8 space-y-4">
          {SHELVES.map((shelf) => {
            const items = books.filter((b) => b.status === shelf.status);
            return (
              <div
                key={shelf.status}
                className="rounded-[24px] p-5 border space-y-3"
                style={{
                  background: 'linear-gradient(180deg, #4b3123 0%, #362217 100%)',
                  borderColor: 'rgba(218, 182, 138, 0.28)',
                  boxShadow: 'inset 0 8px 24px rgba(0,0,0,0.35)',
                }}
              >
                <div className="flex items-center justify-between text-xs text-[#f2e2ca]">
                  <span className="font-editorial text-lg font-semibold">{shelf.label}</span>
                  <span className="opacity-75">{items.length} books</span>
                </div>

                {items.length === 0 ? (
                  <div className="h-28 flex items-center justify-center text-xs text-[#dfccb0]/60">
                    Shelf empty
                  </div>
                ) : shelf.status === 'reading' ? (
                  <div className="flex items-end gap-4 overflow-x-auto custom-scroll pb-2 pt-3 min-h-[168px]">
                    {items.map((book) => {
                      const spine = BOOK_SPINES[book.spineIdx % BOOK_SPINES.length];
                      const pct = Math.round((book.currentPages / Math.max(1, book.totalPages)) * 100);
                      const isSel = selectedBook?.id === book.id;
                      return (
                        <button
                          key={book.id}
                          type="button"
                          onClick={() => {
                            setSelectedBookId(book.id);
                            setJumpInput(String(book.currentPages));
                          }}
                          className="book-spine-3d relative flex flex-col justify-between text-left rounded-r-lg rounded-l-sm p-3 shrink-0"
                          style={{
                            width: 112,
                            height: 148,
                            background: spine.bg,
                            color: spine.ink,
                            outline: isSel ? '2px solid #f7e4c3' : 'none',
                            borderLeft: '6px solid rgba(0, 0, 0, 0.28)',
                            boxShadow:
                              'inset 2px 0 6px rgba(255,255,255,0.18), 4px 10px 18px rgba(0,0,0,0.48)',
                          }}
                          title={`${book.title} (${pct}%)`}
                        >
                          <div className="space-y-1">
                            <p className="font-editorial text-xs font-semibold leading-snug line-clamp-3">
                              {book.title}
                            </p>
                            {book.author && (
                              <p className="text-[9px] opacity-75 truncate">{book.author}</p>
                            )}
                          </div>
                          <div className="space-y-1">
                            <p className="text-[9px] font-mono-num opacity-85">
                              Page {book.currentPages} of {book.totalPages}
                            </p>
                            <div className="h-1 rounded-full bg-black/25 overflow-hidden">
                              <div
                                className="h-full rounded-full"
                                style={{ width: `${pct}%`, background: '#f5dca8' }}
                              />
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <div className="flex items-end gap-2.5 overflow-x-auto custom-scroll pb-1 pt-2 min-h-[150px]">
                    {items.map((book) => {
                      const spine = BOOK_SPINES[book.spineIdx % BOOK_SPINES.length];
                      const pct = Math.round((book.currentPages / Math.max(1, book.totalPages)) * 100);
                      const isSel = selectedBook?.id === book.id;
                      return (
                        <button
                          key={book.id}
                          type="button"
                          onClick={() => {
                            setSelectedBookId(book.id);
                            setJumpInput(String(book.currentPages));
                          }}
                          className="book-spine-3d relative flex flex-col justify-between items-center rounded-t-md rounded-b-sm px-2 py-3 shrink-0"
                          style={{
                            width: 48,
                            height: 132 + (book.title.length % 4) * 6,
                            background: spine.bg,
                            color: spine.ink,
                            outline: isSel ? '2px solid #f7e4c3' : 'none',
                            boxShadow: 'inset -3px 0 6px rgba(0,0,0,0.35), 2px 4px 10px rgba(0,0,0,0.45)',
                          }}
                          title={`${book.title} (${pct}%)`}
                        >
                          <span className="w-full h-[2px] rounded-full opacity-40" style={{ background: '#f5dca8' }} />
                          <span
                            className="text-[10px] font-bold tracking-wide overflow-hidden text-ellipsis whitespace-nowrap"
                            style={{ writingMode: 'vertical-rl', maxHeight: 84 }}
                          >
                            {book.title}
                          </span>
                          <span className="text-[8px] font-mono-num opacity-85">{pct}%</span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Wooden Shelf Plank */}
                <div
                  className="h-3 rounded-full"
                  style={{
                    background: 'linear-gradient(180deg, #875c3e 0%, #5c3c27 100%)',
                    boxShadow: '0 4px 10px rgba(0,0,0,0.45)',
                  }}
                />
              </div>
            );
          })}
        </div>

        {/* Selected Book Detail Panel */}
        <div className="xl:col-span-4">
          {selectedBook ? (
            <SurfaceCard className="p-5 space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--accent)' }}>
                    {selectedBook.status === 'finished'
                      ? 'Finished'
                      : selectedBook.status === 'reading'
                        ? 'Currently Reading'
                        : 'Want to Read'}
                  </p>
                  <h2 className="font-editorial text-2xl font-semibold mt-0.5">{selectedBook.title}</h2>
                  {selectedBook.author && (
                    <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                      by {selectedBook.author}
                    </p>
                  )}
                </div>
                {!isReadOnly && (
                  <button
                    type="button"
                    aria-label={`Delete ${selectedBook.title}`}
                    onClick={() => {
                      deleteBook(selectedBook.id);
                      setSelectedBookId(null);
                    }}
                    style={{ color: 'var(--danger)' }}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>

              {/* Page Progress Bar */}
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
                      background: 'var(--accent)',
                    }}
                  />
                </div>
              </div>

              {!isReadOnly && (
                <div className="space-y-2.5">
                  <div className="flex items-center gap-2">
                    {[-5, 1, 5, 10].map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => applyDelta(selectedBook, d)}
                        className="flex-1 py-2 rounded-xl text-xs font-bold"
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
                      const target = Math.min(selectedBook.totalPages, Math.max(0, Math.round(Number(jumpInput) || 0)));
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
                      className="flex-1 px-3 py-1.5 rounded-xl border text-xs outline-none"
                      style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
                    />
                    <button
                      type="submit"
                      className="px-3 py-1.5 rounded-xl text-xs font-semibold"
                      style={{ background: 'var(--bg-elevated)' }}
                    >
                      Set Page
                    </button>
                  </form>
                </div>
              )}

              {/* Rating & Takeaway */}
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
                  rows={3}
                  disabled={isReadOnly}
                  placeholder="Key takeaway or quote from this book..."
                  value={selectedBook.takeaway}
                  onChange={(e) => upsertBook({ ...selectedBook, takeaway: e.target.value })}
                  className="w-full p-3 rounded-xl border text-xs outline-none resize-none disabled:opacity-65"
                  style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
                />
              </div>
            </SurfaceCard>
          ) : (
            <SurfaceCard className="p-8 text-center space-y-2">
              <BookMarked className="w-7 h-7 mx-auto" style={{ color: 'var(--accent)' }} />
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                Add your first book to populate your wooden bookshelf. Page updates automatically count toward Today&apos;s Reading habit.
              </p>
            </SurfaceCard>
          )}
        </div>
      </div>
    </div>
  );
}
