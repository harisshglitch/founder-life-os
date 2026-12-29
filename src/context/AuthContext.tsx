import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { normalizeAuthIdentifier } from '../lib/authIdentifiers';
import { idbClearAll } from '../lib/idbCache';
import { clearPendingJoinCode } from '../lib/inviteLinks';
import {
  isSupabaseConfigured,
  supabase,
  SUPABASE_ANON_KEY,
  SUPABASE_PROJECT_REF,
  SUPABASE_URL,
} from '../lib/supabase';

export interface AuthContextValue {
  user: User | null;
  session: Session | null;
  loading: boolean;
  googleEnabled: boolean;
  authError: string | null;
  authNotice: string | null;
  isConfigured: boolean;
  signInWithGoogle: () => Promise<void>;
  signInWithCredentials: (identifier: string, password: string) => Promise<boolean>;
  signUpWithCredentials: (
    displayName: string,
    identifier: string,
    password: string,
    inviteCode?: string
  ) => Promise<boolean>;
  updatePassword: (newPassword: string) => Promise<{ ok: boolean; error?: string }>;
  signOut: () => Promise<void>;
  clearMessages: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function mapAuthError(rawMessage: string): string {
  const msg = rawMessage || 'Authentication error. Please try again.';
  const lower = msg.toLowerCase();
  if (lower.includes('provider is not enabled') || lower.includes('unsupported provider')) {
    const dashUrl = SUPABASE_PROJECT_REF
      ? `https://supabase.com/dashboard/project/${SUPABASE_PROJECT_REF}/auth/providers`
      : 'Supabase Dashboard → Authentication → Providers';
    return `Google Sign-In is not enabled in Supabase yet. Paste your Google OAuth Client ID and Secret at ${dashUrl}, or sign in with Username + Password above.`;
  }
  if (lower.includes('email_address_not_authorized')) {
    return 'Email confirmation is enabled in Supabase. Use Create Account with an Invite Link + Email/Username & Password.';
  }
  if (lower.includes('email not confirmed')) {
    return 'This account is waiting for email confirmation. Create a new account through your Squad Invite Link.';
  }
  if (lower.includes('invalid login credentials')) {
    return 'Incorrect username/email or password. Check your details or switch to Create Account.';
  }
  if (lower.includes('user already registered') || lower.includes('already exists')) {
    return 'An account with this username or email already exists. Switch to Sign In.';
  }
  return msg;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [googleEnabled, setGoogleEnabled] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }

    let mounted = true;
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timeoutId = ctrl ? window.setTimeout(() => ctrl.abort(), 6000) : null;

    if (SUPABASE_URL && SUPABASE_ANON_KEY && typeof fetch === 'function') {
      fetch(`${SUPABASE_URL}/auth/v1/settings`, {
        headers: { apikey: SUPABASE_ANON_KEY },
        signal: ctrl?.signal,
      })
        .then((res) => (res.ok ? res.json() : null))
        .then((data: { external?: { google?: boolean } } | null) => {
          if (mounted) {
            setGoogleEnabled(Boolean(data?.external?.google));
          }
        })
        .catch(() => {
          if (mounted) setGoogleEnabled(false);
        })
        .finally(() => {
          if (timeoutId !== null) window.clearTimeout(timeoutId);
        });
    }

