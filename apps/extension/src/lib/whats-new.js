// Announcing an update with a badge on the toolbar icon, never by opening a tab.

export const WHATS_NEW_URL = 'https://skolto.app/whats-new/';

const RESULTS_COLOR = '#d93a00';
const UPDATE_COLOR = '#3b82f6';

/** The version to announce after an install event, or null when there is nothing to announce. */
export function unseenVersionAfter(details, currentVersion) {
  if (details.reason !== 'update' || details.previousVersion === currentVersion) return null;
  return currentVersion;
}

/** Unseen matches are what the icon is for, so they win over the update notice. */
export function badgeFor({ unseenResults, unseenVersion }) {
  if (unseenResults) return { text: String(Math.min(unseenResults, 999)), color: RESULTS_COLOR };
  if (unseenVersion) return { text: 'NEW', color: UPDATE_COLOR };
  return { text: '', color: RESULTS_COLOR };
}
