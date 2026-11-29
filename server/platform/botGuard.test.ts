import type { IncomingMessage } from 'node:http';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { checkBotId } from 'botid/server';
import { isBlockedBot } from './botGuard.ts';

vi.mock('botid/server', () => ({ checkBotId: vi.fn() }));

const req = { headers: { 'user-agent': 'x' } } as unknown as IncomingMessage;
const verdict = (isBot: boolean, isVerifiedBot: boolean) =>
  vi.mocked(checkBotId).mockResolvedValue({ isBot, isVerifiedBot } as Awaited<ReturnType<typeof checkBotId>>);

afterEach(() => vi.restoreAllMocks());

describe('isBlockedBot', () => {
  it('lets humans through', async () => {
    verdict(false, false);
    expect(await isBlockedBot(req)).toBe(false);
  });

  it('blocks unknown bots', async () => {
    verdict(true, false);
    expect(await isBlockedBot(req)).toBe(true);
  });

  it('lets verified bots through', async () => {
    verdict(true, true);
    expect(await isBlockedBot(req)).toBe(false);
  });

  it('passes the request headers to the basic check', async () => {
    verdict(false, false);
    await isBlockedBot(req);
    expect(checkBotId).toHaveBeenCalledWith({ advancedOptions: { headers: req.headers, checkLevel: 'basic' } });
  });

  it.each([new Error('boom'), 'plain string'])(
    'refuses the request when the check itself fails (%s)',
    async (failure) => {
      vi.spyOn(console, 'warn').mockImplementation(() => undefined);
      vi.mocked(checkBotId).mockRejectedValue(failure);
      expect(await isBlockedBot(req)).toBe(true);
      expect(console.warn).toHaveBeenCalled();
    },
  );
});
