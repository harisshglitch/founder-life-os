import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { AuthGate } from '../AuthGate';

describe('AuthGate', () => {
  it('renders Google Sign-In button and Email/Password tabs with password validation', async () => {
    const onGoogle = vi.fn().mockResolvedValue(undefined);
    const onSignIn = vi.fn().mockResolvedValue(true);
    const onSignUp = vi.fn().mockResolvedValue(true);

    render(
      <AuthGate
        authError={null}
        authNotice={null}
        onGoogleSignIn={onGoogle}
        onEmailSignIn={onSignIn}
        onEmailSignUp={onSignUp}
        onClearMessages={vi.fn()}
      />
    );

    const googleBtn = screen.getByRole('button', { name: /continue with google/i });
    await act(async () => {
      fireEvent.click(googleBtn);
    });
    expect(onGoogle).toHaveBeenCalledTimes(1);

    // Switch to Create Account and test password mismatch validation
    fireEvent.click(screen.getByRole('button', { name: /create account/i }));
    fireEvent.change(screen.getByLabelText(/display name/i), { target: { value: 'Harissh' } });
    fireEvent.change(screen.getByLabelText(/email/i), { target: { value: 'h@example.com' } });
    fireEvent.change(screen.getByLabelText(/^password$/i), { target: { value: 'secret12' } });
    fireEvent.change(screen.getByLabelText(/confirm password/i), { target: { value: 'different' } });
    fireEvent.click(screen.getByRole('button', { name: /create my workspace/i }));

    expect(screen.getByText(/passwords do not match/i)).toBeInTheDocument();
    expect(onSignUp).not.toHaveBeenCalled();
  });

  it('surfaces provider guidance cleanly when authError is passed', () => {
    render(
      <AuthGate
        authError="Google Sign-In is wired but not enabled in Supabase yet."
        authNotice={null}
        onGoogleSignIn={vi.fn()}
        onEmailSignIn={vi.fn()}
        onEmailSignUp={vi.fn()}
        onClearMessages={vi.fn()}
      />
    );
    expect(screen.getByText(/google sign-in is wired/i)).toBeInTheDocument();
  });
});
