import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor } from "@testing-library/react-native";
import { useEffect } from "react";
import { AppState, Text, type AppStateStatus } from "react-native";

import { apiRequest } from "@/shared/api/client";

import { useAuth } from "../../hooks/use-auth";
import { AuthProvider, type AuthContextValue } from "../auth-provider";

const mockSecureStore = new Map<string, string>();
/** Every write, in order, e.g. "set:foodlog.accessToken". */
const mockSecureStoreWrites: string[] = [];
/** Keys whose read throws, like a Keystore error. */
const mockFailingReads = new Set<string>();

jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn(async (key: string) => {
    if (mockFailingReads.has(key)) {
      throw new Error(`Could not read ${key}`);
    }
    return mockSecureStore.get(key) ?? null;
  }),
  setItemAsync: jest.fn(async (key: string, value: string) => {
    mockSecureStoreWrites.push(`set:${key}`);
    mockSecureStore.set(key, value);
  }),
  deleteItemAsync: jest.fn(async (key: string) => {
    mockSecureStoreWrites.push(`delete:${key}`);
    mockSecureStore.delete(key);
  }),
}));

const TOKEN_KEY = "foodlog.accessToken";
const ONBOARDING_KEY = "foodlog.onboardingPending";
const BASE_URL = "http://test.local/api";

let fetchMock: jest.Mock;
let auth: AuthContextValue;
let appStateListeners: Set<(state: AppStateStatus) => void>;
let deviceTimeZone: string;
/** Every rendered combination of status and onboarding flag, in order. */
let renderedSessions: string[];

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function Probe() {
  const value = useAuth();
  renderedSessions.push(`${value.status}:${value.needsOnboarding ? "onboarding" : "app"}`);
  useEffect(() => {
    auth = value;
  });
  return (
    <>
      <Text>status:{value.status}</Text>
      <Text>onboarding:{String(value.needsOnboarding)}</Text>
    </>
  );
}

async function renderProvider() {
  // No garbage-collection timers, so Jest can exit cleanly.
  const queryClient = new QueryClient({
    defaultOptions: { queries: { gcTime: Infinity }, mutations: { gcTime: Infinity } },
  });
  queryClient.setQueryData(["profile"], { name: "cached" });
  await render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <Probe />
      </AuthProvider>
    </QueryClientProvider>,
  );
  return queryClient;
}

/** The time zone sync's requests. */
function timeZoneCalls() {
  return (fetchMock.mock.calls as [string, { headers: Record<string, string> }][]).filter(([url]) =>
    url.includes("/users/me/timezone"),
  );
}

/** Runs pending promises, e.g. a sync that should not have sent anything. */
async function flush() {
  await act(async () => {});
}

async function setAppState(state: AppStateStatus) {
  await act(async () => {
    appStateListeners.forEach((listener) => listener(state));
  });
}

