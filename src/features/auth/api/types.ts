/**
 * Auth request and response types, from foodlog-backend `dto/auth/**`
 * (UserLoginRequestDto, UserRegistrationRequestDto, TokenPairDto, EmailAvailability*Dto).
 *
 * The backend also returns `refreshToken` in the body (TokenPairDto). It is left out here on
 * purpose: the app doesn't use it, because refresh and logout read the token only from the
 * HttpOnly cookie (`refresh_token_cookie`, Path=/api/auth) that the native cookie store handles.
 */

export interface AccessTokenResponse {
  /** JWT, valid for 15 minutes. Sent as `Authorization: Bearer <token>`. */
  accessToken: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  email: string;
  password: string;
  /** Required by the backend and must equal `password`. */
  confirmPassword: string;
  /** Required by the backend: `UTC` or a `Region/City` name. See `lib/time-zone.ts`. */
  timezone: string;
}

export interface EmailAvailabilityResponse {
  /** `true` when no account uses this email yet. */
  available: boolean;
}
