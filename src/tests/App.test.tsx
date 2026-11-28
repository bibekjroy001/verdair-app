// @vitest-environment jsdom
import './setup';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../App';
import { deferred, jsonResponse, livePayload } from './fixtures';

const JAIPUR = { name: 'Jaipur', lat: 26.9, lon: 75.8 };
const NEARBY = { total: 2, byCategory: { waste_burning: 2 }, newestMinutesAgo: 4, radiusKm: 5 };

let weather: (url: string) => Promise<Response>;
let fetchMock: ReturnType<typeof vi.fn>;

const urlsOf = (part: string) => fetchMock.mock.calls.map((c) => String(c[0])).filter((u) => u.includes(part));

beforeEach(() => {
  weather = async () => jsonResponse(livePayload());
  fetchMock = vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url.includes('/api/location/resolve')) return jsonResponse({ location: JAIPUR });
    if (url.includes('/api/location/search')) return jsonResponse({ results: [{ id: 'p', name: 'Pune', lat: 18.52, lon: 73.86, country: 'India' }] });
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
    expect(await screen.findByRole('heading', { level: 1 })).toBeInTheDocument();
    expect(container.firstElementChild).toHaveAttribute('aria-busy', 'false');
  });

  it('starts the 3D plant only once the page content is ready, so it cannot delay it', async () => {
    const pending = deferred<Response>();
    weather = () => pending.promise;
    render(<App />);
    const frame = screen.getByTitle(/Living plant/);
    await new Promise((r) => setTimeout(r, 50));
    expect(frame).not.toHaveAttribute('src');
    pending.resolve(jsonResponse(livePayload()));
    await waitFor(() => expect(frame).toHaveAttribute('src', '/weather-plant-lab.html?embed=1'));
  });

  it('shows the air for the detected place on success', async () => {
    render(<App />);
    expect(await screen.findByRole('heading', { level: 1, name: 'Moderate' })).toBeInTheDocument();
    expect(screen.getByRole('combobox')).toHaveAccessibleName('Search for a city. Showing Jaipur');
    expect(screen.getByRole('region', { name: 'Air quality now' })).toHaveTextContent('approximate, from your network');
    expect(screen.getByRole('region', { name: 'What to do today' })).toHaveTextContent('Go out later today');
    expect(screen.getByTitle(/Living plant/)).toBeInTheDocument();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(urlsOf('/api/weather/live')[0]).toBe('/api/weather/live?lat=26.9&lon=75.8&name=Jaipur');
  });

  it('puts extreme heat first when the air itself is fine', async () => {
    const hot = livePayload({ cpcbAqi: 60 });
    hot.atmosphere = { ...hot.atmosphere, temp: 41, feelsLike: 45 };
    weather = async () => jsonResponse(hot);
    render(<App />);
    expect(await screen.findByRole('heading', { level: 1, name: 'Extreme heat' })).toBeInTheDocument();
  });

  it('explains a failure and recovers with Try again', async () => {
    weather = async () => jsonResponse({ error: 'down' }, 503);
    render(<App />);
    expect(await screen.findByText("Live air data isn't available for Jaipur right now.")).toBeInTheDocument();
    weather = async () => jsonResponse(livePayload());
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Moderate' })).toBeInTheDocument();
    expect(urlsOf('/api/weather/live')).toHaveLength(2);
  });

  it('loads a city picked from search', async () => {
    render(<App />);
    await screen.findByRole('heading', { level: 1 });
    await userEvent.type(screen.getByRole('combobox'), 'pun');
    await userEvent.click(await screen.findByRole('option', { name: /Pune/ }));
    await waitFor(() => expect(screen.getByRole('combobox')).toHaveAccessibleName('Search for a city. Showing Pune'));
    await waitFor(() => expect(urlsOf('/api/weather/live').at(-1)).toBe('/api/weather/live?lat=18.52&lon=73.86&name=Pune'));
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
    const post = fetchMock.mock.calls.find((c) => String(c[0]).includes('/api/community/report')) as [string, RequestInit];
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
