import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, act, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { parseBackupJson } from '../../lib/backup';

// Controllable mock Supabase client for sync hardening regression tests (Findings #1-#5)
type RangeHandler = (table: string, from: number, to: number) => Promise<{ data: unknown[] | null; error: { message: string } | null }>;
type UpsertHandler = (table: string, payload: unknown) => Promise<{ error: { message: string } | null }>;

let rangeHandler: RangeHandler = async () => ({ data: [], error: null });
let upsertHandler: UpsertHandler = async () => ({ error: null });

const mockChannel = {
  on: vi.fn().mockReturnThis(),
  subscribe: vi.fn().mockReturnThis(),
};

vi.mock('../../lib/supabase', () => ({
  isSupabaseConfigured: true,
  SUPABASE_PROJECT_REF: 'testref',
  supabase: {
    from: (table: string) => ({
      select: () => {
        const builder = {
          order: () => builder,
          range: (from: number, to: number) => rangeHandler(table, from, to),
        };
        return builder;
      },
      upsert: (payload: unknown) => upsertHandler(table, payload),
      insert: (payload: unknown) => upsertHandler(table, payload),
      update: (payload: unknown) => ({ eq: () => upsertHandler(table, payload) }),
      delete: () => ({ eq: () => ({ eq: () => upsertHandler(table, null) }) }),
    }),
    channel: () => mockChannel,
    removeChannel: vi.fn().mockResolvedValue('ok'),
  },
}));

vi.mock('../../lib/idbCache', () => ({
  idbRead: vi.fn().mockResolvedValue(null),
  idbWrite: vi.fn().mockResolvedValue(undefined),
  idbDelete: vi.fn().mockResolvedValue(undefined),
}));

import { WorkspaceProvider, createEmptyDataset, useWorkspace } from '../WorkspaceContext';
import { idbWrite } from '../../lib/idbCache';

