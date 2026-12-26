import { useEffect, useState, type ReactNode } from 'react';
import {
  BarChart3,
  BookMarked,
  BookOpen,
  Calendar,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Cloud,
  Cpu,
  Eye,
  HardDrive,
  LogOut,
  Menu,
  Plus,
  RefreshCw,
  Settings,
  Sparkles,
  Sun,
  Target,
  Users,
  Volume2,
  VolumeX,
  Wallet,
  X,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { formatHumanDate, shiftDateStr, todayDateStr } from '../lib/dates';
import { evaluateDay, getDayLogSafe } from '../lib/scoring';
import type { NavTab, ThemeId } from '../types/domain';
import { Toast } from './Toast';

interface AppShellProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  onOpenCheckIn: () => void;
  onSignOut: () => void;
  children: ReactNode;
}

const NAV_GROUPS: Array<{
  title: string;
  items: Array<{ id: NavTab; label: string; icon: typeof Sun }>;
}> = [
  {
    title: 'Daily',
    items: [
      { id: 'today', label: 'Today', icon: Sun },
      { id: 'squad', label: '3-Founder Curve', icon: Users },
      { id: 'calendar', label: 'Calendar', icon: CalendarDays },
      { id: 'skills', label: 'Skills', icon: Cpu },
      { id: 'goals', label: 'Goals', icon: Target },
    ],
  },
  {
    title: 'Reflect',
    items: [
      { id: 'progress', label: 'Progress', icon: BarChart3 },
      { id: 'reset', label: 'Sunday Reset', icon: RefreshCw },
      { id: 'review', label: 'Year-in-Review', icon: Sparkles },
    ],
  },
  {
    title: 'Life',
    items: [
      { id: 'library', label: 'Library', icon: BookMarked },
      { id: 'money', label: 'Money', icon: Wallet },
      { id: 'journal', label: 'Journal', icon: BookOpen },
    ],
  },
];

const QUICK_THEMES: Array<{ id: ThemeId; label: string; swatch: string }> = [
  { id: 'meadow', label: 'Meadow', swatch: '#7bb582' },
  { id: 'blush', label: 'Blush', swatch: '#c97e91' },
  { id: 'summit', label: 'Summit', swatch: '#203252' },
  { id: 'plum-gold', label: 'Plum & Gold', swatch: '#4a293f' },
];

