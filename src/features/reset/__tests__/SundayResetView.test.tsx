import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { WorkspaceProvider, createEmptyDataset, useWorkspace } from '../../../context/WorkspaceContext';
import { SundayResetView } from '../SundayResetView';

function Inspector() {
  const { activeData } = useWorkspace();
  return <div data-testid="wt-count">{activeData.weeklyTasks.length}</div>;
}

describe('SundayResetView', () => {
  it('pushes next week priorities into next ISO week weeklyTasks', () => {
    const me = createEmptyDataset('u1', 'Harissh');
    render(
      <WorkspaceProvider currentUserId="u1" initialDatasets={{ u1: me }} disableCloudSync>
        <SundayResetView />
        <Inspector />
      </WorkspaceProvider>
    );

    fireEvent.change(screen.getByPlaceholderText(/Priority 1/i), {
      target: { value: 'Close 3 beta testers' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Push Priorities to Next Week/i }));
    expect(screen.getByTestId('wt-count').textContent).toBe('1');
  });
});
