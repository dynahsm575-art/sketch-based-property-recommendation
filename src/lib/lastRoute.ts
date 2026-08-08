// Tracks the last meaningful route the user visited so we can return them
// there after a refresh or after they land on the home page while signed in.

const KEY = 'smartarch-last-route';
const STAY_KEY = 'smartarch-stay-on-home';

export function saveLastRoute(path: string) {
  if (!path) return;
  // Only remember "real" portal routes — never the landing page itself.
  if (path === '/' || path.startsWith('/auth')) return;
  try {
    localStorage.setItem(KEY, path);
  } catch { /* ignore */ }
}

export function getLastRoute(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

export function clearLastRoute() {
  try {
    localStorage.removeItem(KEY);
  } catch { /* ignore */ }
}

// Marks an explicit user request to stay on the landing page, even when
// signed in. Consumed once by the Landing page on next mount.
export function markStayOnHome() {
  try {
    sessionStorage.setItem(STAY_KEY, '1');
  } catch { /* ignore */ }
}

export function consumeStayOnHome(): boolean {
  try {
    const v = sessionStorage.getItem(STAY_KEY);
    if (v) sessionStorage.removeItem(STAY_KEY);
    return v === '1';
  } catch {
    return false;
  }
}
