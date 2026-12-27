const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

/**
 * `2000-05-12` → "12 May 2000", as on the Figma Profile screen. Works on the text, never on a
 * `Date`, so no time zone can shift the day.
 */
export function formatBirthDate(isoDate: string): string {
  const [year, month, day] = isoDate.split("-");
  const monthName = MONTHS[Number(month) - 1];
  return year && monthName && day ? `${Number(day)} ${monthName} ${year}` : isoDate;
}

export function formatHeight(centimeters: number): string {
  return `${centimeters} cm`;
}

export function formatWeight(kilograms: number): string {
  return `${kilograms} kg`;
}
