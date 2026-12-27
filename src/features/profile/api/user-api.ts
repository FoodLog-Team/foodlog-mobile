import { apiRequest } from "@/shared/api/client";

import type { CurrentUser } from "./types";

/** GET /users/me: only the signed-in user's email is kept (see `CurrentUser`). */
export async function getCurrentUserEmail(signal?: AbortSignal): Promise<string> {
  const { email } = await apiRequest<CurrentUser>("/users/me", { signal });
  return email;
}
