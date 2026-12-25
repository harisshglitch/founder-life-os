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
import { isSupabaseConfigured, supabase, SUPABASE_PROJECT_REF } from '../lib/supabase';

export interface AuthContextValue {
  user: User | null;
  session: Session | null;
  loading: boolean;
  authError: string | null;
  authNotice: string | null;
  isConfigured: boolean;
  signInWithGoogle: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<boolean>;
  signUpWithEmail: (displayName: string, email: string, password: string) => Promise<boolean>;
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
    return `Google Sign-In is wired but not enabled in Supabase yet. Paste your Google OAuth Client ID and Secret at ${dashUrl}, or use Email + Password below in the meantime.`;
  }
  if (lower.includes('email_address_not_authorized')) {
    return 'Email confirmation is still enabled in Supabase with built-in SMTP. Turn off "Confirm email" in Supabase Authentication → Providers → Email so any email works immediately.';
  }
  if (lower.includes('email not confirmed')) {
    return 'This account is waiting for email confirmation. Turn off "Confirm email" in Supabase Authentication → Providers → Email and try again.';
  }
  if (lower.includes('invalid login credentials')) {
    return 'Incorrect email or password. Check your details or switch to Create Account.';
  }
  if (lower.includes('user already registered')) {
    return 'An account with this email already exists. Switch to Sign In.';
  }
  return msg;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }

    let mounted = true;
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
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: window.location.origin,
      },
    });
    if (error) {
      setAuthError(mapAuthError(error.message));
    }
  }, [clearMessages]);

  const signInWithEmail = useCallback(
    async (email: string, password: string): Promise<boolean> => {
      clearMessages();
      if (!supabase) {
        setAuthError('Supabase environment variables are not configured.');
        return false;
      }
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (error) {
        setAuthError(mapAuthError(error.message));
        return false;
      }
      return true;
    },
    [clearMessages]
  );

  const signUpWithEmail = useCallback(
    async (displayName: string, email: string, password: string): Promise<boolean> => {
      clearMessages();
      if (!supabase) {
        setAuthError('Supabase environment variables are not configured.');
        return false;
      }
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: {
            display_name: displayName.trim() || 'Founder',
          },
        },
      });
      if (error) {
        setAuthError(mapAuthError(error.message));
        return false;
      }
      if (!data.session) {
        setAuthNotice(
          'Account created, waiting for email confirmation. Turn off "Confirm email" in Supabase Authentication → Providers → Email for instant login without SMTP.'
        );
        return false;
      }
      return true;
    },
    [clearMessages]
  );

  const signOut = useCallback(async () => {
    clearMessages();
    if (!supabase) return;
    await supabase.auth.signOut();
    setSession(null);
  }, [clearMessages]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user: session?.user ?? null,
      session,
      loading,
      authError,
      authNotice,
      isConfigured: isSupabaseConfigured,
      signInWithGoogle,
      signInWithEmail,
      signUpWithEmail,
      signOut,
      clearMessages,
    }),
    [
      session,
      loading,
      authError,
      authNotice,
      signInWithGoogle,
      signInWithEmail,
      signUpWithEmail,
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
