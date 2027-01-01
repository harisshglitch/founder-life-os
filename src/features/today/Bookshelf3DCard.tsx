import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, BookOpen, Check, Minus, Plus, X } from 'lucide-react';
import { SurfaceCard } from '../../components/SurfaceCard';
import { BOOK_SPINES } from '../../lib/constants';
import type { Book } from '../../types/domain';

interface Bookshelf3DCardProps {
  books: Book[];
  selectedDate: string;
  disabled: boolean;
  embedded?: boolean;
  onAdjustPages: (bookId: string, delta: number, dateStr: string) => void;
  onOpenLibrary: () => void;
}

export function Bookshelf3DCard({
  books,
  selectedDate,
  disabled,
  embedded = false,
  onAdjustPages,
  onOpenLibrary,
}: Bookshelf3DCardProps) {
  const [openBookId, setOpenBookId] = useState<string | null>(null);

  const activeBook = useMemo(
    () => books.find((b) => b.id === openBookId) ?? null,
    [books, openBookId]
  );

  useEffect(() => {
    if (!openBookId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenBookId(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [openBookId]);

  const readingBooks = useMemo(() => books.filter((b) => b.status === 'reading'), [books]);
  const finishedBooks = useMemo(() => books.filter((b) => b.status === 'finished'), [books]);
  const queuedBooks = useMemo(
    () => books.filter((b) => b.status !== 'reading' && b.status !== 'finished'),
    [books]
  );

  const featuredCovers = readingBooks.slice(0, 2);
  const topSpines = [...readingBooks.slice(2), ...queuedBooks].slice(0, 7);
  const bottomSpines = finishedBooks.slice(0, 9);
  const annualGoal = 12;
  const currentYear = new Date().getFullYear();

  return (
    <>
      <SurfaceCard className="p-5 rounded-[24px] flex flex-col justify-between gap-3 h-full">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="font-editorial text-xl leading-tight">
              {embedded ? 'Wooden Bookshelf' : 'Library'}
            </h2>
            <p className="text-xs mt-0.5 tabular-nums" style={{ color: 'var(--text-muted)' }}>
              {finishedBooks.length} finished · {readingBooks.length} reading · Tap any book to open in 3D
            </p>
          </div>
          {!embedded && (
            <button
              type="button"
              onClick={onOpenLibrary}
              className="tactile-btn text-xs font-semibold inline-flex items-center gap-1 hover:underline shrink-0"
              style={{ color: 'var(--accent)' }}
            >
              Open shelf <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Exact SoftHour Warm Walnut 2-Tier Bookcase */}
        <div
          data-testid="wooden-bookshelf"
          className="rounded-[20px] p-3.5 sm:p-4 space-y-3 border overflow-hidden"
          style={{
            background: 'radial-gradient(ellipse at 50% 24%, #82593a 0%, #583924 54%, #372215 100%)',
            borderColor: 'rgba(224, 186, 144, 0.25)',
            boxShadow: 'inset 0 12px 28px rgba(0, 0, 0, 0.48)',
          }}
        >
          {/* TIER 1: Front-facing cover with gold botanical leaf + red moving ribbon + foil-banded spines + globe + plant */}
          <div className="relative">
            <div className="min-h-[132px] flex items-end gap-2.5 px-1.5 pb-1.5 overflow-x-auto custom-scroll">
              {books.length === 0 ? (
                <div className="flex-1 flex items-center justify-between gap-3 py-4 px-2 text-[#f0dec8]">
                  <div className="flex items-center gap-2.5">
                    <BookOpen className="w-5 h-5 text-[#e6c496] shrink-0" />
                    <p className="text-xs leading-relaxed text-[#f2e2ce]/90">
                      {embedded
                        ? 'Add a book above (e.g. Atomic Habits or Deep Work) to place it on your walnut shelf.'
                        : 'Keep the book where you can see it. Add a book to track pages right from your shelf.'}
                    </p>
                  </div>
                  {!embedded && (
                    <button
                      type="button"
                      onClick={onOpenLibrary}
                      className="tactile-btn px-3 py-1.5 rounded-full text-[11px] font-bold shrink-0"
                      style={{ background: '#e6c496', color: '#291912' }}
                    >
                      + Add book
                    </button>
                  )}
                </div>
              ) : (
                <>
                  {featuredCovers.map((book) => {
                    const spine = BOOK_SPINES[book.spineIdx % BOOK_SPINES.length];
                    const pct =
                      book.totalPages > 0
                        ? Math.min(100, Math.round((book.currentPages / book.totalPages) * 100))
                        : 0;
                    const ribbonH = Math.max(22, Math.round(22 + (pct / 100) * 76));
                    return (
                      <button
                        key={book.id}
                        type="button"
                        aria-label={`Open book ${book.title}`}
                        onClick={() => setOpenBookId(book.id)}
                        className="book-spine-3d relative w-[96px] h-[126px] rounded-r-md rounded-l-[2px] p-2.5 flex flex-col justify-between text-left shrink-0 border-l-[5px] border-black/35 overflow-hidden"
                        style={{
                          background: spine.bg,
                          color: spine.ink,
                          boxShadow: '4px 8px 18px rgba(0,0,0,0.48), inset -3px 0 0 rgba(255,250,240,0.22)',
                        }}
                      >
                        {/* Moving red bookmark ribbon synced to page progress */}
                        <span
                          aria-hidden="true"
                          className="absolute top-0 right-2 w-[6px] transition-all duration-500"
                          style={{
                            height: `${ribbonH}px`,
                            background: 'linear-gradient(180deg, #d9463e 0%, #b82c25 100%)',
                            clipPath: 'polygon(0 0, 100% 0, 100% 100%, 50% 88%, 0 100%)',
                            boxShadow: '0 2px 5px rgba(0,0,0,0.35)',
                          }}
                        />

                        {/* Subtle botanical gold leaf motif */}
                        <svg
                          viewBox="0 0 60 56"
                          className="pointer-events-none absolute right-1 bottom-2 w-12 h-11 opacity-30"
                          aria-hidden="true"
                        >
                          <path d="M30 54 L30 12" stroke="#f0d38c" strokeWidth="1.8" />
                          <path d="M30 42 Q16 36 14 26 Q24 28 30 38" fill="#f0d38c" />
                          <path d="M30 42 Q44 36 46 26 Q36 28 30 38" fill="#f0d38c" />
                          <path d="M30 28 Q18 22 17 14 Q26 16 30 24" fill="#f0d38c" />
                          <path d="M30 28 Q42 22 43 14 Q34 16 30 24" fill="#f0d38c" />
                        </svg>

                        <div className="relative z-10 pr-2">
                          <p className="font-editorial text-[11px] leading-tight line-clamp-3">
                            {book.title}
                          </p>
                          {book.author && (
                            <p className="text-[8.5px] opacity-75 truncate mt-0.5">{book.author}</p>
                          )}
                        </div>
                        <p className="relative z-10 text-[8.5px] tabular-nums opacity-85">
                          {book.currentPages}/{book.totalPages}p
                        </p>
                      </button>
                    );
                  })}

                  {topSpines.map((book, idx) => {
                    const spine = BOOK_SPINES[book.spineIdx % BOOK_SPINES.length];
                    const h = 98 + (idx % 3) * 11;
                    return (
                      <button
                        key={book.id}
                        type="button"
                        aria-label={`Open book ${book.title}`}
                        onClick={() => setOpenBookId(book.id)}
                        title={`${book.title} (${book.currentPages}/${book.totalPages} pg)`}
                        className="book-spine-3d relative w-7 rounded-[3px] flex items-center justify-center shrink-0 px-0.5 py-2.5 border-t border-white/15"
                        style={{
                          height: `${h}px`,
                          background: spine.bg,
                          color: spine.ink,
                          boxShadow: 'inset -3px 0 6px rgba(0,0,0,0.36), 2px 5px 10px rgba(0,0,0,0.42)',
                        }}
                      >
                        <span className="absolute top-2 inset-x-0 h-[1.5px] bg-[#ebd096]/55" />
                        <span className="absolute bottom-2 inset-x-0 h-[1.5px] bg-[#ebd096]/55" />
                        <span
                          className="text-[9px] font-semibold truncate max-h-[78px]"
                          style={{ writingMode: 'vertical-rl', textOrientation: 'mixed' }}
                        >
                          {book.title}
                        </span>
                      </button>
                    );
                  })}
                </>
              )}

              {/* SoftHour Vintage Desk Globe + Potted Succulent on right */}
              <div className="hidden sm:flex items-end gap-2 ml-auto shrink-0">
                <svg viewBox="0 0 38 46" className="w-8 h-10" aria-hidden="true">
                  <path d="M10 38 L28 38 M19 32 L19 38" stroke="#c8a26a" strokeWidth="2.4" strokeLinecap="round" />
                  <path d="M11 8 A13 13 0 0 0 27 28" fill="none" stroke="#c8a26a" strokeWidth="2" />
                  <circle cx="19" cy="18" r="10.5" fill="#5e96b8" />
                  <path d="M13 14 Q17 12 20 15 Q22 18 18 22 Q14 21 13 14 Z" fill="#7ab882" />
                  <path d="M22 11 Q26 13 27 17 Q24 19 22 16 Z" fill="#7ab882" />
                </svg>

                <svg viewBox="0 0 42 52" className="w-9 h-11 opacity-95" aria-hidden="true">
                  <path d="M18 30 Q10 16 14 10 Q21 16 21 28 Z" fill="#639a6d" />
                  <path d="M22 30 Q30 14 27 8 Q20 15 21 28 Z" fill="#79b382" />
                  <path d="M20 30 Q22 10 19 5 Q16 14 19 29 Z" fill="#89c491" />
                  <path d="M11 30 L31 30 L28 48 Q27 50 24 50 L18 50 Q15 50 14 48 Z" fill="#e8dfd2" />
                  <rect x="9" y="28" width="24" height="4" rx="2" fill="#f3ece2" />
                </svg>
              </div>
            </div>
            {/* Wooden shelf plank 1 */}
            <div
              className="h-2.5 rounded-sm"
              style={{
                background: 'linear-gradient(180deg, #aa7b56 0%, #80573a 65%, #523522 100%)',
                boxShadow: '0 4px 10px rgba(0,0,0,0.45)',
              }}
            />
          </div>

          {/* TIER 2: Finished foil-banded spines + framed annual goal + flickering candle + peeking cat */}
          <div className="relative">
            <div className="min-h-[96px] flex items-end justify-between gap-3 px-1.5 pb-1.5">
              <div className="flex items-end gap-1.5 overflow-x-auto custom-scroll">
                {bottomSpines.length === 0 ? (
                  <span className="text-[11px] text-[#edd8c0]/65 italic pb-2">
                    Finished books stand here
                  </span>
                ) : (
                  bottomSpines.map((book, idx) => {
                    const spine = BOOK_SPINES[book.spineIdx % BOOK_SPINES.length];
                    const h = 76 + (idx % 3) * 8;
                    return (
                      <button
                        key={book.id}
                        type="button"
                        aria-label={`Open book ${book.title}`}
                        onClick={() => setOpenBookId(book.id)}
                        title={`${book.title} · Finished`}
                        className="book-spine-3d relative w-7 rounded-[3px] flex flex-col items-center justify-between shrink-0 py-1.5 border-t border-white/15"
                        style={{
                          height: `${h}px`,
                          background: spine.bg,
                          color: spine.ink,
                          boxShadow: 'inset -3px 0 6px rgba(0,0,0,0.35), 2px 4px 8px rgba(0,0,0,0.4)',
                        }}
                      >
                        <span className="absolute bottom-1.5 inset-x-0 h-[1.5px] bg-[#ebd096]/55" />
                        <Check className="w-2.5 h-2.5 text-[#9ef0be] shrink-0" />
                        <span
                          className="text-[8.5px] font-semibold truncate max-h-[54px]"
                          style={{ writingMode: 'vertical-rl', textOrientation: 'mixed' }}
                        >
                          {book.title}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>

              {/* Cozy ornaments: Framed Goal Plaque + Flickering Candle + Peeking Cat */}
              <div className="flex items-end gap-3 shrink-0 ml-auto">
                <div
                  className="px-2.5 py-2 rounded-lg border-2 text-center"
                  style={{
                    background: '#f7efe2',
                    borderColor: '#c29a68',
                    color: '#2c1e16',
                    boxShadow: '0 4px 10px rgba(0,0,0,0.35)',
                  }}
                >
                  <p className="font-editorial text-sm leading-none tabular-nums">
                    {finishedBooks.length} of {annualGoal}
                  </p>
                  <p className="text-[8px] font-semibold uppercase tracking-wider opacity-70 mt-0.5">
                    in {currentYear}
                  </p>
                </div>

                <svg viewBox="0 0 28 52" className="w-6 h-11 shrink-0" aria-hidden="true">
                  <ellipse cx="14" cy="13" rx="10" ry="12" fill="#f7c86a" opacity="0.28" />
                  <path
                    d="M14 5 Q18 11 16.5 16 Q14 18.5 11.5 16 Q10 11 14 5 Z"
                    fill="#ffd77a"
                    className="candle-flame"
                  />
                  <line x1="14" y1="16" x2="14" y2="20" stroke="#3c2618" strokeWidth="1.2" />
                  <rect x="7" y="20" width="14" height="28" rx="3" fill="#f5ead7" />
                  <path d="M7 23 Q10 28 12 24 Q15 29 17 24 Q19 27 21 23 L21 20 L7 20 Z" fill="#fffaf0" />
                  <rect x="5" y="47" width="18" height="4" rx="2" fill="#8b5e3c" />
                </svg>

                <svg viewBox="0 0 44 38" className="w-10 h-9 shrink-0 hidden sm:block" aria-hidden="true">
                  <path
                    d="M8 38 C8 24 12 18 14 16 L12 6 L20 12 Q24 11 28 12 L34 6 L33 16 C36 20 38 26 38 38 Z"
                    fill="#18131d"
                  />
                  <circle cx="19" cy="21" r="2.2" fill="#f6cf6e" />
                  <circle cx="29" cy="21" r="2.2" fill="#f6cf6e" />
                  <circle cx="19.3" cy="21" r="0.9" fill="#18121c" />
                  <circle cx="29.3" cy="21" r="0.9" fill="#18121c" />
                  <path d="M23 24 L25 24 L24 25.5 Z" fill="#d98c96" />
                </svg>
              </div>
            </div>
            {/* Wooden shelf plank 2 */}
            <div
              className="h-2.5 rounded-sm"
              style={{
                background: 'linear-gradient(180deg, #aa7b56 0%, #80573a 65%, #523522 100%)',
                boxShadow: '0 4px 10px rgba(0,0,0,0.45)',
              }}
            />
          </div>
        </div>
      </SurfaceCard>

      {/* SoftHour 3D Hinged Opening Book Modal with Framer Motion Spring Cover */}
      {activeBook && (
        <motion.div
          key={`book-modal-${activeBook.id}`}
          role="dialog"
          aria-modal="true"
          aria-label={`Reading ${activeBook.title}`}
          data-testid="book-3d-modal"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-sm"
          onClick={() => setOpenBookId(null)}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.92, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ type: 'spring', stiffness: 320, damping: 26 }}
              className="w-full max-w-lg rounded-[26px] border p-5 sm:p-6 space-y-5"
              style={{
                background: 'var(--bg-surface)',
                borderColor: 'var(--border-strong)',
                boxShadow: '0 24px 60px rgba(0,0,0,0.55)',
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.16em]" style={{ color: 'var(--accent)' }}>
                    Now Reading · Syncs to Today&apos;s Reading
                  </p>
                  <h3 className="font-editorial text-2xl leading-tight mt-0.5">{activeBook.title}</h3>
                  {activeBook.author && (
                    <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                      {activeBook.author}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  aria-label="Close book modal"
                  onClick={() => setOpenBookId(null)}
                  className="tactile-btn p-1.5 rounded-full"
                  style={{ background: 'var(--bg-elevated)', color: 'var(--text-muted)' }}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* 3D Hinged Book Spread */}
              <div className="flex justify-center py-2" style={{ perspective: '1100px' }}>
                <div className="relative w-[240px] sm:w-[270px] h-[184px]" style={{ transformStyle: 'preserve-3d' }}>
                  <div
                    className="absolute inset-0 rounded-r-2xl rounded-l-sm p-4 flex flex-col justify-between border"
                    style={{
                      background: 'linear-gradient(90deg, #e7dcc8 0%, #faf4e8 14%, #fdf9f1 100%)',
                      borderColor: 'rgba(120, 92, 62, 0.25)',
                      color: '#2b2119',
                      boxShadow: '0 14px 32px rgba(0,0,0,0.28)',
                    }}
                  >
                    <div className="space-y-1">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-[#8a6d4b]">
                        Current bookmark
                      </p>
                      <p className="font-editorial text-2xl tabular-nums">
                        Page {activeBook.currentPages}{' '}
                        <span className="text-sm font-sans text-[#7a6450]">
                          of {activeBook.totalPages}
                        </span>
                      </p>
                    </div>

                    <div className="space-y-2">
                      <input
                        type="range"
                        aria-label="Book current page slider"
                        min={0}
                        max={Math.max(1, activeBook.totalPages)}
                        disabled={disabled}
                        value={activeBook.currentPages}
                        onChange={(e) => {
                          const target = Number(e.target.value);
                          const delta = target - activeBook.currentPages;
                          if (delta !== 0) onAdjustPages(activeBook.id, delta, selectedDate);
                        }}
                        className="w-full accent-[#8a5d3b]"
                      />
                      <div className="flex items-center justify-between text-[10px] font-semibold text-[#7a6450] tabular-nums">
                        <span>
                          {activeBook.totalPages > 0
                            ? `${Math.min(100, Math.round((activeBook.currentPages / activeBook.totalPages) * 100))}% complete`
                            : '0%'}
                        </span>
                        <span>
                          {Math.max(0, activeBook.totalPages - activeBook.currentPages)} pages left
                        </span>
                      </div>
                    </div>
                  </div>

                  <motion.div
                    initial={{ rotateY: 0 }}
                    animate={{ rotateY: -152 }}
                    transition={{ type: 'spring', stiffness: 120, damping: 18, delay: 0.06 }}
                    className="pointer-events-none absolute inset-0 rounded-r-2xl rounded-l-sm p-4 flex flex-col justify-between"
                    style={{
                      transformOrigin: 'left center',
                      background: BOOK_SPINES[activeBook.spineIdx % BOOK_SPINES.length].bg,
                      color: BOOK_SPINES[activeBook.spineIdx % BOOK_SPINES.length].ink,
                      backfaceVisibility: 'hidden',
                      boxShadow: '6px 12px 24px rgba(0,0,0,0.45)',
                    }}
                  >
                    <p className="font-editorial text-lg leading-snug">{activeBook.title}</p>
                    <p className="text-[11px] opacity-80">{activeBook.author || 'Founder Library'}</p>
                  </motion.div>
                </div>
              </div>

              {!disabled && (
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    disabled={activeBook.currentPages <= 0}
                    onClick={() => onAdjustPages(activeBook.id, -5, selectedDate)}
                    className="tactile-btn px-3 py-2 rounded-full text-xs font-semibold border inline-flex items-center gap-1 disabled:opacity-40"
                    style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
                  >
                    <Minus className="w-3.5 h-3.5" /> 5 pg
                  </button>
                  <button
                    type="button"
                    onClick={() => onAdjustPages(activeBook.id, 5, selectedDate)}
                    className="tactile-btn px-4 py-2 rounded-full text-xs font-semibold inline-flex items-center gap-1"
                    style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
                  >
                    <Plus className="w-3.5 h-3.5" /> 5 pages
                  </button>
                  <button
                    type="button"
                    onClick={() => onAdjustPages(activeBook.id, 10, selectedDate)}
                    className="tactile-btn px-4 py-2 rounded-full text-xs font-semibold border inline-flex items-center gap-1"
                    style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
                  >
                    <Plus className="w-3.5 h-3.5" /> 10 pages
                  </button>
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
    </>
  );
}
