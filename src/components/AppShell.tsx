import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  BookMarked,
  BookOpen,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Cloud,
  Eye,
  HardDrive,
  Heart,
  Link2,
  LogOut,
  Menu,
  MoreHorizontal,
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
import { resolveWorldImageFile, THEMES_META } from '../lib/constants';
import { getRoomCustomMode, getSkyOverrideDay, resolveSkyPhase, setRoomCustomMode, todayDateStr } from '../lib/dates';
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

const QUICK_THEMES: Array<{ id: ThemeId; label: string; swatches: [string, string, string] }> =
  THEMES_META.map((t) => ({ id: t.id, label: t.name, swatches: t.swatches }));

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
    lastSyncedAt,
    syncError,
    refreshAll,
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

  const [railExpanded, setRailExpanded] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [clockTick, setClockTick] = useState(0);
  const moreMenuRef = useRef<HTMLDivElement | null>(null);

  const worldScene = myProfile.worldScene || 'fuji';
  const skyMode = myProfile.skyMode || 'auto';

  // Keep live local clock ticking every 30s and on tab wake/focus so sky + greeting shift automatically all day
  useEffect(() => {
    const bump = () => setClockTick((t) => t + 1);
    const id = window.setInterval(bump, 30_000);
    const onVis = () => {
      if (document.visibilityState === 'visible') bump();
    };
    window.addEventListener('focus', bump);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.clearInterval(id);
      window.removeEventListener('focus', bump);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);

  // Automatically restore live clock ("auto") each new day so a manual sky preview never traps tomorrow in night mode
  useEffect(() => {
    if (skyMode === 'auto') return;
    if (getSkyOverrideDay() !== todayDateStr()) {
      updateProfile({ skyMode: 'auto' });
    }
  }, [skyMode, clockTick, updateProfile]);

  const resolvedSky = useMemo(() => resolveSkyPhase(skyMode), [skyMode, clockTick]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-theme', myProfile.theme || 'meadow');
    root.setAttribute('data-world', worldScene);
    root.setAttribute('data-sky', resolvedSky);
    root.setAttribute('data-room-custom', getRoomCustomMode() ? 'true' : 'false');
  }, [myProfile.theme, worldScene, resolvedSky]);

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

  const orderedMembers = useMemo(() => {
    const others = squadMembers
      .map((m) => m.userId)
      .filter((uid) => uid !== currentUserId)
      .slice(0, 2);
    return [currentUserId, ...others];
  }, [squadMembers, currentUserId]);

  // Lifetime XP is always the signed-in founder's own progress
  const xpStats = useMemo(() => {
    const xp = Object.keys(myData.logsByDate).reduce((sum, dStr) => {
      return sum + evaluateDay(getDayLogSafe(myData.logsByDate, dStr)).metCount * 15;
    }, 0);
    return { xp, level: Math.max(1, Math.floor(xp / 100) + 1) };
  }, [myData.logsByDate]);

  const isMoreActive = !PRIMARY_NAV_ITEMS.some((p) => p.matchTabs.includes(activeTab));

  return (
    <div className="min-h-screen w-full flex">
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

      {/* SOFTHOUR SLIM COLLAPSIBLE LEFT ICON RAIL (DESKTOP lg+) */}
      <aside
        className={`hidden lg:flex flex-col justify-between sticky top-0 h-screen shrink-0 border-r backdrop-blur-xl z-40 transition-all duration-300 ${
          railExpanded ? 'w-[196px] px-3' : 'w-[62px] px-2'
        } py-3`}
        style={{
          background: 'var(--bg-sidebar)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <div className="flex flex-col gap-2">
          {/* Top Brand + Collapse Chevron */}
          <div className={`flex items-center ${railExpanded ? 'justify-between px-1' : 'flex-col gap-2'}`}>
            <button
              type="button"
              onClick={() => onSelectTab('today')}
              title="Founder Life OS"
              className="tactile-btn flex items-center gap-2 text-left min-w-0"
            >
              <span
                className="w-9 h-9 rounded-xl flex items-center justify-center font-bold text-xs shadow-sm shrink-0"
                style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
              >
                {(myProfile.displayName || 'F')[0].toUpperCase()}
              </span>
              {railExpanded && (
                <span className="leading-tight truncate">
                  <span className="block text-xs font-semibold tracking-tight truncate">Founder Life OS</span>
                  <span className="flex items-center gap-1 text-[10px]" style={{ color: 'var(--text-muted)' }}>
                    {syncStatus === 'Cloud Synced' ? (
                      <Cloud className="w-2.5 h-2.5" style={{ color: 'var(--success)' }} />
                    ) : syncStatus === 'Syncing...' ? (
                      <RefreshCw className="w-2.5 h-2.5 animate-spin" style={{ color: 'var(--accent)' }} />
                    ) : (
                      <HardDrive className="w-2.5 h-2.5" style={{ color: 'var(--warning)' }} />
                    )}
                    <span className="truncate">{syncStatus}</span>
                  </span>
                </span>
              )}
            </button>

            <button
              type="button"
              aria-label={railExpanded ? 'Collapse sidebar' : 'Expand sidebar'}
              title={railExpanded ? 'Collapse sidebar' : 'Expand sidebar'}
              onClick={() => setRailExpanded((v) => !v)}
              className="tactile-btn w-7 h-7 rounded-lg flex items-center justify-center border"
              style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
            >
              {railExpanded ? <ChevronLeft className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
            </button>
          </div>

          {/* Quick + 60s Check-In Trigger (matches SoftHour golden '+' at top of rail) */}
          {!isReadOnly && (
            <button
              type="button"
              onClick={onOpenCheckIn}
              aria-label="60s Check-In"
              title="60s Night Check-In"
              className={`tactile-btn h-9 rounded-xl flex items-center justify-center gap-2 font-semibold text-xs shadow-sm ${
                railExpanded ? 'px-3 justify-start' : 'w-9 mx-auto'
              }`}
              style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
            >
              <Plus className="w-4 h-4 shrink-0" />
              {railExpanded && <span>60s Check-In</span>}
            </button>
          )}

          {/* Primary Navigation (exact 5 buttons: Today, Tracking, Library & Skills, Squad, More) */}
          <nav aria-label="Primary navigation" className="flex flex-col gap-1 pt-1">
            {PRIMARY_NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = item.matchTabs.includes(activeTab);
              return (
                <button
                  key={item.id}
                  type="button"
                  title={item.label}
                  aria-label={item.label}
                  onClick={() => {
                    setMoreMenuOpen(false);
                    onSelectTab(item.id);
                  }}
                  className={`tactile-btn h-9 rounded-xl flex items-center gap-2.5 text-xs font-medium ${
                    railExpanded ? 'px-2.5 justify-start' : 'w-9 mx-auto justify-center'
                  }`}
                  style={
                    active
                      ? { background: 'var(--accent-soft)', color: 'var(--accent)', fontWeight: 600 }
                      : { color: 'var(--text-muted)' }
                  }
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  {railExpanded && <span className="truncate">{item.label}</span>}
                </button>
              );
            })}

            <div ref={moreMenuRef} className="relative">
              <button
                type="button"
                aria-label="More"
                title="More modules"
                aria-expanded={moreMenuOpen}
                aria-haspopup="menu"
                onClick={() => setMoreMenuOpen((v) => !v)}
                className={`tactile-btn h-9 rounded-xl flex items-center gap-2.5 text-xs font-medium ${
                  railExpanded ? 'w-full px-2.5 justify-start' : 'w-9 mx-auto justify-center'
                }`}
                style={
                  isMoreActive || moreMenuOpen
                    ? { background: 'var(--accent-soft)', color: 'var(--accent)', fontWeight: 600 }
                    : { color: 'var(--text-muted)' }
                }
              >
                <MoreHorizontal className="w-4 h-4 shrink-0" />
                {railExpanded && <span>More</span>}
              </button>

              {moreMenuOpen && (
                <div
                  role="menu"
                  className="drawer-reveal absolute left-full top-0 ml-2.5 w-56 rounded-2xl border p-2 grid grid-cols-2 gap-1 shadow-2xl z-50"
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

          {/* Direct Quick-Access Module Icons below subtle divider (Calendar, Goals, Money, Journal, Wellness, Reset, Year) */}
          <div className="my-1 border-t" style={{ borderColor: 'var(--border-subtle)' }} />
          <div className="flex flex-col gap-0.5 overflow-y-auto custom-scroll">
            {MORE_NAV_ITEMS.filter((m) => m.id !== 'settings').map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={`rail-${item.id}`}
                  type="button"
                  title={item.label}
                  aria-label={item.label}
                  onClick={() => onSelectTab(item.id)}
                  className={`tactile-btn h-8 rounded-xl flex items-center gap-2.5 text-[11px] font-medium ${
                    railExpanded ? 'px-2.5 justify-start' : 'w-9 mx-auto justify-center'
                  }`}
                  style={
                    active
                      ? { background: 'var(--accent-soft)', color: 'var(--accent)', fontWeight: 600 }
                      : { color: 'var(--text-muted)' }
                  }
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  {railExpanded && <span className="truncate">{item.label}</span>}
                </button>
              );
            })}
          </div>
        </div>

        {/* Bottom Utility Icons: Sound, Settings, Log Out */}
        <div className="flex flex-col gap-1 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
          <button
            type="button"
            onClick={() => updateProfile({ soundMuted: !myProfile.soundMuted })}
            aria-label={myProfile.soundMuted ? 'Unmute chimes' : 'Mute chimes'}
            title={myProfile.soundMuted ? 'Unmute chimes' : 'Mute chimes'}
            className={`tactile-btn h-8 rounded-xl flex items-center gap-2.5 text-[11px] ${
              railExpanded ? 'px-2.5 justify-start' : 'w-9 mx-auto justify-center'
            }`}
            style={{ color: 'var(--text-muted)' }}
          >
            {myProfile.soundMuted ? <VolumeX className="w-3.5 h-3.5 shrink-0" /> : <Volume2 className="w-3.5 h-3.5 shrink-0" />}
            {railExpanded && <span>{myProfile.soundMuted ? 'Muted' : 'Sound on'}</span>}
          </button>

          <button
            type="button"
            onClick={() => {
              setViewingUserId(currentUserId);
              onSelectTab('settings');
            }}
            aria-label="Settings"
            title="Settings & Backup"
            className={`tactile-btn h-8 rounded-xl flex items-center gap-2.5 text-[11px] ${
              railExpanded ? 'px-2.5 justify-start' : 'w-9 mx-auto justify-center'
            }`}
            style={
              activeTab === 'settings'
                ? { background: 'var(--accent-soft)', color: 'var(--accent)', fontWeight: 600 }
                : { color: 'var(--text-muted)' }
            }
          >
            <Settings className="w-3.5 h-3.5 shrink-0" />
            {railExpanded && <span>Settings</span>}
          </button>

          <button
            type="button"
            onClick={onSignOut}
            aria-label="Log Out"
            title="Log Out"
            className={`tactile-btn h-8 rounded-xl flex items-center gap-2.5 text-[11px] ${
              railExpanded ? 'px-2.5 justify-start' : 'w-9 mx-auto justify-center'
            }`}
            style={{ color: 'var(--text-muted)' }}
          >
            <LogOut className="w-3.5 h-3.5 shrink-0" />
            {railExpanded && <span>Log Out</span>}
          </button>
        </div>
      </aside>

      {/* RIGHT MAIN CONTENT COLUMN */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* COMPACT MOBILE TOP BAR (< lg) */}
        <header
          className="lg:hidden sticky top-0 z-30 border-b backdrop-blur-xl px-3.5 h-[50px] flex items-center justify-between gap-2"
          style={{ background: 'var(--bg-sidebar)', borderColor: 'var(--border-subtle)' }}
        >
          <button
            type="button"
            onClick={() => onSelectTab('today')}
            className="flex items-center gap-2 min-w-0"
          >
            <span
              className="w-7 h-7 rounded-lg flex items-center justify-center font-bold text-xs shrink-0"
              style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
            >
              {(myProfile.displayName || 'F')[0].toUpperCase()}
            </span>
            <span className="text-xs font-semibold truncate">Founder Life OS</span>
          </button>

          <div className="flex items-center gap-1.5">
            <span
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] font-semibold tabular-nums"
              style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
            >
              Lv.{xpStats.level}
            </span>
            <button
              type="button"
              onClick={() => {
                setViewingUserId(currentUserId);
                onSelectTab('settings');
              }}
              aria-label="Settings"
              className="p-1.5 rounded-full border"
              style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
            >
              <Settings className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onSignOut}
              aria-label="Log Out"
              className="p-1.5 rounded-full border"
              style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        </header>

        {/* AIRY CENTERED SOFTHOUR WORKSPACE CANVAS */}
        <main className="flex-1 min-w-0 max-w-[1260px] mx-auto w-full px-3.5 sm:px-6 pt-3.5 pb-24 lg:pb-12 flex flex-col gap-4">
          {/* SLIM 1-ROW SQUAD + SYNC + LEVEL UTILITY BAR */}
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

            <div className="hidden sm:flex items-center gap-2">
              <button
                type="button"
                aria-label="Sync now"
                title={
                  syncError
                    ? `Sync issue: ${syncError} · Click to retry`
                    : lastSyncedAt
                      ? `${syncStatus} (${new Date(lastSyncedAt).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}) · Click to refresh squad`
                      : `${syncStatus} · Click to sync now`
                }
                onClick={() => {
                  void refreshAll().then(() => {
                    showToast('Synced latest squad updates.');
                  });
                }}
                className="tactile-btn inline-flex items-center gap-1 px-2 py-1 rounded-full text-[11px] hover:opacity-90"
                style={{ color: 'var(--text-muted)' }}
              >
                {syncStatus === 'Cloud Synced' ? (
                  <Cloud className="w-3 h-3" style={{ color: 'var(--success)' }} />
                ) : syncStatus === 'Syncing...' ? (
                  <RefreshCw className="w-3 h-3 animate-spin" style={{ color: 'var(--accent)' }} />
                ) : (
                  <HardDrive className="w-3 h-3" style={{ color: 'var(--warning)' }} />
                )}
                <span>{syncStatus}</span>
              </button>

              <span
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-semibold tabular-nums"
                style={{
                  background: 'var(--bg-surface)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
                title="Lifetime habit experience"
              >
                <Sparkles className="w-3 h-3" style={{ color: 'var(--accent)' }} />
                Lv.{xpStats.level} · {xpStats.xp} XP
              </span>

              {worldScene === 'meadow' && (
                <div
                  className="flex items-center gap-1.5 px-2 py-1 rounded-full border"
                  style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
                  aria-label="Switch visual theme"
                >
                  {QUICK_THEMES.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      title={`Room: ${t.label}`}
                      aria-label={`Theme ${t.label}`}
                      onClick={() => {
                        setRoomCustomMode(true);
                        updateProfile({ theme: t.id });
                      }}
                      className="tactile-btn w-3.5 h-3.5 rounded-full"
                      style={{
                        background: `conic-gradient(from 210deg, ${t.swatches[0]} 0% 40%, ${t.swatches[1]} 40% 70%, ${t.swatches[2]} 70% 100%)`,
                        outline: myProfile.theme === t.id ? '2px solid var(--accent)' : 'none',
                        outlineOffset: '2px',
                      }}
                    />
                  ))}
                </div>
              )}
            </div>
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

          {/* MULTI-PAGE ATMOSPHERIC WORLD HORIZON RIBBON (SoftHour "Night-blue pages" 00:04) */}
          {activeTab !== 'today' && (
            <div
              aria-hidden="true"
              className="relative -mb-6 h-[74px] rounded-[22px] overflow-hidden border pointer-events-none select-none"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <img
                src={`${import.meta.env.BASE_URL}${resolveWorldImageFile(worldScene, resolvedSky)}`}
                alt=""
                className="w-full h-full object-cover opacity-80"
                style={{
                  objectPosition: worldScene === 'fuji' ? '50% 34%' : '50% 50%',
                }}
              />
              <div
                className="absolute inset-0"
                style={{
                  background:
                    'linear-gradient(180deg, rgba(16,22,42,0.18) 0%, var(--bg-canvas) 100%)',
                }}
              />
            </div>
          )}

          {/* VIEW CONTENT */}
          <div className="flex-1 relative z-10">{children}</div>
        </main>
      </div>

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
          <div className="grid grid-cols-4 gap-2">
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
