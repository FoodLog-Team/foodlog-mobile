import { apiRequest, buildUrl, setSessionHandlers } from "../client";
import { ApiError } from "../errors";

const BASE_URL = "http://test.local/api";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

let fetchMock: jest.Mock;

beforeEach(() => {
  process.env.EXPO_PUBLIC_API_URL = `${BASE_URL}/`;
  fetchMock = jest.fn();
  globalThis.fetch = fetchMock;
  setSessionHandlers(null);
});

afterEach(() => {
  jest.useRealTimers();
});

/** Registers session handlers around a mutable token, like the auth feature does. */
function startSession(initialToken: string | null, refresh?: () => Promise<string | null>) {
  const session = {
    token: initialToken,
    refreshAccessToken: jest.fn(async () => {
      const next = refresh ? await refresh() : "fresh-token";
      session.token = next;
      return next;
    }),
  };
  setSessionHandlers({
    getAccessToken: async () => session.token,
    refreshAccessToken: session.refreshAccessToken,
  });
  return session;
}

function authHeader(callIndex: number): string | undefined {
  const init = fetchMock.mock.calls[callIndex][1] as RequestInit & {
    headers: Record<string, string>;
  };
  return init.headers.Authorization;
}

function lastRequest(): { url: string; init: RequestInit & { headers: Record<string, string> } } {
  const [url, init] = fetchMock.mock.calls.at(-1) as [
    string,
    RequestInit & { headers: Record<string, string> },
  ];
  return { url, init };
}

describe("buildUrl", () => {
  it("joins the path and skips empty query values", () => {
    expect(
      buildUrl(BASE_URL, "meals", { date: "2026-01-01", page: 0, empty: undefined, none: null }),
    ).toBe(`${BASE_URL}/meals?date=2026-01-01&page=0`);
  });
});

