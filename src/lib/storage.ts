/**
 * localStorage access that never throws: blocked storage (private mode,
 * sandboxed iframes, quota) reads as "no value" and writes are dropped.
 */
export function readStorage(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function writeStorage(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Nothing to do: the value still applies for this session.
  }
}
