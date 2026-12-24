const FETCH_TIMEOUT_MS = 30_000;

/**
 * Fetch JSON with a timeout that also covers reading the body, because some
 * city feeds are several megabytes. Rejects with a descriptive error.
 */
export async function fetchJson(url: string, timeoutMs: number = FETCH_TIMEOUT_MS): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }
    return await response.json();
  } catch (error) {
    if (controller.signal.aborted) {
      throw new Error(`Request timed out after ${timeoutMs}ms`);
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }
}
