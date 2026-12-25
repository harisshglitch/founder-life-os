import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { parseBackupJson } from '../backup';
import { WorkspaceProvider, createEmptyDataset, useWorkspace } from '../../context/WorkspaceContext';
import { CalendarView } from '../../features/calendar/CalendarView';
import { LibraryView } from '../../features/library/LibraryView';
import { SundayResetView } from '../../features/reset/SundayResetView';
import { SettingsView } from '../../features/settings/SettingsView';

describe('Important review findings regression suite', () => {
  it('Finding #6a: generates deterministic UUIDs across repeated Gemini v3 imports', () => {
    const raw = JSON.stringify({
      version: 3,
      userData: {
        skills: [{ id: 'sk_alpha', name: 'Rust', category: 'Core' }],
        books: [{ id: 'bk_1', title: 'SICP', totalPages: 400, currentPage: 50 }],
        customHabits: [{ id: 'ch_1', name: 'Stretch', type: 'check', target: 1 }],
        logsByDate: { '2026-12-20': { extraSkillId: 'sk_alpha', customHabitValues: { ch_1: 1 } } },
      },
    });
    const first = parseBackupJson(raw);
    const second = parseBackupJson(raw);
    expect(first.ok && second.ok).toBe(true);
    if (!first.ok || !second.ok) return;
    expect(first.data.skills[0].id).toBe(second.data.skills[0].id);
    expect(first.data.books[0].id).toBe(second.data.books[0].id);
    expect(first.data.customHabits[0].id).toBe(second.data.customHabits[0].id);
    expect(first.data.logsByDate['2026-12-20'].extraSkillId).toBe(first.data.skills[0].id);
  });

  it('Finding #6b: rejects null logsByDate and sanitizes invalid v4 entries without crashing', () => {
    const badNull = parseBackupJson(JSON.stringify({ version: 4, dataset: { logsByDate: null } }));
    expect(badNull.ok).toBe(false);

    const messyV4 = parseBackupJson(
      JSON.stringify({
        version: 4,
        dataset: {
          logsByDate: {},
          skills: [null, { id: 'not-uuid', name: 'Go', category: 'Core', completed: false }],
          calendarBlocks: [
            { id: '1', blockDate: '2026-12-25', startMin: 600, endMin: 500, title: 'Invalid inverted', category: 'gym', done: false, notes: '' },
            { id: '2', blockDate: '2026-12-25', startMin: 600, endMin: 660, title: 'Valid block', category: 'gym', done: false, notes: '' },
          ],
          moneyEntries: [
            { id: 'm1', entryDate: '2026-12-25', entryType: 'expense', amount: -50, category: 'Other', note: 'Bad negative' },
          ],
          bucketListItems: [
            { id: 'b1', year: 2027, position: 1, title: 'First', completed: false, completedAt: null, memoryNote: '' },
            { id: 'b2', year: 2027, position: 1, title: 'Duplicate Pos', completed: false, completedAt: null, memoryNote: '' },
          ],
        },
      })
    );
    expect(messyV4.ok).toBe(true);
    if (!messyV4.ok) return;
    expect(messyV4.data.skills).toHaveLength(1);
    expect(messyV4.data.calendarBlocks).toHaveLength(1);
    expect(messyV4.data.calendarBlocks[0].title).toBe('Valid block');
    expect(messyV4.data.moneyEntries).toHaveLength(0);
    expect(messyV4.data.bucketListItems).toHaveLength(1);
  });

  it('Finding #7: rapid double +10 clicks on book at 196/200 adds only +4 total to readingPages', () => {
    const me = createEmptyDataset('u1', 'Harissh');
    me.books = [
      {
        id: '11111111-1111-4111-8111-111111111111',
        title: 'DDIA',
        author: 'Kleppmann',
        totalPages: 200,
        currentPages: 196,
        status: 'reading',
        spineIdx: 0,
        rating: 0,
        takeaway: '',
        finishedAt: null,
      },
    ];

    function Probe() {
      const { activeData, selectedDate } = useWorkspace();
      return (
        <div data-testid="pages-probe">
          {activeData.books[0]?.currentPages}|{activeData.logsByDate[selectedDate]?.readingPages ?? 0}
        </div>
      );
    }

    render(
      <WorkspaceProvider currentUserId="u1" initialDatasets={{ u1: me }} disableCloudSync>
        <LibraryView />
        <Probe />
      </WorkspaceProvider>
    );

    const plus10 = screen.getByRole('button', { name: '+10' });
    // Two synchronous clicks in same tick before re-render
    fireEvent.click(plus10);
    fireEvent.click(plus10);

    expect(screen.getByTestId('pages-probe').textContent).toBe('200|4');
  });

  it('Finding #8a: CalendarView adds blocks to the navigated week rather than stale previous week', () => {
    const me = createEmptyDataset('u1', 'Harissh');
    render(
      <WorkspaceProvider currentUserId="u1" initialDatasets={{ u1: me }} disableCloudSync>
        <CalendarView />
      </WorkspaceProvider>
    );

    // Move forward 1 week
    fireEvent.click(screen.getByRole('button', { name: /Next week/i }));
    fireEvent.change(screen.getByPlaceholderText(/Block title/i), { target: { value: 'Next Week Block' } });
    fireEvent.click(screen.getByRole('button', { name: /Add Block/i }));

    // Block must appear inside the currently displayed next week!
    expect(screen.getByText('Next Week Block')).toBeInTheDocument();
  });

  it('Finding #8b: SundayResetView updates form values when switching selectedDate to another week', () => {
    const me = createEmptyDataset('u1', 'Harissh');
    me.sundayResets['2026-W52'] = {
      weekKey: '2026-W52',
      wins: 'Shipped v1',
      slipped: '',
      adjustments: '',
      topPriorities: ['Launch'],
      completedAt: null,
    };
    me.sundayResets['2026-W53'] = {
      weekKey: '2026-W53',
      wins: 'Week 53 wins',
      slipped: '',
      adjustments: '',
      topPriorities: [],
      completedAt: null,
    };

    function Switcher() {
      const { setSelectedDate } = useWorkspace();
      return (
        <>
          <button type="button" onClick={() => setSelectedDate('2026-12-25')}>w52</button>
          <button type="button" onClick={() => setSelectedDate('2026-12-29')}>w53</button>
          <SundayResetView />
        </>
      );
    }

    render(
      <WorkspaceProvider currentUserId="u1" initialDatasets={{ u1: me }} disableCloudSync>
        <Switcher />
      </WorkspaceProvider>
    );

    fireEvent.click(screen.getByText('w52'));
    expect(screen.getByDisplayValue('Shipped v1')).toBeInTheDocument();

    fireEvent.click(screen.getByText('w53'));
    expect(screen.getByDisplayValue('Week 53 wins')).toBeInTheDocument();
  });

  it('Finding #8c: SettingsView syncs Display Name input when profile updates externally', () => {
    const me = createEmptyDataset('u1', 'Founder');

    function Harness() {
      const { updateProfile } = useWorkspace();
      return (
        <>
          <button type="button" onClick={() => updateProfile({ displayName: 'Harissh G' })}>
            hydrate-name
          </button>
          <SettingsView />
        </>
      );
    }

    render(
      <WorkspaceProvider currentUserId="u1" initialDatasets={{ u1: me }} disableCloudSync>
        <Harness />
      </WorkspaceProvider>
    );

    expect(screen.getByDisplayValue('Founder')).toBeInTheDocument();
    fireEvent.click(screen.getByText('hydrate-name'));
    expect(screen.getByDisplayValue('Harissh G')).toBeInTheDocument();
  });
});
