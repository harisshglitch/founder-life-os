import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { WorkspaceProvider, createEmptyDataset } from '../../../context/WorkspaceContext';
import { TodayView } from '../TodayView';

describe('TodayView organized 2-column Cobalt OS workspace, 3D tilt feedback, and 1-tap undo', () => {
  it('renders 9 tiles with zero default inputs, flips data-met on 1-tap with undo, keeps at most 1 adjust drawer open, and displays organized Check-in & Week strip', () => {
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

    const grid = screen.getByTestId('habits-bento-grid');
    expect(grid.className).toContain('sm:grid-cols-3');
    expect(grid.children).toHaveLength(9);

    // Zero raw input clutter inside the 9 pastel tiles by default
    expect(grid.querySelectorAll('input')).toHaveLength(0);
    expect(screen.queryByTestId('habit-inline-editor')).not.toBeInTheDocument();

    // Whole-card 1-tap Gym workout -> Gym tile (index 1) flips data-met="true" and offers 1-tap Undo
    const gymTile = grid.children[1];
    expect(gymTile.getAttribute('data-met')).toBe('false');
    fireEvent.click(screen.getByRole('button', { name: /^Log Gym workout$/i }));
    expect(gymTile.getAttribute('data-met')).toBe('true');

    // 1-tap Undo reverts Gym workout back to unmet cleanly
    const undoBtn = screen.getByRole('button', { name: /Undo/i });
    fireEvent.click(undoBtn);
    expect(gymTile.getAttribute('data-met')).toBe('false');

    // Re-mark Gym by clicking the tile body itself
    fireEvent.click(gymTile);
    expect(gymTile.getAttribute('data-met')).toBe('true');

    // Singular "1 Liter" formatting at exactly 1.0 L
    const waterPour = screen.getByRole('button', { name: /Pour \+0\.5L/i });
    fireEvent.click(waterPour);
    fireEvent.click(waterPour);
    expect(screen.getByText(/1 Liter\b/)).toBeInTheDocument();

    // At most ONE inline adjust drawer open at a time
    fireEvent.click(screen.getByRole('button', { name: /Adjust Gym workout/i }));
    expect(screen.getAllByTestId('habit-inline-editor')).toHaveLength(1);
    expect(screen.getByRole('heading', { name: /Adjust Gym workout/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Adjust Reading books/i }));
    expect(screen.getAllByTestId('habit-inline-editor')).toHaveLength(1);
    expect(screen.getByRole('heading', { name: /Adjust Reading books/i })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: /Adjust Gym workout/i })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Close habit editor/i }));
    expect(screen.queryByTestId('habit-inline-editor')).not.toBeInTheDocument();

    // Organized Check-in panel, 7-night Sleep pillars, Week strip, Schedule, and This Week curve present
    expect(screen.getByLabelText(/Week day selector/i)).toBeInTheDocument();
    expect(screen.getByRole('group', { name: /Water droplets/i })).toBeInTheDocument();
    expect(screen.getByRole('group', { name: /Energy rating 1 to 5/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/Last 7 nights sleep/i)).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /^Schedule$/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /^This week$/i })).toBeInTheDocument();
  });
});