beforeEach(() => {
  mockSecureStore.clear();
  mockSecureStoreWrites.length = 0;
  mockFailingReads.clear();
  renderedSessions = [];
  process.env.EXPO_PUBLIC_API_URL = BASE_URL;
  // Default answer for requests a test doesn't care about, such as the time zone sync.
  fetchMock = jest.fn(async () => new Response(null, { status: 200 }));
  globalThis.fetch = fetchMock;
  deviceTimeZone = "Europe/Amsterdam";
  jest
    .spyOn(Intl.DateTimeFormat.prototype, "resolvedOptions")
    .mockImplementation(() => ({ timeZone: deviceTimeZone }) as Intl.ResolvedDateTimeFormatOptions);
  appStateListeners = new Set();
  jest.spyOn(AppState, "addEventListener").mockImplementation((_type, listener) => {
    appStateListeners.add(listener);
    return { remove: () => appStateListeners.delete(listener) };
  });
  jest.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(() => jest.restoreAllMocks());

describe("AuthProvider", () => {
  it("starts signed out without a stored token", async () => {
    await renderProvider();

    await waitFor(() => expect(screen.getByText("status:signedOut")).toBeOnTheScreen());
  });

  it("restores the session from SecureStore", async () => {
    mockSecureStore.set(TOKEN_KEY, "stored-token");
    await renderProvider();

    await waitFor(() => expect(screen.getByText("status:signedIn")).toBeOnTheScreen());
  });

  it("signIn stores the token and attaches it to requests", async () => {
    await renderProvider();
    await waitFor(() => expect(screen.getByText("status:signedOut")).toBeOnTheScreen());

    await act(() => auth.signIn("new-token"));
    fetchMock.mockResolvedValue(json({}));
    await apiRequest("/nutrition-target");

    expect(screen.getByText("status:signedIn")).toBeOnTheScreen();
    expect(mockSecureStore.get(TOKEN_KEY)).toBe("new-token");
    const init = fetchMock.mock.calls[0][1] as { headers: Record<string, string> };
    expect(init.headers.Authorization).toBe("Bearer new-token");
  });

  it("refreshes an expired token, saves the new one and retries", async () => {
    mockSecureStore.set(TOKEN_KEY, "expired");
    await renderProvider();
    await waitFor(() => expect(screen.getByText("status:signedIn")).toBeOnTheScreen());
    fetchMock.mockImplementation(async (url: string, init: { headers: Record<string, string> }) => {
      if (url.endsWith("/auth/refresh")) return json({ accessToken: "fresh" });
      return init.headers.Authorization === "Bearer fresh"
        ? json({ ok: true })
        : new Response(null, { status: 401 });
    });

    await expect(apiRequest("/nutrition-target")).resolves.toEqual({ ok: true });

    expect(mockSecureStore.get(TOKEN_KEY)).toBe("fresh");
    expect(screen.getByText("status:signedIn")).toBeOnTheScreen();
  });

  it("ends the session when the backend rejects the refresh", async () => {
    mockSecureStore.set(TOKEN_KEY, "expired");
    const queryClient = await renderProvider();
    await waitFor(() => expect(screen.getByText("status:signedIn")).toBeOnTheScreen());
    fetchMock.mockImplementation(async (url: string) =>
      url.endsWith("/auth/refresh")
        ? json({ status: 401, message: "Revoked refresh token reuse detected" }, 401)
        : new Response(null, { status: 401 }),
    );

    await act(() => expect(apiRequest("/nutrition-target")).rejects.toMatchObject({ status: 401 }));

    expect(screen.getByText("status:signedOut")).toBeOnTheScreen();
    expect(mockSecureStore.has(TOKEN_KEY)).toBe(false);
    expect(queryClient.getQueryData(["profile"])).toBeUndefined();
  });

  it("keeps the session when the refresh fails on the network", async () => {
    mockSecureStore.set(TOKEN_KEY, "expired");
    await renderProvider();
    await waitFor(() => expect(screen.getByText("status:signedIn")).toBeOnTheScreen());
    fetchMock.mockImplementation(async (url: string) => {
      if (url.endsWith("/auth/refresh")) throw new TypeError("Network request failed");
      return new Response(null, { status: 401 });
    });

    await expect(apiRequest("/nutrition-target")).rejects.toMatchObject({ kind: "network" });

    expect(screen.getByText("status:signedIn")).toBeOnTheScreen();
    expect(mockSecureStore.get(TOKEN_KEY)).toBe("expired");
  });

  it("signOut calls logout and clears the session even if the request fails", async () => {
    mockSecureStore.set(TOKEN_KEY, "token");
    const queryClient = await renderProvider();
    await waitFor(() => expect(screen.getByText("status:signedIn")).toBeOnTheScreen());
    fetchMock.mockRejectedValue(new TypeError("Network request failed"));

    await act(() => auth.signOut());

    expect(fetchMock.mock.calls.map(([url]) => url)).toContain(`${BASE_URL}/auth/logout`);
    expect(screen.getByText("status:signedOut")).toBeOnTheScreen();
    expect(mockSecureStore.has(TOKEN_KEY)).toBe(false);
    expect(queryClient.getQueryData(["profile"])).toBeUndefined();
  });
});

describe("AuthProvider onboarding state", () => {
  /** Answers protected requests with 401 until the token is "fresh"; the refresh gives "fresh". */
  function expiredTokenBackend() {
    fetchMock.mockImplementation(async (url: string, init: { headers: Record<string, string> }) => {
      if (url.endsWith("/auth/refresh")) return json({ accessToken: "fresh" });
      if (url.includes("/users/me/timezone")) return new Response(null, { status: 200 });
      return init.headers.Authorization === "Bearer fresh"
        ? json({ ok: true })
        : new Response(null, { status: 401 });
    });
  }

  it("opens onboarding after registration and writes the flag before the token", async () => {
    await renderProvider();
    await waitFor(() => expect(screen.getByText("status:signedOut")).toBeOnTheScreen());
    // Startup itself removes a possible leftover flag; only count the sign-in's writes.
    mockSecureStoreWrites.length = 0;

    await act(() => auth.signIn("new-token", { needsOnboarding: true }));

    expect(screen.getByText("status:signedIn")).toBeOnTheScreen();
    expect(screen.getByText("onboarding:true")).toBeOnTheScreen();
    expect(mockSecureStore.get(ONBOARDING_KEY)).toBe("1");
    expect(mockSecureStoreWrites).toEqual([`set:${ONBOARDING_KEY}`, `set:${TOKEN_KEY}`]);
  });

  it("never shows the app between registration and onboarding", async () => {
    await renderProvider();
    await waitFor(() => expect(screen.getByText("status:signedOut")).toBeOnTheScreen());

    await act(() => auth.signIn("new-token", { needsOnboarding: true }));

    // Status and flag change in one update: no render shows "signed in, app".
    expect(renderedSessions).not.toContain("signedIn:app");
    expect(renderedSessions.at(-1)).toBe("signedIn:onboarding");
  });

  it("opens the app after a login and removes any flag before writing the token", async () => {
    await renderProvider();
    await waitFor(() => expect(screen.getByText("status:signedOut")).toBeOnTheScreen());
    mockSecureStoreWrites.length = 0;

    await act(() => auth.signIn("token"));

    expect(screen.getByText("onboarding:false")).toBeOnTheScreen();
    expect(mockSecureStore.has(ONBOARDING_KEY)).toBe(false);
    expect(mockSecureStoreWrites).toEqual([`delete:${ONBOARDING_KEY}`, `set:${TOKEN_KEY}`]);
  });

  it("reopens onboarding after a restart during onboarding", async () => {
    mockSecureStore.set(TOKEN_KEY, "token");
    mockSecureStore.set(ONBOARDING_KEY, "1");

    await renderProvider();

    await waitFor(() => expect(screen.getByText("status:signedIn")).toBeOnTheScreen());
    expect(screen.getByText("onboarding:true")).toBeOnTheScreen();
    expect(renderedSessions).not.toContain("signedIn:app");
  });

  it("opens the app after a restart when onboarding was finished", async () => {
    mockSecureStore.set(TOKEN_KEY, "token");

    await renderProvider();

    await waitFor(() => expect(screen.getByText("status:signedIn")).toBeOnTheScreen());
    expect(screen.getByText("onboarding:false")).toBeOnTheScreen();
  });

  it("finishOnboarding removes the flag, keeps the session and opens the app", async () => {
    await renderProvider();
    await waitFor(() => expect(screen.getByText("status:signedOut")).toBeOnTheScreen());
    await act(() => auth.signIn("new-token", { needsOnboarding: true }));
    const requestsBefore = fetchMock.mock.calls.length;

    await act(() => auth.finishOnboarding());

    expect(screen.getByText("status:signedIn")).toBeOnTheScreen();
    expect(screen.getByText("onboarding:false")).toBeOnTheScreen();
    expect(mockSecureStore.has(ONBOARDING_KEY)).toBe(false);
    expect(mockSecureStore.get(TOKEN_KEY)).toBe("new-token");
    // Skipping or finishing sends no request by itself.
    expect(fetchMock.mock.calls.length).toBe(requestsBefore);
  });

  it("does not reopen onboarding after it was finished and the app restarts", async () => {
    mockSecureStore.set(TOKEN_KEY, "token");
    mockSecureStore.set(ONBOARDING_KEY, "1");
    const first = await renderProvider();
    await waitFor(() => expect(screen.getByText("onboarding:true")).toBeOnTheScreen());
    await act(() => auth.finishOnboarding());
    await screen.unmount();
    first.clear();

    await renderProvider();

    await waitFor(() => expect(screen.getByText("status:signedIn")).toBeOnTheScreen());
    expect(screen.getByText("onboarding:false")).toBeOnTheScreen();
  });

  it("logout during onboarding ends the session and removes the flag", async () => {
    mockSecureStore.set(TOKEN_KEY, "token");
    mockSecureStore.set(ONBOARDING_KEY, "1");
    await renderProvider();
    await waitFor(() => expect(screen.getByText("onboarding:true")).toBeOnTheScreen());

    await act(() => auth.signOut());

    expect(screen.getByText("status:signedOut")).toBeOnTheScreen();
    expect(screen.getByText("onboarding:false")).toBeOnTheScreen();
    expect(mockSecureStore.has(ONBOARDING_KEY)).toBe(false);
    expect(mockSecureStore.has(TOKEN_KEY)).toBe(false);
  });

  it("a login with another account after logout doesn't open onboarding", async () => {
    await renderProvider();
    await waitFor(() => expect(screen.getByText("status:signedOut")).toBeOnTheScreen());
    await act(() => auth.signIn("first-account", { needsOnboarding: true }));
    await act(() => auth.signOut());

    await act(() => auth.signIn("second-account"));

    expect(screen.getByText("status:signedIn")).toBeOnTheScreen();
    expect(screen.getByText("onboarding:false")).toBeOnTheScreen();
    expect(mockSecureStore.has(ONBOARDING_KEY)).toBe(false);
  });

  it("ends the session and removes the flag when a refresh is rejected during onboarding", async () => {
    mockSecureStore.set(TOKEN_KEY, "expired");
    mockSecureStore.set(ONBOARDING_KEY, "1");
    await renderProvider();
    await waitFor(() => expect(screen.getByText("onboarding:true")).toBeOnTheScreen());
    fetchMock.mockImplementation(async (url: string) =>
      url.endsWith("/auth/refresh")
        ? json({ status: 401, message: "Refresh token expired" }, 401)
        : new Response(null, { status: 401 }),
    );

    await act(() => expect(apiRequest("/nutrition-target")).rejects.toMatchObject({ status: 401 }));

    expect(screen.getByText("status:signedOut")).toBeOnTheScreen();
    expect(mockSecureStore.has(ONBOARDING_KEY)).toBe(false);
    expect(mockSecureStore.has(TOKEN_KEY)).toBe(false);
  });

  it("stays in onboarding when the access token is refreshed", async () => {
    mockSecureStore.set(TOKEN_KEY, "expired");
    mockSecureStore.set(ONBOARDING_KEY, "1");
    await renderProvider();
    await waitFor(() => expect(screen.getByText("onboarding:true")).toBeOnTheScreen());
    expiredTokenBackend();
    mockSecureStoreWrites.length = 0;

    await act(() => expect(apiRequest("/nutrition-target")).resolves.toEqual({ ok: true }));

    expect(mockSecureStore.get(TOKEN_KEY)).toBe("fresh");
    expect(mockSecureStore.get(ONBOARDING_KEY)).toBe("1");
    expect(mockSecureStoreWrites).toEqual([`set:${TOKEN_KEY}`]);
    expect(screen.getByText("onboarding:true")).toBeOnTheScreen();
  });

  it("ignores and removes a leftover flag without a token", async () => {
    // An app killed after writing the flag but before the token.
    mockSecureStore.set(ONBOARDING_KEY, "1");

    await renderProvider();

    await waitFor(() => expect(screen.getByText("status:signedOut")).toBeOnTheScreen());
    expect(screen.getByText("onboarding:false")).toBeOnTheScreen();
    expect(mockSecureStore.has(ONBOARDING_KEY)).toBe(false);

    await act(() => auth.signIn("token"));
    expect(screen.getByText("onboarding:false")).toBeOnTheScreen();
  });

  it("opens the app when the flag can't be read, instead of locking the user out", async () => {
    mockSecureStore.set(TOKEN_KEY, "token");
    mockSecureStore.set(ONBOARDING_KEY, "1");
    mockFailingReads.add(ONBOARDING_KEY);

    await renderProvider();

    await waitFor(() => expect(screen.getByText("status:signedIn")).toBeOnTheScreen());
    expect(screen.getByText("onboarding:false")).toBeOnTheScreen();
  });

  it("keeps the time zone sync running during onboarding", async () => {
    await renderProvider();
    await waitFor(() => expect(screen.getByText("status:signedOut")).toBeOnTheScreen());

    await act(() => auth.signIn("new-token", { needsOnboarding: true }));
    deviceTimeZone = "Europe/Kyiv";
    await setAppState("active");

    expect(timeZoneCalls().length).toBeGreaterThan(0);
    expect(timeZoneCalls().at(-1)?.[0]).toContain("Europe%2FKyiv");
  });
});

describe("AuthProvider time zone sync", () => {
  it("does not sync while signed out", async () => {
    await renderProvider();
    await waitFor(() => expect(screen.getByText("status:signedOut")).toBeOnTheScreen());
    await setAppState("active");

    expect(timeZoneCalls()).toHaveLength(0);
  });

  it("syncs once a stored session is restored, with the access token", async () => {
    mockSecureStore.set(TOKEN_KEY, "stored-token");
    await renderProvider();

    await waitFor(() => expect(timeZoneCalls()).toHaveLength(1));
    const [url, init] = timeZoneCalls()[0]!;
    expect(url).toBe(`${BASE_URL}/users/me/timezone?timezone=Europe%2FAmsterdam`);
    expect(init.headers.Authorization).toBe("Bearer stored-token");
  });

  it("syncs on return to the foreground only when the zone changed", async () => {
    mockSecureStore.set(TOKEN_KEY, "token");
    await renderProvider();
    await waitFor(() => expect(timeZoneCalls()).toHaveLength(1));

    await setAppState("background");
    await setAppState("active");
    expect(timeZoneCalls()).toHaveLength(1);

    deviceTimeZone = "Australia/Perth";
    await setAppState("background");
    expect(timeZoneCalls()).toHaveLength(1);
    await setAppState("active");

    await waitFor(() => expect(timeZoneCalls()).toHaveLength(2));
    expect(timeZoneCalls()[1]![0]).toBe(`${BASE_URL}/users/me/timezone?timezone=Australia%2FPerth`);
  });

  it("keeps the user signed in when the sync fails and retries on the next foreground", async () => {
    mockSecureStore.set(TOKEN_KEY, "token");
    fetchMock.mockRejectedValueOnce(new TypeError("Network request failed"));
    await renderProvider();
    await waitFor(() => expect(timeZoneCalls()).toHaveLength(1));
    await flush();
    expect(screen.getByText("status:signedIn")).toBeOnTheScreen();

    await setAppState("active");

    await waitFor(() => expect(timeZoneCalls()).toHaveLength(2));
    await setAppState("active");
    expect(timeZoneCalls()).toHaveLength(2);
  });

  it("uses the client's token refresh when the access token has expired", async () => {
    mockSecureStore.set(TOKEN_KEY, "expired");
    fetchMock.mockImplementation(async (url: string, init: { headers: Record<string, string> }) => {
      if (url.endsWith("/auth/refresh")) return json({ accessToken: "fresh" });
      return init.headers.Authorization === "Bearer fresh"
        ? new Response(null, { status: 200 })
        : new Response(null, { status: 401 });
    });
    await renderProvider();

    await waitFor(() => expect(timeZoneCalls()).toHaveLength(2));
    expect(timeZoneCalls()[1]![1].headers.Authorization).toBe("Bearer fresh");
    expect(mockSecureStore.get(TOKEN_KEY)).toBe("fresh");
    expect(screen.getByText("status:signedIn")).toBeOnTheScreen();
  });

  it("does not resend a zone that registration already stored", async () => {
    await renderProvider();
    await waitFor(() => expect(screen.getByText("status:signedOut")).toBeOnTheScreen());

    await act(() => auth.signIn("new-token", { acceptedTimeZone: "Europe/Amsterdam" }));
    await setAppState("active");

    expect(screen.getByText("status:signedIn")).toBeOnTheScreen();
    expect(timeZoneCalls()).toHaveLength(0);
  });

  it("sends the zone again after logout and a new login", async () => {
    mockSecureStore.set(TOKEN_KEY, "token");
    await renderProvider();
    await waitFor(() => expect(timeZoneCalls()).toHaveLength(1));

    await act(() => auth.signOut());
    await act(() => auth.signIn("second-account"));

    await waitFor(() => expect(timeZoneCalls()).toHaveLength(2));
    expect(timeZoneCalls()[1]![1].headers.Authorization).toBe("Bearer second-account");
  });

  it("does not let a late answer from the previous session count for the next one", async () => {
    mockSecureStore.set(TOKEN_KEY, "token");
    let answerOldRequest: (response: Response) => void = () => {};
    fetchMock.mockImplementationOnce(
      () =>
        new Promise<Response>((resolve) => {
          answerOldRequest = resolve;
        }),
    );
    await renderProvider();
    await waitFor(() => expect(timeZoneCalls()).toHaveLength(1));

    await act(() => auth.signOut());
    // The new session's own request fails, then the old one succeeds late.
    fetchMock.mockRejectedValueOnce(new TypeError("Network request failed"));
    await act(() => auth.signIn("second-account"));
    await waitFor(() => expect(timeZoneCalls()).toHaveLength(2));
    await act(async () => answerOldRequest(new Response(null, { status: 200 })));

    // The old success didn't mark the new session as synced: it sends the zone again.
    await setAppState("active");
    await waitFor(() => expect(timeZoneCalls()).toHaveLength(3));
    expect(timeZoneCalls()[2]![1].headers.Authorization).toBe("Bearer second-account");
  });
});
