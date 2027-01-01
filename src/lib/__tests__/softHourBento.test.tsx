import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { AppShell } from '../../components/AppShell';
import { WorkspaceProvider, createEmptyDataset, useWorkspace } from '../../context/WorkspaceContext';
import { GoalsView } from '../../features/goals/GoalsView';
import { LibrarySkillsView } from '../../features/library/LibrarySkillsView';
import { ProgressView } from '../../features/progress/ProgressView';
import { TodayView } from '../../features/today/TodayView';
import { resolveWorldImageFile } from '../constants';
import { resolveSkyPhase, shiftDateStr, todayDateStr } from '../dates';
import { profileToRow, rowToProfile } from '../dbMappers';

describe('SoftHour scrollable bento OS, Living Worlds, Sky Phases & Widgets', () => {
  it('round-trips world_scene, sky_mode, countdown_title, and countdown_date through DB mappers and sanitizes invalid values', () => {
    const base = createEmptyDataset('u1', 'Harissh').profile;
    const row = profileToRow({
      ...base,
      worldScene: 'koi',
      skyMode: 'sunset',
      countdownTitle: 'MVP Launch',
      countdownDate: '2027-06-01',
    });

    expect(row.world_scene).toBe('koi');
    expect(row.sky_mode).toBe('sunset');
    expect(row.countdown_title).toBe('MVP Launch');
    expect(row.countdown_date).toBe('2027-06-01');

    const restored = rowToProfile(row);
    expect(restored.worldScene).toBe('koi');
    expect(restored.skyMode).toBe('sunset');
    expect(restored.countdownTitle).toBe('MVP Launch');
    expect(restored.countdownDate).toBe('2027-06-01');

    const sanitized = rowToProfile({
      ...row,
      world_scene: 'invalid_world',
      sky_mode: 'invalid_sky',
      countdown_date: 'not-a-date',
    });
    expect(sanitized.worldScene).toBe('fuji');
    expect(sanitized.skyMode).toBe('auto');
    expect(sanitized.countdownDate).toBe('');
  });

  it('resolves sky phases across clock hours and explicit overrides', () => {
    expect(resolveSkyPhase('sunrise')).toBe('sunrise');
    expect(resolveSkyPhase('daytime')).toBe('daytime');
    expect(resolveSkyPhase('sunset')).toBe('sunset');
    expect(resolveSkyPhase('night')).toBe('night');
    expect(resolveSkyPhase('auto', new Date(2027, 0, 1, 7, 0))).toBe('sunrise');
    expect(resolveSkyPhase('auto', new Date(2027, 0, 1, 13, 0))).toBe('daytime');
    expect(resolveSkyPhase('auto', new Date(2027, 0, 1, 18, 0))).toBe('sunset');
    expect(resolveSkyPhase('auto', new Date(2027, 0, 1, 22, 0))).toBe('night');
  });

  it('switches Living Worlds and Sky Phases from the hero HUD, updates document data-world/data-sky, and logs habits via 1-to-1 hero hotspots', () => {
    const me = createEmptyDataset('u1', 'Harissh');
    render(
      <WorkspaceProvider currentUserId="u1" initialDatasets={{ u1: me }} disableCloudSync>
        <AppShell
          activeTab="today"
          onSelectTab={vi.fn()}
          onOpenCheckIn={vi.fn()}
          onSignOut={vi.fn()}
        >
          <TodayView
            onOpenCheckIn={vi.fn()}
            onOpenSkills={vi.fn()}
            onOpenLibrary={vi.fn()}
          />
        </AppShell>
      </WorkspaceProvider>
    );

    // Default world is Fuji in Blossom
    expect(document.documentElement.getAttribute('data-world')).toBe('fuji');

    // Switch Sky Phase to Night and Sunset via Hero HUD
    fireEvent.click(screen.getByRole('button', { name: /^Night sky$/i }));
    expect(document.documentElement.getAttribute('data-sky')).toBe('night');

    fireEvent.click(screen.getByRole('button', { name: /^Sunset sky$/i }));
    expect(document.documentElement.getAttribute('data-sky')).toBe('sunset');

    // Open Living Worlds 3x2 picker and switch across new worlds (Koi pond -> Alpine aurora -> Kyoto rain)
    fireEvent.click(screen.getByRole('button', { name: /Choose living world/i }));
    fireEvent.click(screen.getByRole('button', { name: /Koi pond/i }));
    expect(document.documentElement.getAttribute('data-world')).toBe('koi');

    fireEvent.click(screen.getByRole('button', { name: /Choose living world/i }));
    fireEvent.click(screen.getByRole('button', { name: /Alpine aurora/i }));
    expect(document.documentElement.getAttribute('data-world')).toBe('aurora');

    fireEvent.click(screen.getByRole('button', { name: /Choose living world/i }));
    fireEvent.click(screen.getByRole('button', { name: /Kyoto rain/i }));
    expect(document.documentElement.getAttribute('data-world')).toBe('rain');

    // Switch room color palette directly from the Worlds & Rooms picker (Mocha Cream)
    fireEvent.click(screen.getByRole('button', { name: /Choose living world/i }));
    fireEvent.click(screen.getByRole('button', { name: /Mocha Cream/i }));
    expect(document.documentElement.getAttribute('data-theme')).toBe('mocha');
    fireEvent.click(screen.getByRole('button', { name: /Close world picker/i }));

    // Click a 1-to-1 hero hotspot (Daily Fitness) to bloom & log it directly
    const gymCard = screen.getByTestId('habits-tracker-list').querySelector('[data-habit-id="gym"]')!;
    expect(gymCard.getAttribute('data-met')).toBe('false');
    fireEvent.click(screen.getByRole('button', { name: /Scene bloom: Daily Fitness/i }));
    expect(gymCard.getAttribute('data-met')).toBe('true');
  });

  it('resolves dedicated sky paintings for Fuji across all 4 sky phases', () => {
    expect(resolveWorldImageFile('fuji', 'sunrise')).toBe('worlds/fuji_sunrise.webp');
    expect(resolveWorldImageFile('fuji', 'daytime')).toBe('worlds/fuji_daytime.webp');
    expect(resolveWorldImageFile('fuji', 'sunset')).toBe('worlds/fuji_sunset.webp');
    expect(resolveWorldImageFile('fuji', 'night')).toBe('worlds/fuji.webp');
    expect(resolveWorldImageFile('night_sky', 'daytime')).toBe('worlds/night_sky.webp');
    expect(resolveWorldImageFile('koi', 'night')).toBe('worlds/koi.webp');
  });

  it('opens a book in the 3D hinged modal from LibrarySkillsView wooden bookshelf and syncs +5 pages directly to Reading', () => {
    const me = createEmptyDataset('u1', 'Harissh');
    me.books = [
      {
        id: '33333333-3333-4333-8333-333333333333',
        title: 'Atomic Habits',
        author: 'James Clear',
        totalPages: 320,
        currentPages: 40,
        status: 'reading',
        spineIdx: 0,
        rating: 0,
        takeaway: '',
        finishedAt: null,
      },
    ];

    function ReadingProbe() {
      const { activeData, selectedDate } = useWorkspace();
      return (
        <span data-testid="reading-probe">
          {activeData.books[0]?.currentPages}|{activeData.logsByDate[selectedDate]?.readingPages ?? 0}
        </span>
      );
    }

    render(
      <WorkspaceProvider currentUserId="u1" initialDatasets={{ u1: me }} disableCloudSync>
        <LibrarySkillsView />
        <ReadingProbe />
      </WorkspaceProvider>
    );

    fireEvent.click(screen.getByRole('button', { name: /Open book Atomic Habits/i }));
    const modal = screen.getByTestId('book-3d-modal');
    expect(within(modal).getByText(/Page 40/i)).toBeInTheDocument();

    fireEvent.click(within(modal).getByRole('button', { name: /5 pages/i }));
    expect(screen.getByTestId('reading-probe').textContent).toBe('45|5');

    fireEvent.click(within(modal).getByRole('button', { name: /Close book modal/i }));
    expect(screen.queryByTestId('book-3d-modal')).not.toBeInTheDocument();
  });

  it('renders 280-square 40-week Consistency, Life balance, and 98-square HabitSquareBoard inside ProgressView, and editable CountdownCard inside GoalsView', () => {
    const today = todayDateStr();
    const past = shiftDateStr(today, -14);
    const me = createEmptyDataset('u1', 'Harissh');

    function CountdownProbe() {
      const { myProfile } = useWorkspace();
      return (
        <span data-testid="countdown-probe">
          {myProfile.countdownTitle}|{myProfile.countdownDate}
        </span>
      );
    }

    const { unmount } = render(
      <WorkspaceProvider currentUserId="u1" initialDatasets={{ u1: me }} disableCloudSync>
        <ProgressView />
      </WorkspaceProvider>
    );

    expect(screen.getByRole('heading', { name: /Life balance/i })).toBeInTheDocument();

    const grid40 = screen.getByTestId('consistency-40w-grid');
    expect(grid40.querySelectorAll('[data-c40-date]')).toHaveLength(280);

    const squareBoard = screen.getByTestId('habit-square-board-grid');
    expect(squareBoard.querySelectorAll('[data-square-date]')).toHaveLength(98);

    // Selecting a past square keeps real today clickable (not marked future)
    const pastSq = grid40.querySelector(`[data-c40-date="${past}"]`) as HTMLElement;
    expect(pastSq).not.toBeNull();
    fireEvent.click(pastSq);
    const todaySq = grid40.querySelector(`[data-c40-date="${today}"]`) as HTMLElement;
    expect(todaySq).not.toBeNull();
    expect(todaySq.getAttribute('data-future')).toBeNull();

    unmount();

    render(
      <WorkspaceProvider currentUserId="u1" initialDatasets={{ u1: me }} disableCloudSync>
        <GoalsView />
        <CountdownProbe />
      </WorkspaceProvider>
    );

    // Edit pinned milestone countdown inline inside GoalsView
    fireEvent.click(screen.getByRole('button', { name: /Edit countdown milestone/i }));
    fireEvent.change(screen.getByLabelText(/Milestone title/i), { target: { value: 'Series A Demo' } });
    fireEvent.change(screen.getByLabelText(/Milestone target date/i), { target: { value: '2027-09-15' } });
    fireEvent.click(within(screen.getByTestId('countdown-card')).getByRole('button', { name: /^Save$/i }));

    expect(screen.getByTestId('countdown-probe').textContent).toBe('Series A Demo|2027-09-15');
    expect(screen.getByRole('heading', { name: /Series A Demo/i })).toBeInTheDocument();
  });
});
