import { lazy, Suspense, useCallback, useState } from 'react';
import { flushSync } from 'react-dom';
import { AppShell } from './components/AppShell';
import { AuthGate } from './components/AuthGate';
import { AuthProvider, useAuth } from './context/AuthContext';
import { WorkspaceProvider } from './context/WorkspaceContext';
import { NightCheckInModal } from './features/today/NightCheckInModal';
import { TodayView } from './features/today/TodayView';
import type { NavTab } from './types/domain';

// Today is the landing view and stays in the main bundle; every other tab is code-split.
const CalendarView = lazy(() => import('./features/calendar/CalendarView').then((m) => ({ default: m.CalendarView })));
const GoalsView = lazy(() => import('./features/goals/GoalsView').then((m) => ({ default: m.GoalsView })));
const JournalView = lazy(() => import('./features/journal/JournalView').then((m) => ({ default: m.JournalView })));
const LibrarySkillsView = lazy(() =>
  import('./features/library/LibrarySkillsView').then((m) => ({ default: m.LibrarySkillsView }))
);
const MoneyView = lazy(() => import('./features/money/MoneyView').then((m) => ({ default: m.MoneyView })));
const ProgressView = lazy(() => import('./features/progress/ProgressView').then((m) => ({ default: m.ProgressView })));
const SundayResetView = lazy(() =>
  import('./features/reset/SundayResetView').then((m) => ({ default: m.SundayResetView }))
);
const YearInReviewView = lazy(() =>
  import('./features/review/YearInReviewView').then((m) => ({ default: m.YearInReviewView }))
);
const SettingsView = lazy(() => import('./features/settings/SettingsView').then((m) => ({ default: m.SettingsView })));
const SquadView = lazy(() => import('./features/squad/SquadView').then((m) => ({ default: m.SquadView })));
const WellnessView = lazy(() => import('./features/wellness/WellnessView').then((m) => ({ default: m.WellnessView })));

function ViewFallback() {
  return (
    <div role="status" className="py-16 text-center text-xs" style={{ color: 'var(--text-muted)' }}>
      Loading...
    </div>
  );
}

function AuthenticatedWorkspace({
  userId,
  displayName,
  isLocalPreview,
  onSignOut,
  onChangePassword,
}: {
  userId: string;
  displayName: string;
  isLocalPreview: boolean;
  onSignOut: () => void;
  onChangePassword?: (newPassword: string) => Promise<{ ok: boolean; error?: string }>;
}) {
  const [activeTab, setActiveTab] = useState<NavTab>('today');
  const [checkInOpen, setCheckInOpen] = useState(false);

  const handleSelectTab = useCallback((nextTab: NavTab) => {
    const doc = document as Document & {
      startViewTransition?: (cb: () => void) => {
        ready?: Promise<void>;
        finished?: Promise<void>;
        updateCallbackDone?: Promise<void>;
      };
    };
    const reduceMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (typeof doc.startViewTransition === 'function' && !reduceMotion) {
      const vt = doc.startViewTransition(() => {
        flushSync(() => setActiveTab(nextTab));
      });
      vt?.ready?.catch(() => undefined);
      vt?.finished?.catch(() => undefined);
      vt?.updateCallbackDone?.catch(() => undefined);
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
            onOpenCalendar={() => handleSelectTab('calendar')}
            onOpenGoals={() => handleSelectTab('goals')}
            onOpenProgress={() => handleSelectTab('progress')}
          />
        )}
        <Suspense fallback={<ViewFallback />}>
          {activeTab === 'calendar' && <CalendarView />}
          {(activeTab === 'library' || activeTab === 'skills') && <LibrarySkillsView />}
          {activeTab === 'wellness' && <WellnessView onOpenLibrary={() => handleSelectTab('library')} />}
          {activeTab === 'goals' && <GoalsView />}
          {activeTab === 'progress' && <ProgressView />}
          {activeTab === 'reset' && <SundayResetView />}
          {activeTab === 'review' && <YearInReviewView />}
          {activeTab === 'money' && <MoneyView />}
          {activeTab === 'journal' && <JournalView />}
          {activeTab === 'squad' && <SquadView onViewToday={() => handleSelectTab('today')} />}
          {activeTab === 'settings' && <SettingsView onChangePassword={onChangePassword} />}
        </Suspense>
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
    updatePassword,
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
        key={user.id}
        userId={user.id}
        displayName={displayName}
        isLocalPreview={false}
        onSignOut={() => void signOut()}
        onChangePassword={updatePassword}
      />
    );
  }

  if (localPreview) {
    return (
      <AuthenticatedWorkspace
        key="local-preview-founder"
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
