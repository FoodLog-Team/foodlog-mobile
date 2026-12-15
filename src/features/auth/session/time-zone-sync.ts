import { ApiError } from "@/shared/api/errors";

import { updateTimeZone } from "../api/auth-api";
import { getDeviceTimeZone } from "../lib/time-zone";

/**
 * Keeps the account's time zone equal to the device's. The backend uses it to decide which
 * day a meal belongs to, and login doesn't send it.
 *
 * `AuthProvider` starts a sync session for every signed-in session and stops it when the
 * session ends. All state belongs to that one object, so a late answer from a previous
 * session only changes an object nobody uses any more.
 *
 * Syncing never throws and never blocks the UI: callers fire and forget it.
 */
interface SyncSession {
  /** The zone the backend accepted in this session. Not sent again. */
  accepted: string | null;
  /** The zone the backend rejected with a 4xx in this session. Not sent again. */
  rejected: string | null;
  /** The only request allowed at a time. */
  inFlight: { timeZone: string; done: Promise<void> } | null;
}

let session: SyncSession | null = null;

export const timeZoneSync = {
  /**
   * Starts a sync session for a signed-in user. `acceptedTimeZone` is a zone the backend
   * already has, e.g. the one sent at registration, so it isn't sent again.
   */
  start(acceptedTimeZone?: string): void {
    session = { accepted: acceptedTimeZone ?? null, rejected: null, inFlight: null };
  },

  /** Ends the sync session (logout or session lost). Running requests are ignored. */
  stop(): void {
    session = null;
  },

  /** Sends the device's zone if this session hasn't sent it yet. Never rejects. */
  sync(): Promise<void> {
    return session ? syncSession(session) : Promise.resolve();
  },
};

async function syncSession(current: SyncSession): Promise<void> {
  let timeZone: string;
  try {
    const device = getDeviceTimeZone();
    // The generic UTC fallback would overwrite a correct zone on the backend.
    if (device.isFallback) {
      return;
    }
    timeZone = device.timeZone;
  } catch (error) {
    console.warn("Could not read the device time zone", error);
    return;
  }

  if (timeZone === current.accepted || timeZone === current.rejected) {
    return;
  }

  if (current.inFlight) {
    if (current.inFlight.timeZone === timeZone) {
      return current.inFlight.done;
    }
    // One request at a time, so answers can't arrive in the wrong order. Check again after.
    await current.inFlight.done;
    return session === current ? syncSession(current) : undefined;
  }

  const done = send(current, timeZone);
  current.inFlight = { timeZone, done };
  return done;
}

async function send(current: SyncSession, timeZone: string): Promise<void> {
  try {
    // apiRequest attaches the token and refreshes it once on a 401.
    await updateTimeZone(timeZone);
    current.accepted = timeZone;
  } catch (error) {
    if (isRejection(error)) {
      current.rejected = timeZone;
    }
    // Anything else (offline, timeout, 5xx) is retried at the next sync.
    console.warn("Could not update the account time zone", error);
  } finally {
    current.inFlight = null;
  }
}

/**
 * The backend refused this value, so sending it again would fail again. A 401 isn't one: the
 * client already tried a refresh, and if the session is over it ends without our help. 408 and
 * 429 are temporary.
 */
function isRejection(error: unknown): boolean {
  return (
    error instanceof ApiError &&
    error.kind === "http" &&
    error.status !== null &&
    error.status >= 400 &&
    error.status < 500 &&
    ![401, 408, 429].includes(error.status)
  );
}
