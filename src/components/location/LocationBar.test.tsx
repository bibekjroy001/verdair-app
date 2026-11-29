import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { LocationBar } from './LocationBar.tsx';
import { deferred, jsonResponse } from '../../testing/fixtures.ts';

const city = (i: number) => ({ id: `c${i}`, name: `Delhi ${i}`, lat: 28 + i, lon: 77 + i, country: 'India' });
let fetchMock: ReturnType<typeof vi.fn>;

const setup = () => {
  const onSelect = vi.fn();
  render(<LocationBar currentLocationName="Pune" onSelectLocation={onSelect} />);
  return { onSelect, box: screen.getByRole('combobox') };
};

beforeEach(() => {
  fetchMock = vi.fn(async () => jsonResponse({ results: [city(1), city(2), city(3)] }));
  vi.stubGlobal('fetch', fetchMock);
});

describe('LocationBar search', () => {
  it('names the field after the current place', () => {
    const { box } = setup();
    expect(box).toHaveAccessibleName('Search for a city. Showing Pune');
    expect(box).toHaveAttribute('aria-expanded', 'false');
  });

  it('does not search for a single character', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const { box } = setup();
    await userEvent.setup({ advanceTimers: vi.advanceTimersByTime }).type(box, 'd');
    await vi.advanceTimersByTimeAsync(1000);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('lists suggestions and selects one on click, then clears and closes', async () => {
    const { box, onSelect } = setup();
    await userEvent.type(box, 'del hi');
    const options = await screen.findAllByRole('option');
    expect(options).toHaveLength(3);
    expect(String(fetchMock.mock.calls.at(-1)?.[0])).toBe('/api/location/search?q=del%20hi');
    expect(box).toHaveAttribute('aria-expanded', 'true');
    await userEvent.click(options[1]);
    expect(onSelect).toHaveBeenCalledWith({ name: 'Delhi 2', lat: 30, lon: 79 });
    expect(box).toHaveValue('');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });

  it('shows at most five suggestions', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ results: [1, 2, 3, 4, 5, 6, 7].map(city) }));
    const { box } = setup();
    await userEvent.type(box, 'del');
    expect(await screen.findAllByRole('option')).toHaveLength(5);
  });

  it('works from the keyboard: arrows move, Enter picks, Escape closes', async () => {
    const { box, onSelect } = setup();
    await userEvent.type(box, 'del');
    await screen.findAllByRole('option');
    await userEvent.keyboard('{ArrowDown}{ArrowDown}');
    expect(screen.getByRole('option', { name: /Delhi 2/ })).toHaveAttribute('aria-selected', 'true');
    expect(box).toHaveAttribute('aria-activedescendant', 'location-option-1');
    await userEvent.keyboard('{ArrowUp}{ArrowUp}');
    expect(box).toHaveAttribute('aria-activedescendant', 'location-option-2');
    await userEvent.keyboard('{Enter}');
    expect(onSelect).toHaveBeenCalledWith({ name: 'Delhi 3', lat: 31, lon: 80 });

    await userEvent.type(box, 'del');
    await screen.findAllByRole('option');
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });

  it('closes the list when clicking elsewhere', async () => {
    const { box } = setup();
    await userEvent.type(box, 'del');
    await screen.findByRole('listbox', { name: 'City suggestions' });
    await userEvent.click(document.body);
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });

  it('says so, as an alert, when the search fails', async () => {
    fetchMock.mockRejectedValue(new Error('offline'));
    const { box } = setup();
    await userEvent.type(box, 'del');
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Search is unavailable right now. Try again in a moment.',
    );
    expect(screen.queryByRole('option')).not.toBeInTheDocument();
    expect(box).toHaveAttribute('aria-expanded', 'false');
  });

  it('says so when the server rate-limits the search (429)', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ error: 'slow down' }, 429));
    const { box } = setup();
    await userEvent.type(box, 'del');
    expect(await screen.findByRole('alert')).toHaveTextContent('Search is unavailable right now.');
  });

  it('says "No cities found" as a status when nothing matches', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ results: [] }));
    const { box } = setup();
    await userEvent.type(box, 'zzzz');
    expect(await screen.findByRole('status')).toHaveTextContent('No cities found');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });

  it('hides the old list at once when the text changes, and Enter then picks nothing', async () => {
    const next = deferred<Response>();
    const { box, onSelect } = setup();
    await userEvent.type(box, 'del');
    await screen.findAllByRole('option');

    fetchMock.mockReturnValue(next.promise);
    await userEvent.type(box, 'x{Enter}');
    expect(screen.queryByRole('option')).not.toBeInTheDocument();
    expect(onSelect).not.toHaveBeenCalled();

    next.resolve(jsonResponse({ results: [{ ...city(9), name: 'Delhix' }] }));
    expect(await screen.findByRole('option', { name: /Delhix/ })).toBeInTheDocument();
  });

  it('keeps the search box and options at least 44 px tall', async () => {
    const { box } = setup();
    expect(box).toHaveClass('min-h-11');
    expect(screen.getByRole('button', { name: 'Use my current location' })).toHaveClass('min-h-11', 'min-w-11');
    await userEvent.type(box, 'del');
    expect((await screen.findAllByRole('option'))[0]).toHaveClass('min-h-11');
  });
});

describe('LocationBar "use my location"', () => {
  it('falls back to the network guess when GPS is unavailable', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ location: { name: 'Jaipur', lat: 26.9, lon: 75.8 } }));
    const { onSelect } = setup();
    await userEvent.click(screen.getByRole('button', { name: 'Use my current location' }));
    await waitFor(() => expect(onSelect).toHaveBeenCalledWith({ name: 'Jaipur', lat: 26.9, lon: 75.8, source: 'ip' }));
  });

  it('marks the button busy while locating and ignores a second tap', async () => {
    let finish: (r: Response) => void = () => {};
    fetchMock.mockImplementation(
      () =>
        new Promise<Response>((resolve) => {
          finish = resolve;
        }),
    );
    const { onSelect } = setup();
    const button = screen.getByRole('button', { name: 'Use my current location' });
    await userEvent.click(button);
    await waitFor(() => expect(button).toHaveAttribute('aria-busy', 'true'));
    await userEvent.click(button);
    finish(jsonResponse({ location: { name: 'Jaipur', lat: 26.9, lon: 75.8 } }));
    await waitFor(() => expect(button).toHaveAttribute('aria-busy', 'false'));
    expect(onSelect).toHaveBeenCalledOnce();
  });

  it('uses New Delhi when nothing can locate the visitor', async () => {
    fetchMock.mockRejectedValue(new Error('offline'));
    const { onSelect } = setup();
    await userEvent.click(screen.getByRole('button', { name: 'Use my current location' }));
    await waitFor(() => expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ name: 'New Delhi' })));
  });
});
