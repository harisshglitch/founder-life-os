import { useState, type FormEvent } from 'react';
import { AlertTriangle, ChevronDown, Info, Sparkles, Users } from 'lucide-react';
import { normalizeAuthIdentifier } from '../lib/authIdentifiers';
import { peekPendingJoinCode } from '../lib/inviteLinks';
import { SUPABASE_PROJECT_REF } from '../lib/supabase';
import { SurfaceCard } from './SurfaceCard';

interface AuthGateProps {
  authError: string | null;
  authNotice: string | null;
  googleEnabled: boolean;
  onGoogleSignIn: () => Promise<void>;
  onCredentialsSignIn: (identifier: string, password: string) => Promise<boolean>;
  onCredentialsSignUp: (
    displayName: string,
    identifier: string,
    password: string,
    inviteCode?: string
  ) => Promise<boolean>;
  onClearMessages: () => void;
  onEnterLocalPreview?: () => void;
}

export function AuthGate({
  authError,
  authNotice,
  googleEnabled,
  onGoogleSignIn,
  onCredentialsSignIn,
  onCredentialsSignUp,
  onClearMessages,
  onEnterLocalPreview,
}: AuthGateProps) {
  const [inviteCode] = useState<string | null>(() => peekPendingJoinCode());
  const [mode, setMode] = useState<'login' | 'signup'>(() => (inviteCode ? 'signup' : 'login'));
  const [inviteInput, setInviteInput] = useState<string>(() => inviteCode ?? '');
  const [displayName, setDisplayName] = useState('');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const combinedError = localError || authError;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    onClearMessages();

    const norm = normalizeAuthIdentifier(identifier);
    if (!norm.ok) {
      setLocalError(norm.error);
      return;
    }
    if (password.length < 6) {
      setLocalError('Password must be at least 6 characters.');
      return;
    }

    if (mode === 'signup') {
      if (!displayName.trim()) {
        setLocalError('Enter your display name.');
        return;
      }
      if (password !== confirmPassword) {
        setLocalError('Passwords do not match.');
        return;
      }
      const cleanInvite = inviteInput.trim().toUpperCase();
      if (cleanInvite && !/^[A-Z2-9]{6}$/.test(cleanInvite)) {
        setLocalError('Squad invite code must be 6 letters/numbers, e.g. CS6GC9.');
        return;
      }
    }

    setBusy(true);
    try {
      if (mode === 'login') {
        await onCredentialsSignIn(identifier, password);
      } else {
        const cleanInvite = inviteInput.trim().toUpperCase();
        await onCredentialsSignUp(displayName, identifier, password, cleanInvite || undefined);
      }
    } finally {
      setBusy(false);
    }
  };

  const callbackUrl = SUPABASE_PROJECT_REF
    ? `https://${SUPABASE_PROJECT_REF}.supabase.co/auth/v1/callback`
    : 'https://<project-ref>.supabase.co/auth/v1/callback';

  return (
    <div className="min-h-screen w-full flex items-center justify-center p-4">
      <SurfaceCard className="w-full max-w-md p-7 sm:p-9 space-y-5">
        <div className="flex items-center justify-between">
          <div
            className="w-11 h-11 rounded-2xl flex items-center justify-center shadow"
            style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
          >
            <Sparkles className="w-5 h-5" />
          </div>
          <span
            className="px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-[0.16em]"
            style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}
          >
            3-Founder Life OS
          </span>
        </div>

        <div>
          <h1 className="font-editorial text-3xl font-semibold">Founder Life OS</h1>
          <p className="text-xs mt-1.5 leading-relaxed" style={{ color: 'var(--text-muted)' }}>
            Private 3-founder habit tracker and life planner. Create your account once with an invite
            code, then sign in from any device with cloud memory.
          </p>
        </div>

        {inviteCode && (
          <div
            role="status"
            className="p-3 rounded-xl border text-xs flex items-start gap-2 leading-relaxed"
            style={{
              background: 'var(--success-soft)',
              borderColor: 'var(--success)',
              color: 'var(--text-primary)',
            }}
          >
            <Users className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--success)' }} />
            <span>
              You&apos;re invited to join the 3-Founder Squad (Code:{' '}
              <strong className="font-mono-num tracking-wider">{inviteCode}</strong>). Create your
              Username &amp; Password below to claim your seat automatically.
            </span>
          </div>
        )}

        {/* Sign In / Create Account Switcher */}
        <div
          className="grid grid-cols-2 gap-1 p-1 rounded-xl"
          style={{ background: 'var(--bg-elevated)' }}
        >
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setLocalError(null);
              onClearMessages();
            }}
            className="py-2 rounded-lg text-xs font-bold transition"
            style={
              mode === 'login'
                ? { background: 'var(--accent)', color: 'var(--accent-ink)' }
                : { color: 'var(--text-muted)' }
            }
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('signup');
              setLocalError(null);
              onClearMessages();
            }}
            className="py-2 rounded-lg text-xs font-bold transition"
            style={
              mode === 'signup'
                ? { background: 'var(--accent)', color: 'var(--accent-ink)' }
                : { color: 'var(--text-muted)' }
            }
          >
            Create Account
          </button>
        </div>

        {combinedError && (
          <div
            role="alert"
            className="p-3 rounded-xl border text-xs flex items-start gap-2 leading-relaxed"
            style={{
              background: 'rgba(197, 48, 48, 0.1)',
              borderColor: 'var(--danger)',
              color: 'var(--text-primary)',
            }}
          >
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--danger)' }} />
            <span>{combinedError}</span>
          </div>
        )}

        {authNotice && (
          <div
            role="status"
            className="p-3 rounded-xl border text-xs flex items-start gap-2 leading-relaxed"
            style={{
              background: 'var(--accent-soft)',
              borderColor: 'var(--accent)',
              color: 'var(--text-primary)',
            }}
          >
            <Info className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--accent)' }} />
            <span>{authNotice}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5" noValidate>
          {mode === 'signup' && (
            <div>
              <label
                htmlFor="auth-display-name"
                className="block text-[11px] font-semibold mb-1"
                style={{ color: 'var(--text-muted)' }}
              >
                Display Name
              </label>
              <input
                id="auth-display-name"
                type="text"
                autoComplete="name"
                placeholder="Your name"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border text-sm outline-none"
                style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
              />
            </div>
          )}

          <div>
            <label
              htmlFor="auth-identifier"
              className="block text-[11px] font-semibold mb-1"
              style={{ color: 'var(--text-muted)' }}
            >
              Username or Email
            </label>
            <input
              id="auth-identifier"
              type="text"
              autoComplete="username"
              placeholder="e.g. harissh or you@gmail.com"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border text-sm outline-none"
              style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
            />
            {mode === 'signup' && (
              <p className="text-[11px] mt-1" style={{ color: 'var(--text-muted)' }}>
                Pick a simple username (3–24 letters/numbers). Instant cloud login, no email link needed.
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="auth-password"
              className="block text-[11px] font-semibold mb-1"
              style={{ color: 'var(--text-muted)' }}
            >
              Password
            </label>
            <input
              id="auth-password"
              type="password"
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              placeholder="At least 6 characters"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border text-sm outline-none"
              style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
            />
          </div>

          {mode === 'signup' && (
            <div>
              <div className="flex items-center justify-between mb-1">
                <label
                  htmlFor="auth-invite-code"
                  className="block text-[11px] font-semibold"
                  style={{ color: 'var(--text-muted)' }}
                >
                  Squad Invite Code
                </label>
                {inviteInput.length === 6 && (
                  <span
                    className="text-[10px] font-bold px-2 py-0.5 rounded-full"
                    style={{ background: 'var(--success-soft)', color: 'var(--success)' }}
                  >
                    Invite linked
                  </span>
                )}
              </div>
              <input
                id="auth-invite-code"
                type="text"
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                maxLength={6}
                placeholder="e.g. CS6GC9"
                value={inviteInput}
                onChange={(e) =>
                  setInviteInput(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6))
                }
                className="w-full px-3.5 py-2.5 rounded-xl border text-sm font-mono-num tracking-[0.2em] uppercase outline-none"
                style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
              />
              <p className="text-[11px] mt-1" style={{ color: 'var(--text-muted)' }}>
                Required to join an existing squad. Opening a friend&apos;s invite link fills this in.
              </p>
            </div>
          )}

          {mode === 'signup' && (
            <div>
              <label
                htmlFor="auth-confirm-password"
                className="block text-[11px] font-semibold mb-1"
                style={{ color: 'var(--text-muted)' }}
              >
                Confirm Password
              </label>
              <input
                id="auth-confirm-password"
                type="password"
                autoComplete="new-password"
                placeholder="Repeat password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border text-sm outline-none"
                style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
              />
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full py-3 rounded-xl text-xs font-bold uppercase tracking-[0.14em] shadow transition hover:opacity-95 disabled:opacity-60"
            style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
          >
            {busy ? 'Please wait...' : mode === 'login' ? 'Sign In' : 'Create My Workspace'}
          </button>
        </form>

        {/* Google Sign-In (only active when Supabase Google OAuth is configured — never triggers raw 400 JSON) */}
        {googleEnabled ? (
          <>
            <div className="flex items-center gap-3 text-[11px]" style={{ color: 'var(--text-muted)' }}>
              <span className="h-px flex-1" style={{ background: 'var(--border-subtle)' }} />
              <span>or</span>
              <span className="h-px flex-1" style={{ background: 'var(--border-subtle)' }} />
            </div>

            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                setLocalError(null);
                onClearMessages();
                setBusy(true);
                try {
                  await onGoogleSignIn();
                } finally {
                  setBusy(false);
                }
              }}
              className="w-full py-2.5 px-4 rounded-xl border text-xs font-semibold flex items-center justify-center gap-2.5 transition hover:opacity-90 disabled:opacity-60"
              style={{
                background: 'var(--bg-elevated)',
                borderColor: 'var(--border-strong)',
                color: 'var(--text-primary)',
              }}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.44a5.5 5.5 0 0 1-2.39 3.61v3h3.87c2.26-2.08 3.57-5.15 3.57-8.64Z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3a7.17 7.17 0 0 1-10.67-3.77H1.4v3.09A12 12 0 0 0 12 24Z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.39 14.32A7.22 7.22 0 0 1 5.01 12c0-.8.14-1.59.38-2.32V6.59H1.4A12 12 0 0 0 0 12c0 1.94.46 3.77 1.4 5.41l3.99-3.09Z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.77c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.4 6.59l3.99 3.09A7.16 7.16 0 0 1 12 4.77Z"
                />
              </svg>
              Continue with Google
            </button>
          </>
        ) : (
          <details
            className="rounded-xl border px-3.5 py-2.5 text-[11px]"
            style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
          >
            <summary className="cursor-pointer font-semibold flex items-center justify-between list-none">
              <span>Google Sign-In not configured yet (optional)</span>
              <ChevronDown className="w-3.5 h-3.5 shrink-0" />
            </summary>
            <p className="mt-2 leading-relaxed">
              Username + Password above already gives you full cloud memory. To enable Google login later, paste a Google Cloud OAuth Client ID and Secret into Supabase Authentication → Providers → Google using callback{' '}
              <code className="text-[10px] break-all">{callbackUrl}</code>.
            </p>
          </details>
        )}

        <p className="text-[11px] text-center" style={{ color: 'var(--text-muted)' }}>
          Multi-year cloud memory · Invite-gated 3-founder cap · Read-only squad view enforced by the database
        </p>

        {onEnterLocalPreview && (
          <div className="pt-2 border-t text-center" style={{ borderColor: 'var(--border-subtle)' }}>
            <button
              type="button"
              onClick={onEnterLocalPreview}
              className="text-xs font-semibold hover:underline"
              style={{ color: 'var(--accent)' }}
            >
              Preview workspace locally (no account)
            </button>
          </div>
        )}
      </SurfaceCard>
    </div>
  );
}
