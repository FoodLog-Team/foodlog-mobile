/**
 * The text in the Profile avatar: the first letter of the email in upper case (confirmed by the
 * designer for M-24; the app has no user name).
 */
export function getProfileInitials(email: string): string {
  return email.trim().charAt(0).toUpperCase();
}
