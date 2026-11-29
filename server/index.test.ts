import { afterEach, describe, expect, it, vi } from 'vitest';

const listen = vi.fn((_port: number, _host: string, callback: () => void) => callback());
const createServer = vi.fn(() => ({ listen }));
vi.mock('node:http', () => ({ createServer }));

afterEach(() => vi.restoreAllMocks());

describe('local API server', () => {
  it('listens on port 3001 of the loopback address only, not on every interface', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => undefined);
    await import('./index.ts');
    expect(listen).toHaveBeenCalledWith(3001, '127.0.0.1', expect.any(Function));
    expect(console.info).toHaveBeenCalledWith(expect.stringContaining('http://127.0.0.1:3001'));
  });
});
