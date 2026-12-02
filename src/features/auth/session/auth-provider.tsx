import { useQueryClient } from "@tanstack/react-query";
import { createContext, useCallback, useEffect, useMemo, useState, type ReactNode } from "react";

import { setSessionHandlers } from "@/shared/api/client";
import { ApiError } from "@/shared/api/errors";

import { logout, refreshAccessToken } from "../api/auth-api";
import { sessionStore } from "./session-store";

export type AuthStatus = "loading" | "signedIn" | "signedOut";

export interface AuthContextValue {
  status: AuthStatus;
  /** Stores the access token from login or registration and opens the app. */
  signIn: (accessToken: string) => Promise<void>;
  /** Revokes the refresh token on the backend (best effort) and ends the local session. */
  signOut: () => Promise<void>;
}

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
 * the API client, and ends it on logout or when the backend rejects a refresh. Render it
 * inside the QueryClientProvider.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<AuthStatus>("loading");

  const endSession = useCallback(async () => {
    await sessionStore.clear();
    // Server data belongs to the signed-out user; drop it all.
    queryClient.clear();
    setStatus("signedOut");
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

    void sessionStore.load().then((token) => {
      if (active) {
        setStatus(token ? "signedIn" : "signedOut");
      }
    });

    return () => {
      active = false;
      setSessionHandlers(null);
    };
  }, [endSession]);

  const signIn = useCallback(async (accessToken: string) => {
    await sessionStore.save(accessToken);
    setStatus("signedIn");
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

  const value = useMemo(() => ({ status, signIn, signOut }), [status, signIn, signOut]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
