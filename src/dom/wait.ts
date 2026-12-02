/** Timing and polling helpers for asynchronous third-party UI transitions. */

export function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Polls `fn` every `intervalMs` until it returns a truthy value or `timeoutMs`
 * elapses. Checks immediately on entry before sleeping.
 */
export async function pollFor<T>(
  fn: () => T | null | undefined,
  timeoutMs: number,
  intervalMs = 200
): Promise<T | null> {
  const deadline = Date.now() + timeoutMs;
  while (true) {
    const result = fn();
    if (result) return result;
    if (Date.now() >= deadline) return null;
    await sleep(intervalMs);
  }
}
