import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { WorkspaceProvider, createEmptyDataset } from '../../../context/WorkspaceContext';
import { createBlankDayLog } from '../../../lib/constants';
import { todayDateStr } from '../../../lib/dates';
import { ProgressView } from '../ProgressView';

describe('ProgressView Tracking Record (Per-Habit Boxes + Curves + Improving/Decreasing)', () => {
  it('renders Per-Habit Record by default with boxes, curves, and Improving/Steady badges, and switches to Status & Focus and Monthly Matrix', () => {
    const me = createEmptyDataset('u1', 'Harissh');
    const today = todayDateStr();
    me.logsByDate[today] = {
      ...createBlankDayLog(today),
      waterL: 3.5,
      gymDone: true,
    };

    render(
      <WorkspaceProvider currentUserId="u1" initialDatasets={{ u1: me }} disableCloudSync>
        <ProgressView />
      </WorkspaceProvider>
    );

    expect(screen.getByRole('heading', { name: /Tracking Record/i })).toBeInTheDocument();
    expect(screen.getByText(/Overall Trend Curve/i)).toBeInTheDocument();
    expect(screen.getByTestId('per-habit-tracking-grid').children).toHaveLength(9);
    // 18 weeks x 7 days = 126 boxes on each habit card
    expect(screen.getByTestId('tracking-boxes-water').querySelectorAll('[data-square-date]')).toHaveLength(126);
    expect(screen.getAllByText(/Improving/i).length).toBeGreaterThan(0);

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
