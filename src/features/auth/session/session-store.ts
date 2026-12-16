import { tokenStorage } from "@/shared/storage/token-storage";

/**
 * The session for the running app: the access token, kept in memory for every request and
 * persisted in SecureStore so the session survives a restart, plus the onboarding flag. The
 * refresh token is not here; it lives in the native cookie store as an HttpOnly cookie.
 *
 * The onboarding flag means "the set-up offer after registration is still open". It belongs to
 * the device, not the account (see docs/IMPLEMENTATION-PLAN.md, "Onboarding approach"):
 * - `start` writes it at every sign-in: registration "yes", login "no". So a leftover flag can
 *   never send an existing user into onboarding.
 * - It is written **before** the token, so a stored token always comes with its own flag.
 * - `save` (token refresh) never touches it.
 * - `finishOnboarding` and `clear` (logout, rejected refresh, account deletion) remove it.
 */
let accessToken: string | null = null;

export interface StoredSession {
  accessToken: string | null;
  needsOnboarding: boolean;
}

export const sessionStore = {
  /**
   * Reads the persisted session at startup. A SecureStore failure on the token counts as
   * signed out. The flag is read only with a token: a leftover flag without one (an app killed
   * between writing the flag and the token) is removed. A failure reading the flag counts as
   * "no onboarding", so a storage problem never locks the user out of the app.
   */
  async load(): Promise<StoredSession> {
    try {
      accessToken = await tokenStorage.getAccessToken();
    } catch (error) {
      console.warn("Could not read the stored session", error);
      accessToken = null;
    }

    if (!accessToken) {
      await removeOnboardingFlag();
      return { accessToken: null, needsOnboarding: false };
    }

    try {
      return { accessToken, needsOnboarding: await tokenStorage.getOnboardingPending() };
    } catch (error) {
      console.warn("Could not read the onboarding state", error);
      return { accessToken, needsOnboarding: false };
    }
  },

  async getAccessToken(): Promise<string | null> {
    return accessToken;
  },

  /**
   * Starts a session after login or registration: writes the onboarding flag, then the token.
   * A failure writing the flag is logged and ignored: the offer then still shows in this run
   * (the caller keeps `needsOnboarding` in memory) but not after a restart.
   */
  async start(token: string, needsOnboarding: boolean): Promise<void> {
    try {
      await tokenStorage.setOnboardingPending(needsOnboarding);
    } catch (error) {
      console.warn("Could not store the onboarding state", error);
    }
    await sessionStore.save(token);
  },

  /** Replaces the access token, e.g. after a refresh. Leaves the onboarding flag as it is. */
  async save(token: string): Promise<void> {
    accessToken = token;
    await tokenStorage.setAccessToken(token);
  },

  /** The user finished or skipped onboarding. */
  async finishOnboarding(): Promise<void> {
    await removeOnboardingFlag();
  },

  async clear(): Promise<void> {
    accessToken = null;
    try {
      await tokenStorage.clear();
    } catch (error) {
      console.warn("Could not clear the stored session", error);
    }
  },
};

async function removeOnboardingFlag(): Promise<void> {
  try {
    await tokenStorage.setOnboardingPending(false);
  } catch (error) {
    console.warn("Could not clear the onboarding state", error);
  }
}
