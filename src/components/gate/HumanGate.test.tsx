import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'jest-axe';
import { HumanGate } from './HumanGate.tsx';
import { loadTurnstile, type TurnstileOptions } from '../../utils/turnstile.ts';
import { jsonResponse } from '../../testing/fixtures.ts';

vi.mock('../../utils/turnstile.ts', () => ({ loadTurnstile: vi.fn(), turnstileSiteKey: () => 'site-key' }));

let options: TurnstileOptions | undefined;
const render$ = vi.fn((_slot: HTMLElement, opts: TurnstileOptions) => ((options = opts), 'w1'));
const fetchMock = vi.fn();

beforeEach(() => {
  options = undefined;
  vi.mocked(loadTurnstile).mockResolvedValue({ render: render$, remove: vi.fn() });
  vi.stubGlobal('fetch', fetchMock);
});

const renderGate = () =>
  render(
    <HumanGate>
      <p>the app</p>
    </HumanGate>,
  );

describe('HumanGate', () => {
  it('opens the app straight away when the visitor already has a pass', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ human: true }));
    renderGate();
    expect(await screen.findByText('the app')).toBeInTheDocument();
    expect(render$).not.toHaveBeenCalled();
  });

  it('shows the challenge first and opens the app only after the server accepts the token', async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ human: false }))
      .mockResolvedValueOnce(jsonResponse({ human: true }));
    renderGate();
    expect(await screen.findByText('Please confirm you are human to open Verdair.')).toBeInTheDocument();
    expect(screen.queryByText('the app')).not.toBeInTheDocument();
    await vi.waitFor(() => expect(options).toBeDefined());
    expect(options).toMatchObject({ sitekey: 'site-key', action: 'gate' });

    act(() => options?.callback('token-1'));
    expect(await screen.findByText('the app')).toBeInTheDocument();
    const [url, init] = fetchMock.mock.calls[1] as [string, RequestInit];
    expect(url).toBe('/api/session/verify');
    expect(JSON.parse(String(init.body))).toEqual({ token: 'token-1' });
  });

  it('keeps the app closed when the server refuses the token, and offers a retry', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ human: false })).mockResolvedValueOnce(jsonResponse({}, 403));
    renderGate();
    await vi.waitFor(() => expect(options).toBeDefined());
    act(() => options?.callback('bad'));
    expect(await screen.findByText('The check did not pass. Please try again.')).toBeInTheDocument();
    expect(screen.queryByText('the app')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await vi.waitFor(() => expect(render$).toHaveBeenCalledTimes(2));
  });

  it('shows the challenge when the pass check itself cannot reach the server', async () => {
    fetchMock.mockRejectedValueOnce(new Error('offline'));
    renderGate();
    expect(await screen.findByText('Please confirm you are human to open Verdair.')).toBeInTheDocument();
  });

  it('keeps the app closed when the token cannot be sent', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ human: false })).mockRejectedValueOnce(new Error('offline'));
    renderGate();
    await vi.waitFor(() => expect(options).toBeDefined());
    act(() => options?.callback('t'));
    expect(await screen.findByRole('button', { name: 'Try again' })).toBeInTheDocument();
    expect(screen.queryByText('the app')).not.toBeInTheDocument();
  });

  it.each(['error-callback', 'expired-callback', 'timeout-callback'] as const)(
    'offers a retry when the widget reports %s',
    async (event) => {
      fetchMock.mockResolvedValueOnce(jsonResponse({ human: false }));
      renderGate();
      await vi.waitFor(() => expect(options).toBeDefined());
      act(() => options?.[event]());
      expect(await screen.findByRole('button', { name: 'Try again' })).toBeInTheDocument();
    },
  );

  it('has no axe violations on the challenge and failure screens', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ human: false }));
    const { container } = renderGate();
    await screen.findByText('Please confirm you are human to open Verdair.');
    expect((await axe(container)).violations).toEqual([]);
    expect(screen.getByRole('heading', { level: 1, name: 'Verdair' })).toBeInTheDocument();
    expect(screen.getByRole('main')).toBeInTheDocument();
    await vi.waitFor(() => expect(options).toBeDefined());
    act(() => options?.['error-callback']());
    await screen.findByRole('button', { name: 'Try again' });
    expect((await axe(container)).violations).toEqual([]);
  });

  it('fails closed when Cloudflare cannot be reached', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ human: false }));
    vi.mocked(loadTurnstile).mockResolvedValue(null);
    renderGate();
    expect(await screen.findByRole('button', { name: 'Try again' })).toBeInTheDocument();
    expect(screen.queryByText('the app')).not.toBeInTheDocument();
  });
});
