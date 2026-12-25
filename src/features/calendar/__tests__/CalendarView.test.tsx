import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { WorkspaceProvider, createEmptyDataset } from '../../../context/WorkspaceContext';
import { CalendarView } from '../CalendarView';

describe('CalendarView', () => {
  it('validates end time after start time and adds valid time blocks', () => {
    const me = createEmptyDataset('u1', 'Harissh');
    render(
      <WorkspaceProvider currentUserId="u1" initialDatasets={{ u1: me }} disableCloudSync>
        <CalendarView />
      </WorkspaceProvider>
    );

    fireEvent.change(screen.getByPlaceholderText(/Block title/i), { target: { value: 'Deep Work Sprint' } });
    fireEvent.change(screen.getByLabelText(/Start time/i), { target: { value: '11:00' } });
    fireEvent.change(screen.getByLabelText(/End time/i), { target: { value: '10:00' } });
    fireEvent.click(screen.getByRole('button', { name: /Add Block/i }));
    expect(screen.getByText(/End time must be after start time/i)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/End time/i), { target: { value: '12:30' } });
    fireEvent.click(screen.getByRole('button', { name: /Add Block/i }));
    expect(screen.getByText('Deep Work Sprint')).toBeInTheDocument();
  });
});
