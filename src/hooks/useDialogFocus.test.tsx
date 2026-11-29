import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useRef } from 'react';
import { describe, expect, it } from 'vitest';
import { useDialogFocus } from './useDialogFocus.ts';

function Dialog({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useDialogFocus(true, () => undefined, ref);
  return (
    <div ref={ref} role="dialog" aria-label="Test dialog" tabIndex={-1}>
      {children}
    </div>
  );
}

describe('useDialogFocus Tab trap', () => {
  it('cycles through inputs and links, not only buttons', async () => {
    render(
      <Dialog>
        <input aria-label="First field" />
        <a href="#more">More</a>
        <textarea aria-label="Last field" />
      </Dialog>,
    );
    const user = userEvent.setup();
    const last = screen.getByLabelText('Last field');
    last.focus();
    await user.tab();
    expect(screen.getByLabelText('First field')).toHaveFocus();
    await user.tab({ shift: true });
    expect(last).toHaveFocus();
  });

  it('keeps focus in the dialog when it holds nothing focusable', async () => {
    render(<Dialog>Nothing to press</Dialog>);
    const dialog = screen.getByRole('dialog');
    dialog.focus();
    await userEvent.setup().tab();
    expect(dialog).toHaveFocus();
  });
});
