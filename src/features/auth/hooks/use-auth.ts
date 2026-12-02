import { useContext } from "react";

import { AuthContext, type AuthContextValue } from "../session/auth-provider";

/** The session: status, signIn and signOut. Must be used under `AuthProvider`. */
export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return context;
}
