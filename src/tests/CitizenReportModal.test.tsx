// @vitest-environment jsdom
import './setup';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CitizenReportModal } from '../components/CitizenReportModal';
import { jsonResponse } from './fixtures';

let fetchMock: ReturnType<typeof vi.fn>;

const open = (props: Partial<Parameters<typeof CitizenReportModal>[0]> = {}) => {
  const onClose = vi.fn();
  const onSubmitted = vi.fn();
  render(<CitizenReportModal isOpen onClose={onClose} currentLocationName="Pune" coords={{ lat: 18.52, lon: 73.86 }} onSubmitted={onSubmitted} {...props} />);
  return { onClose, onSubmitted };
};

beforeEach(() => {
  fetchMock = vi.fn(async () => jsonResponse({ ok: true }, 201));
  vi.stubGlobal('fetch', fetchMock);
});

describe('CitizenReportModal', () => {
  it('renders nothing while closed', () => {
    open({ isOpen: false });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('is a named modal dialog for the chosen place and takes focus when opened', () => {
    open();
    const dialog = screen.getByRole('dialog', { name: 'Report smoke or burning' });
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(dialog).toHaveTextContent('For Pune');
    expect(dialog).toHaveFocus();
  });

  it('marks exactly one category as pressed and lets the person change it', async () => {
    open();
    const burning = screen.getByRole('button', { name: /Burning waste/ });
    const diesel = screen.getByRole('button', { name: /Diesel generator/ });
    expect(burning).toHaveAttribute('aria-pressed', 'true');
    await userEvent.click(diesel);
    expect(diesel).toHaveAttribute('aria-pressed', 'true');
    expect(burning).toHaveAttribute('aria-pressed', 'false');
  });

  it('sends the chosen category with the coordinates, then thanks the person and closes', async () => {
    const { onClose, onSubmitted } = open();
    await userEvent.click(screen.getByRole('button', { name: /Construction dust/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Send report' }));
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('/api/community/report');
    expect(JSON.parse(String(init.body))).toEqual({ category: 'construction_dust', lat: 18.52, lon: 73.86 });
    expect(await screen.findByRole('status')).toHaveTextContent('Thank you');
    expect(onSubmitted).toHaveBeenCalledOnce();
    await waitFor(() => expect(onClose).toHaveBeenCalledOnce(), { timeout: 3000 });
  });

  it('does not close a dialog that was already unmounted during the thank-you pause', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const onClose = vi.fn();
    const { unmount } = render(<CitizenReportModal isOpen onClose={onClose} currentLocationName="Pune" coords={{ lat: 1, lon: 2 }} onSubmitted={() => {}} />);
    await userEvent.setup({ advanceTimers: vi.advanceTimersByTime }).click(screen.getByRole('button', { name: 'Send report' }));
    await screen.findByRole('status');
    unmount();
    await vi.advanceTimersByTimeAsync(3000);
    expect(onClose).not.toHaveBeenCalled();
    vi.useRealTimers();
  });

  it('shows the server message as an alert and stays open when sending fails', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ error: 'Too many reports. Try later.' }, 429));
    const { onClose, onSubmitted } = open();
    await userEvent.click(screen.getByRole('button', { name: 'Send report' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Too many reports. Try later.');
    expect(screen.getByRole('button', { name: 'Send report' })).toBeEnabled();
    expect(onSubmitted).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('shows a friendly message when the network is down', async () => {
    fetchMock.mockRejectedValue(new Error('Failed to fetch'));
    open();
    await userEvent.click(screen.getByRole('button', { name: 'Send report' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Failed to fetch');
  });

  it('asks for a city and sends nothing when there are no coordinates', async () => {
    open({ coords: null });
    await userEvent.click(screen.getByRole('button', { name: 'Send report' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Pick a city first.');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('closes with Escape, Cancel and the close button', async () => {
    const { onClose } = open();
    await userEvent.keyboard('{Escape}');
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    await userEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(onClose).toHaveBeenCalledTimes(3);
  });

  it('keeps Tab focus inside the dialog in both directions', async () => {
    open();
    const close = screen.getByRole('button', { name: 'Close' });
    const send = screen.getByRole('button', { name: 'Send report' });
    send.focus();
    await userEvent.tab();
    expect(close).toHaveFocus();
    await userEvent.tab({ shift: true });
    expect(send).toHaveFocus();
  });

  it('hands focus back to the button that opened it', () => {
    const opener = document.createElement('button');
    document.body.append(opener);
    opener.focus();
    const props = { onClose: () => {}, currentLocationName: 'Pune', coords: null, onSubmitted: () => {} };
    const { rerender } = render(<CitizenReportModal isOpen {...props} />);
    expect(opener).not.toHaveFocus();
    rerender(<CitizenReportModal isOpen={false} {...props} />);
    expect(opener).toHaveFocus();
    opener.remove();
  });
});
