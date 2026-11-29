import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'jest-axe';
import { PlantVoice } from './PlantVoice.tsx';
import { jsonResponse } from '../../testing/fixtures.ts';

const WHERE = { name: 'Pune', lat: 18.52, lon: 73.86 };
const ANSWER = 'Air is poor now. Walk after 4 pm.';

let fetchMock: ReturnType<typeof vi.fn>;

const renderVoice = (location: typeof WHERE | null = WHERE) =>
  render(
    <PlantVoice location={location}>
      <div>plant</div>
    </PlantVoice>,
  );
const typeQuestion = (text: string) => userEvent.type(screen.getByLabelText('Or type your question'), text);
const ask = () => userEvent.click(screen.getByRole('button', { name: 'Ask' }));

beforeEach(() => {
  localStorage.clear();
  fetchMock = vi.fn(async () => jsonResponse({ answer: ANSWER, remember: 'walks to school' }));
  vi.stubGlobal('fetch', fetchMock);
});

describe('typed questions', () => {
  it('sends the question with the place and shows the answer as visible text', async () => {
    renderVoice();
    await typeQuestion('Can my son walk to school?');
    await ask();

    const answer = await screen.findByTestId('answer');
    expect(answer).toHaveTextContent(ANSWER);
    expect(answer).not.toHaveClass('sr-only');
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('/api/ask');
    expect(JSON.parse(init.body)).toMatchObject({ question: 'Can my son walk to school?', ...WHERE });
    expect(screen.getByText(/walks to school/)).toBeInTheDocument();
    expect(screen.getByLabelText('Or type your question')).toHaveValue('');
  });

  it('ignores an empty question', async () => {
    renderVoice();
    await typeQuestion('   ');
    await ask();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('shows the server error and keeps the answer area empty', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ error: 'Too many questions.' }, 429));
    renderVoice();
    await typeQuestion('Is it safe?');
    await ask();
    expect(await screen.findByRole('alert')).toHaveTextContent('Too many questions.');
    expect(screen.getByTestId('answer')).toBeEmptyDOMElement();
  });

  it('cannot be sent before a place is chosen', async () => {
    renderVoice(null);
    expect(screen.getByRole('button', { name: 'Ask' })).toBeDisabled();
  });

  it('has no accessibility violations with an answer showing', async () => {
    const { container } = renderVoice();
    await typeQuestion('Is it safe?');
    await ask();
    await screen.findByText(ANSWER);
    expect((await axe(container)).violations).toEqual([]);
  });
});
