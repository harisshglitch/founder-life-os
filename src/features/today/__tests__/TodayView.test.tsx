import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { WorkspaceProvider, createEmptyDataset, useWorkspace } from '../../../context/WorkspaceContext';
import { TodayView } from '../TodayView';
import { NightCheckInModal } from '../NightCheckInModal';

describe('TodayView and NightCheckInModal', () => {
  it('renders calm 9-tile pastel habits, updates water, flags phone >1h via single inline drawer, and logs Breathe to Meditation', () => {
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
    expect(within(grid).getByText(/Min 3\.0 L/i)).toBeInTheDocument();
    expect(within(grid).getByText(/Min 6\.0 hours/i)).toBeInTheDocument();
    expect(within(grid).getByText(/Min 10 pages/i)).toBeInTheDocument();
    expect(within(grid).getByText(/Max 1 hour/i)).toBeInTheDocument();

    // Pour water (+0.5L) via the signature right-rail Drink water pill
    fireEvent.click(screen.getByRole('button', { name: /Pour \+0\.5L/i }));
    expect(screen.getByText(/0\.5 Liters/i)).toBeInTheDocument();
    expect(within(grid).getByText('0.5 / 3.0 L')).toBeInTheDocument();

    // Open single inline adjust drawer for Phone limit & exceed cap (>60m)
    fireEvent.click(screen.getByRole('button', { name: /Adjust Phone limit/i }));
    const phoneDrawer = screen.getByTestId('habit-inline-editor');
    const phonePlus = within(phoneDrawer).getByRole('button', { name: /add 15m phone/i });
    for (let i = 0; i < 5; i++) fireEvent.click(phonePlus);
    expect(within(grid).getByText(/Limit Exceeded/i)).toBeInTheDocument();

    // Log Breathe session directly to Meditation & verify single-drawer exclusivity
    fireEvent.click(screen.getByRole('button', { name: /Log \+5m to Meditation/i }));
    expect(within(grid).getByText('5 / 10m')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Adjust Meditation/i }));
    expect(screen.getByLabelText(/Meditation minutes/i)).toHaveValue(5);
    // Opening Meditation drawer automatically closed Phone drawer (<=1 drawer open)
    expect(screen.queryByRole('button', { name: /add 15m phone/i })).not.toBeInTheDocument();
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
    expect(screen.getByRole('button', { name: /Pour \+0\.5L/i })).toBeDisabled();
    expect(screen.getByRole('button', { name: /^Log Gym workout$/i })).toBeDisabled();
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

function SwitchToPeerThenRender() {
  const { setViewingUserId } = useWorkspace();
  return (
    <>
      <button type="button" onClick={() => setViewingUserId('u2')}>switch-peer</button>
      <TodayView onOpenCheckIn={vi.fn()} onOpenSkills={vi.fn()} onOpenLibrary={vi.fn()} />
    </>
  );
}
