// A running scan reports in before every request. One that has gone quiet for this long was killed
// (the service worker is stopped when idle) or hung, so the UI must not wait on it. The longest quiet
// stretch of a healthy scan is one request: two timeouts of 30 s, plus back-off between retries.
export const STALE_SCAN_MS = 3 * 60 * 1000;

export function isScanRunning(status, now = Date.now()) {
  if (!status?.running) return false;
  const lastSeen = status.heartbeatAt ?? status.startedAt ?? 0;
  return now - lastSeen < STALE_SCAN_MS;
}
