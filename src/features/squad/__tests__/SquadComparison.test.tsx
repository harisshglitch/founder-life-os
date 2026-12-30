import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { WorkspaceProvider, createEmptyDataset } from '../../../context/WorkspaceContext';
import { createBlankDayLog } from '../../../lib/constants';
import { shiftDateStr, todayDateStr } from '../../../lib/dates';
import { computeSquadComparison } from '../../../lib/scoring';
import { SquadView } from '../SquadView';

function makeStrongLog(dateStr: string) {
  return {
    ...createBlankDayLog(dateStr),
    waterL: 3.5,
    nutritionDone: true,
    gymDone: true,
    coldShowerDone: true,
    sleepHours: 7.5,
    readingPages: 15,
    collegeMin: 90,
    extraMin: 210,
    languageMin: 20,
    meditationMin: 15,
    phoneMin: 35,
    phoneLogged: true,
  };
}

function makeLightLog(dateStr: string) {
  return {
    ...createBlankDayLog(dateStr),
    waterL: 1.5,
    gymDone: false,
    sleepHours: 5,
  };
}

describe('3-Founder comparison curve and Improving/Declining analytics', () => {
  const anchor = todayDateStr();

  function buildThreeFounders() {
    const a = createEmptyDataset('u1', 'Harissh');
    const b = createEmptyDataset('u2', 'Arjun');
    const c = createEmptyDataset('u3', 'Rohan');

    // Harissh: improving (light last week, strong this week)
    for (let i = 7; i < 14; i++) {
      const d = shiftDateStr(anchor, -i);
      a.logsByDate[d] = makeLightLog(d);
    }
    for (let i = 0; i < 7; i++) {
      const d = shiftDateStr(anchor, -i);
      a.logsByDate[d] = makeStrongLog(d);
    }

    // Arjun: declining (strong last week, light this week)
    for (let i = 7; i < 14; i++) {
      const d = shiftDateStr(anchor, -i);
      b.logsByDate[d] = makeStrongLog(d);
    }
    for (let i = 0; i < 7; i++) {
      const d = shiftDateStr(anchor, -i);
      b.logsByDate[d] = makeLightLog(d);
    }

    // Rohan: steady (empty both weeks)
    return { a, b, c };
  }

  it('computes 3-person curve series and classifies Improving, Declining, and Steady accurately', () => {
    const { a, b, c } = buildThreeFounders();
    const result = computeSquadComparison(
      [
        { userId: 'u1', displayName: 'Harissh', dataset: a },
        { userId: 'u2', displayName: 'Arjun', dataset: b },
        { userId: 'u3', displayName: 'Rohan', dataset: c },
      ],
      anchor,
      7
    );

    expect(result.dates).toHaveLength(7);
    expect(result.series).toHaveLength(3);

    const harissh = result.series.find((s) => s.userId === 'u1')!;
    const arjun = result.series.find((s) => s.userId === 'u2')!;
    const rohan = result.series.find((s) => s.userId === 'u3')!;

    expect(harissh.trendLabel).toBe('Improving');
    expect(harissh.trendDelta.pct).toBeGreaterThan(0);
    expect(arjun.trendLabel).toBe('Declining');
    expect(arjun.trendDelta.pct).toBeLessThan(0);
    expect(rohan.trendLabel).toBe('Steady');
    expect(rohan.trendDelta.pct).toBe(0);
  });

  it('renders 3-person comparison curve chart, Improving/Declining badges, and all-9-habits table in SquadView', () => {
    const { a, b, c } = buildThreeFounders();

    render(
      <WorkspaceProvider
        currentUserId="u1"
        initialDatasets={{ u1: a, u2: b, u3: c }}
        initialSquad={{ id: 'sq1', code: 'ABC123', ownerId: 'u1' }}
        initialSquadMembers={[
          { squadId: 'sq1', userId: 'u1', role: 'owner' },
          { squadId: 'sq1', userId: 'u2', role: 'member' },
          { squadId: 'sq1', userId: 'u3', role: 'member' },
        ]}
        disableCloudSync
      >
        <SquadView onViewToday={vi.fn()} />
      </WorkspaceProvider>
    );

    expect(screen.getByText(/3-founder performance curve/i)).toBeInTheDocument();
    expect(screen.getAllByText(/improving/i).length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText(/declining/i).length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText(/steady/i).length).toBeGreaterThanOrEqual(2);

    // Switch timeframe & metric cleanly
    fireEvent.click(screen.getByRole('button', { name: '14D' }));
    fireEvent.click(screen.getByRole('button', { name: /volume/i }));

    // All-11-habits comparison table lists core habits side by side
    expect(screen.getByText(/all 3 founders · 11 core habits/i)).toBeInTheDocument();
    expect(screen.getByText(/cold shower/i)).toBeInTheDocument();
    expect(screen.getByText(/new language/i)).toBeInTheDocument();
    expect(screen.getByText(/water intake/i)).toBeInTheDocument();
    expect(screen.getByText(/extra learning/i)).toBeInTheDocument();
    expect(screen.getByText(/phone usage/i)).toBeInTheDocument();
  });
});
