import { createRef } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { PlantStage } from './PlantStage.tsx';

const TITLE = "Living plant showing today's air quality";

/** Runs the one animation frame and zero-delay timer the stage waits for, without waiting in real time. */
const nextPaint = () => act(() => vi.advanceTimersByTimeAsync(100));

beforeEach(() => {
  vi.useFakeTimers();
});

describe('PlantStage', () => {
  it('embeds the plant with an accessible title and attaches the ref', async () => {
    const ref = createRef<HTMLIFrameElement>();
    render(<PlantStage iframeRef={ref} isVisible shouldLoad onLoad={() => {}} />);
    const frame = screen.getByTitle(TITLE);
    expect(ref.current).toBe(frame);
    await nextPaint();
    expect(frame).toHaveAttribute('src', '/weather-plant-lab.html?embed=1');
  });

  it('does not load the plant until it is told to', async () => {
    const { rerender } = render(
      <PlantStage iframeRef={createRef()} isVisible={false} shouldLoad={false} onLoad={() => {}} />,
    );
    await act(() => vi.advanceTimersByTimeAsync(1000));
    expect(screen.getByTitle(TITLE)).not.toHaveAttribute('src');
    rerender(<PlantStage iframeRef={createRef()} isVisible={false} shouldLoad onLoad={() => {}} />);
    await nextPaint();
    expect(screen.getByTitle(TITLE)).toHaveAttribute('src', '/weather-plant-lab.html?embed=1');
  });

  it('stays transparent until it is visible', () => {
    const { container, rerender } = render(
      <PlantStage iframeRef={createRef()} isVisible={false} shouldLoad onLoad={() => {}} />,
    );
    expect(container.firstElementChild).toHaveClass('opacity-0');
    rerender(<PlantStage iframeRef={createRef()} isVisible shouldLoad onLoad={() => {}} />);
    expect(container.firstElementChild).toHaveClass('opacity-100');
  });

  it('reports when the frame has loaded', () => {
    const onLoad = vi.fn();
    render(<PlantStage iframeRef={createRef()} isVisible shouldLoad onLoad={onLoad} />);
    fireEvent.load(screen.getByTitle(/Living plant/));
    expect(onLoad).toHaveBeenCalledOnce();
  });
});