describe("apiRequest", () => {
  it("sends JSON and parses a JSON response", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ accessToken: "abc" }));

    const result = await apiRequest<{ accessToken: string }>("/auth/login", {
      method: "POST",
      body: { email: "a@b.c" },
      authenticated: false,
    });

    expect(result).toEqual({ accessToken: "abc" });
    const { url, init } = lastRequest();
    expect(url).toBe(`${BASE_URL}/auth/login`);
    expect(init.method).toBe("POST");
    expect(init.body).toBe(JSON.stringify({ email: "a@b.c" }));
    expect(init.headers["Content-Type"]).toBe("application/json");
  });

  it("attaches the access token from the registered provider", async () => {
    startSession("token-123");
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }));

    await expect(apiRequest("/auth/logout-all", { method: "POST" })).resolves.toBeUndefined();
    expect(lastRequest().init.headers.Authorization).toBe("Bearer token-123");
  });

  it("omits the token when authenticated is false", async () => {
    startSession("token-123");
    fetchMock.mockResolvedValue(jsonResponse({}));

    await apiRequest("/auth/register", { method: "POST", body: {}, authenticated: false });

    expect(lastRequest().init.headers.Authorization).toBeUndefined();
  });

  it("does not set Content-Type for FormData uploads", async () => {
    fetchMock.mockResolvedValue(jsonResponse({}));
    const form = new FormData();
    form.append("note", "lunch");

    await apiRequest("/upload", { method: "POST", body: form });

    expect(lastRequest().init.body).toBe(form);
    expect(lastRequest().init.headers["Content-Type"]).toBeUndefined();
  });

  it("throws an http ApiError with the backend message and field errors", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(
        { status: 400, message: "Validation failed", errors: { email: ["is required"] } },
        400,
      ),
    );

    const error = await apiRequest("/auth/register", { method: "POST", body: {} }).catch((e) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      kind: "http",
      status: 400,
      message: "Validation failed",
      fieldErrors: { email: ["is required"] },
    });
  });

  it("handles error responses without a body", async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 401 }));

    const error = await apiRequest("/meals").catch((e) => e);

    expect(error).toMatchObject({
      kind: "http",
      status: 401,
      message: "Request failed with status 401",
    });
    expect((error as ApiError).isUnauthorized).toBe(true);
  });

  it("maps fetch failures to a network ApiError", async () => {
    fetchMock.mockRejectedValue(new TypeError("Network request failed"));

    await expect(apiRequest("/meals")).rejects.toMatchObject({ kind: "network", status: null });
  });

  it("maps a timeout to a timeout ApiError", async () => {
    jest.useFakeTimers();
    fetchMock.mockImplementation(
      (_url: string, init: RequestInit) =>
        new Promise((_resolve, reject) => {
          init.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        }),
    );

    const request = apiRequest("/meals", { timeoutMs: 1000 });
    jest.advanceTimersByTime(1000);

    await expect(request).rejects.toMatchObject({ kind: "timeout" });
  });

  it("maps caller cancellation to an aborted ApiError", async () => {
    const controller = new AbortController();
    fetchMock.mockImplementation(
      (_url: string, init: RequestInit) =>
        new Promise((_resolve, reject) => {
          init.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        }),
    );

    const request = apiRequest("/meals", { signal: controller.signal });
    controller.abort();

    await expect(request).rejects.toMatchObject({ kind: "aborted" });
  });

  it("reports a 2xx response with malformed JSON as invalid-response", async () => {
    fetchMock.mockResolvedValue(
      new Response("{not json", { status: 200, headers: { "Content-Type": "application/json" } }),
    );

    await expect(apiRequest("/meals")).rejects.toMatchObject({
      kind: "invalid-response",
      status: 200,
    });
  });

  it("fails clearly when the API URL is not configured", async () => {
    delete process.env.EXPO_PUBLIC_API_URL;

    await expect(apiRequest("/meals")).rejects.toThrow(/EXPO_PUBLIC_API_URL is not set/);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("cookies and token refresh", () => {
  it("sends credentials so the native cookie store handles the refresh cookie", async () => {
    fetchMock.mockResolvedValue(jsonResponse({}));

    await apiRequest("/auth/refresh", { method: "POST", authenticated: false });

    expect(lastRequest().init.credentials).toBe("include");
  });

  it("refreshes once on a 401 and retries the request with the new token", async () => {
    const session = startSession("expired");
    fetchMock
      .mockResolvedValueOnce(new Response(null, { status: 401 }))
      .mockResolvedValueOnce(jsonResponse({ ok: true }));

    await expect(apiRequest("/meals/1")).resolves.toEqual({ ok: true });

    expect(session.refreshAccessToken).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(authHeader(0)).toBe("Bearer expired");
    expect(authHeader(1)).toBe("Bearer fresh-token");
  });

  it("shares one refresh between concurrent 401s", async () => {
    let finishRefresh: (token: string) => void = () => {};
    const session = startSession(
      "expired",
      () => new Promise<string>((resolve) => (finishRefresh = resolve)),
    );
    fetchMock.mockImplementation(async (_url: string, init: { headers: Record<string, string> }) =>
      init.headers.Authorization === "Bearer expired"
        ? new Response(null, { status: 401 })
        : jsonResponse({ ok: true }),
    );

    const requests = Promise.all([apiRequest("/meals/1"), apiRequest("/meals/2")]);
    await waitFor(() => session.refreshAccessToken.mock.calls.length === 1);
    finishRefresh("fresh-token");

    await expect(requests).resolves.toEqual([{ ok: true }, { ok: true }]);
    expect(session.refreshAccessToken).toHaveBeenCalledTimes(1);
  });

  it("retries without refreshing when another request already refreshed the token", async () => {
    const session = startSession("expired");
    fetchMock.mockImplementationOnce(async () => {
      session.token = "refreshed-elsewhere";
      return new Response(null, { status: 401 });
    });
    fetchMock.mockResolvedValueOnce(jsonResponse({ ok: true }));

    await apiRequest("/meals/1");

    expect(session.refreshAccessToken).not.toHaveBeenCalled();
    expect(authHeader(1)).toBe("Bearer refreshed-elsewhere");
  });

  it("throws the 401 when the session is over (refresh resolves null)", async () => {
    const session = startSession("expired", async () => null);
    fetchMock.mockResolvedValue(new Response(null, { status: 401 }));

    await expect(apiRequest("/meals/1")).rejects.toMatchObject({ kind: "http", status: 401 });
    expect(session.refreshAccessToken).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("retries only once: a 401 on the retry is thrown without another refresh", async () => {
    const session = startSession("expired");
    fetchMock.mockResolvedValue(new Response(null, { status: 401 }));

    await expect(apiRequest("/meals/1")).rejects.toMatchObject({ status: 401 });
    expect(session.refreshAccessToken).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("passes a refresh network error through", async () => {
    startSession("expired", async () => {
      throw new ApiError({ kind: "network", message: "offline" });
    });
    fetchMock.mockResolvedValue(new Response(null, { status: 401 }));

    await expect(apiRequest("/meals/1")).rejects.toMatchObject({ kind: "network" });
  });

  it("never refreshes for unauthenticated requests", async () => {
    const session = startSession("token-123");
    fetchMock.mockResolvedValue(jsonResponse({ message: "Wrong email or password" }, 401));

    await expect(
      apiRequest("/auth/login", { method: "POST", body: {}, authenticated: false }),
    ).rejects.toMatchObject({ status: 401, message: "Wrong email or password" });
    expect(session.refreshAccessToken).not.toHaveBeenCalled();
  });

  it("does not refresh when no token was sent", async () => {
    const session = startSession(null);
    fetchMock.mockResolvedValue(new Response(null, { status: 401 }));

    await expect(apiRequest("/meals/1")).rejects.toMatchObject({ status: 401 });
    expect(session.refreshAccessToken).not.toHaveBeenCalled();
  });
});

async function waitFor(condition: () => boolean): Promise<void> {
  for (let i = 0; i < 50 && !condition(); i += 1) {
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
  expect(condition()).toBe(true);
}
