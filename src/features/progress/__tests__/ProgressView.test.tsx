import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { WorkspaceProvider, createEmptyDataset } from '../../../context/WorkspaceContext';
import { ProgressView } from '../ProgressView';

describe('ProgressView 3 sub-tabs', () => {
  it('renders Status & Improvement, switches to Monthly Matrix and Habit Boxes & Graphs', () => {
    const me = createEmptyDataset('u1', 'Harissh');
    render(
      <WorkspaceProvider currentUserId="u1" initialDatasets={{ u1: me }} disableCloudSync>
        <ProgressView />
      </WorkspaceProvider>
    );

    expect(screen.getByText(/Progress & Diagnostics/i)).toBeInTheDocument();
    expect(screen.getByText(/#1 Focus for Tomorrow/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Monthly Matrix/i }));
    expect(screen.getByText(/Daily Progress Curve/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Habit Boxes & Graphs/i }));
    expect(screen.getByText(/Click any habit card/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Water Intake/i }));
    expect(screen.getByText(/Current Streak/i)).toBeInTheDocument();
  });
});
