const PENDING_JOIN_KEY = 'founder_os_pending_join_code';
const SQUAD_CODE_RE = /^[A-Z2-9]{6}$/;

export function isLocalOrigin(urlOrOrigin: string): boolean {
  try {
    const host = new URL(urlOrOrigin).hostname.toLowerCase();
    return (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '0.0.0.0' ||
      host === '::1' ||
      host === '[::1]' ||
      host.endsWith('.local')
    );
  } catch {
    return /localhost|127\.0\.0\.1|0\.0\.0\.0/i.test(urlOrOrigin);
  }
}

export function getConfiguredPublicUrl(): string | null {
  const raw = (import.meta.env.VITE_PUBLIC_APP_URL as string | undefined)?.trim();
  if (!raw) return null;
  try {
    const u = new URL(raw);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
    return u.toString();
  } catch {
    return null;
  }
}

/**
 * Builds a shareable 1-tap squad invite URL (`<app-base>?join=<SQUAD_CODE>`).
 * Prefers VITE_PUBLIC_APP_URL if configured; otherwise uses the active page origin + base path.
 */
export function buildSquadInviteUrl(
  squadCode: string,
  currentHref?: string
): { url: string; isLocalOnly: boolean } {
  const cleanCode = squadCode.trim().toUpperCase();
  const configured = getConfiguredPublicUrl();
  const fallbackHref =
    currentHref ?? (typeof window !== 'undefined' ? window.location.href : 'http://localhost:4173/');

  const baseSource = configured || fallbackHref;
  try {
    const u = new URL(baseSource);
    u.search = '';
    u.hash = '';
    if (cleanCode) {
      u.searchParams.set('join', cleanCode);
    }
    return {
      url: u.toString(),
      isLocalOnly: isLocalOrigin(u.origin),
    };
  } catch {
    const suffix = cleanCode ? `?join=${encodeURIComponent(cleanCode)}` : '';
    return {
      url: `${baseSource}${suffix}`,
      isLocalOnly: isLocalOrigin(baseSource),
    };
  }
}

export function readJoinCodeFromUrl(search?: string): string | null {
  const rawSearch = search ?? (typeof window !== 'undefined' ? window.location.search : '');
  if (!rawSearch) return null;
  try {
    const params = new URLSearchParams(rawSearch);
    const raw = (params.get('join') || params.get('squad') || '').trim().toUpperCase();
    return SQUAD_CODE_RE.test(raw) ? raw : null;
  } catch {
    return null;
  }
}

export function storePendingJoinCode(code: string): void {
  const clean = code.trim().toUpperCase();
  if (!SQUAD_CODE_RE.test(clean)) return;
  try {
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.setItem(PENDING_JOIN_KEY, clean);
    }
  } catch {
    // Ignore restricted storage
  }
}

export function peekPendingJoinCode(): string | null {
  const fromUrl = readJoinCodeFromUrl();
  if (fromUrl) {
    storePendingJoinCode(fromUrl);
    return fromUrl;
  }
  try {
    if (typeof sessionStorage !== 'undefined') {
      const saved = (sessionStorage.getItem(PENDING_JOIN_KEY) || '').trim().toUpperCase();
      return SQUAD_CODE_RE.test(saved) ? saved : null;
    }
  } catch {
    // Ignore restricted storage
  }
  return null;
}

export function clearPendingJoinCode(): void {
  try {
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.removeItem(PENDING_JOIN_KEY);
    }
  } catch {
    // Ignore
  }
  try {
    if (typeof window !== 'undefined' && window.location.search) {
      const u = new URL(window.location.href);
      if (u.searchParams.has('join') || u.searchParams.has('squad')) {
        u.searchParams.delete('join');
        u.searchParams.delete('squad');
        window.history.replaceState({}, '', u.pathname + u.search + u.hash);
      }
    }
  } catch {
    // Ignore
  }
}
