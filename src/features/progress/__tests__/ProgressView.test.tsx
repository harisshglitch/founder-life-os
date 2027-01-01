import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { WorkspaceProvider, createEmptyDataset } from '../../../context/WorkspaceContext';
import { createBlankDayLog } from '../../../lib/constants';
import { shiftDateStr, todayDateStr } from '../../../lib/dates';
import { ProgressView } from '../ProgressView';

describe('ProgressView Tracking Record (Self & Squad Curves + Today Pulse + Boxes)', () => {
  it('renders Self mode by default, switches to Squad mode overlaying all founders on every habit curve, shows who improved/decreased today, and switches sub-tabs', () => {
    const today = todayDateStr();
    const yesterday = shiftDateStr(today, -1);

    const me = createEmptyDataset('u1', 'Harissh');
    me.logsByDate[today] = {
      ...createBlankDayLog(today),
      waterL: 3.5,
      gymDone: true,
    };

    const peer = createEmptyDataset('u2', 'Arjun');
    peer.logsByDate[yesterday] = {
      ...createBlankDayLog(yesterday),
      waterL: 4.0,
      gymDone: true,
      sleepHours: 8,
    };
    // Arjun logged nothing today -> Decreasing today vs yesterday

    render(
      <WorkspaceProvider
        currentUserId="u1"
        initialDatasets={{ u1: me, u2: peer }}
        initialSquad={{ id: 'sq1', code: 'ABC234', ownerId: 'u1' }}
        initialSquadMembers={[
          { squadId: 'sq1', userId: 'u1', role: 'owner' },
          { squadId: 'sq1', userId: 'u2', role: 'member' },
        ]}
        disableCloudSync
      >
        <ProgressView />
      </WorkspaceProvider>
    );

    expect(screen.getByRole('heading', { name: /Tracking Record/i })).toBeInTheDocument();
    expect(screen.getByText(/Overall Trend Curve/i)).toBeInTheDocument();
    expect(screen.getByTestId('per-habit-tracking-grid').children).toHaveLength(11);
    // 18 weeks x 7 days = 126 bordered boxes on each habit card
    expect(screen.getByTestId('tracking-boxes-water').querySelectorAll('[data-square-date]')).toHaveLength(126);

    // Top Daily 3-Founder Overall Growth Status compares ALL linked founders every day (even while curves default to Self)
    const growthBanner = screen.getByTestId('daily-squad-growth-banner');
    expect(within(growthBanner).getByText(/3-Founder Daily Comparison/i)).toBeInTheDocument();
    expect(within(growthBanner).getByText(/Leading: Harissh \(18%\)/i)).toBeInTheDocument();
    expect(within(growthBanner).getByText(/Up \+18 pts vs yest/i)).toBeInTheDocument();
    expect(within(growthBanner).getByText(/Down -27 pts vs yest/i)).toBeInTheDocument();
    expect(within(growthBanner).getByText(/Founder Seat 3\/3 Open/i)).toBeInTheDocument();

    // Self mode shows Harissh improving today
    const pulse = screen.getByTestId('today-pulse-summary');
    expect(within(pulse).getByText(/Harissh/i)).toBeInTheDocument();

    // Switch to Squad mode right inside Tracking
    fireEvent.click(screen.getByRole('button', { name: /Squad \(2\/3\)/i }));
    expect(screen.getByText(/Squad Comparison Curve/i)).toBeInTheDocument();

    // Today's Squad Pulse lists Harissh improving today and Arjun decreasing today
    expect(within(pulse).getByText(/Harissh/i)).toBeInTheDocument();
    expect(within(pulse).getByText(/Arjun/i)).toBeInTheDocument();

    // Every individual habit card shows the per-habit squad comparison strip (both Harissh & Arjun)
    const waterSquadRow = screen.getByTestId('habit-squad-compare-water');
    expect(within(waterSquadRow).getByText(/Harissh:/i)).toBeInTheDocument();
    expect(within(waterSquadRow).getByText(/Arjun:/i)).toBeInTheDocument();

    // Click Water Intake to open deep-dive streak drawer
    fireEvent.click(screen.getByRole('button', { name: /Water Intake/i }));
    expect(screen.getByText(/Current Streak/i)).toBeInTheDocument();

    // Switch to Status & Focus
    fireEvent.click(screen.getByRole('button', { name: /Status & Focus/i }));
    expect(screen.getByText(/#1 Focus for Tomorrow/i)).toBeInTheDocument();

    // Switch to Monthly Matrix
    fireEvent.click(screen.getByRole('button', { name: /Monthly Matrix/i }));
    expect(screen.getByText(/Daily Progress Curve/i)).toBeInTheDocument();
  });
});
