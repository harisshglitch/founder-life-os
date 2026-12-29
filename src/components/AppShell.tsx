import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  BarChart3,
  BookMarked,
  BookOpen,
  CalendarDays,
  Check,
  ChevronDown,
  Cloud,
  Eye,
  HardDrive,
  Heart,
  Link2,
  LogOut,
  Menu,
  Plus,
  RefreshCw,
  Settings,
  Sparkles,
  Sun,
  Target,
  TrendingUp,
  Users,
  Volume2,
  VolumeX,
  Wallet,
  X,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { copyTextReliably, playChime } from '../lib/audio';
import { buildSquadInviteUrl } from '../lib/inviteLinks';
import { evaluateDay, getDayLogSafe } from '../lib/scoring';
import type { NavTab, ThemeId } from '../types/domain';
import { ConfirmDialog } from './ConfirmDialog';
import { Toast } from './Toast';

interface AppShellProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  onOpenCheckIn: () => void;
  onSignOut: () => void;
  children: ReactNode;
}

const PRIMARY_NAV_ITEMS: Array<{
  id: NavTab;
  label: string;
  mobileLabel: string;
  matchTabs: NavTab[];
  icon: typeof Sun;
}> = [
  { id: 'today', label: 'Today', mobileLabel: 'Today', matchTabs: ['today'], icon: Sun },
  {
    id: 'progress',
    label: 'Tracking',
    mobileLabel: 'Tracking',
    matchTabs: ['progress'],
    icon: TrendingUp,
  },
  {
    id: 'library',
    label: 'Library & Skills',
    mobileLabel: 'Library',
    matchTabs: ['library', 'skills'],
    icon: BookMarked,
  },
  { id: 'squad', label: 'Squad', mobileLabel: 'Squad', matchTabs: ['squad'], icon: Users },
];

