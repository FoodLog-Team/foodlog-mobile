import { useMutation } from "@tanstack/react-query";

import { checkEmailAvailability, login, register } from "../api/auth-api";
import { getDeviceTimeZone } from "../lib/time-zone";
import { useAuth } from "./use-auth";

// Mutations rather than queries: each runs on a button press, and the email must not end up
// in a query key or the query cache.

export function useEmailAvailabilityMutation() {
  return useMutation({ mutationFn: (email: string) => checkEmailAvailability(email) });
}

interface Credentials {
  email: string;
  password: string;
}

export function useLoginMutation() {
  const { signIn } = useAuth();
  return useMutation({
    mutationFn: ({ email, password }: Credentials) => login(email, password),
    onSuccess: ({ accessToken }) => signIn(accessToken),
  });
}

export function useRegisterMutation() {
  const { signIn } = useAuth();
  return useMutation({
    mutationFn: async ({ email, password }: Credentials) => {
      const timeZone = getDeviceTimeZone();
      const { accessToken } = await register(email, password, timeZone.timeZone);
      // The backend now has this zone, so the time zone sync needn't send it again. A UTC
      // fallback doesn't count: the sync replaces it once the device gives a real zone.
      return { accessToken, acceptedTimeZone: timeZone.isFallback ? undefined : timeZone.timeZone };
    },
    // A new account: the "set up or skip" offer opens instead of the app (onboarding).
    onSuccess: ({ accessToken, acceptedTimeZone }) =>
      signIn(accessToken, { acceptedTimeZone, needsOnboarding: true }),
  });
}

export function useLogoutMutation() {
  const { signOut } = useAuth();
  return useMutation({ mutationFn: signOut });
}
