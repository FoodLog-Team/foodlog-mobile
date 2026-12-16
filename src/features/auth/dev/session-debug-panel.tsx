import { useState } from "react";
import { View } from "react-native";

import { apiRequest } from "@/shared/api/client";
import { ApiError } from "@/shared/api/errors";
import { AppText } from "@/shared/ui/app-text";
import { Button } from "@/shared/ui/button";

import { useAuth } from "../hooks/use-auth";
import { sessionStore } from "../session/session-store";

/** Replaces the stored access token, so the next request gets a 401 and must refresh. */
const INVALID_ACCESS_TOKEN = "dev-invalid-access-token";

/**
 * DEVELOPMENT ONLY. Tools for testing the token refresh on a device without waiting for the
 * access token to expire. Never import this module statically: the UI kit loads it with a
 * `require` inside `if (__DEV__)`, which Metro removes from production bundles.
 */
export function SessionDebugPanel() {
  const { status } = useAuth();
  const [result, setResult] = useState("No request yet.");
  const [busy, setBusy] = useState(false);

  const expireAccessToken = async () => {
    // Only the token changes, as in a real expiry: not `signIn`, which would start a new
    // session (resetting the onboarding flag and the time zone sync).
    await sessionStore.save(INVALID_ACCESS_TOKEN);
    setResult("Access token replaced with an invalid one.");
  };

  const callProtectedEndpoint = async () => {
    setBusy(true);
    try {
      // Any protected endpoint works. 404 is fine: it means the token was accepted.
      await apiRequest("/nutrition-target");
      setResult("GET /nutrition-target: 200 (token accepted)");
    } catch (error) {
      setResult(
        error instanceof ApiError
          ? `GET /nutrition-target: ${error.kind} ${error.status ?? ""} ${error.message}`
          : String(error),
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <View className="gap-3">
      <AppText variant="small" tone="contentSecondary">
        Session debug (dev only). Status: {status}
      </AppText>
      <Button
        label="Expire access token"
        variant="secondary"
        onPress={expireAccessToken}
        disabled={status !== "signedIn"}
      />
      <Button
        label="Call protected endpoint"
        variant="secondary"
        onPress={callProtectedEndpoint}
        loading={busy}
        disabled={status !== "signedIn"}
      />
      <AppText variant="small">{result}</AppText>
    </View>
  );
}
