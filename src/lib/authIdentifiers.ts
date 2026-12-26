const USERNAME_RE = /^[a-z0-9][a-z0-9._-]{2,23}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export type NormalizedAuthResult =
  | { ok: true; email: string; username: string }
  | { ok: false; error: string };

export function normalizeAuthIdentifier(raw: string): NormalizedAuthResult {
  const clean = raw.trim().toLowerCase();
  if (!clean) {
    return { ok: false, error: 'Enter your username or email.' };
  }

  if (clean.includes('@')) {
    if (!EMAIL_RE.test(clean) || clean.length > 120) {
      return { ok: false, error: 'Enter a valid email address or simple username.' };
    }
    const localPart = clean
      .split('@')[0]
      .replace(/[^a-z0-9._-]/g, '')
      .replace(/^[^a-z0-9]+/, '')
      .slice(0, 24);
    const username = localPart.length >= 3 ? localPart : 'founder';
    return { ok: true, email: clean, username };
  }

  if (!USERNAME_RE.test(clean)) {
    return {
      ok: false,
      error: 'Username must be 3–24 characters using letters, numbers, dots, hyphens, or underscores.',
    };
  }

  return {
    ok: true,
    email: `${clean}@founders.local`,
    username: clean,
  };
}
