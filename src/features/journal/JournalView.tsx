import { useMemo, useState } from 'react';
import { Lock, Search, ShieldCheck } from 'lucide-react';
import { PrivacyLockedCard } from '../../components/PrivacyLockedCard';
import { SurfaceCard } from '../../components/SurfaceCard';
import { useWorkspace } from '../../context/WorkspaceContext';
import { MOOD_OPTIONS } from '../../lib/constants';
import { formatHumanDate } from '../../lib/dates';

export function JournalView() {
  const {
    activeData,
    activeProfile,
    selectedDate,
    setSelectedDate,
    isReadOnly,
    saveJournalEntry,
  } = useWorkspace();

  const [query, setQuery] = useState('');

  const recentEntries = useMemo(() => {
    const q = query.trim().toLowerCase();
    return Object.values(activeData.journalByDate)
      .filter((e) => {
        if (!q) return true;
        return (
          e.entryDate.includes(q) ||
          e.freeText.toLowerCase().includes(q) ||
          e.needle.toLowerCase().includes(q) ||
          e.lesson.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.entryDate.localeCompare(a.entryDate));
  }, [activeData.journalByDate, query]);

  if (isReadOnly && !activeProfile.shareJournal) {
    return <PrivacyLockedCard ownerName={activeProfile.displayName} moduleName="Journal" />;
  }

  const entry = activeData.journalByDate[selectedDate] ?? {
    entryDate: selectedDate,
    mood: '',
    needle: '',
    lesson: '',
    priority: '',
    threeGoodThings: ['', '', ''],
    freeText: '',
  };

  const goodThings = [
    entry.threeGoodThings?.[0] ?? '',
    entry.threeGoodThings?.[1] ?? '',
    entry.threeGoodThings?.[2] ?? '',
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <p className="text-[10px] font-bold uppercase tracking-[0.18em]" style={{ color: 'var(--accent)' }}>
              Daily Reflection · {formatHumanDate(selectedDate)}
            </p>
            <span
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold"
              style={{ background: 'var(--bg-elevated)', color: 'var(--text-muted)' }}
            >
              {activeProfile.shareJournal ? <ShieldCheck className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
              {activeProfile.shareJournal ? 'Shared Read-Only' : 'Private'}
            </span>
          </div>
          <h1 className="font-editorial text-3xl font-semibold">How are you, really?</h1>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        <div className="xl:col-span-8 space-y-4">
          <SurfaceCard className="p-5 space-y-4">
            {/* Mood Picker */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold">Mood check-in</span>
              <div className="flex gap-1.5">
                {MOOD_OPTIONS.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    disabled={isReadOnly}
                    onClick={() => saveJournalEntry(selectedDate, { mood: entry.mood === m.id ? '' : m.id })}
                    className="px-2.5 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1 border disabled:opacity-65"
                    style={
                      entry.mood === m.id
                        ? { background: 'var(--accent-soft)', borderColor: 'var(--accent)' }
                        : { background: 'var(--bg-elevated)', borderColor: 'transparent' }
                    }
                  >
                    <span>{m.emoji}</span>
                    <span className="hidden sm:inline">{m.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Founder Prompts */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>
                  What moved the needle?
                </label>
                <input
                  disabled={isReadOnly}
                  placeholder="Highest leverage action..."
                  value={entry.needle}
                  onChange={(e) => saveJournalEntry(selectedDate, { needle: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border text-xs outline-none disabled:opacity-65"
                  style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>
                  Key lesson today
                </label>
                <input
                  disabled={isReadOnly}
                  placeholder="What did you learn?"
                  value={entry.lesson}
                  onChange={(e) => saveJournalEntry(selectedDate, { lesson: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border text-xs outline-none disabled:opacity-65"
                  style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>
                  Tomorrow&apos;s #1 priority
                </label>
                <input
                  disabled={isReadOnly}
                  placeholder="Non-negotiable tomorrow..."
                  value={entry.priority}
                  onChange={(e) => saveJournalEntry(selectedDate, { priority: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border text-xs outline-none disabled:opacity-65"
                  style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
                />
              </div>
            </div>

            {/* Three Good Things */}
            <div className="space-y-2">
              <p className="text-[11px] font-semibold" style={{ color: 'var(--text-muted)' }}>
                Three good things
              </p>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                {[0, 1, 2].map((idx) => (
                  <input
                    key={idx}
                    disabled={isReadOnly}
                    placeholder={`${idx + 1}. Good moment...`}
                    value={goodThings[idx]}
                    onChange={(e) => {
                      const next = [...goodThings];
                      next[idx] = e.target.value;
                      saveJournalEntry(selectedDate, { threeGoodThings: next });
                    }}
                    className="px-3 py-2 rounded-xl border text-xs outline-none disabled:opacity-65"
                    style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
                  />
                ))}
              </div>
            </div>

            {/* Free-Form Entry */}
            <div>
              <label className="block text-[11px] font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>
                Today&apos;s page
              </label>
              <textarea
                rows={8}
                disabled={isReadOnly}
                placeholder="Write freely. Nothing here leaves your private database unless you enable squad sharing..."
                value={entry.freeText}
                onChange={(e) => saveJournalEntry(selectedDate, { freeText: e.target.value })}
                className="w-full p-4 rounded-2xl border text-sm leading-relaxed outline-none resize-y disabled:opacity-70"
                style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
              />
            </div>
          </SurfaceCard>
        </div>

        {/* Searchable Past Entries */}
        <div className="xl:col-span-4">
          <SurfaceCard className="p-5 space-y-3">
            <h2 className="font-editorial text-xl font-semibold">Past Entries</h2>
            <div
              className="flex items-center gap-2 px-3 py-2 rounded-xl border"
              style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
            >
              <Search className="w-3.5 h-3.5" style={{ color: 'var(--text-muted)' }} />
              <input
                placeholder="Search notes or dates..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="flex-1 bg-transparent text-xs outline-none"
              />
            </div>
            <div className="space-y-2 max-h-[440px] overflow-y-auto custom-scroll">
              {recentEntries.length === 0 ? (
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  No journal entries yet.
                </p>
              ) : (
                recentEntries.map((item) => (
                  <button
                    key={item.entryDate}
                    type="button"
                    onClick={() => setSelectedDate(item.entryDate)}
                    className="w-full text-left p-3 rounded-xl border transition"
                    style={{
                      background: item.entryDate === selectedDate ? 'var(--accent-soft)' : 'var(--bg-elevated)',
                      borderColor: item.entryDate === selectedDate ? 'var(--accent)' : 'var(--border-subtle)',
                    }}
                  >
                    <p className="text-xs font-bold">{formatHumanDate(item.entryDate)}</p>
                    <p className="text-[11px] truncate mt-0.5" style={{ color: 'var(--text-muted)' }}>
                      {item.needle || item.freeText || 'Reflection logged'}
                    </p>
                  </button>
                ))
              )}
            </div>
          </SurfaceCard>
        </div>
      </div>
    </div>
  );
}
