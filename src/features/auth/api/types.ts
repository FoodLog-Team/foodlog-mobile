/**
 * Auth request and response types, from foodlog-backend `dto/auth/**`
 * (UserLoginRequestDto, UserRegistrationRequestDto, AccessTokenDto, EmailAvailability*Dto).
 *
 * The refresh token never appears here: the backend sets it as an HttpOnly cookie
 * (`refresh_token_cookie`, Path=/api/auth) that the native cookie store handles.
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
}

export interface EmailAvailabilityResponse {
  /** `true` when no account uses this email yet. */
  available: boolean;
}
