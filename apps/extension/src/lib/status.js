// A scan that is still marked running long after it started was killed (service
// worker restart) or hung. Treat it as finished so the UI isn't stuck on "Scanning…".
export const STALE_SCAN_MS = 10 * 60 * 1000;

export function isScanRunning(status, now = Date.now()) {
  return Boolean(status?.running) && now - (status.startedAt ?? 0) < STALE_SCAN_MS;
}
