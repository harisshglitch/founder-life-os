import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { WorkspaceProvider, createEmptyDataset, useWorkspace } from '../../../context/WorkspaceContext';
import { LibrarySkillsView } from '../../library/LibrarySkillsView';
import { WellnessView } from '../../wellness/WellnessView';
import { TodayView } from '../TodayView';
import { NightCheckInModal } from '../NightCheckInModal';

describe('TodayView, LibrarySkillsView, WellnessView, and NightCheckInModal', () => {
  it('keeps Today uncluttered (11 habit cards, Drink water glass, Mood, Tasks, Sleep, Day timeline) with zero Library or Life Balance clutter on Today', () => {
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
    const habitEls = list.querySelectorAll('[data-habit-id]');
    expect(habitEls).toHaveLength(11);
    // Drink water is the first habit tile
    expect(habitEls[0].getAttribute('data-habit-id')).toBe('water');

    // Today stays clean: Library bookshelf, Life balance, 40-week consistency, and Habit squares live in Library / Tracking
    expect(screen.queryByTestId('wooden-bookshelf')).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: /Life balance/i })).not.toBeInTheDocument();
    expect(screen.queryByTestId('consistency-40w-grid')).not.toBeInTheDocument();
    expect(screen.queryByTestId('habit-square-board-grid')).not.toBeInTheDocument();

    // Daily essentials stay right on Today
    const pourBtn = within(list).getByRole('button', { name: /Pour \+0\.5L/i });
    expect(screen.getByRole('heading', { name: /How do you feel\?/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /^Tasks$/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Day timeline/i })).toBeInTheDocument();

    // Direct Pour +0.5L and Decrease right inside Drink water card
    fireEvent.click(pourBtn);
    fireEvent.click(pourBtn);
    expect(within(list).getByText(/1 Liter \/ 3\.0 L/i)).toBeInTheDocument();
    fireEvent.click(within(list).getByRole('button', { name: /Decrease Drink water/i }));
    expect(within(list).getByText(/0\.5 Liters \/ 3\.0 L/i)).toBeInTheDocument();

    // Exceed phone cap (>60m) directly on the Phone limit tile
    const phonePlus = within(list).getByRole('button', { name: /add 15m phone/i });
    for (let i = 0; i < 5; i++) fireEvent.click(phonePlus);
    expect(within(list).getByText(/Limit Exceeded/i)).toBeInTheDocument();
    fireEvent.click(within(list).getByRole('button', { name: /subtract 15m phone/i }));
    expect(within(list).queryByText(/Limit Exceeded/i)).not.toBeInTheDocument();

    // Single inline details drawer exclusivity
    fireEvent.click(screen.getByRole('button', { name: /Adjust Fitness/i }));
    expect(screen.getByRole('heading', { name: /Adjust Fitness/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Adjust Meditation/i }));
    expect(screen.getByLabelText(/Meditation minutes/i)).toHaveValue(0);
    expect(screen.queryByRole('heading', { name: /Adjust Fitness/i })).not.toBeInTheDocument();
  });

  it('unifies Bookshelf (add books + tick finished) and Skills to Master (add + tick, no categories or focus timer) in LibrarySkillsView', () => {
    const me = createEmptyDataset('u1', 'Harissh');
    render(
      <WorkspaceProvider currentUserId="u1" initialDatasets={{ u1: me }} disableCloudSync>
        <LibrarySkillsView />
      </WorkspaceProvider>
    );

    expect(screen.getByTestId('wooden-bookshelf')).toBeInTheDocument();
    expect(screen.queryByText(/Tech & Engineering/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Focus timer/i)).not.toBeInTheDocument();

    const bookInput = screen.getByLabelText(/New book title/i);
    fireEvent.change(bookInput, { target: { value: 'Atomic Habits' } });
    fireEvent.submit(bookInput.closest('form')!);
    fireEvent.change(bookInput, { target: { value: 'Deep Work' } });
    fireEvent.submit(bookInput.closest('form')!);

    expect(screen.getByText(/0 finished · 2 books on shelf/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Mark Atomic Habits finished/i }));
    expect(screen.getByText(/1 finished · 2 books on shelf/i)).toBeInTheDocument();

    const skillInput = screen.getByLabelText(/New skill name/i);
    fireEvent.change(skillInput, { target: { value: 'TypeScript' } });
    fireEvent.submit(skillInput.closest('form')!);
    fireEvent.change(skillInput, { target: { value: 'Deep Learning' } });
    fireEvent.submit(skillInput.closest('form')!);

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
    expect(screen.getByRole('button', { name: /^Log Fitness$/i })).toBeDisabled();
    expect(screen.queryByPlaceholderText(/Add a concrete task/i)).not.toBeInTheDocument();
  });

  it('steps through NightCheckInModal with Next button', () => {
    const me = createEmptyDataset('u1', 'Harissh');
    render(
      <WorkspaceProvider currentUserId="u1" initialDatasets={{ u1: me }} disableCloudSync>
        <NightCheckInModal open onClose={vi.fn()} />
      </WorkspaceProvider>
    );
    expect(screen.getByText(/STEP 1 OF 12/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Next/i }));
    expect(screen.getByText(/STEP 2 OF 12/i)).toBeInTheDocument();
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
