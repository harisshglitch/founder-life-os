import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { WorkspaceProvider, createEmptyDataset } from '../../../context/WorkspaceContext';
import { GoalsView } from '../GoalsView';

describe('GoalsView', () => {
  it('adds quarterly goals and completes annual bucket-list stamps', () => {
    const me = createEmptyDataset('u1', 'Harissh');
    render(
      <WorkspaceProvider currentUserId="u1" initialDatasets={{ u1: me }} disableCloudSync>
        <GoalsView />
      </WorkspaceProvider>
    );

    fireEvent.change(screen.getByPlaceholderText(/Goal title/i), { target: { value: 'Run a 10K race' } });
    fireEvent.click(screen.getByRole('button', { name: /\+ Add Goal/i }));
    expect(screen.getByText('Run a 10K race')).toBeInTheDocument();

    fireEvent.change(screen.getByPlaceholderText(/Add bucket list item/i), {
      target: { value: 'Ship Founder OS' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Add Stamp/i }));
    expect(screen.getByText('Ship Founder OS')).toBeInTheDocument();
  });
});
