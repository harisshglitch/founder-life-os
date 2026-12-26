import { useCallback, useState } from 'react';
import { flushSync } from 'react-dom';
import { AppShell } from './components/AppShell';
import { AuthGate } from './components/AuthGate';
import { AuthProvider, useAuth } from './context/AuthContext';
import { WorkspaceProvider } from './context/WorkspaceContext';
import { CalendarView } from './features/calendar/CalendarView';
import { GoalsView } from './features/goals/GoalsView';
import { JournalView } from './features/journal/JournalView';
import { LibraryView } from './features/library/LibraryView';
import { MoneyView } from './features/money/MoneyView';
import { ProgressView } from './features/progress/ProgressView';
import { SundayResetView } from './features/reset/SundayResetView';
import { YearInReviewView } from './features/review/YearInReviewView';
import { SettingsView } from './features/settings/SettingsView';
import { SkillsView } from './features/skills/SkillsView';
import { SquadView } from './features/squad/SquadView';
import { NightCheckInModal } from './features/today/NightCheckInModal';
import { TodayView } from './features/today/TodayView';
import { WellnessView } from './features/wellness/WellnessView';
import type { NavTab } from './types/domain';

function AuthenticatedWorkspace({
  userId,
  displayName,
  isLocalPreview,
  onSignOut,
}: {
  userId: string;
  displayName: string;
  isLocalPreview: boolean;
  onSignOut: () => void;
}) {
  const [activeTab, setActiveTab] = useState<NavTab>('today');
  const [checkInOpen, setCheckInOpen] = useState(false);

  const handleSelectTab = useCallback((nextTab: NavTab) => {
    const doc = document as Document & { startViewTransition?: (cb: () => void) => void };
    const reduceMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (typeof doc.startViewTransition === 'function' && !reduceMotion) {
      doc.startViewTransition(() => {
        flushSync(() => setActiveTab(nextTab));
      });
    } else {
      setActiveTab(nextTab);
    }
  }, []);

  return (
    <WorkspaceProvider
      currentUserId={userId}
      initialDisplayName={displayName}
      disableCloudSync={isLocalPreview}
    >
      <AppShell
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        onOpenCheckIn={() => setCheckInOpen(true)}
        onSignOut={onSignOut}
      >
        {isLocalPreview && (
          <div
            className="mb-4 px-4 py-2 rounded-2xl border text-xs flex flex-wrap items-center justify-between gap-2"
            style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
          >
            <span style={{ color: 'var(--text-muted)' }}>
              <strong>Local Preview Mode</strong> — Changes stay on this device. Sign in with Username + Password to enable cloud memory and your 3-friend squad.
            </span>
            <button
              type="button"
              onClick={onSignOut}
              className="px-3 py-1 rounded-full text-[11px] font-bold"
              style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
            >
              Sign In
            </button>
          </div>
        )}

        {activeTab === 'today' && (
          <TodayView
            onOpenCheckIn={() => setCheckInOpen(true)}
            onOpenSkills={() => handleSelectTab('skills')}
            onOpenLibrary={() => handleSelectTab('library')}
          />
        )}
        {activeTab === 'calendar' && <CalendarView />}
        {activeTab === 'skills' && <SkillsView />}
        {activeTab === 'wellness' && <WellnessView />}
        {activeTab === 'goals' && <GoalsView />}
        {activeTab === 'progress' && <ProgressView />}
        {activeTab === 'reset' && <SundayResetView />}
        {activeTab === 'review' && <YearInReviewView />}
        {activeTab === 'library' && <LibraryView />}
        {activeTab === 'money' && <MoneyView />}
        {activeTab === 'journal' && <JournalView />}
        {activeTab === 'squad' && <SquadView onViewToday={() => handleSelectTab('today')} />}
        {activeTab === 'settings' && <SettingsView />}
      </AppShell>

      <NightCheckInModal open={checkInOpen} onClose={() => setCheckInOpen(false)} />
    </WorkspaceProvider>
  );
}

function AppRouter() {
  const {
    user,
    loading,
    googleEnabled,
    authError,
    authNotice,
    signInWithGoogle,
    signInWithCredentials,
    signUpWithCredentials,
    signOut,
    clearMessages,
  } = useAuth();
  const [localPreview, setLocalPreview] = useState(false);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-xs" style={{ color: 'var(--text-muted)' }}>
        Loading Founder Life OS...
      </div>
    );
  }

  if (user) {
    const meta = user.user_metadata as Record<string, unknown> | undefined;
    const displayName =
      (typeof meta?.full_name === 'string' && meta.full_name) ||
      (typeof meta?.name === 'string' && meta.name) ||
      (typeof meta?.display_name === 'string' && meta.display_name) ||
      user.email?.split('@')[0] ||
      'Founder';

    return (
      <AuthenticatedWorkspace
        userId={user.id}
        displayName={displayName}
        isLocalPreview={false}
        onSignOut={() => void signOut()}
      />
    );
  }

  if (localPreview) {
    return (
      <AuthenticatedWorkspace
        userId="local-preview-founder"
        displayName="Founder"
        isLocalPreview
        onSignOut={() => setLocalPreview(false)}
      />
    );
  }

  return (
    <AuthGate
      authError={authError}
      authNotice={authNotice}
      googleEnabled={googleEnabled}
      onGoogleSignIn={signInWithGoogle}
      onCredentialsSignIn={signInWithCredentials}
      onCredentialsSignUp={signUpWithCredentials}
      onClearMessages={clearMessages}
      onEnterLocalPreview={() => setLocalPreview(true)}
    />
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppRouter />
    </AuthProvider>
  );
}
