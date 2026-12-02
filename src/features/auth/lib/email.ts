/**
 * The backend stores emails trimmed and lower-cased (a database constraint), and login and
 * registration normalize them. The email availability check does not, so the app always
 * sends the normalized form.
 */
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}