export function AppShell({
  activeTab,
  onSelectTab,
  onOpenCheckIn,
  onSignOut,
  children,
}: AppShellProps) {
  const {
    currentUserId,
    viewingUserId,
    setViewingUserId,
    isReadOnly,
    syncStatus,
    selectedDate,
    setSelectedDate,
    myProfile,
    activeProfile,
    squadMembers,
    datasetsByUser,
    toast,
    updateProfile,
  } = useWorkspace();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', myProfile.theme || 'meadow');
  }, [myProfile.theme]);

  const orderedMembers = (() => {
    const others = squadMembers
      .map((m) => m.userId)
      .filter((uid) => uid !== currentUserId)
      .slice(0, 2);
    return [currentUserId, ...others];
  })();

  const todayStr = todayDateStr();

  return (
    <div className="min-h-screen w-full flex flex-col lg:flex-row">
      <Toast message={toast} />

      {/* SEAMLESS SOFTHOUR-STYLE DESKTOP LEFT RAIL */}
      <aside
        className="hidden lg:flex flex-col justify-between w-[224px] shrink-0 border-r px-3.5 py-5 sticky top-0 h-screen overflow-y-auto custom-scroll"
        style={{
          background: 'var(--bg-sidebar)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <div className="space-y-6">
          {/* Identity */}
          <div className="flex items-center gap-2.5 px-2">
            <div
              className="w-9 h-9 rounded-full flex items-center justify-center font-bold text-xs shrink-0"
              style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
            >
              {(myProfile.displayName || 'F')[0].toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold truncate">{myProfile.displayName}</p>
              <p className="text-[11px] flex items-center gap-1" style={{ color: 'var(--text-muted)' }}>
                {syncStatus === 'Cloud Synced' ? (
                  <Cloud className="w-3 h-3 shrink-0" style={{ color: 'var(--success)' }} />
                ) : syncStatus === 'Syncing...' ? (
                  <RefreshCw className="w-3 h-3 shrink-0 animate-spin" style={{ color: 'var(--accent)' }} />
                ) : (
                  <HardDrive className="w-3 h-3 shrink-0" style={{ color: 'var(--warning)' }} />
                )}
                <span className="truncate">{syncStatus}</span>
              </p>
            </div>
          </div>

          {/* Clean Borderless Nav Links */}
          <nav className="space-y-5" aria-label="Primary navigation">
            {NAV_GROUPS.map((group) => (
              <div key={group.title} className="space-y-0.5">
                <p
                  className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-[0.14em]"
                  style={{ color: 'var(--text-muted)' }}
                >
                  {group.title}
                </p>
                {group.items.map((item) => {
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onSelectTab(item.id)}
                      className="tactile-btn w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-[13px] font-medium"
                      style={
                        active
                          ? {
                              background: 'var(--bg-surface)',
                              color: 'var(--text-primary)',
                              fontWeight: 600,
                              boxShadow: '0 2px 8px rgba(24, 36, 30, 0.05)',
                            }
                          : { color: 'var(--text-muted)' }
                      }
                    >
                      <item.icon
                        className="w-4 h-4 shrink-0"
                        style={{ color: active ? 'var(--accent)' : 'var(--text-muted)' }}
                      />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
            ))}
          </nav>
        </div>

        {/* BOTTOM SQUAD (N/3) + SETTINGS + SIGN OUT */}
        <div className="pt-4 mt-5 border-t space-y-2.5" style={{ borderColor: 'var(--border-subtle)' }}>
          <div className="flex items-center justify-between px-2">
            <button
              type="button"
              onClick={() => onSelectTab('squad')}
              className="text-[10px] font-semibold uppercase tracking-[0.14em] flex items-center gap-1.5"
              style={{ color: activeTab === 'squad' ? 'var(--accent)' : 'var(--text-muted)' }}
            >
              <Users className="w-3.5 h-3.5" />
              SQUAD ({orderedMembers.length}/3)
            </button>
            <button
              type="button"
              onClick={() => onSelectTab('squad')}
              className="text-[11px] font-medium hover:underline"
              style={{ color: 'var(--accent)' }}
            >
              Curve
            </button>
          </div>

          <div className="space-y-1">
            {[0, 1, 2].map((slotIdx) => {
              const uid = orderedMembers[slotIdx];
              if (!uid) {
                return (
                  <button
                    key={`slot-${slotIdx}`}
                    type="button"
                    onClick={() => onSelectTab('squad')}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-xl border border-dashed text-xs transition hover:opacity-90"
                    style={{ borderColor: 'var(--border-strong)', color: 'var(--text-muted)' }}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Invite Friend</span>
                  </button>
                );
              }
              const ds = datasetsByUser[uid];
              const name = ds?.profile.displayName || 'Founder';
              const corePct = evaluateDay(getDayLogSafe(ds?.logsByDate, selectedDate)).corePct;
              const selected = viewingUserId === uid;
              return (
                <button
                  key={uid}
                  type="button"
                  onClick={() => setViewingUserId(uid)}
                  className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl text-xs transition"
                  style={
                    selected
                      ? {
                          background: 'var(--bg-surface)',
                          color: 'var(--text-primary)',
                          boxShadow: '0 2px 6px rgba(24,36,30,0.05)',
                        }
                      : { color: 'var(--text-muted)' }
                  }
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-5 h-5 rounded-full text-[10px] font-bold flex items-center justify-center shrink-0"
                      style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
                    >
                      {name[0].toUpperCase()}
                    </span>
                    <span className="truncate font-medium">
                      {name} {uid === currentUserId ? '(You)' : ''}
                    </span>
                  </div>
                  <span className="text-[10px] font-bold tabular-nums" style={{ color: 'var(--accent)' }}>
                    {corePct}%
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex gap-1.5 pt-1">
            <button
              type="button"
              onClick={() => {
                setViewingUserId(currentUserId);
                onSelectTab('settings');
              }}
              className="flex-1 py-2 px-2.5 rounded-xl text-xs font-medium flex items-center justify-center gap-1.5"
              style={
                activeTab === 'settings'
                  ? { background: 'var(--accent)', color: 'var(--accent-ink)' }
                  : { background: 'var(--bg-surface)', color: 'var(--text-primary)' }
              }
            >
              <Settings className="w-3.5 h-3.5" />
              Settings
            </button>
            <button
              type="button"
              onClick={onSignOut}
              title="Log Out"
              aria-label="Log Out"
              className="py-2 px-3 rounded-xl text-xs flex items-center justify-center"
              style={{ background: 'var(--bg-surface)', color: 'var(--text-muted)' }}
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </aside>

      {/* MAIN AIRY CONTENT CANVAS */}
      <main className="flex-1 min-w-0 max-w-[1280px] mx-auto w-full px-4 sm:px-7 py-4 pb-24 lg:pb-8 flex flex-col gap-5">
        {/* MINIMAL 1-ROW HEADER (<= 48px) */}
        <header className="flex items-center justify-between gap-3 min-h-[40px]">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedDate(shiftDateStr(selectedDate, -1))}
              aria-label="Previous day"
              className="tactile-btn p-1.5 rounded-full hover:opacity-80"
              style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <label
              className="relative flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium cursor-pointer"
              style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}
            >
              <Calendar className="w-3.5 h-3.5 shrink-0 opacity-65" />
              <span className="whitespace-nowrap">{formatHumanDate(selectedDate)}</span>
              <input
                type="date"
                aria-label="Selected date"
                value={selectedDate}
                onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
                onClick={(e) => {
                  try {
                    e.currentTarget.showPicker?.();
                  } catch {
                    // Fallback to native browser date click behavior
                  }
                }}
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
              />
            </label>
            <button
              type="button"
              onClick={() => setSelectedDate(shiftDateStr(selectedDate, 1))}
              aria-label="Next day"
              className="tactile-btn p-1.5 rounded-full hover:opacity-80"
              style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
            {selectedDate !== todayStr && (
              <button
                type="button"
                onClick={() => setSelectedDate(todayStr)}
                className="tactile-btn px-2.5 py-1 rounded-full text-[11px] font-semibold"
                style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
              >
                Today
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            {/* Quick 4-World Theme Dots */}
            <div
              className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-full"
              style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}
              aria-label="Switch visual theme"
            >
              {QUICK_THEMES.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  title={`Theme: ${t.label}`}
                  aria-label={`Theme ${t.label}`}
                  onClick={() => updateProfile({ theme: t.id })}
                  className="tactile-btn w-4 h-4 rounded-full"
                  style={{
                    background: t.swatch,
                    outline: myProfile.theme === t.id ? '2px solid var(--accent)' : 'none',
                    outlineOffset: '2px',
                  }}
                />
              ))}
            </div>

            {!isReadOnly && activeTab !== 'today' && (
              <button
                type="button"
                onClick={onOpenCheckIn}
                className="tactile-btn hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold"
                style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
              >
                <Sparkles className="w-3.5 h-3.5" />
                Check-In
              </button>
            )}

            <button
              type="button"
              onClick={() => updateProfile({ soundMuted: !myProfile.soundMuted })}
              aria-label={myProfile.soundMuted ? 'Unmute chimes' : 'Mute chimes'}
              className="tactile-btn p-2 rounded-full"
              style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}
            >
              {myProfile.soundMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
            </button>
          </div>
        </header>

        {/* PERSISTENT READ-ONLY SQUAD BANNER */}
        {isReadOnly && (
          <div
            role="status"
            className="rounded-2xl border px-4 py-2.5 flex flex-wrap items-center justify-between gap-2"
            style={{
              background: 'var(--accent-soft)',
              borderColor: 'var(--accent)',
            }}
          >
            <div className="flex items-center gap-2 text-xs">
              <Eye className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
              <span>
                Viewing <strong>{activeProfile.displayName}&apos;s Dashboard</strong> (Read-Only · Database-enforced)
              </span>
            </div>
            <button
              type="button"
              onClick={() => setViewingUserId(currentUserId)}
              className="tactile-btn px-3.5 py-1 rounded-full text-xs font-bold"
              style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
            >
              Back to Mine
            </button>
          </div>
        )}

        {/* VIEW CONTENT */}
        <div className="flex-1">{children}</div>
      </main>

      {/* MOBILE BOTTOM NAV */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 border-t px-2 py-2 flex items-center justify-around"
        style={{
          background: 'var(--bg-sidebar)',
          borderColor: 'var(--border-subtle)',
          backdropFilter: 'blur(18px)',
        }}
      >
        {(
          [
            { id: 'today', label: 'Today', icon: Sun },
            { id: 'squad', label: 'Squad', icon: Users },
            { id: 'progress', label: 'Progress', icon: BarChart3 },
            { id: 'skills', label: 'Skills', icon: Cpu },
          ] as Array<{ id: NavTab; label: string; icon: typeof Sun }>
        ).map((item) => {
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onSelectTab(item.id);
                setMobileMenuOpen(false);
              }}
              className="flex flex-col items-center gap-0.5 px-2.5 py-1 rounded-xl text-[10px] font-semibold"
              style={{ color: active ? 'var(--accent)' : 'var(--text-muted)' }}
            >
              <item.icon className="w-4 h-4" />
              <span>{item.label}</span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setMobileMenuOpen((v) => !v)}
          className="flex flex-col items-center gap-0.5 px-2.5 py-1 rounded-xl text-[10px] font-semibold"
          style={{ color: mobileMenuOpen ? 'var(--accent)' : 'var(--text-muted)' }}
        >
          {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          <span>More</span>
        </button>
      </nav>

      {/* MOBILE MORE SHEET */}
      {mobileMenuOpen && (
        <div
          className="lg:hidden fixed inset-x-3 bottom-16 z-40 surface-card rounded-2xl p-4 space-y-3"
          style={{ borderColor: 'var(--border-strong)' }}
        >
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { id: 'calendar', label: 'Calendar', icon: Calendar },
                { id: 'goals', label: 'Goals', icon: Target },
                { id: 'library', label: 'Library', icon: BookMarked },
                { id: 'money', label: 'Money', icon: Wallet },
                { id: 'journal', label: 'Journal', icon: BookOpen },
                { id: 'reset', label: 'Reset', icon: RefreshCw },
                { id: 'review', label: 'Year', icon: Sparkles },
                { id: 'settings', label: 'Settings', icon: Settings },
              ] as Array<{ id: NavTab; label: string; icon: typeof Sun }>
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (item.id === 'settings') setViewingUserId(currentUserId);
                  onSelectTab(item.id);
                  setMobileMenuOpen(false);
                }}
                className="flex flex-col items-center gap-1 p-2.5 rounded-xl text-[11px] font-semibold"
                style={
                  activeTab === item.id
                    ? { background: 'var(--accent)', color: 'var(--accent-ink)' }
                    : { background: 'var(--bg-elevated)', color: 'var(--text-primary)' }
                }
              >
                <item.icon className="w-4 h-4" />
                <span>{item.label}</span>
              </button>
            ))}
            <button
              type="button"
              onClick={onSignOut}
              className="flex flex-col items-center gap-1 p-2.5 rounded-xl text-[11px] font-semibold"
              style={{ background: 'var(--bg-elevated)', color: 'var(--danger)' }}
            >
              <LogOut className="w-4 h-4" />
              <span>Log Out</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
