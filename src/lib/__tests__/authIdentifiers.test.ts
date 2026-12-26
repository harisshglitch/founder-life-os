import { describe, it, expect } from 'vitest';
import { normalizeAuthIdentifier } from '../authIdentifiers';

describe('normalizeAuthIdentifier', () => {
  it('maps a simple username to an internal @founders.local email', () => {
    const res = normalizeAuthIdentifier('  Harissh_01 ');
    expect(res).toEqual({
      ok: true,
      email: 'harissh_01@founders.local',
      username: 'harissh_01',
    });
  });

  it('preserves a valid email address and derives a clean username', () => {
    const res = normalizeAuthIdentifier('Founder.One@Gmail.com');
    expect(res).toEqual({
      ok: true,
      email: 'founder.one@gmail.com',
      username: 'founder.one',
    });
  });

  it('rejects usernames shorter than 3 chars or with invalid symbols', () => {
    expect(normalizeAuthIdentifier('ab').ok).toBe(false);
    expect(normalizeAuthIdentifier('bad user!').ok).toBe(false);
    expect(normalizeAuthIdentifier('not@valid').ok).toBe(false);
  });
});
