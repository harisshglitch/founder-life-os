import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { WorkspaceProvider, createEmptyDataset } from '../../../context/WorkspaceContext';
import { TodayView } from '../TodayView';

describe('TodayView 3x3 compact square bento grid and tactile met feedback', () => {
  it('organizes all 9 core habits into a 3-column bento grid and marks met tiles with data-met="true"', () => {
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
    expect(grid.className).toContain('md:grid-cols-3');
    expect(grid.children).toHaveLength(9);

    // Mark Gym Done -> Gym tile flips data-met="true"
    const gymTile = grid.children[2];
    expect(gymTile.getAttribute('data-met')).toBe('false');
    fireEvent.click(screen.getByRole('button', { name: /mark gym done/i }));
    expect(gymTile.getAttribute('data-met')).toBe('true');

    // Singular "1 Liter" formatting at exactly 1.0 L
    const waterPlus = screen.getByRole('button', { name: /\+0\.5L/i });
    fireEvent.click(waterPlus);
    fireEvent.click(waterPlus);
    expect(screen.getByText('1 Liter')).toBeInTheDocument();
  });
});
