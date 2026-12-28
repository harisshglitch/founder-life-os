import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { WorkspaceProvider, createEmptyDataset, useWorkspace } from '../../../context/WorkspaceContext';
import { SkillsView } from '../../skills/SkillsView';
import { WellnessView } from '../../wellness/WellnessView';
import { TodayView } from '../TodayView';
import { NightCheckInModal } from '../NightCheckInModal';

describe('TodayView, SkillsView, WellnessView, and NightCheckInModal', () => {
  it('renders 9 grouped habit rows with direct +/- controls, flags phone >1h directly, and enforces single inline details drawer', () => {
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
    expect(within(list).getByText(/Body & Fuel/i)).toBeInTheDocument();
    expect(within(list).getByText(/Study & Craft/i)).toBeInTheDocument();
    expect(within(list).getByText(/Mind & Focus/i)).toBeInTheDocument();
    expect(within(list).getByText(/Min 3\.0 L/i)).toBeInTheDocument();
    expect(within(list).getByText(/Min 6\.0 hours/i)).toBeInTheDocument();
    expect(within(list).getByText(/Min 10 pages/i)).toBeInTheDocument();
    expect(within(list).getByText(/Max 1 hour/i)).toBeInTheDocument();

    // Direct + and - right on Drink water row without opening a separate drawer
    fireEvent.click(screen.getByRole('button', { name: /Increase Drink water/i }));
    fireEvent.click(screen.getByRole('button', { name: /Increase Drink water/i }));
    expect(within(list).getByText('1 / 3.0 L')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Decrease Drink water/i }));
    expect(within(list).getByText('0.5 / 3.0 L')).toBeInTheDocument();

    // Exceed phone cap (>60m) directly on the Phone limit row
    const phonePlus = within(list).getByRole('button', { name: /add 15m phone/i });
    for (let i = 0; i < 5; i++) fireEvent.click(phonePlus);
    expect(within(list).getByText(/Limit Exceeded/i)).toBeInTheDocument();
    // Subtract back directly on the row
    fireEvent.click(within(list).getByRole('button', { name: /subtract 15m phone/i }));
    expect(within(list).queryByText(/Limit Exceeded/i)).not.toBeInTheDocument();

    // Single inline details drawer exclusivity
    fireEvent.click(screen.getByRole('button', { name: /Adjust Gym workout/i }));
    expect(screen.getByRole('heading', { name: /Adjust Gym workout/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Adjust Meditation/i }));
    expect(screen.getByLabelText(/Meditation minutes/i)).toHaveValue(0);
    expect(screen.queryByRole('heading', { name: /Adjust Gym workout/i })).not.toBeInTheDocument();
  });

  it('keeps Skills simple: add multiple skills with no categories or focus timer, and tick them off', () => {
    const me = createEmptyDataset('u1', 'Harissh');
    render(
      <WorkspaceProvider currentUserId="u1" initialDatasets={{ u1: me }} disableCloudSync>
        <SkillsView />
      </WorkspaceProvider>
    );

    expect(screen.queryByText(/Tech & Engineering/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Focus timer/i)).not.toBeInTheDocument();

    const input = screen.getByLabelText(/New skill name/i);
    fireEvent.change(input, { target: { value: 'TypeScript' } });
    fireEvent.submit(input.closest('form')!);
    fireEvent.change(input, { target: { value: 'Public Speaking' } });
    fireEvent.submit(input.closest('form')!);

    expect(screen.getByText('0 of 2 completed')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Toggle skill TypeScript/i }));
    expect(screen.getByText('1 of 2 completed')).toBeInTheDocument();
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
