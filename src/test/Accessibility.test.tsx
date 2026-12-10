import { useState } from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { PublicLayout } from '../components/layout/PublicLayout';
import { FormField, PasswordInput, TextInput } from '../components/ui/FormFields';
import { Modal } from '../components/ui/Modal';

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({
    isAuthenticated: false,
    profile: null,
    user: null,
    signOut: vi.fn(),
  }),
}));

describe('Accessibility — Semantic HTML, ARIA & Keyboard Controls', () => {
  it('renders skip-to-content link, landmarks, and accessible mobile menu controls in PublicLayout', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <Routes>
          <Route element={<PublicLayout />}>
            <Route index element={<h1>Page Heading</h1>} />
          </Route>
        </Routes>
      </MemoryRouter>
    );

    const skipLink = screen.getByRole('link', { name: /skip to main content/i });
    expect(skipLink).toHaveAttribute('href', '#main-content');
    expect(screen.getByRole('main')).toHaveAttribute('id', 'main-content');
    expect(screen.getByRole('navigation', { name: 'Primary' })).toBeInTheDocument();

    const menuBtn = screen.getByRole('button', { name: /open navigation menu/i });
    expect(menuBtn).toHaveAttribute('aria-expanded', 'false');
    await user.click(menuBtn);
    expect(menuBtn).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('navigation', { name: 'Mobile Primary' })).toBeInTheDocument();
  });

  it('wires aria-invalid, aria-describedby, and aria-pressed on FormField inputs', async () => {
    const user = userEvent.setup();
    render(
      <div>
        <FormField id="email-field" label="Email" required error="Invalid email format">
          <TextInput id="email-field" />
        </FormField>
        <FormField id="pw-field" label="Password" hint="Minimum 8 characters">
          <PasswordInput id="pw-field" />
        </FormField>
      </div>
    );

    const emailInput = screen.getByLabelText(/email/i);
    expect(emailInput).toHaveAttribute('aria-invalid', 'true');
    expect(emailInput).toHaveAttribute('aria-describedby', 'email-field-error');
    expect(screen.getByRole('alert')).toHaveTextContent('Invalid email format');

    const pwInput = screen.getByLabelText('Password');
    expect(pwInput).toHaveAttribute('aria-describedby', 'pw-field-hint');

    const toggleBtn = screen.getByRole('button', { name: /show password/i });
    expect(toggleBtn).toHaveAttribute('aria-pressed', 'false');
    await user.click(toggleBtn);
    expect(toggleBtn).toHaveAttribute('aria-pressed', 'true');
  });

  it('manages ARIA labels, Escape key closing, and focus restoration in Modal', async () => {
    const user = userEvent.setup();
    function ModalHarness() {
      const [open, setOpen] = useState(false);
      return (
        <div>
          <button type="button" onClick={() => setOpen(true)}>
            Open Dialog
          </button>
          <Modal
            open={open}
            onClose={() => setOpen(false)}
            title="Report Details"
            description="Public safety preview"
          >
            <p>Modal content</p>
          </Modal>
        </div>
      );
    }

    render(<ModalHarness />);
    const trigger = screen.getByRole('button', { name: 'Open Dialog' });
    await user.click(trigger);

    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(dialog).toHaveAccessibleName('Report Details');
    expect(dialog).toHaveAccessibleDescription('Public safety preview');

    await user.keyboard('{Escape}');
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    expect(trigger).toHaveFocus();
  });
});
