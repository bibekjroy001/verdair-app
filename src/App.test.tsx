import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from './App.tsx';
import { deferred, jsonResponse, livePayload } from './testing/fixtures.ts';

const JAIPUR = { name: 'Jaipur', lat: 26.9, lon: 75.8 };
const NEARBY = {
  headline: '2 reports within 5 km in the last 24 hours. Latest 4 min ago.',
  breakdown: ['Burning waste: 2'],
  note: 'Reports are unverified.',
  categories: [
    { id: 'waste_burning', label: 'Burning waste', description: 'Leaves, plastic, garbage' },
    { id: 'diesel_genset', label: 'Diesel generator', description: 'Heavy exhaust fumes' },
  ],
};

let weather: (url: string) => Promise<Response>;
let fetchMock: ReturnType<typeof vi.fn>;

const urlsOf = (part: string) =>
  fetchMock.mock.calls.map((call) => String(call[0])).filter((url) => url.includes(part));

beforeEach(() => {
  weather = async () => jsonResponse(livePayload());
  fetchMock = vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url.includes('/api/location/resolve')) return jsonResponse({ location: JAIPUR });
    if (url.includes('/api/location/search'))
      return jsonResponse({ results: [{ id: 'p', name: 'Pune', lat: 18.52, lon: 73.86, country: 'India' }] });
    if (url.includes('/api/community/nearby')) return jsonResponse(NEARBY);
    if (url.includes('/api/community/report')) return jsonResponse({ ok: true }, 201);
    if (url.includes('/api/weather/live')) return weather(url);
    throw new Error(`unexpected request ${url}`);
  });
  vi.stubGlobal('fetch', fetchMock);
});

describe('App', () => {
  it('shows a busy, announced loading state before any data arrives', async () => {
    const pending = deferred<Response>();
    weather = () => pending.promise;
    const { container } = render(<App />);
    expect(container.firstElementChild).toHaveAttribute('aria-busy', 'true');
    expect(screen.getByRole('status')).toHaveTextContent('Reading the air around you');
    expect(screen.getByRole('combobox')).toHaveAccessibleName(/Finding your location/);
    pending.resolve(jsonResponse(livePayload()));
    expect(await screen.findByRole('heading', { level: 1, name: /: / })).toBeInTheDocument();
    expect(container.firstElementChild).toHaveAttribute('aria-busy', 'false');
  });

  it('starts the 3D plant only once the page content is ready, so it cannot delay it', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const pending = deferred<Response>();
    weather = () => pending.promise;
    render(<App />);
    const frame = screen.getByTitle(/Living plant/);
    await act(() => vi.advanceTimersByTimeAsync(1000));
    expect(frame).not.toHaveAttribute('src');
    pending.resolve(jsonResponse(livePayload()));
    await waitFor(() => expect(frame).toHaveAttribute('src', '/weather-plant-lab.html?embed=1'));
  });

  it('shows the air for the detected place on success', async () => {
    render(<App />);
    expect(await screen.findByRole('heading', { level: 1, name: 'Jaipur: Moderate' })).toBeInTheDocument();
    expect(screen.getByRole('combobox')).toHaveAccessibleName('Search for a city. Showing Jaipur');
    expect(screen.getByRole('region', { name: 'Air quality now' })).not.toHaveTextContent('approximate');
    expect(screen.getByRole('region', { name: 'Current readings' })).toHaveTextContent('AQI 120');
    expect(screen.getByRole('region', { name: 'What to do today' })).toHaveTextContent('Go out later today');
    expect(screen.getByTitle(/Living plant/)).toBeInTheDocument();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(urlsOf('/api/weather/live')[0]).toBe('/api/weather/live?lat=26.9&lon=75.8&name=Jaipur');
  });

  it('puts extreme heat first when the air itself is fine', async () => {
    const base = livePayload();
    const hot = livePayload({ cpcbAqi: 60, atmosphere: { ...base.atmosphere, temp: 41, feelsLike: 45 } });
    weather = async () => jsonResponse(hot);
    render(<App />);
    expect(await screen.findByRole('heading', { level: 1, name: 'Jaipur: Extreme heat' })).toBeInTheDocument();
  });

  it('explains a failure and recovers with Try again', async () => {
    weather = async () => jsonResponse({ error: 'down' }, 503);
    render(<App />);
    expect(await screen.findByText("Live air data isn't available for Jaipur right now.")).toBeInTheDocument();
    weather = async () => jsonResponse(livePayload());
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Jaipur: Moderate' })).toBeInTheDocument();
    expect(urlsOf('/api/weather/live')).toHaveLength(2);
  });

  it('tells the person how long to wait when the weather API answers 429', async () => {
    weather = async () => new Response('{}', { status: 429, headers: { 'Retry-After': '30' } });
    render(<App />);
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Too many requests. Please wait 30 seconds and try again.',
    );
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });

  it('starts with a skip link that moves focus to the main content', async () => {
    render(<App />);
    await screen.findByRole('heading', { level: 1, name: /: / });
    await userEvent.tab();
    const skip = screen.getByRole('link', { name: 'Skip to main content' });
    expect(skip).toHaveFocus();
    expect(skip).toHaveAttribute('href', '#main');
    expect(screen.getByRole('main')).toHaveAttribute('id', 'main');
  });

  it('loads a city picked from search', async () => {
    render(<App />);
    await screen.findByRole('heading', { level: 1, name: /: / });
    await userEvent.type(screen.getByRole('combobox'), 'pun');
    await userEvent.click(await screen.findByRole('option', { name: /Pune/ }));
    await waitFor(() => expect(screen.getByRole('combobox')).toHaveAccessibleName('Search for a city. Showing Pune'));
    await waitFor(() =>
      expect(urlsOf('/api/weather/live').at(-1)).toBe('/api/weather/live?lat=18.52&lon=73.86&name=Pune'),
    );
    expect(await screen.findByText(/^Pune$/)).toBeInTheDocument();
  });

  it('expands the details with neighbourhood reports', async () => {
    render(<App />);
    await userEvent.click(await screen.findByRole('button', { name: 'Show details' }));
    const hood = await screen.findByRole('region', { name: 'Your neighbourhood' });
    await waitFor(() => expect(hood).toHaveTextContent('2 reports within 5 km'));
  });

  it('reports smoke for the current place and refreshes the neighbourhood', async () => {
    render(<App />);
    await userEvent.click(await screen.findByRole('button', { name: 'Show details' }));
    await userEvent.click(screen.getByRole('button', { name: /Report it/ }));
    const dialog = await screen.findByRole('dialog', { name: 'Report smoke or burning' });
    expect(dialog).toHaveTextContent('For Jaipur');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Send report' }));
    await screen.findByText(/Thank you/);
    const post = fetchMock.mock.calls.find((call) => String(call[0]).includes('/api/community/report')) as [
      string,
      RequestInit,
    ];
    expect(JSON.parse(String(post[1].body))).toEqual({ category: 'waste_burning', lat: 26.9, lon: 75.8 });
    await waitFor(() => expect(urlsOf('/api/community/nearby').length).toBeGreaterThan(1));
  });

  it('closes the report dialog on Cancel without sending anything', async () => {
    render(<App />);
    await userEvent.click(await screen.findByRole('button', { name: 'Show details' }));
    await userEvent.click(screen.getByRole('button', { name: /Report it/ }));
    const dialog = await screen.findByRole('dialog', { name: 'Report smoke or burning' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog', { name: 'Report smoke or burning' })).not.toBeInTheDocument();
    expect(urlsOf('/api/community/report')).toHaveLength(0);
  });
});
