import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { WorkspaceProvider, createEmptyDataset, useWorkspace } from '../../../context/WorkspaceContext';
import { MoneyView } from '../MoneyView';
import { JournalView } from '../../journal/JournalView';

function PeerHarness() {
  const { setViewingUserId } = useWorkspace();
  return (
    <div>
      <button type="button" onClick={() => setViewingUserId('u2')}>
        view-private-peer
      </button>
      <button type="button" onClick={() => setViewingUserId('u3')}>
        view-shared-peer
      </button>
      <MoneyView />
      <JournalView />
    </div>
  );
}

describe('MoneyView and JournalView squad privacy enforcement', () => {
  it('renders PrivacyLockedCard when viewing a peer who keeps Money/Journal private, and read-only when shared', () => {
    const me = createEmptyDataset('u1', 'Harissh');
    const privatePeer = createEmptyDataset('u2', 'Arjun');
    privatePeer.profile.shareMoney = false;
    privatePeer.profile.shareJournal = false;
    privatePeer.moneyEntries = [
      { id: 'm1', entryDate: '2026-12-25', entryType: 'expense', amount: 999, category: 'Other', note: 'Secret spend' },
    ];

    const sharedPeer = createEmptyDataset('u3', 'Rohan');
    sharedPeer.profile.shareMoney = true;
    sharedPeer.profile.shareJournal = true;
    sharedPeer.savingsJars = [
      { id: 'j1', name: 'Japan Trip', targetAmount: 50000, currentAmount: 15000, color: '#4da87a' },
    ];

    render(
      <WorkspaceProvider
        currentUserId="u1"
        initialDatasets={{ u1: me, u2: privatePeer, u3: sharedPeer }}
        disableCloudSync
      >
        <PeerHarness />
      </WorkspaceProvider>
    );

    fireEvent.click(screen.getByText('view-private-peer'));
    expect(screen.getByText(/Arjun keeps Money private/i)).toBeInTheDocument();
    expect(screen.getByText(/Arjun keeps Journal private/i)).toBeInTheDocument();
    expect(screen.queryByText('Secret spend')).not.toBeInTheDocument();

    fireEvent.click(screen.getByText('view-shared-peer'));
    expect(screen.getByText('Japan Trip')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Add Entry/i })).not.toBeInTheDocument();
  });
});
