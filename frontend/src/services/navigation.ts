/**
 * Hard browser navigation, kept in its own module so the API client's
 * session-expiry handling can be tested (jsdom cannot navigate).
 */
export function currentPath(): string {
  return window.location.pathname;
}

export function redirectToLogin(): void {
  window.location.href = '/login';
}
