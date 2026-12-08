import type { UseQueryResult } from '@tanstack/react-query';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { Loading, QueryState } from '../src/components/States';
import type { ApiResult } from '../src/lib/api';

type Result = UseQueryResult<ApiResult<string>, Error>;
function fixture(data: string | undefined, { stale = false, failure = false } = {}): Result {
  return {
    data: data === undefined ? undefined : { data, stale },
    isPending: false,
    isError: failure,
    error: failure ? new Error('Source offline') : null,
    refetch: vi.fn(),
  } as unknown as Result;
}

const messageCount = (html: string) => (html.match(/Showing saved data/g) ?? []).length;

describe('query feedback', () => {
  it('keeps existing content on screen when a background refresh fails', () => {
    const html = renderToStaticMarkup(<QueryState q={fixture('Saved standings', { failure: true })}>{(data) => <p>{data}</p>}</QueryState>);
    expect(html).toContain('Saved standings');
    expect(html).toContain('Could not refresh');
    expect(html).not.toContain('role="alert"');
  });

  it('keeps initial failures retryable', () => {
    const html = renderToStaticMarkup(<QueryState q={fixture(undefined, { failure: true })}>{() => <p>Rows</p>}</QueryState>);
    expect(html).toContain('Source offline');
    expect(html).toContain('Try again');
    expect(html).not.toContain('Rows');
  });

  it.each([[true, true, 1], [false, true, 1], [true, false, 1], [false, false, 0]])(
    'has the right notice count with parent stale=%s and child stale=%s', (primary, secondary, expected) => {
      const html = renderToStaticMarkup(
        <QueryState q={fixture('primary', { stale: primary })}>
          {(_, parentStale) => <QueryState q={fixture('secondary', { stale: secondary })} suppressStatus={parentStale}>{(data) => <p>{data}</p>}</QueryState>}
        </QueryState>,
      );
      expect(messageCount(html)).toBe(expected);
      expect(html).toContain('secondary');
    },
  );

  it('accepts a page-shaped loading fallback', () => {
    const q = { ...fixture(undefined), isPending: true } as Result;
    const html = renderToStaticMarkup(<QueryState q={q} loading={<Loading label="Loading race weekend" />}>{() => 'Not loaded'}</QueryState>);
    expect(html).toContain('Loading race weekend');
    expect(html).not.toContain('Not loaded');
  });
});
