import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import { buildSquadInviteUrl, isLocalOrigin, readJoinCodeFromUrl } from '../inviteLinks';

describe('inviteLinks', () => {
  // Isolate from a developer's .env.local VITE_PUBLIC_APP_URL so href-based behavior is tested deterministically
  beforeEach(() => {
    vi.stubEnv('VITE_PUBLIC_APP_URL', '');
  });
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('prefers the configured public URL over a localhost page so copied links work for friends', () => {
    vi.stubEnv('VITE_PUBLIC_APP_URL', 'https://harisshglitch.github.io/founder-life-os/');
    const res = buildSquadInviteUrl('cs6gc9', 'http://localhost:4173/');
    expect(res.url).toBe('https://harisshglitch.github.io/founder-life-os/?join=CS6GC9');
    expect(res.isLocalOnly).toBe(false);
  });

  it('ignores a non-http(s) configured URL', () => {
    vi.stubEnv('VITE_PUBLIC_APP_URL', 'javascript:alert(1)');
    const res = buildSquadInviteUrl('CS6GC9', 'http://localhost:4173/');
    expect(res.url).toBe('http://localhost:4173/?join=CS6GC9');
    expect(res.isLocalOnly).toBe(true);
  });

  it('builds a clean invite URL preserving subpath on GitHub Pages and root on Netlify', () => {
    const gh = buildSquadInviteUrl('abc234', 'https://harisshglitch.github.io/founder-life-os/?foo=1');
    expect(gh.url).toBe('https://harisshglitch.github.io/founder-life-os/?join=ABC234');
    expect(gh.isLocalOnly).toBe(false);

    const netlify = buildSquadInviteUrl('XYZ789', 'https://founder-life-os.netlify.app/');
    expect(netlify.url).toBe('https://founder-life-os.netlify.app/?join=XYZ789');
    expect(netlify.isLocalOnly).toBe(false);
  });

  it('flags localhost URLs as local-only', () => {
    const local = buildSquadInviteUrl('ABC234', 'http://localhost:4173/');
    expect(local.url).toBe('http://localhost:4173/?join=ABC234');
    expect(local.isLocalOnly).toBe(true);
    expect(isLocalOrigin('http://127.0.0.1:4173')).toBe(true);
    expect(isLocalOrigin('https://example.com')).toBe(false);
  });

  it('extracts and validates 6-character ?join codes safely', () => {
    expect(readJoinCodeFromUrl('?join=ab23cd')).toBe('AB23CD');
    expect(readJoinCodeFromUrl('?squad=XYZ789')).toBe('XYZ789');
    expect(readJoinCodeFromUrl('?join=bad')).toBeNull();
    expect(readJoinCodeFromUrl('?join=<script>')).toBeNull();
  });
});
