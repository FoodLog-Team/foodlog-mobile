/**
 * The time zone the backend needs at registration. It decides which day a meal belongs to.
 *
 * A value must be known to Java and match the database check on `users.timezone`: `UTC` or
 * `Region/City`. Offsets such as `GMT+3` or `+03:00` pass the first check but not the second,
 * and the backend answers 500, so the app never sends them.
 */
export interface DeviceTimeZone {
  timeZone: string;
  /** `true` when the device's zone can't be expressed, so `timeZone` is only a placeholder. */
  isFallback: boolean;
}

/** Same pattern as the database check, plus `UTC`. */
const SUPPORTED_NAME = /^(UTC|[A-Za-z_]+\/[A-Za-z0-9_+-]+(\/[A-Za-z0-9_+-]+)?)$/;

/** Reported when the device can't detect its zone. It matches the pattern, but Java rejects it. */
const UNKNOWN_ZONE = "Etc/Unknown";

/**
 * Picks the first value the backend accepts: the zone name, a name built from a whole-hour
 * offset, or `UTC` as a fallback.
 *
 * @param offsetMinutes as returned by `Date.getTimezoneOffset()`: UTC+3 is -180.
 */
export function toBackendTimeZone(name: string | undefined, offsetMinutes: number): DeviceTimeZone {
  if (name && name !== UNKNOWN_ZONE && SUPPORTED_NAME.test(name)) {
    return { timeZone: name, isFallback: false };
  }

  if (offsetMinutes === 0) {
    return { timeZone: "UTC", isFallback: false };
  }

  if (offsetMinutes % 60 === 0) {
    // `Etc/GMT` names have the same reversed sign as getTimezoneOffset: UTC+3 is `Etc/GMT-3`.
    const hours = offsetMinutes / 60;
    return { timeZone: `Etc/GMT${hours > 0 ? "+" : ""}${hours}`, isFallback: false };
  }

  return { timeZone: "UTC", isFallback: true };
}

export function getDeviceTimeZone(): DeviceTimeZone {
  // Typed as always present, but some devices return no name.
  const name: string | undefined = Intl.DateTimeFormat().resolvedOptions().timeZone;
  return toBackendTimeZone(name, new Date().getTimezoneOffset());
}
