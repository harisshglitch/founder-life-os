import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { WorkspaceProvider, createEmptyDataset } from '../../context/WorkspaceContext';
import { AppShell } from '../AppShell';

describe('AppShell theming and read-only squad switching', () => {
  it('applies user theme to documentElement and shows read-only banner when viewing a squadmate', () => {
    const me = createEmptyDataset('u1', 'Harissh');
    me.profile.theme = 'summit';
    const peer = createEmptyDataset('u2', 'Arjun');

    render(
      <WorkspaceProvider
        currentUserId="u1"
        initialDatasets={{ u1: me, u2: peer }}
        initialSquad={{ id: 'sq1', code: 'ABC234', ownerId: 'u1' }}
        initialSquadMembers={[
          { squadId: 'sq1', userId: 'u1', role: 'owner' },
          { squadId: 'sq1', userId: 'u2', role: 'member' },
        ]}
        disableCloudSync
      >
        <AppShell
          activeTab="today"
          onSelectTab={vi.fn()}
          onOpenCheckIn={vi.fn()}
          onSignOut={vi.fn()}
        >
          <div>Content Area</div>
        </AppShell>
      </WorkspaceProvider>
    );

    expect(document.documentElement.getAttribute('data-theme')).toBe('summit');
    expect(screen.getByText(/SQUAD \(2\/3\)/i)).toBeInTheDocument();

    // Switch to Arjun (read-only)
    fireEvent.click(screen.getByRole('button', { name: /Arjun/i }));
    expect(screen.getByRole('status')).toHaveTextContent(/Viewing Arjun/i);
    expect(screen.getByRole('button', { name: /Back to Mine/i })).toBeInTheDocument();
  });
});
