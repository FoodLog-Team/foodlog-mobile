import { getApiBaseUrl } from "@/shared/config/env";

import { ApiError, parseErrorBody } from "./errors";

/**
 * Minimal HTTP client for the FoodLog REST API, built on the platform `fetch`.
 *
 * Responsibilities: base URL, JSON and multipart bodies, the Bearer token, refreshing an
 * expired access token once, timeouts and cancellation, and turning every failure into an
 * `ApiError`. It knows nothing about specific endpoints; feature modules call it from their
 * own `api/` files.
 */

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export type QueryParams = Record<string, string | number | boolean | null | undefined>;

export interface RequestOptions {
  method?: HttpMethod;
  /** Sent as JSON, unless it is a `FormData` (multipart upload, e.g. meal photos). */
  body?: unknown;
  query?: QueryParams;
  headers?: Record<string, string>;
  /** Cancels the request, e.g. the `signal` TanStack Query passes to query functions. */
  signal?: AbortSignal;
  /** Defaults to 30 seconds. Raise it for slow endpoints such as AI analysis. */
  timeoutMs?: number;
  /**
   * Attach the access token and refresh it once on a 401. Defaults to `true`.
   * Set `false` for the public auth endpoints (login, register, refresh, logout, email check),
   * which also guarantees that a refresh never triggers another refresh.
   */
  authenticated?: boolean;
}

/** How the client reaches the session. The auth feature registers these. */
export interface SessionHandlers {
  /** The current access token, or `null` when signed out. */
  getAccessToken: () => Promise<string | null>;
  /**
   * Gets a new access token after a 401. Resolves `null` when the session is over (the
   * backend rejected the refresh); the handler signs the user out itself. Throws an
   * `ApiError` for failures that say nothing about the session (network, timeout, 5xx).
   */
  refreshAccessToken: () => Promise<string | null>;
}

const DEFAULT_TIMEOUT_MS = 30_000;

let sessionHandlers: SessionHandlers | null = null;
/** The refresh in progress, shared by every request that hits a 401 meanwhile. */
let refreshInFlight: Promise<string | null> | null = null;

/** Registers the session handlers. Until then requests are sent without a token. */
export function setSessionHandlers(handlers: SessionHandlers | null): void {
  sessionHandlers = handlers;
  refreshInFlight = null;
}

/**
 * Runs one refresh at a time. The backend rotates the refresh token on every call and treats
 * a reused (already rotated) token as theft, revoking every session of the user, so
 * concurrent 401s must never send parallel refresh requests.
 */
function refreshAccessTokenOnce(handlers: SessionHandlers): Promise<string | null> {
  refreshInFlight ??= handlers.refreshAccessToken().finally(() => {
    refreshInFlight = null;
  });
  return refreshInFlight;
}

export async function apiRequest<TResponse>(
  path: string,
  options: RequestOptions = {},
): Promise<TResponse> {
  const { method = "GET", body, query, authenticated = true } = options;

  const url = buildUrl(getApiBaseUrl(), path, query);
  const baseHeaders: Record<string, string> = { Accept: "application/json", ...options.headers };

  let requestBody: BodyInit | undefined;
  if (body instanceof FormData) {
    // Let fetch set the multipart Content-Type with its boundary.
    requestBody = body;
  } else if (body !== undefined) {
    baseHeaders["Content-Type"] = "application/json";
    requestBody = JSON.stringify(body);
  }

  const send = (token: string | null) =>
    sendRequest(url, path, {
      method,
      body: requestBody,
      headers: token ? { ...baseHeaders, Authorization: `Bearer ${token}` } : baseHeaders,
      signal: options.signal,
      timeoutMs: options.timeoutMs ?? DEFAULT_TIMEOUT_MS,
    });

  const handlers = authenticated ? sessionHandlers : null;
  const token = handlers ? await handlers.getAccessToken() : null;
  let response = await send(token);

  // An expired access token: refresh it once and retry once. Only for requests that carried
  // a token. A 401 on the retry is returned as is, so this never loops.
  if (response.status === 401 && handlers && token) {
    const current = await handlers.getAccessToken();
    // Another request may have refreshed the token while this one was in flight.
    const newToken =
      current && current !== token ? current : await refreshAccessTokenOnce(handlers);
    if (newToken) {
      response = await send(newToken);
    }
  }

  if (!response.ok) {
    const { message, fieldErrors } = parseErrorBody(await readErrorBody(response));
    throw new ApiError({
      kind: "http",
      status: response.status,
      message: message ?? `Request failed with status ${response.status}`,
      fieldErrors,
    });
  }

  // Response bodies are trusted to match TResponse; feature API modules define these types
  // from the backend contract.
  return (await readSuccessBody(response, method, path)) as TResponse;
}

interface PreparedRequest {
  method: HttpMethod;
  body: BodyInit | undefined;
  headers: Record<string, string>;
  signal: AbortSignal | undefined;
  timeoutMs: number;
}

/** One fetch with its own timeout. Maps transport failures to an `ApiError`. */
async function sendRequest(url: string, path: string, request: PreparedRequest) {
  const { method, body, headers, signal, timeoutMs } = request;

  const controller = new AbortController();
  let timedOut = false;
  const timeoutId = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);
  const abortFromCaller = () => controller.abort();
  if (signal?.aborted) {
    controller.abort();
  } else {
    signal?.addEventListener("abort", abortFromCaller);
  }

  try {
    return await fetch(url, {
      method,
      headers,
      body,
      // The refresh token is an HttpOnly cookie. React Native's native cookie store (iOS
      // NSHTTPCookieStorage, Android CookieManager) keeps it and sends it to /api/auth.
      credentials: "include",
      signal: controller.signal,
    });
  } catch (cause) {
    if (timedOut) {
      throw new ApiError({
        kind: "timeout",
        message: `Request timed out: ${method} ${path}`,
        cause,
      });
    }
    if (signal?.aborted) {
      throw new ApiError({ kind: "aborted", message: `Request aborted: ${method} ${path}`, cause });
    }
    throw new ApiError({
      kind: "network",
      message: `Network request failed: ${method} ${path}`,
      cause,
    });
  } finally {
    clearTimeout(timeoutId);
    signal?.removeEventListener("abort", abortFromCaller);
  }
}

export function buildUrl(baseUrl: string, path: string, query?: QueryParams): string {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const params = Object.entries(query ?? {})
    .filter((entry): entry is [string, string | number | boolean] => entry[1] != null)
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`);

  return params.length > 0
    ? `${baseUrl}${normalizedPath}?${params.join("&")}`
    : `${baseUrl}${normalizedPath}`;
}

async function readSuccessBody(response: Response, method: HttpMethod, path: string) {
  try {
    return await readBody(response);
  } catch (cause) {
    throw new ApiError({
      kind: "invalid-response",
      status: response.status,
      message: `Could not read response: ${method} ${path}`,
      cause,
    });
  }
}

async function readErrorBody(response: Response): Promise<unknown> {
  try {
    return await readBody(response);
  } catch {
    return undefined;
  }
}

async function readBody(response: Response): Promise<unknown> {
  if (response.status === 204) {
    return undefined;
  }

  const text = await response.text();
  if (text === "") {
    return undefined;
  }

  const contentType = response.headers.get("content-type") ?? "";
  return contentType.includes("json") ? JSON.parse(text) : text;
}
