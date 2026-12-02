/**
 * Retry-capable HTTP/JSON endpoint probe for nightly drift sweeps.
 *
 * Retries intermittent bot gates / WAF responses (403, 429, 5xx, network errors)
 * before classifying an endpoint as drifted or blocked.
 */

import { sleep } from '../dom/wait.js';

export interface EndpointProbeOptions<T = unknown> {
  readonly url: string;
  readonly headers?: Record<string, string>;
  readonly timeoutMs?: number;
  /** Number of retries on intermittent block/server errors (default: 2). */
  readonly retries?: number;
  /** Delay between retries in ms (default: 500). */
  readonly retryDelayMs?: number;
  /** HTTP status codes treated as retryable intermittent blocks (default: [403, 429, 500, 502, 503, 504]). */
  readonly retryStatuses?: readonly number[];
  /** Custom fetch implementation for testing. */
  readonly fetchFn?: typeof fetch;
  /** Optional structural invariant validator for the parsed response body. */
  readonly validate?: (body: T, status: number) => string | null;
  /** Parse response as 'json' (default) or 'text'. */
  readonly responseType?: 'json' | 'text';
}

export interface EndpointProbeResult<T = unknown> {
  readonly url: string;
  readonly ok: boolean;
  readonly status: number;
  readonly attempts: number;
  readonly blocked: boolean;
  readonly data?: T;
  readonly error?: string;
}

const DEFAULT_RETRY_STATUSES = [403, 429, 500, 502, 503, 504];

export async function probeEndpoint<T = unknown>(
  options: EndpointProbeOptions<T>
): Promise<EndpointProbeResult<T>> {
  const fetchFn = options.fetchFn ?? fetch;
  const retries = options.retries ?? 2;
  const retryDelayMs = options.retryDelayMs ?? 500;
  const timeoutMs = options.timeoutMs ?? 15_000;
  const retryStatuses = new Set(options.retryStatuses ?? DEFAULT_RETRY_STATUSES);
  const responseType = options.responseType ?? 'json';

  let lastStatus = 0;
  let lastError = '';
  let attempts = 0;

  for (let attempt = 0; attempt <= retries; attempt++) {
    attempts = attempt + 1;
    try {
      const response = await fetchFn(options.url, {
        headers: options.headers,
        signal: AbortSignal.timeout(timeoutMs),
      });
      lastStatus = response.status;

      if (retryStatuses.has(response.status)) {
        lastError = `HTTP ${response.status} (retryable block/error)`;
        if (attempt < retries) {
          await sleep(retryDelayMs);
          continue;
        }
        return {
          url: options.url,
          ok: false,
          status: response.status,
          attempts,
          blocked: response.status === 403 || response.status === 429,
          error: lastError,
        };
      }

      if (!response.ok) {
        return {
          url: options.url,
          ok: false,
          status: response.status,
          attempts,
          blocked: false,
          error: `HTTP ${response.status}`,
        };
      }

      const data = (
        responseType === 'json' ? await response.json() : await response.text()
      ) as T;

      if (options.validate) {
        const validationError = options.validate(data, response.status);
        if (validationError) {
          return {
            url: options.url,
            ok: false,
            status: response.status,
            attempts,
            blocked: false,
            data,
            error: validationError,
          };
        }
      }

      return {
        url: options.url,
        ok: true,
        status: response.status,
        attempts,
        blocked: false,
        data,
      };
    } catch (err) {
      lastError = err instanceof Error ? err.message : String(err);
      if (attempt < retries) {
        await sleep(retryDelayMs);
        continue;
      }
    }
  }

  return {
    url: options.url,
    ok: false,
    status: lastStatus,
    attempts,
    blocked: false,
    error: lastError || 'Unknown probe failure',
  };
}
