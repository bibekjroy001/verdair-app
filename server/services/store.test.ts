import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

type Store = typeof import('./store.ts');

async function load(env: { url?: string; token?: string } = {}): Promise<Store> {
  vi.resetModules();
  vi.stubEnv('KV_REST_API_URL', env.url);
  vi.stubEnv('KV_REST_API_TOKEN', env.token);
  vi.stubEnv('UPSTASH_REDIS_REST_URL', undefined);
  vi.stubEnv('UPSTASH_REDIS_REST_TOKEN', undefined);
  return import('./store.ts');
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe('in-memory store', () => {
  it('is not persistent without credentials', async () => {
    expect((await load()).isPersistent()).toBe(false);
  });

  it('returns only entries at or after the cutoff, per cell', async () => {
    const store = await load();
    await store.addToCell('a', 100, 'old');
    await store.addToCell('a', 200, 'new');
    await store.addToCell('b', 300, 'other');
    expect(await store.readCells(['a'], 150)).toEqual(['new']);
    expect((await store.readCells(['a', 'b', 'missing'], 0)).sort()).toEqual(['new', 'old', 'other']);
  });

  it('keeps only the newest 200 entries per cell', async () => {
    const store = await load();
    for (let i = 0; i < 205; i++) await store.addToCell('c', i, `m${i}`);
    const rows = await store.readCells(['c'], 0);
    expect(rows).toHaveLength(200);
    expect(rows[0]).toBe('m5');
  });

  it('keeps all 200 entries at the cap and drops the oldest only on the 201st', async () => {
    const store = await load();
    for (let i = 0; i < 200; i++) await store.addToCell('edge', i, `m${i}`);
    expect((await store.readCells(['edge'], 0))[0]).toBe('m0');
    await store.addToCell('edge', 200, 'm200');
    const rows = await store.readCells(['edge'], 0);
    expect([rows.length, rows[0], rows.at(-1)]).toEqual([200, 'm1', 'm200']);
  });

  it('counts hits per key and resets after the window', async () => {
    vi.useFakeTimers();
    try {
      const store = await load();
      expect([1, 2, 3].map(() => store.memoryOverLimit('k', 2, 10))).toEqual([false, false, true]);
      expect(await store.overLimit('k', 2, 10)).toBe(true);
      vi.advanceTimersByTime(11_000);
      expect(store.memoryOverLimit('k', 2, 10)).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });

  it('drops expired counters, then everything, when too many accumulate', async () => {
    vi.useFakeTimers();
    try {
      const store = await load();
      for (let i = 0; i < 5001; i++) store.memoryOverLimit(`old${i}`, 1, 1);
      vi.advanceTimersByTime(2000);
      expect(store.memoryOverLimit('fresh', 1, 100)).toBe(false);
      for (let i = 0; i < 5002; i++) store.memoryOverLimit(`live${i}`, 1, 100);
      expect(store.memoryOverLimit('fresh', 1, 100)).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('in-memory report pruning', () => {
  const HOUR_MS = 3_600_000;

  it('forgets cells whose reports are past the 25 hour TTL once the map grows past its bound', async () => {
    vi.useFakeTimers();
    try {
      const store = await load();
      for (let i = 0; i < 2001; i++) await store.addToCell(`old${i}`, Date.now(), `m${i}`);
      vi.advanceTimersByTime(26 * HOUR_MS);
      await store.addToCell('fresh', Date.now(), 'new');
      expect(await store.readCells(['old0', 'old2000'], 0)).toEqual([]);
      expect(await store.readCells(['fresh'], 0)).toEqual(['new']);
    } finally {
      vi.useRealTimers();
    }
  });

  it('keeps recent cells, and when every cell is recent drops the oldest created instead of growing forever', async () => {
    const store = await load();
    for (let i = 0; i < 2005; i++) await store.addToCell(`live${i}`, Date.now(), `m${i}`);
    expect(await store.readCells(['live0'], 0)).toEqual([]);
    expect(await store.readCells(['live2004'], 0)).toEqual(['m2004']);
    let kept = 0;
    for (let i = 0; i < 2005; i++) kept += (await store.readCells([`live${i}`], 0)).length;
    expect(kept).toBeLessThanOrEqual(2001);
  });

  it('does not prune a small map, so a stored report is not lost early', async () => {
    const store = await load();
    await store.addToCell('small', 1, 'ancient');
    expect(await store.readCells(['small'], 0)).toEqual(['ancient']);
  });
});

describe('Upstash REST store', () => {
  const env = { url: 'https://kv.example', token: 'secret' };
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => vi.unstubAllGlobals());

  const reply = (body: unknown, status = 200) =>
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify(body), { status }));
  const sent = () => JSON.parse(String(fetchMock.mock.calls[0][1].body));

  it('is persistent and also accepts the UPSTASH_* variable names', async () => {
    expect((await load(env)).isPersistent()).toBe(true);
    vi.resetModules();
    vi.stubEnv('KV_REST_API_URL', undefined);
    vi.stubEnv('KV_REST_API_TOKEN', undefined);
    vi.stubEnv('UPSTASH_REDIS_REST_URL', 'https://u.example');
    vi.stubEnv('UPSTASH_REDIS_REST_TOKEN', 't');
    expect((await import('./store.ts')).isPersistent()).toBe(true);
  });

  it('writes with ZADD, trims and sets an expiry in one authorised pipeline call', async () => {
    const store = await load(env);
    reply([{ result: 1 }, { result: 0 }, { result: 1 }]);
    await store.addToCell('cr:1:2', 5, 'member');
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('https://kv.example/pipeline');
    expect(init.headers.Authorization).toBe('Bearer secret');
    expect(sent().map((c: string[]) => c[0])).toEqual(['ZADD', 'ZREMRANGEBYRANK', 'EXPIRE']);
    expect(sent()[0]).toEqual(['ZADD', 'cr:1:2', 5, 'member']);
    // Keeping 200 means removing ranks 0 to -201: the 201st newest and everything older go.
    expect(sent()[1]).toEqual(['ZREMRANGEBYRANK', 'cr:1:2', 0, -201]);
    expect(sent()[2]).toEqual(['EXPIRE', 'cr:1:2', 25 * 60 * 60]);
  });

  it('flattens array results on read and ignores errored cells', async () => {
    const store = await load(env);
    reply([{ result: ['a', 'b'] }, { error: 'WRONGTYPE' }, { result: ['c'] }]);
    expect(await store.readCells(['x', 'y', 'z'], 10)).toEqual(['a', 'b', 'c']);
    expect(sent()[0]).toEqual(['ZRANGEBYSCORE', 'x', 10, '+inf']);
  });

  it('counts with INCR and compares to the limit', async () => {
    const store = await load(env);
    reply([{ result: 3 }, { result: 1 }]);
    expect(await store.overLimit('k', 2, 60)).toBe(true);
    expect(sent()[1]).toEqual(['EXPIRE', 'k', 60, 'NX']);
    reply([{ result: 2 }, { result: 0 }]);
    expect(await store.overLimit('k', 2, 60)).toBe(false);
    reply([{}, {}]);
    expect(await store.overLimit('k', 2, 60)).toBe(false);
  });

  it('keeps only string members from a read', async () => {
    const store = await load(env);
    reply([{ result: ['a', 5, null, 'b'] }]);
    expect(await store.readCells(['x'], 0)).toEqual(['a', 'b']);
  });

  it.each([[{ result: 'OK' }], ['nope'], [[{ error: 7 }]], [null]])(
    'treats the reply %j as a failed call',
    async (body) => {
      const store = await load(env);
      reply(body);
      await expect(store.readCells(['x'], 0)).rejects.toThrow('store returned malformed data');
    },
  );

  it('throws when the store answers with an error status', async () => {
    const store = await load(env);
    reply({}, 500);
    await expect(store.readCells(['x'], 0)).rejects.toThrow('store 500');
  });
});
