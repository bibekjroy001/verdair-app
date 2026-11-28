// @vitest-environment jsdom
import './setup';
import { createRef } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { PlantStage } from '../components/PlantStage';

const TITLE = "Living plant showing today's air quality";

describe('PlantStage', () => {
  it('embeds the plant with an accessible title and attaches the ref', async () => {
    const ref = createRef<HTMLIFrameElement>();
    render(<PlantStage iframeRef={ref} ready start onLoad={() => {}} />);
    const frame = screen.getByTitle(TITLE);
    expect(ref.current).toBe(frame);
    await waitFor(() => expect(frame).toHaveAttribute('src', '/weather-plant-lab.html?embed=1'));
  });

  it('does not load the plant until told to start', async () => {
    const { rerender } = render(<PlantStage iframeRef={createRef()} ready={false} start={false} onLoad={() => {}} />);
    await new Promise((r) => setTimeout(r, 50));
    expect(screen.getByTitle(TITLE)).not.toHaveAttribute('src');
    rerender(<PlantStage iframeRef={createRef()} ready={false} start onLoad={() => {}} />);
    await waitFor(() => expect(screen.getByTitle(TITLE)).toHaveAttribute('src'));
  });

  it('stays transparent until ready', () => {
    const { container, rerender } = render(<PlantStage iframeRef={createRef()} ready={false} start onLoad={() => {}} />);
    expect(container.firstElementChild).toHaveClass('opacity-0');
    rerender(<PlantStage iframeRef={createRef()} ready start onLoad={() => {}} />);
    expect(container.firstElementChild).toHaveClass('opacity-100');
  });

  it('reports when the frame has loaded', () => {
    const onLoad = vi.fn();
    render(<PlantStage iframeRef={createRef()} ready start onLoad={onLoad} />);
    fireEvent.load(screen.getByTitle(/Living plant/));
    expect(onLoad).toHaveBeenCalledOnce();
  });
});
