import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor } from "@testing-library/react-native";
import { useEffect } from "react";
import { Text } from "react-native";

import { apiRequest } from "@/shared/api/client";

import { useAuth } from "../../hooks/use-auth";
import { AuthProvider, type AuthContextValue } from "../auth-provider";

const mockSecureStore = new Map<string, string>();

jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn(async (key: string) => mockSecureStore.get(key) ?? null),
  setItemAsync: jest.fn(async (key: string, value: string) => {
    mockSecureStore.set(key, value);
  }),
  deleteItemAsync: jest.fn(async (key: string) => {
    mockSecureStore.delete(key);
  }),
}));

const TOKEN_KEY = "foodlog.accessToken";
const BASE_URL = "http://test.local/api";

let fetchMock: jest.Mock;
let auth: AuthContextValue;

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function Probe() {
  const value = useAuth();
  useEffect(() => {
    auth = value;
  });
  return <Text>status:{value.status}</Text>;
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

beforeEach(() => {
  mockSecureStore.clear();
  process.env.EXPO_PUBLIC_API_URL = BASE_URL;
  fetchMock = jest.fn();
  globalThis.fetch = fetchMock;
});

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

    expect(fetchMock.mock.calls[0][0]).toBe(`${BASE_URL}/auth/logout`);
    expect(screen.getByText("status:signedOut")).toBeOnTheScreen();
    expect(mockSecureStore.has(TOKEN_KEY)).toBe(false);
    expect(queryClient.getQueryData(["profile"])).toBeUndefined();
  });
});
