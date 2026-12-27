import { useQuery } from "@tanstack/react-query";

import { getCurrentUserEmail } from "../api/user-api";

export const currentUserEmailKey = ["current-user-email"] as const;

/** The signed-in user's email. The cache is cleared when the session ends. */
export function useCurrentUserEmailQuery() {
  return useQuery({
    queryKey: currentUserEmailKey,
    queryFn: ({ signal }) => getCurrentUserEmail(signal),
  });
}
