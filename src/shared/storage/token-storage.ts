import * as SecureStore from "expo-secure-store";

/**
 * Persists the session in the device keychain (iOS) / Keystore-backed storage (Android): the
 * access token, and the "onboarding offer is still open" flag that belongs to it.
 *
 * Never store tokens in AsyncStorage or other unencrypted storage.
 *
 * Only the access token is stored here. The backend also returns the refresh token in the
 * response body, but refresh and logout read it only from its HttpOnly cookie, so the app
 * leaves it to the native cookie store (see docs/ARCHITECTURE.md, "Authentication").
 *
 * The onboarding flag isn't secret. It lives here because it is part of the session: it is
 * written with the token at sign-in and removed with it when the session ends.
 */

// SecureStore keys may only contain letters, digits, ".", "-" and "_".
const ACCESS_TOKEN_KEY = "foodlog.accessToken";
const ONBOARDING_PENDING_KEY = "foodlog.onboardingPending";
const ONBOARDING_PENDING_VALUE = "1";

export const tokenStorage = {
  getAccessToken(): Promise<string | null> {
    return SecureStore.getItemAsync(ACCESS_TOKEN_KEY);
  },

  setAccessToken(token: string): Promise<void> {
    return SecureStore.setItemAsync(ACCESS_TOKEN_KEY, token);
  },

  async getOnboardingPending(): Promise<boolean> {
    return (await SecureStore.getItemAsync(ONBOARDING_PENDING_KEY)) === ONBOARDING_PENDING_VALUE;
  },

  /** `true` stores the flag, `false` removes it. */
  setOnboardingPending(pending: boolean): Promise<void> {
    return pending
      ? SecureStore.setItemAsync(ONBOARDING_PENDING_KEY, ONBOARDING_PENDING_VALUE)
      : SecureStore.deleteItemAsync(ONBOARDING_PENDING_KEY);
  },

  /** Removes the whole session: the token and the onboarding flag. */
  async clear(): Promise<void> {
    await Promise.all([
      SecureStore.deleteItemAsync(ACCESS_TOKEN_KEY),
      SecureStore.deleteItemAsync(ONBOARDING_PENDING_KEY),
    ]);
  },
};
