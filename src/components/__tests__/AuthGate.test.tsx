import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { AuthGate } from '../AuthGate';

describe('AuthGate', () => {
  it('supports Username + Password sign in and create account validation without requiring @', async () => {
    const onGoogle = vi.fn().mockResolvedValue(undefined);
    const onSignIn = vi.fn().mockResolvedValue(true);
    const onSignUp = vi.fn().mockResolvedValue(true);

    render(
      <AuthGate
        authError={null}
        authNotice={null}
        googleEnabled={true}
        onGoogleSignIn={onGoogle}
        onCredentialsSignIn={onSignIn}
        onCredentialsSignUp={onSignUp}
        onClearMessages={vi.fn()}
      />
    );

    // Sign in with simple username (no @ needed)
    fireEvent.change(screen.getByLabelText(/username or email/i), { target: { value: 'harissh' } });
    fireEvent.change(screen.getByLabelText(/^password$/i), { target: { value: 'secret12' } });
    const signInButtons = screen.getAllByRole('button', { name: /^sign in$/i });
    const submitBtn = signInButtons.find((b) => b.getAttribute('type') === 'submit')!;
    await act(async () => {
      fireEvent.click(submitBtn);
    });
    expect(onSignIn).toHaveBeenCalledWith('harissh', 'secret12');

    // Google button triggers OAuth when enabled
    const googleBtn = screen.getByRole('button', { name: /continue with google/i });
    await act(async () => {
      fireEvent.click(googleBtn);
    });
    expect(onGoogle).toHaveBeenCalledTimes(1);

    // Switch to Create Account and test password mismatch validation
    fireEvent.click(screen.getByRole('button', { name: /create account/i }));
    fireEvent.change(screen.getByLabelText(/display name/i), { target: { value: 'Harissh' } });
    fireEvent.change(screen.getByLabelText(/username or email/i), { target: { value: 'harissh' } });
    fireEvent.change(screen.getByLabelText(/^password$/i), { target: { value: 'secret12' } });
    fireEvent.change(screen.getByLabelText(/confirm password/i), { target: { value: 'different' } });
    fireEvent.click(screen.getByRole('button', { name: /create my workspace/i }));

    expect(screen.getByText(/passwords do not match/i)).toBeInTheDocument();
    expect(onSignUp).not.toHaveBeenCalled();
  });

  it('prevents broken Google 400 redirects when googleEnabled is false and shows inline setup note', () => {
    const onGoogle = vi.fn().mockResolvedValue(undefined);

    render(
      <AuthGate
        authError={null}
        authNotice={null}
        googleEnabled={false}
        onGoogleSignIn={onGoogle}
        onCredentialsSignIn={vi.fn().mockResolvedValue(true)}
        onCredentialsSignUp={vi.fn().mockResolvedValue(true)}
        onClearMessages={vi.fn()}
      />
    );

    expect(screen.queryByRole('button', { name: /continue with google/i })).not.toBeInTheDocument();
    expect(screen.getByText(/google sign-in not configured yet/i)).toBeInTheDocument();
    expect(onGoogle).not.toHaveBeenCalled();
  });

  it('auto-selects Create Account and shows squad invite banner when opened with ?join=CODE', () => {
    window.history.replaceState({}, '', '/?join=XYZ789');
    sessionStorage.clear();

    render(
      <AuthGate
        authError={null}
        authNotice={null}
        googleEnabled={false}
        onGoogleSignIn={vi.fn()}
        onCredentialsSignIn={vi.fn()}
        onCredentialsSignUp={vi.fn()}
        onClearMessages={vi.fn()}
      />
    );

    expect(screen.getByText(/XYZ789/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/display name/i)).toBeInTheDocument();

    window.history.replaceState({}, '', '/');
    sessionStorage.clear();
  });
});
