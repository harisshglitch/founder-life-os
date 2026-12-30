import { afterEach, describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { AuthGate } from '../../components/AuthGate';
import { WorkspaceProvider, createEmptyDataset, useWorkspace } from '../../context/WorkspaceContext';
import { LibraryView } from '../../features/library/LibraryView';
import { MonthlyMatrixSubTab } from '../../features/progress/MonthlyMatrixSubTab';
import { HabitSquareBoard } from '../../features/today/HabitSquareBoard';
import { LifeBalanceCard } from '../../features/today/LifeBalanceCard';
import { MoodRatingCard } from '../../features/today/MoodRatingCard';
import { createBlankDayLog } from '../constants';
import { shiftDateStr, todayDateStr } from '../dates';
import { computeMonthStats } from '../scoring';

describe('A-to-Z audit fix regression suite', () => {
  afterEach(() => {
    window.history.replaceState({}, '', '/');
    sessionStorage.clear();
  });

  it('SEC-C1: Create Account pre-fills the invite code from ?join= and passes it to sign-up', async () => {
    window.history.replaceState({}, '', '/?join=CS6GC9');
    const onSignUp = vi.fn().mockResolvedValue(true);
    render(
      <AuthGate
        authError={null}
        authNotice={null}
        googleEnabled={false}
        onGoogleSignIn={vi.fn()}
        onCredentialsSignIn={vi.fn()}
        onCredentialsSignUp={onSignUp}
        onClearMessages={vi.fn()}
      />
    );
    const inviteInput = screen.getByLabelText(/Squad Invite Code/i) as HTMLInputElement;
    expect(inviteInput.value).toBe('CS6GC9');

    fireEvent.change(screen.getByLabelText(/Display Name/i), { target: { value: 'Rahul' } });
    fireEvent.change(screen.getByLabelText(/Username or Email/i), { target: { value: 'rahul' } });
    fireEvent.change(screen.getByLabelText(/^Password$/i), { target: { value: 'secret123' } });
    fireEvent.change(screen.getByLabelText(/Confirm Password/i), { target: { value: 'secret123' } });
    fireEvent.click(screen.getByRole('button', { name: /Create My Workspace/i }));
    await screen.findByRole('button', { name: /Create My Workspace/i });
    expect(onSignUp).toHaveBeenCalledWith('Rahul', 'rahul', 'secret123', 'CS6GC9');
  });

  it('SEC-C1: rejects a malformed invite code before calling the server', () => {
    const onSignUp = vi.fn().mockResolvedValue(true);
    render(
      <AuthGate
        authError={null}
        authNotice={null}
        googleEnabled={false}
        onGoogleSignIn={vi.fn()}
        onCredentialsSignIn={vi.fn()}
        onCredentialsSignUp={onSignUp}
        onClearMessages={vi.fn()}
      />
    );
    fireEvent.click(screen.getByRole('button', { name: /^Create Account$/i }));
    fireEvent.change(screen.getByLabelText(/Display Name/i), { target: { value: 'Rahul' } });
    fireEvent.change(screen.getByLabelText(/Username or Email/i), { target: { value: 'rahul' } });
    fireEvent.change(screen.getByLabelText(/^Password$/i), { target: { value: 'secret123' } });
    fireEvent.change(screen.getByLabelText(/Confirm Password/i), { target: { value: 'secret123' } });
    fireEvent.change(screen.getByLabelText(/Squad Invite Code/i), { target: { value: 'AB1' } });
    fireEvent.click(screen.getByRole('button', { name: /Create My Workspace/i }));
    expect(screen.getByRole('alert').textContent).toMatch(/6 letters/i);
    expect(onSignUp).not.toHaveBeenCalled();
  });

  it('CONTRA-1: energy slider and day-rating stars write independent values', () => {
    const onRating = vi.fn();
    const onEnergy = vi.fn();
    render(
      <MoodRatingCard
        mood=""
        dayRating={2}
        energyLevel={4}
        dayNote=""
        disabled={false}
        onChangeMood={vi.fn()}
        onChangeRating={onRating}
        onChangeEnergy={onEnergy}
        onChangeNote={vi.fn()}
      />
    );
    const slider = screen.getByLabelText(/How's your energy/i) as HTMLInputElement;
    expect(slider.value).toBe('4');
    fireEvent.change(slider, { target: { value: '1' } });
    expect(onEnergy).toHaveBeenCalledWith(1);
    expect(onRating).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Day rating 5' }));
    expect(onRating).toHaveBeenCalledWith(5);
    expect(onEnergy).toHaveBeenCalledTimes(1);
  });

  it('BUG-1: selecting a past square keeps today visible and clickable (not greyed as future)', () => {
    const today = todayDateStr();
    const pastDay = shiftDateStr(today, -10);
    const onSelect = vi.fn();
    const { container } = render(
      <HabitSquareBoard
        focus="all"
        onChangeFocus={vi.fn()}
        selectedDate={pastDay}
        logsByDate={{}}
        peerLogsList={[]}
        onSelectDate={onSelect}
      />
    );
    const todaySquare = container.querySelector(`[data-square-date="${today}"]`) as HTMLElement;
    expect(todaySquare).not.toBeNull();
    expect(todaySquare.getAttribute('data-future')).toBeNull();
    fireEvent.click(todaySquare);
    expect(onSelect).toHaveBeenCalledWith(today);
  });

  it('CONTRA-3: Life balance ring shows the same 11-habit % as Today', () => {
    const today = todayDateStr();
    // 3 of 11 met: water, fitness, nutrition -> Math.round(3/11 * 100) = 27%, Body 3/5 · 60%
    const log = { ...createBlankDayLog(today), waterL: 3, gymDone: true, nutritionDone: true };
    render(<LifeBalanceCard selectedDate={today} logsByDate={{ [today]: log }} />);
    expect(screen.getByText('27%')).toBeInTheDocument();
    expect(screen.getByText(/3\/5 · 60%/)).toBeInTheDocument();
  });

  it('BUG-2: an untouched "Set Page" submit never wipes book progress', () => {
    const me = createEmptyDataset('u1', 'Harissh');
    me.books = [
      {
        id: '22222222-2222-4222-8222-222222222222',
        title: 'Deep Work',
        author: 'Newport',
        totalPages: 300,
        currentPages: 120,
        status: 'reading',
        spineIdx: 0,
        rating: 0,
        takeaway: '',
        finishedAt: null,
      },
    ];
    function Probe() {
      const { activeData } = useWorkspace();
      return <div data-testid="book-probe">{activeData.books[0]?.currentPages}</div>;
    }
    render(
      <WorkspaceProvider currentUserId="u1" initialDatasets={{ u1: me }} disableCloudSync>
        <LibraryView />
        <Probe />
      </WorkspaceProvider>
    );
    fireEvent.click(screen.getByRole('button', { name: /Set Page/i }));
    expect(screen.getByTestId('book-probe').textContent).toBe('120');
  });

  it('BUG-3: Monthly matrix Undo restores above-minimum volume after an accidental tap', () => {
    const today = todayDateStr();
    const me = createEmptyDataset('u1', 'Harissh');
    me.logsByDate[today] = { ...createBlankDayLog(today), waterL: 4.5 };
    const [y, m] = today.split('-').map(Number);

    function Harness() {
      const { activeData } = useWorkspace();
      return (
        <>
          <MonthlyMatrixSubTab
            matrixMonth={m - 1}
            matrixYear={y}
            setMatrixMonth={vi.fn()}
            setMatrixYear={vi.fn()}
            monthStats={computeMonthStats(activeData.logsByDate, y, m - 1)}
          />
          <div data-testid="water-probe">{activeData.logsByDate[today]?.waterL ?? 0}</div>
        </>
      );
    }
    render(
      <WorkspaceProvider currentUserId="u1" initialDatasets={{ u1: me }} disableCloudSync>
        <Harness />
      </WorkspaceProvider>
    );
    fireEvent.click(screen.getByRole('button', { name: `Water Intake on ${today}` }));
    expect(screen.getByTestId('water-probe').textContent).toBe('0');
    fireEvent.click(screen.getByRole('button', { name: /Undo/i }));
    expect(screen.getByTestId('water-probe').textContent).toBe('4.5');
  });
});
