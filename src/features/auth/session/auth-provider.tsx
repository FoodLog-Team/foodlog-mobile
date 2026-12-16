import { useQueryClient } from "@tanstack/react-query";
import { createContext, useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { AppState } from "react-native";

import { setSessionHandlers } from "@/shared/api/client";
import { ApiError } from "@/shared/api/errors";

import { logout, refreshAccessToken } from "../api/auth-api";
import { sessionStore } from "./session-store";
import { timeZoneSync } from "./time-zone-sync";

export type AuthStatus = "loading" | "signedIn" | "signedOut";

export interface SignInOptions {
  /** A time zone the backend already stored, e.g. sent at registration. It isn't sent again. */
  acceptedTimeZone?: string;
  /**
   * `true` right after registration: the set-up offer opens instead of the app. Login leaves it
   * out (`false`), so onboarding never opens after a login.
   */
  needsOnboarding?: boolean;
}

export interface AuthContextValue {
  status: AuthStatus;
  /**
   * Signed in, and the set-up offer after registration is still open. Only meaningful while
   * `status` is `signedIn`; always `false` otherwise.
   */
  needsOnboarding: boolean;
  /** Stores the access token from login or registration and opens the app or onboarding. */
  signIn: (accessToken: string, options?: SignInOptions) => Promise<void>;
  /** The user finished or skipped onboarding: opens the app and doesn't offer it again. */
  finishOnboarding: () => Promise<void>;
  /** Revokes the refresh token on the backend (best effort) and ends the local session. */
  signOut: () => Promise<void>;
}

/** One state value, so the route guards see the status and the onboarding flag change together. */
interface SessionState {
  status: AuthStatus;
  needsOnboarding: boolean;
}

const SIGNED_OUT: SessionState = { status: "signedOut", needsOnboarding: false };

export const AuthContext = createContext<AuthContextValue | null>(null);

/** A rejected refresh: the refresh cookie is missing, expired, revoked or unknown. */
function isSessionOver(error: unknown): boolean {
  return (
    error instanceof ApiError &&
    error.kind === "http" &&
    (error.status === 401 || error.status === 404)
  );
}

/**
 * Owns the session: restores it at startup, registers the token and refresh handlers with
 * the API client, and ends it on logout or when the backend rejects a refresh. While signed in,
 * also during onboarding, it keeps the account's time zone in sync (see `time-zone-sync.ts`).
 * It also owns the "onboarding offer is still open" flag (see `session-store.ts`). Render it
 * inside the QueryClientProvider.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [session, setSession] = useState<SessionState>({
    status: "loading",
    needsOnboarding: false,
  });

  const endSession = useCallback(async () => {
    timeZoneSync.stop();
    // Removes the token and the onboarding flag.
    await sessionStore.clear();
    // Server data belongs to the signed-out user; drop it all.
    queryClient.clear();
    setSession(SIGNED_OUT);
  }, [queryClient]);

  useEffect(() => {
    let active = true;

    setSessionHandlers({
      getAccessToken: sessionStore.getAccessToken,
      refreshAccessToken: async () => {
        try {
          const { accessToken } = await refreshAccessToken();
          await sessionStore.save(accessToken);
          return accessToken;
        } catch (error) {
          if (isSessionOver(error)) {
            await endSession();
            return null;
          }
          // Offline, timeout or a server error: keep the session and let the caller retry.
          throw error;
        }
      },
    });

    void sessionStore.load().then(({ accessToken, needsOnboarding }) => {
      if (active) {
        if (accessToken) {
          timeZoneSync.start();
        }
        // A restored session with the flag reopens the offer, e.g. after the app was killed
        // during onboarding.
        setSession(accessToken ? { status: "signedIn", needsOnboarding } : SIGNED_OUT);
      }
    });

    return () => {
      active = false;
      setSessionHandlers(null);
      timeZoneSync.stop();
    };
  }, [endSession]);

  const { status, needsOnboarding } = session;

  useTimeZoneSyncWhileSignedIn(status === "signedIn");

  const signIn = useCallback(async (accessToken: string, options?: SignInOptions) => {
    const onboarding = options?.needsOnboarding ?? false;
    // Writes the onboarding flag before the token: login always writes "no".
    await sessionStore.start(accessToken, onboarding);
    // A new session: nothing from the previous account counts.
    timeZoneSync.start(options?.acceptedTimeZone);
    setSession({ status: "signedIn", needsOnboarding: onboarding });
  }, []);

  const finishOnboarding = useCallback(async () => {
    await sessionStore.finishOnboarding();
    setSession((current) =>
      current.status === "signedIn" ? { ...current, needsOnboarding: false } : current,
    );
  }, []);

  const signOut = useCallback(async () => {
    try {
      await logout();
    } catch {
      // 401/404: the refresh token was already invalid. Network errors: the cookie stays
      // valid on the server until it expires. Either way the local session ends.
    }
    await endSession();
  }, [endSession]);

  const value = useMemo(
    () => ({ status, needsOnboarding, signIn, finishOnboarding, signOut }),
    [status, needsOnboarding, signIn, finishOnboarding, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

/**
 * Syncs the time zone when the session opens (login, registration, restored session) and when
 * the app returns to the foreground, where a changed device zone or an earlier failure shows up.
 */
function useTimeZoneSyncWhileSignedIn(signedIn: boolean) {
  useEffect(() => {
    if (!signedIn) {
      return;
    }
    void timeZoneSync.sync();
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") {
        void timeZoneSync.sync();
      }
    });
    return () => subscription.remove();
  }, [signedIn]);
}