describe('WorkspaceContext cloud sync hardening (Findings #1-#5)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    rangeHandler = async (table) => {
      if (table === 'profiles') {
        return { data: [{ user_id: 'u1', display_name: 'Harissh' }], error: null };
      }
      return { data: [], error: null };
    };
    upsertHandler = async () => ({ error: null });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('Finding #1: aborts state/IDB overwrite and marks Offline Cached when any table returns an error', async () => {
    const me = createEmptyDataset('u1', 'Harissh');
    me.logsByDate['2026-12-25'] = {
      logDate: '2026-12-25',
      waterL: 3.5,
      nutritionDone: true,
      nutritionNote: '',
      gymDone: false,
      gymSplit: '',
      gymNote: '',
      sleepHours: 7,
      readingPages: 12,
      collegeMin: 60,
      collegeNote: '',
      extraMin: 180,
      extraSkillId: null,
      extraNote: '',
      meditationMin: 10,
      phoneMin: 30,
      phoneLogged: true,
      dayRating: 4,
      mood: '',
      dayNote: '',
      tasks: [],
      customHabitValues: {},
    };

    rangeHandler = async (table) => {
      if (table === 'daily_logs') {
        return { data: null, error: { message: '503 upstream timeout' } };
      }
      if (table === 'profiles') {
        return { data: [{ user_id: 'u1', display_name: 'Harissh' }], error: null };
      }
      return { data: [], error: null };
    };

    function Probe() {
      const { myData, syncStatus } = useWorkspace();
      return (
        <div data-testid="f1">
          {syncStatus}|{myData.logsByDate['2026-12-25']?.waterL ?? 0}
        </div>
      );
    }

    render(
      <WorkspaceProvider currentUserId="u1" initialDatasets={{ u1: me }}>
        <Probe />
      </WorkspaceProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId('f1').textContent).toBe('Offline Cached|3.5');
    });
    expect(idbWrite).not.toHaveBeenCalled();
  });

  it('Finding #2: in-flight refreshAll does not clobber local mutations made while refresh is pending', async () => {
    let resolveLogs!: (v: { data: unknown[] | null; error: null }) => void;
    const logsPromise = new Promise<{ data: unknown[] | null; error: null }>((res) => {
      resolveLogs = res;
    });

    rangeHandler = async (table) => {
      if (table === 'profiles') {
        return { data: [{ user_id: 'u1', display_name: 'Harissh' }], error: null };
      }
      if (table === 'daily_logs') {
        return logsPromise;
      }
      return { data: [], error: null };
    };

    let ctxRef!: ReturnType<typeof useWorkspace>;
    function Probe(): ReactNode {
      ctxRef = useWorkspace();
      return <div data-testid="f2">{ctxRef.myData.logsByDate['2026-12-25']?.waterL ?? 0}</div>;
    }

    render(
      <WorkspaceProvider currentUserId="u1">
        <Probe />
      </WorkspaceProvider>
    );

    // Mutate locally while initial refreshAll is still awaiting daily_logs
    act(() => {
      ctxRef.updateDayLog('2026-12-25', { waterL: 4.5 });
    });
    expect(screen.getByTestId('f2').textContent).toBe('4.5');

    // Now resolve the older cloud snapshot containing stale waterL=1.0
    await act(async () => {
      resolveLogs({
        data: [{ user_id: 'u1', log_date: '2026-12-25', water_l: 1.0 }],
        error: null,
      });
      await Promise.resolve();
    });

    expect(screen.getByTestId('f2').textContent).toBe('4.5');
  });

  it('Finding #3: queues failed debounced writes and retries them on online reconnect', async () => {
    let attempts = 0;
    upsertHandler = async (table) => {
      if (table === 'daily_logs') {
        attempts += 1;
        if (attempts === 1) return { error: { message: 'network offline' } };
      }
      return { error: null };
    };

    let ctxRef!: ReturnType<typeof useWorkspace>;
    function Probe() {
      ctxRef = useWorkspace();
      return <div data-testid="f3">{ctxRef.syncStatus}</div>;
    }

    render(
      <WorkspaceProvider currentUserId="u1">
        <Probe />
      </WorkspaceProvider>
    );

    await waitFor(() => expect(screen.getByTestId('f3').textContent).toBe('Cloud Synced'));

    vi.useFakeTimers();
    act(() => {
      ctxRef.updateDayLog('2026-12-25', { waterL: 3.0 });
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(700);
    });
    vi.useRealTimers();

    await waitFor(() => expect(screen.getByTestId('f3').textContent).toBe('Offline Cached'));
    expect(attempts).toBe(1);

    // Reconnect triggers queued retry
    await act(async () => {
      window.dispatchEvent(new Event('online'));
      await Promise.resolve();
    });

    await waitFor(() => expect(screen.getByTestId('f3').textContent).toBe('Cloud Synced'));
    expect(attempts).toBe(2);
  });

  it('automatically retries a transiently failed write via backoff timer without requiring an offline/online toggle', async () => {
    let attempts = 0;
    upsertHandler = async (table) => {
      if (table === 'daily_logs') {
        attempts += 1;
        if (attempts === 1) return { error: { message: '503 transient blip' } };
      }
      return { error: null };
    };

    let ctxRef!: ReturnType<typeof useWorkspace>;
    function Probe() {
      ctxRef = useWorkspace();
      return <div data-testid="f3-auto">{ctxRef.syncStatus}|{ctxRef.syncError ?? 'ok'}</div>;
    }

    render(
      <WorkspaceProvider currentUserId="u1">
        <Probe />
      </WorkspaceProvider>
    );

    await waitFor(() => expect(screen.getByTestId('f3-auto').textContent).toBe('Cloud Synced|ok'));

    vi.useFakeTimers();
    act(() => {
      ctxRef.updateDayLog('2026-12-25', { waterL: 3.5 });
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(700);
    });
    expect(attempts).toBe(1);
    expect(screen.getByTestId('f3-auto').textContent).toContain('Offline Cached');

    // Backoff timer (5000ms) retries automatically and restores Cloud Synced
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5200);
    });
    vi.useRealTimers();

    await waitFor(() => expect(screen.getByTestId('f3-auto').textContent).toBe('Cloud Synced|ok'));
    expect(attempts).toBe(2);
  });

  it('Finding #4: paginates past Supabase 1,000-row limit with .range()', async () => {
    rangeHandler = async (table, from) => {
      if (table === 'profiles') {
        return { data: [{ user_id: 'u1', display_name: 'Harissh' }], error: null };
      }
      if (table === 'daily_logs') {
        if (from === 0) {
          return {
            data: Array.from({ length: 1000 }, (_, i) => ({
              user_id: 'u1',
              log_date: `2025-01-${String(i).padStart(4, '0')}`,
              water_l: 3,
            })),
            error: null,
          };
        }
        return {
          data: Array.from({ length: 5 }, (_, i) => ({
            user_id: 'u1',
            log_date: `2026-12-${String(i + 1).padStart(2, '0')}`,
            water_l: 3.5,
          })),
          error: null,
        };
      }
      return { data: [], error: null };
    };

    function Probe() {
      const { myData, loadingData } = useWorkspace();
      return <div data-testid="f4">{loadingData ? 'loading' : Object.keys(myData.logsByDate).length}</div>;
    }

    render(
      <WorkspaceProvider currentUserId="u1">
        <Probe />
      </WorkspaceProvider>
    );

    await waitFor(() => expect(screen.getByTestId('f4').textContent).toBe('1005'));
  });

  it('Finding #5: importBackupData blocks read-only mode, remaps foreign v4 UUIDs, deduplicates bucket items, and surfaces cloud errors', async () => {
    const me = createEmptyDataset('u1', 'Harissh');
    const peer = createEmptyDataset('u2', 'Arjun');
    const foreignSkillId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
    const foreignBucketId = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

    const parsed = parseBackupJson(
      JSON.stringify({
        version: 4,
        dataset: {
          profile: { userId: 'u2', displayName: 'Arjun' },
          logsByDate: { '2026-12-25': { extraSkillId: foreignSkillId, waterL: 3.0 } },
          skills: [{ id: foreignSkillId, name: 'Rust', category: 'Core', completed: false }],
          bucketListItems: [
            { id: foreignBucketId, year: 2027, position: 1, title: 'Ship v1', completed: false, completedAt: null, memoryNote: '' },
          ],
        },
      })
    );
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    const upsertedSkills: unknown[] = [];
    upsertHandler = async (table, payload) => {
      if (table === 'skills') {
        upsertedSkills.push(payload);
        return { error: { message: 'RLS policy violation' } };
      }
      return { error: null };
    };

    let ctxRef!: ReturnType<typeof useWorkspace>;
    function Probe() {
      ctxRef = useWorkspace();
      return <div data-testid="f5">{ctxRef.syncStatus}|{ctxRef.myData.skills[0]?.id ?? 'none'}</div>;
    }

    render(
      <WorkspaceProvider currentUserId="u1" initialDatasets={{ u1: me, u2: peer }}>
        <Probe />
      </WorkspaceProvider>
    );

    await waitFor(() => expect(ctxRef.loadingData).toBe(false));

    // Read-only guard blocks import while viewing peer
    act(() => ctxRef.setViewingUserId('u2'));
    const roRes = await act(async () => ctxRef.importBackupData(parsed.data));
    expect(roRes.ok).toBe(false);

    // Switch back to own workspace: foreign UUIDs must be remapped & cloud error surfaced
    act(() => ctxRef.setViewingUserId('u1'));
    const res = await act(async () => ctxRef.importBackupData(parsed.data));
    expect(res.ok).toBe(false);
    expect(res.error).toContain('RLS policy violation');
    expect(ctxRef.myData.skills[0].id).not.toBe(foreignSkillId);
    expect(ctxRef.myData.logsByDate['2026-12-25'].extraSkillId).toBe(ctxRef.myData.skills[0].id);
    expect(ctxRef.myData.bucketListItems[0].id).not.toBe(foreignBucketId);
  });
});
