import { useMutation } from "@tanstack/react-query";

import { checkEmailAvailability, login, register } from "../api/auth-api";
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
    mutationFn: ({ email, password }: Credentials) => register(email, password),
    onSuccess: ({ accessToken }) => signIn(accessToken),
  });
}

export function useLogoutMutation() {
  const { signOut } = useAuth();
  return useMutation({ mutationFn: signOut });
}
