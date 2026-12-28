import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { WorkspaceProvider, createEmptyDataset } from '../../../context/WorkspaceContext';
import { TodayView } from '../TodayView';

describe('TodayView grouped horizontal habit rows with direct +/- steppers and 1-tap undo', () => {
  it('renders 9 grouped rows with zero default inputs, direct +/- and toggle controls, 1-tap undo, and single adjust drawer', () => {
    const me = createEmptyDataset('u1', 'Harissh');
    render(
      <WorkspaceProvider currentUserId="u1" initialDatasets={{ u1: me }} disableCloudSync>
        <TodayView
          onOpenCheckIn={vi.fn()}
          onOpenSkills={vi.fn()}
          onOpenLibrary={vi.fn()}
        />
      </WorkspaceProvider>
    );

    const list = screen.getByTestId('habits-tracker-list');
    expect(list.querySelectorAll('[data-habit-id]')).toHaveLength(9);
    expect(list.querySelectorAll('input')).toHaveLength(0);
    expect(screen.queryByTestId('habit-inline-editor')).not.toBeInTheDocument();

    // Direct 1-tap Gym toggle + Undo
    const gymRow = list.querySelector('[data-habit-id="gym"]')!;
    expect(gymRow.getAttribute('data-met')).toBe('false');
    fireEvent.click(screen.getByRole('button', { name: /^Log Gym workout$/i }));
    expect(gymRow.getAttribute('data-met')).toBe('true');

    fireEvent.click(screen.getByRole('button', { name: /Undo/i }));
    expect(gymRow.getAttribute('data-met')).toBe('false');

    // Direct +/- on Study row
    fireEvent.click(screen.getByRole('button', { name: /Increase College study/i }));
    expect(screen.getByText('15m / 1h')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Decrease College study/i }));
    expect(screen.getByText('0m / 1h')).toBeInTheDocument();

    // Singular "1 Liter" formatting at exactly 1.0 L
    const waterPour = screen.getByRole('button', { name: /Pour \+0\.5L/i });
    fireEvent.click(waterPour);
    fireEvent.click(waterPour);
    expect(screen.getByText(/1 Liter\b/)).toBeInTheDocument();

    // At most ONE inline adjust drawer open at a time
    fireEvent.click(screen.getByRole('button', { name: /Adjust Gym workout/i }));
    expect(screen.getAllByTestId('habit-inline-editor')).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: /Adjust Reading books/i }));
    expect(screen.getAllByTestId('habit-inline-editor')).toHaveLength(1);
    expect(screen.getByRole('heading', { name: /Adjust Reading books/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Close habit editor/i }));
    expect(screen.queryByTestId('habit-inline-editor')).not.toBeInTheDocument();
  });
});
