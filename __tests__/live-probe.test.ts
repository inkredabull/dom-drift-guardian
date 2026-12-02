import { describe, it, expect, vi } from 'vitest';
import { probeEndpoint } from '../src/index.js';

describe('probeEndpoint', () => {
  it('retries intermittent 403 bot gates before succeeding', async () => {
    const mockFetch = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response('Blocked', { status: 403 }))
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ jobs: [{ title: 'VP Eng' }] }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        })
      );

    const result = await probeEndpoint<{ jobs: Array<{ title: string }> }>({
      url: 'https://example.test/jobs',
      retries: 2,
      retryDelayMs: 1,
      fetchFn: mockFetch,
      validate: body => (body.jobs.length > 0 ? null : 'Empty jobs list'),
    });

    expect(result.ok).toBe(true);
    expect(result.attempts).toBe(2);
    expect(result.blocked).toBe(false);
  });

  it('flags non-retryable 404 immediately without retrying', async () => {
    const mockFetch = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response('Not Found', { status: 404 }));

    const result = await probeEndpoint({
      url: 'https://api.ashbyhq.com/posting-api/job-board/cursor',
      retries: 2,
      retryDelayMs: 1,
      fetchFn: mockFetch,
    });

    expect(result.ok).toBe(false);
    expect(result.status).toBe(404);
    expect(result.attempts).toBe(1);
    expect(result.blocked).toBe(false);
  });

  it('marks persistent 403 as blocked after exhausting retries', async () => {
    const mockFetch = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response('Access Denied', { status: 403 }));

    const result = await probeEndpoint({
      url: 'https://example.test/waf',
      retries: 2,
      retryDelayMs: 1,
      fetchFn: mockFetch,
    });

    expect(result.ok).toBe(false);
    expect(result.blocked).toBe(true);
    expect(result.attempts).toBe(3);
  });
});
