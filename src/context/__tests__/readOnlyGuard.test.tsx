import { describe, it, expect, vi } from 'vitest';
import { render, screen, act } from '@testing-library/react';
import { WorkspaceProvider, useWorkspace } from '../WorkspaceContext';
import { createBlankDayLog } from '../../lib/constants';
import type { UserDataset } from '../../types/domain';

function makeDataset(userId: string, name: string, waterL: number): UserDataset {
  return {
    profile: {
      userId,
      displayName: name,
      username: name.toLowerCase(),
      avatarUrl: null,
      theme: 'meadow',
      currency: '₹',
      soundMuted: false,
      shareJournal: false,
      shareMoney: false,
    },
    logsByDate: {
      '2026-12-25': { ...createBlankDayLog('2026-12-25'), waterL },
    },
    customHabits: [],
    weeklyTasks: [],
    skills: [],
    books: [],
    calendarBlocks: [],
    goals: [],
    bucketListItems: [],
    sundayResets: {},
    journalByDate: {},
    moneyEntries: [],
    savingsJars: [],
    noSpendDays: [],
  };
}

function Harness({ onWrite }: { onWrite: ReturnType<typeof vi.fn> }) {
  const ws = useWorkspace();
  return (
    <div>
      <span data-testid="ro">{String(ws.isReadOnly)}</span>
      <span data-testid="water">{ws.activeData.logsByDate['2026-12-25']?.waterL ?? 0}</span>
      <button onClick={() => ws.setViewingUserId('peer-2')}>view-peer</button>
      <button
        onClick={() => {
          ws.updateDayLog('2026-12-25', { waterL: 9 });
          ws.toggleNoSpendDay('2026-12-25');
          ws.saveJournalEntry('2026-12-25', { freeText: 'hack' });
          onWrite();
        }}
      >
        attempt-write
      </button>
    </div>
  );
}

describe('WorkspaceContext read-only enforcement', () => {
  it('blocks every mutator when viewing a squadmate dashboard', async () => {
    const spy = vi.fn();
    render(
      <WorkspaceProvider
        currentUserId="me-1"
        initialDatasets={{
          'me-1': makeDataset('me-1', 'Me', 2),
          'peer-2': makeDataset('peer-2', 'Friend', 4),
        }}
        disableCloudSync
      >
        <Harness onWrite={spy} />
      </WorkspaceProvider>
    );

    expect(screen.getByTestId('ro').textContent).toBe('false');
    expect(screen.getByTestId('water').textContent).toBe('2');

    await act(async () => {
      screen.getByText('view-peer').click();
    });

    expect(screen.getByTestId('ro').textContent).toBe('true');
    expect(screen.getByTestId('water').textContent).toBe('4');

    await act(async () => {
      screen.getByText('attempt-write').click();
    });

    // Peer water MUST remain untouched (4, not 9)
    expect(screen.getByTestId('water').textContent).toBe('4');
  });
});
