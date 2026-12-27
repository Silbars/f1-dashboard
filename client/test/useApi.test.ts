import { QueryClient } from '@tanstack/react-query';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { HOME_PATHS, prefetchHome } from '../src/lib/useApi';

afterEach(() => vi.unstubAllGlobals());

describe('prefetchHome', () => {
  const stubFetch = () => {
    const fetch = vi.fn(async (_url: string) => new Response('{}'));
    vi.stubGlobal('fetch', fetch);
    return fetch;
  };

  it('asks for the home data under the keys useApi reads', async () => {
    const fetch = stubFetch();
    const client = new QueryClient();
    prefetchHome(client, '/');
    expect(fetch.mock.calls.map(([url]) => url)).toEqual(HOME_PATHS.map((p) => `/api${p}`));
    await vi.waitFor(() => expect(client.getQueryData([HOME_PATHS[0]])).toEqual({ data: {}, stale: false }));
    client.clear();
  });

  it('asks for nothing on other pages', () => {
    const fetch = stubFetch();
    prefetchHome(new QueryClient(), '/schedule');
    expect(fetch).not.toHaveBeenCalled();
  });
});
