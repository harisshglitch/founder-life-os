import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { WorkspaceProvider, createEmptyDataset } from '../../../context/WorkspaceContext';
import { TodayView } from '../TodayView';
import { NightCheckInModal } from '../NightCheckInModal';

describe('TodayView and NightCheckInModal', () => {
  it('renders all 9 strict habit controls, updates water, flags phone >1h, and logs Breathe to Meditation', () => {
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

    expect(screen.getByText(/Min 3.0 L/i)).toBeInTheDocument();
    expect(screen.getByText(/Min 6.0 hours/i)).toBeInTheDocument();
    expect(screen.getByText(/Min 10 pages/i)).toBeInTheDocument();
    expect(screen.getByText(/Max 1 hour/i)).toBeInTheDocument();

    // Pour water (+0.5L)
    fireEvent.click(screen.getByRole('button', { name: /\+0\.5L/i }));
    expect(screen.getByText(/0\.5 Liters/i)).toBeInTheDocument();

    // Exceed phone cap (>60m)
    const phonePlus = screen.getByRole('button', { name: /add 15m phone/i });
    for (let i = 0; i < 5; i++) fireEvent.click(phonePlus);
    expect(screen.getByText(/Limit Exceeded/i)).toBeInTheDocument();

    // Log Breathe session directly to Meditation
    fireEvent.click(screen.getByRole('button', { name: /Log \+5m to Meditation/i }));
    expect(screen.getByLabelText(/Meditation minutes/i)).toHaveValue(5);
  });

  it('disables edit controls when viewing a squadmate in Read-Only mode', () => {
    const me = createEmptyDataset('u1', 'Harissh');
    const peer = createEmptyDataset('u2', 'Arjun');
    render(
      <WorkspaceProvider
        currentUserId="u1"
        initialDatasets={{ u1: me, u2: peer }}
        disableCloudSync
      >
        <SwitchToPeerThenRender />
      </WorkspaceProvider>
    );
    fireEvent.click(screen.getByText('switch-peer'));
    expect(screen.getByRole('button', { name: /\+0\.5L/i })).toBeDisabled();
    expect(screen.queryByPlaceholderText(/Add a concrete task/i)).not.toBeInTheDocument();
  });

  it('steps through NightCheckInModal with Next button', () => {
    const me = createEmptyDataset('u1', 'Harissh');
    render(
      <WorkspaceProvider currentUserId="u1" initialDatasets={{ u1: me }} disableCloudSync>
        <NightCheckInModal open onClose={vi.fn()} />
      </WorkspaceProvider>
    );
    expect(screen.getByText(/STEP 1 OF 10/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Next/i }));
    expect(screen.getByText(/STEP 2 OF 10/i)).toBeInTheDocument();
  });
});

import { useWorkspace } from '../../../context/WorkspaceContext';
function SwitchToPeerThenRender() {
  const { setViewingUserId } = useWorkspace();
  return (
    <>
      <button type="button" onClick={() => setViewingUserId('u2')}>switch-peer</button>
      <TodayView onOpenCheckIn={vi.fn()} onOpenSkills={vi.fn()} onOpenLibrary={vi.fn()} />
    </>
  );
}
