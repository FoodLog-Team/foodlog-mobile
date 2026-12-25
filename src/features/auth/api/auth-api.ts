import { apiRequest } from "@/shared/api/client";

import { normalizeEmail } from "../lib/email";
import type {
  AccessTokenResponse,
  EmailAvailabilityResponse,
  LoginRequest,
  RegisterRequest,
} from "./types";

// The auth endpoints below are public, except `updateTimeZone`: they send no access token and
// never trigger a token refresh themselves (`authenticated: false`). Refresh and logout rely on the HttpOnly
// refresh cookie, which the client's `credentials: "include"` lets the native cookie store send.

/** GET /auth/email-availability: decides between "Welcome back" (login) and "Create a password". */
export function checkEmailAvailability(email: string): Promise<EmailAvailabilityResponse> {
  return apiRequest<EmailAvailabilityResponse>("/auth/email-availability", {
    query: { email: normalizeEmail(email) },
    authenticated: false,
  });
}

/** POST /auth/login. 401 means a wrong email or password. */
export function login(email: string, password: string): Promise<AccessTokenResponse> {
  const body: LoginRequest = { email: normalizeEmail(email), password };
  return apiRequest<AccessTokenResponse>("/auth/login", {
    method: "POST",
    body,
    authenticated: false,
  });
}

/**
 * POST /auth/register. Figma has a single password field, so the same value goes into
 * `confirmPassword`. `timeZone` comes from `getDeviceTimeZone()`. 409 means the email is already
 * registered.
 */
export function register(
  email: string,
  password: string,
  timeZone: string,
): Promise<AccessTokenResponse> {
  const body: RegisterRequest = {
    email: normalizeEmail(email),
    password,
    confirmPassword: password,
    timezone: timeZone,
  };
  return apiRequest<AccessTokenResponse>("/auth/register", {
    method: "POST",
    body,
    authenticated: false,
  });
}

/**
 * POST /auth/refresh. Uses only the refresh cookie and rotates it. 401 or 404 means the
 * session is over (missing, expired, revoked or unknown refresh token).
 */
export function refreshAccessToken(): Promise<AccessTokenResponse> {
  return apiRequest<AccessTokenResponse>("/auth/refresh", {
    method: "POST",
    authenticated: false,
  });
}

/**
 * PUT /users/me/timezone?timezone=…: changes the account's time zone. No body. Needs the access
 * token, so the client refreshes it on a 401. Answers 200 with an empty body; 400 for a zone
 * Java doesn't know.
 */
export function updateTimeZone(timeZone: string): Promise<void> {
  return apiRequest<void>("/users/me/timezone", { method: "PUT", query: { timezone: timeZone } });
}

/** POST /auth/logout. Revokes the refresh token and clears its cookie. */
export function logout(): Promise<void> {
  return apiRequest<void>("/auth/logout", { method: "POST", authenticated: false });
}
