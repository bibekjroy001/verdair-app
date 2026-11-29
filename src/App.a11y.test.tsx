import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'jest-axe';
import App from './App.tsx';
import { jsonResponse, livePayload } from './testing/fixtures.ts';

/** Colour contrast needs a real renderer, so it is checked by eye in the browser, not in jsdom. The plant iframe is a separate page. */
const AXE_OPTIONS = { iframes: false, rules: { 'color-contrast': { enabled: false } } };

/** Lists each violation by rule id and element, so a failure says what to fix. */
async function violations(container: HTMLElement): Promise<string[]> {
  const results = await axe(container, AXE_OPTIONS);
  return results.violations.map(
    (violation) => `${violation.id}: ${violation.nodes.map((node) => node.target.join(' ')).join(' | ')}`,
  );
}

const NEARBY = {
  headline: 'No smoke reports within 6 km.',
  breakdown: [],
  note: 'Reports are unverified.',
  categories: [{ id: 'waste_burning', label: 'Burning waste', description: 'Leaves, plastic' }],
};

beforeEach(() => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/api/location/resolve'))
        return jsonResponse({ location: { name: 'New Delhi', lat: 28.61, lon: 77.21 } });
      if (url.includes('/api/community/nearby')) return jsonResponse(NEARBY);
      return jsonResponse(livePayload());
    }),
  );
});

describe('accessibility checks (axe)', () => {
  it('finds no violations on the main screen', async () => {
    const { container } = render(<App />);
    await screen.findByRole('heading', { level: 1, name: /: / });
    expect(await violations(container)).toEqual([]);
  });

  it('finds no violations with the details panel open', async () => {
    const { container } = render(<App />);
    await userEvent.click(await screen.findByRole('button', { name: 'Show details' }));
    expect(await violations(container)).toEqual([]);
  });

  it('finds no violations in the open report dialog', async () => {
    const { container } = render(<App />);
    await userEvent.click(await screen.findByRole('button', { name: 'Show details' }));
    await userEvent.click(screen.getByRole('button', { name: /Report it/ }));
    await screen.findByRole('dialog');
    expect(await violations(container)).toEqual([]);
  });
});