    supabase.auth
      .getSession()
      .then(({ data, error }) => {
        if (!mounted) return;
        if (error) setAuthError(mapAuthError(error.message));
        setSession(data.session ?? null);
        setLoading(false);
      })
      .catch(() => {
        if (mounted) setLoading(false);
      });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!mounted) return;
      setSession(nextSession ?? null);
      setLoading(false);
    });

    return () => {
      mounted = false;
      ctrl?.abort();
      if (timeoutId !== null) window.clearTimeout(timeoutId);
      sub.subscription.unsubscribe();
    };
  }, []);

  const clearMessages = useCallback(() => {
    setAuthError(null);
    setAuthNotice(null);
  }, []);

  const signInWithGoogle = useCallback(async () => {
    clearMessages();
    if (!supabase) {
      setAuthError('Supabase environment variables are not configured.');
      return;
    }
    if (!googleEnabled) {
      setAuthError(mapAuthError('Unsupported provider: provider is not enabled'));
      return;
    }
    const redirectTo = new URL(import.meta.env.BASE_URL || '/', window.location.origin).toString();
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo,
      },
    });
    if (error) {
      setAuthError(mapAuthError(error.message));
    }
  }, [clearMessages, googleEnabled]);

  const signInWithCredentials = useCallback(
    async (identifier: string, password: string): Promise<boolean> => {
      clearMessages();
      if (!supabase) {
        setAuthError('Supabase environment variables are not configured.');
        return false;
      }
      const norm = normalizeAuthIdentifier(identifier);
      if (!norm.ok) {
        setAuthError(norm.error);
        return false;
      }

      const { error } = await supabase.auth.signInWithPassword({
        email: norm.email,
        password,
      });
      if (!error) {
        return true;
      }

      // If the user typed a username (without @) and registered originally with a real email,
      // resolve and authenticate privately through the server Edge Function without exposing their email.
      if (!identifier.includes('@') && SUPABASE_URL && SUPABASE_ANON_KEY && typeof fetch === 'function') {
        try {
          const res = await fetch(`${SUPABASE_URL}/functions/v1/register-founder`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              apikey: SUPABASE_ANON_KEY,
            },
            body: JSON.stringify({
              action: 'signin_username',
              identifier: identifier.trim(),
              password,
            }),
          });
          const payload = (await res.json().catch(() => ({}))) as {
            ok?: boolean;
            session?: { access_token: string; refresh_token: string };
            error?: string;
          };
          if (res.ok && payload.ok && payload.session) {
            const { error: setErr } = await supabase.auth.setSession(payload.session);
            if (!setErr) return true;
          }
        } catch {
          // Fall through to standard mapped error below
        }
      }

      setAuthError(mapAuthError(error.message));
      return false;
    },
    [clearMessages]
  );

  const signUpWithCredentials = useCallback(
    async (
      displayName: string,
      identifier: string,
      password: string,
      inviteCode?: string
    ): Promise<boolean> => {
      clearMessages();
      if (!supabase || !SUPABASE_URL || !SUPABASE_ANON_KEY) {
        setAuthError('Supabase environment variables are not configured.');
        return false;
      }
      const norm = normalizeAuthIdentifier(identifier);
      if (!norm.ok) {
        setAuthError(norm.error);
        return false;
      }

      try {
        const res = await fetch(`${SUPABASE_URL}/functions/v1/register-founder`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            apikey: SUPABASE_ANON_KEY,
          },
          body: JSON.stringify({
            displayName: displayName.trim(),
            identifier: identifier.trim(),
            password,
            inviteCode: inviteCode?.trim().toUpperCase() || '',
          }),
        });
        const payload = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          email?: string;
          error?: string;
        };

        if (!res.ok || !payload.ok) {
          setAuthError(mapAuthError(payload.error || 'Could not create account. Please try again.'));
          return false;
        }

        const loginEmail = payload.email || norm.email;
        const { error: signInErr } = await supabase.auth.signInWithPassword({
          email: loginEmail,
          password,
        });
        if (signInErr) {
          setAuthError(mapAuthError(signInErr.message));
          return false;
        }
        return true;
      } catch {
        setAuthError('Network error while creating your account. Check your connection and try again.');
        return false;
      }
    },
    [clearMessages]
  );

  const updatePassword = useCallback(async (newPassword: string): Promise<{ ok: boolean; error?: string }> => {
    if (!supabase) return { ok: false, error: 'Cloud authentication is not configured.' };
    if (newPassword.length < 6 || newPassword.length > 128) {
      return { ok: false, error: 'New password must be at least 6 characters.' };
    }
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) return { ok: false, error: mapAuthError(error.message) };
    return { ok: true };
  }, []);

  const signOut = useCallback(async () => {
    clearMessages();
    clearPendingJoinCode();
    await idbClearAll();
    if (!supabase) return;
    await supabase.auth.signOut();
    setSession(null);
  }, [clearMessages]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user: session?.user ?? null,
      session,
      loading,
      googleEnabled,
      authError,
      authNotice,
      isConfigured: isSupabaseConfigured,
      signInWithGoogle,
      signInWithCredentials,
      signUpWithCredentials,
      updatePassword,
      signOut,
      clearMessages,
    }),
    [
      session,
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
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
