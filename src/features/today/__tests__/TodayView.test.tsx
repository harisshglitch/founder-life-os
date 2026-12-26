import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { WorkspaceProvider, createEmptyDataset, useWorkspace } from '../../../context/WorkspaceContext';
import { WellnessView } from '../../wellness/WellnessView';
import { TodayView } from '../TodayView';
import { NightCheckInModal } from '../NightCheckInModal';

describe('TodayView, WellnessView, and NightCheckInModal', () => {
  it('renders 9 strict habits, updates water via droplets/pour, flags phone >1h, and enforces single inline drawer', () => {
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

    // Horizontal 7-day week strip & interactive water droplets present
    expect(screen.getByLabelText(/Week day selector/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Pour \+0\.5L/i }));
    expect(screen.getByText(/0\.5 Liters/i)).toBeInTheDocument();
    expect(within(grid).getByText('0.5 / 3.0 L')).toBeInTheDocument();

    // Tap 1.5L water droplet directly
    fireEvent.click(screen.getByRole('button', { name: /Set water to 1\.5 liters/i }));
    expect(within(grid).getByText('1.5 / 3.0 L')).toBeInTheDocument();

    // Open single inline adjust drawer for Phone limit & exceed cap (>60m)
    fireEvent.click(screen.getByRole('button', { name: /Adjust Phone limit/i }));
    const phoneDrawer = screen.getByTestId('habit-inline-editor');
    const phonePlus = within(phoneDrawer).getByRole('button', { name: /add 15m phone/i });
    for (let i = 0; i < 5; i++) fireEvent.click(phonePlus);
    expect(within(grid).getByText(/Limit Exceeded/i)).toBeInTheDocument();

    // Opening Meditation drawer automatically closes Phone drawer (<=1 drawer open)
    fireEvent.click(screen.getByRole('button', { name: /Adjust Meditation/i }));
    expect(screen.getByLabelText(/Meditation minutes/i)).toHaveValue(0);
    expect(screen.queryByRole('button', { name: /add 15m phone/i })).not.toBeInTheDocument();
  });

  it('logs Breathe sessions directly to Meditation in WellnessView and renders Life balance and 30-day Consistency', () => {
    const me = createEmptyDataset('u1', 'Harissh');
    render(
      <WorkspaceProvider currentUserId="u1" initialDatasets={{ u1: me }} disableCloudSync>
        <WellnessView />
        <MeditationProbe />
      </WorkspaceProvider>
    );

    fireEvent.click(screen.getByRole('button', { name: /Log \+5m to Meditation/i }));
    expect(screen.getByTestId('med-probe').textContent).toBe('5');
    expect(screen.getByRole('heading', { name: /Life balance/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Consistency, last 30 days/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/Last 30 days consistency/i).children).toHaveLength(30);
    expect(screen.getByLabelText(/How's your energy\?/i)).toBeInTheDocument();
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

function MeditationProbe() {
  const { activeData, selectedDate } = useWorkspace();
  return <span data-testid="med-probe">{activeData.logsByDate[selectedDate]?.meditationMin ?? 0}</span>;
}

function SwitchToPeerThenRender() {
  const { setViewingUserId } = useWorkspace();
  return (
    <>
      <button type="button" onClick={() => setViewingUserId('u2')}>switch-peer</button>
      <TodayView onOpenCheckIn={vi.fn()} onOpenSkills={vi.fn()} onOpenLibrary={vi.fn()} />
    </>
  );
}