const MORE_NAV_ITEMS: Array<{ id: NavTab; label: string; icon: typeof Sun }> = [
  { id: 'calendar', label: 'Calendar', icon: CalendarDays },
  { id: 'money', label: 'Money', icon: Wallet },
  { id: 'goals', label: 'Goals', icon: Target },
  { id: 'journal', label: 'Journal', icon: BookOpen },
  { id: 'wellness', label: 'Wellness', icon: Heart },
  { id: 'reset', label: 'Reset', icon: RefreshCw },
  { id: 'review', label: 'Year', icon: Sparkles },
  { id: 'settings', label: 'Settings', icon: Settings },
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
    myProfile,
    myData,
    activeProfile,
    squad,
    squadMembers,
    datasetsByUser,
    toast,
    showToast,
    updateProfile,
    pendingSquadSwitchCode,
    confirmSquadSwitch,
    cancelSquadSwitch,
  } = useWorkspace();

  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const moreMenuRef = useRef<HTMLDivElement | null>(null);

  const handleQuickCopyInviteLink = async () => {
    if (!squad) {
      onSelectTab('squad');
      return;
    }
    const { url, isLocalOnly } = buildSquadInviteUrl(squad.code);
    const ok = await copyTextReliably(url);
    if (!ok) {
      showToast(`Could not copy automatically. Share this link: ${url}`);
      return;
    }
    playChime('tick', myProfile.soundMuted);
    setCopiedInvite(true);
    window.setTimeout(() => setCopiedInvite(false), 2200);
    showToast(
      isLocalOnly
        ? `Copied link (${squad.code}) — localhost only works on this PC until deployed online.`
        : `Invite link copied. Share it with your 2 friends to claim their seats.`
    );
  };

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', myProfile.theme || 'meadow');
  }, [myProfile.theme]);

  useEffect(() => {
    if (!moreMenuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (moreMenuRef.current && !moreMenuRef.current.contains(e.target as Node)) {
        setMoreMenuOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMoreMenuOpen(false);
    };
    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [moreMenuOpen]);

  const orderedMembers = useMemo(() => {
    const others = squadMembers
      .map((m) => m.userId)
      .filter((uid) => uid !== currentUserId)
      .slice(0, 2);
    return [currentUserId, ...others];
  }, [squadMembers, currentUserId]);

  // Lifetime XP is always the signed-in founder's own progress (never the squadmate being viewed)
  const xpStats = useMemo(() => {
    const xp = Object.keys(myData.logsByDate).reduce((sum, dStr) => {
      return sum + evaluateDay(getDayLogSafe(myData.logsByDate, dStr)).metCount * 15;
    }, 0);
    return { xp, level: Math.max(1, Math.floor(xp / 100) + 1) };
  }, [myData.logsByDate]);

  const isMoreActive =
    !PRIMARY_NAV_ITEMS.some((p) => p.matchTabs.includes(activeTab));

  return (
    <div className="min-h-screen w-full flex flex-col">
      <Toast message={toast} />

      <ConfirmDialog
        open={Boolean(pendingSquadSwitchCode)}
        title={`Switch to Squad ${pendingSquadSwitchCode ?? ''}?`}
        description={
          squad
            ? `You are currently in Squad ${squad.code}. Joining ${pendingSquadSwitchCode ?? ''} leaves it and shares read-only tracker access with the new squad. Your own data stays intact.`
            : `Joining shares read-only tracker access with Squad ${pendingSquadSwitchCode ?? ''}. Your own data stays intact.`
        }
        confirmLabel="Switch squad"
        cancelLabel="Stay here"
        onConfirm={() => void confirmSquadSwitch()}
        onClose={cancelSquadSwitch}
      />

      {/* SLEEK FULL-WIDTH FROSTED TOP NAVIGATION BAR — 5 CLEAN ITEMS: TODAY | TRACKING | LIBRARY & SKILLS | SQUAD | MORE */}
      <header
        className="sticky top-0 z-30 border-b backdrop-blur-xl"
        style={{
          background: 'var(--bg-sidebar)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <div className="max-w-[1220px] mx-auto px-3 sm:px-6 min-h-[52px] flex items-center justify-between gap-2">
          {/* Left: Brand Identity + Live Sync Status */}
          <div className="flex items-center gap-2.5 min-w-0 shrink-0">
            <button
              type="button"
              onClick={() => onSelectTab('today')}
              className="tactile-btn flex items-center gap-2 text-left"
            >
              <span
                className="w-8 h-8 rounded-xl flex items-center justify-center font-bold text-xs shadow-sm shrink-0"
                style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
              >
                {(myProfile.displayName || 'F')[0].toUpperCase()}
              </span>
              <span className="hidden xl:block leading-tight">
                <span className="block text-xs font-semibold tracking-tight">Founder Life OS</span>
                <span
                  className="flex items-center gap-1 text-[10px]"
                  style={{ color: 'var(--text-muted)' }}
                >
                  {syncStatus === 'Cloud Synced' ? (
                    <Cloud className="w-2.5 h-2.5" style={{ color: 'var(--success)' }} />
                  ) : syncStatus === 'Syncing...' ? (
                    <RefreshCw className="w-2.5 h-2.5 animate-spin" style={{ color: 'var(--accent)' }} />
                  ) : (
                    <HardDrive className="w-2.5 h-2.5" style={{ color: 'var(--warning)' }} />
                  )}
                  <span>{syncStatus}</span>
                </span>
              </span>
            </button>
          </div>

          {/* Center: Clean 4-Item Desktop Pill Bar */}
          <nav
            aria-label="Primary navigation"
            className="hidden lg:flex items-center gap-1 p-1 rounded-full border"
            style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
          >
            {PRIMARY_NAV_ITEMS.map((item) => {
              const active = item.matchTabs.includes(activeTab);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setMoreMenuOpen(false);
                    onSelectTab(item.id);
                  }}
                  className="tactile-btn px-3.5 py-1.5 rounded-full text-xs font-medium whitespace-nowrap"
                  style={
                    active
                      ? {
                          background: 'var(--accent)',
                          color: 'var(--accent-ink)',
                          fontWeight: 600,
                        }
                      : { color: 'var(--text-muted)' }
                  }
                >
                  {item.label}
                </button>
              );
            })}

            {/* 4th item: More dropdown */}
            <div ref={moreMenuRef} className="relative">
              <button
                type="button"
                aria-expanded={moreMenuOpen}
                aria-haspopup="menu"
                onClick={() => setMoreMenuOpen((v) => !v)}
                className="tactile-btn px-3.5 py-1.5 rounded-full text-xs font-medium whitespace-nowrap inline-flex items-center gap-1"
                style={
                  isMoreActive || moreMenuOpen
                    ? {
                        background: 'var(--accent)',
                        color: 'var(--accent-ink)',
                        fontWeight: 600,
                      }
                    : { color: 'var(--text-muted)' }
                }
              >
                More
                <ChevronDown className="w-3.5 h-3.5" />
              </button>

              {moreMenuOpen && (
                <div
                  role="menu"
                  className="drawer-reveal absolute right-0 mt-2 w-60 rounded-2xl border p-2 grid grid-cols-2 gap-1 shadow-xl z-50"
                  style={{
                    background: 'var(--bg-surface)',
                    borderColor: 'var(--border-strong)',
                  }}
                >
                  {MORE_NAV_ITEMS.map((item) => {
                    const Icon = item.icon;
                    const active = activeTab === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          if (item.id === 'settings') setViewingUserId(currentUserId);
                          onSelectTab(item.id);
                          setMoreMenuOpen(false);
                        }}
                        className="tactile-btn flex items-center gap-2 px-2.5 py-2 rounded-xl text-xs font-medium text-left"
                        style={
                          active
                            ? { background: 'var(--accent)', color: 'var(--accent-ink)' }
                            : { color: 'var(--text-primary)' }
                        }
                      >
                        <Icon className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </nav>

          {/* Right: Level Pill + 4 Theme Swatches + Utility Controls */}
          <div className="flex items-center gap-1.5 shrink-0">
            <span
              className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-semibold tabular-nums"
              style={{
                background: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
              title="Lifetime habit experience"
            >
              <Sparkles className="w-3 h-3" style={{ color: 'var(--accent)' }} />
              Lv.{xpStats.level}
              <span className="hidden md:inline font-normal" style={{ color: 'var(--text-muted)' }}>
                · {xpStats.xp} XP
              </span>
            </span>

            <div
              className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-full border"
              style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
              aria-label="Switch visual theme"
            >
              {QUICK_THEMES.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  title={`Theme: ${t.label}`}
                  aria-label={`Theme ${t.label}`}
                  onClick={() => updateProfile({ theme: t.id })}
                  className="tactile-btn w-3.5 h-3.5 rounded-full"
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
                aria-label="60s Check-In"
                title="60s Check-In"
                className="tactile-btn hidden xl:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-[11px] font-semibold"
                style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}
              >
                <Sparkles className="w-3 h-3" />
                Check-In
              </button>
            )}

            <button
              type="button"
              onClick={() => updateProfile({ soundMuted: !myProfile.soundMuted })}
              aria-label={myProfile.soundMuted ? 'Unmute chimes' : 'Mute chimes'}
              className="tactile-btn p-2 rounded-full border"
              style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
            >
              {myProfile.soundMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
            </button>

            <button
              type="button"
              onClick={() => {
                setViewingUserId(currentUserId);
                onSelectTab('settings');
              }}
              aria-label="Settings"
              title="Settings & Backup"
              className="tactile-btn p-2 rounded-full border"
              style={
                activeTab === 'settings'
                  ? { background: 'var(--accent)', color: 'var(--accent-ink)', borderColor: 'var(--accent)' }
                  : { background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }
              }
            >
              <Settings className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={onSignOut}
              title="Log Out"
              aria-label="Log Out"
              className="tactile-btn p-2 rounded-full border"
              style={{
                background: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-muted)',
              }}
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </header>

      {/* MAIN AIRY CENTERED WORKSPACE CANVAS */}
      <main className="flex-1 min-w-0 max-w-[1180px] mx-auto w-full px-3.5 sm:px-6 pt-4 pb-24 lg:pb-10 flex flex-col gap-4">
        {/* COMPACT 3-FOUNDER SQUAD BAR (1-TAP READ-ONLY FRIEND SWITCHING) */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => onSelectTab('squad')}
              className="tactile-btn inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[10px] font-bold uppercase tracking-[0.14em]"
              style={{
                background: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
                color: activeTab === 'squad' ? 'var(--accent)' : 'var(--text-muted)',
              }}
            >
              <Users className="w-3 h-3" />
              SQUAD ({orderedMembers.length}/3)
            </button>

            {orderedMembers.map((uid) => {
              const ds = datasetsByUser[uid];
              const name = ds?.profile.displayName || 'Founder';
              const corePct = evaluateDay(getDayLogSafe(ds?.logsByDate, selectedDate)).corePct;
              const selected = viewingUserId === uid;
              return (
                <button
                  key={uid}
                  type="button"
                  onClick={() => setViewingUserId(uid)}
                  className="tactile-btn inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-medium"
                  style={
                    selected
                      ? {
                          background: 'var(--accent-soft)',
                          borderColor: 'var(--accent)',
                          color: 'var(--text-primary)',
                        }
                      : {
                          background: 'var(--bg-surface)',
                          borderColor: 'var(--border-subtle)',
                          color: 'var(--text-muted)',
                        }
                  }
                >
                  <span
                    className="w-4 h-4 rounded-full text-[9px] font-bold flex items-center justify-center shrink-0"
                    style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
                  >
                    {name[0].toUpperCase()}
                  </span>
                  <span>
                    {name}
                    {uid === currentUserId ? ' (You)' : ''}
                  </span>
                  <span className="text-[10px] font-bold tabular-nums" style={{ color: 'var(--accent)' }}>
                    {corePct}%
                  </span>
                </button>
              );
            })}

            {orderedMembers.length < 3 && (
              <button
                type="button"
                onClick={() => void handleQuickCopyInviteLink()}
                className="tactile-btn inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-dashed text-[11px] font-medium"
                style={
                  copiedInvite
                    ? { borderColor: 'var(--success)', color: 'var(--success)', background: 'var(--success-soft)' }
                    : { borderColor: 'var(--border-strong)', color: 'var(--text-primary)', background: 'var(--bg-surface)' }
                }
              >
                {copiedInvite ? (
                  <Check className="w-3 h-3" />
                ) : squad ? (
                  <Link2 className="w-3 h-3" />
                ) : (
                  <Plus className="w-3 h-3" />
                )}
                <span>{copiedInvite ? 'Link Copied' : squad ? 'Copy Invite Link' : 'Invite Friend'}</span>
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => onSelectTab('progress')}
            className="hidden sm:inline-flex items-center gap-1 text-[11px] font-medium hover:underline"
            style={{ color: 'var(--text-muted)' }}
          >
            <BarChart3 className="w-3 h-3" style={{ color: 'var(--accent)' }} />
            Monthly Matrix &amp; Graphs
          </button>
        </div>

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

      {/* MOBILE BOTTOM NAV — 5 CLEAN ITEMS: TODAY | TRACKING | LIBRARY | SQUAD | MORE */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 border-t px-2 py-2 flex items-center justify-around"
        style={{
          background: 'var(--bg-sidebar)',
          borderColor: 'var(--border-subtle)',
          backdropFilter: 'blur(18px)',
        }}
      >
        {PRIMARY_NAV_ITEMS.map((item) => {
          const active = item.matchTabs.includes(activeTab);
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              aria-label={item.label}
              onClick={() => {
                onSelectTab(item.id);
                setMobileMenuOpen(false);
              }}
              className="flex flex-col items-center gap-0.5 px-3 py-1 rounded-xl text-[10px] font-semibold"
              style={{ color: active ? 'var(--accent)' : 'var(--text-muted)' }}
            >
              <Icon className="w-4 h-4" />
              <span>{item.mobileLabel}</span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setMobileMenuOpen((v) => !v)}
          className="flex flex-col items-center gap-0.5 px-3 py-1 rounded-xl text-[10px] font-semibold"
          style={{ color: mobileMenuOpen || isMoreActive ? 'var(--accent)' : 'var(--text-muted)' }}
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
          <div className="flex items-center justify-between px-1">
            <span className="text-[11px] font-semibold" style={{ color: 'var(--text-muted)' }}>
              Theme
            </span>
            <div className="flex items-center gap-2">
              {QUICK_THEMES.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  aria-label={`Mobile theme ${t.label}`}
                  onClick={() => updateProfile({ theme: t.id })}
                  className="w-5 h-5 rounded-full"
                  style={{
                    background: t.swatch,
                    outline: myProfile.theme === t.id ? '2px solid var(--accent)' : 'none',
                    outlineOffset: '2px',
                  }}
                />
              ))}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {MORE_NAV_ITEMS.map((item) => (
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
          </div>
        </div>
      )}
    </div>
  );
}
