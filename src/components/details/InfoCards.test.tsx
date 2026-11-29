import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { InfoCards } from './InfoCards.tsx';

describe('InfoCards', () => {
  it('renders every part of a card exactly as the server wrote it', () => {
    render(
      <InfoCards
        cards={[
          { title: 'Mask card', highlight: { value: '300', unit: 'ug of dust' }, text: 'About 2 cigarettes.' },
          { title: 'Tips card', text: 'Intro line.', bullets: ['First tip', 'Second tip'], footnote: 'Rough figures.' },
        ]}
      />,
    );
    expect(screen.getByRole('heading', { name: 'Mask card' })).toBeInTheDocument();
    expect(screen.getByText('300')).toBeInTheDocument();
    expect(screen.getByText('ug of dust')).toBeInTheDocument();
    expect(screen.getByText('About 2 cigarettes.')).toBeInTheDocument();
    expect(screen.getAllByRole('listitem').map((li) => li.textContent)).toEqual(['First tip', 'Second tip']);
    expect(screen.getByText('Rough figures.')).toBeInTheDocument();
  });

  it('draws nothing it was not given', () => {
    render(<InfoCards cards={[{ title: 'Only a title' }]} />);
    expect(screen.queryByRole('list')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Only a title' })).toBeInTheDocument();
  });
});
