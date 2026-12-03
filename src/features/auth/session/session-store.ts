import { tokenStorage } from "@/shared/storage/token-storage";

/**
 * The access token for the running app: kept in memory for every request and persisted in
 * SecureStore so the session survives a restart. The refresh token is not here; it lives
 * in the native cookie store as an HttpOnly cookie.
 */
let accessToken: string | null = null;

export const sessionStore = {
  /** Reads the persisted token at startup. A SecureStore failure counts as signed out. */
  async load(): Promise<string | null> {
    try {
      accessToken = await tokenStorage.getAccessToken();
    } catch (error) {
      console.warn("Could not read the stored session", error);
      accessToken = null;
    }
    return accessToken;
  },

  async getAccessToken(): Promise<string | null> {
    return accessToken;
  },

  async save(token: string): Promise<void> {
    accessToken = token;
    await tokenStorage.setAccessToken(token);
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
