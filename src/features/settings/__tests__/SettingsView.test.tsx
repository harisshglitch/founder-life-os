import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { WorkspaceProvider, createEmptyDataset, useWorkspace } from '../../../context/WorkspaceContext';
import { SettingsView } from '../SettingsView';

function ProfileProbe() {
  const { myProfile } = useWorkspace();
  return (
    <div data-testid="probe">
      {myProfile.theme}|{String(myProfile.shareJournal)}|{String(myProfile.shareMoney)}
    </div>
  );
}

describe('SettingsView theme switcher and privacy toggles', () => {
  it('switches themes and toggles Journal/Money squad sharing cleanly', () => {
    const me = createEmptyDataset('u1', 'Harissh');
    render(
      <WorkspaceProvider currentUserId="u1" initialDatasets={{ u1: me }} disableCloudSync>
        <SettingsView />
        <ProfileProbe />
      </WorkspaceProvider>
    );

    expect(screen.getByTestId('probe').textContent).toBe('meadow|false|false');

    fireEvent.click(screen.getByRole('button', { name: /Blush/i }));
    expect(screen.getByTestId('probe').textContent).toBe('blush|false|false');

    fireEvent.click(screen.getByLabelText(/Share Journal read-only/i));
    fireEvent.click(screen.getByLabelText(/Share Money read-only/i));
    expect(screen.getByTestId('probe').textContent).toBe('blush|true|true');
  });
});
