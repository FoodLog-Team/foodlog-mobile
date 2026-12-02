import { router, Slot } from "expo-router";
import { act, renderRouter, screen } from "expo-router/testing-library";
import { useEffect, useState, type ReactNode } from "react";
import { Text } from "react-native";

import AuthLayout from "@/app/(auth)/_layout";
import {
  AuthContext,
  type AuthContextValue,
  type AuthStatus,
} from "@/features/auth/session/auth-provider";

import { RootNavigator } from "../root-navigator";

let setStatus: (status: AuthStatus) => void = () => {};

/** Stands in for AuthProvider: lets the test switch the session status. */
function TestAuthProvider({ children }: { children: ReactNode }) {
  const [status, setState] = useState<AuthStatus>("signedOut");
  useEffect(() => {
    setStatus = setState;
  }, []);
  const value: AuthContextValue = { status, signIn: async () => {}, signOut: async () => {} };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

function RootLayout() {
  return (
    <TestAuthProvider>
      <RootNavigator />
    </TestAuthProvider>
  );
}

const screenStub = (label: string) =>
  function Stub() {
    return <Text>{label}</Text>;
  };

// The real root navigator and auth stack with the real route names; screens are stubs (the
// drawer needs Reanimated, which does not run under Jest).
const routes = {
  _layout: RootLayout,
  "(auth)/_layout": AuthLayout,
  "(auth)/index": screenStub("Welcome screen"),
  "(auth)/email": screenStub("Email screen"),
  "(auth)/login": screenStub("Login screen"),
  "(auth)/create-password": screenStub("Create password screen"),
  "(app)/_layout": () => <Slot />,
  "(app)/index": screenStub("Home screen"),
  "(app)/log-out": screenStub("Log out screen"),
  "(dev)/ui-kit": screenStub("UI kit"),
};

describe("RootNavigator guards", () => {
  it("opens Welcome when a signed-out app starts at /", async () => {
    await renderRouter(routes, { initialUrl: "/" });

    expect(screen.getByText("Welcome screen")).toBeOnTheScreen();
    expect(screen.queryByText("Home screen")).not.toBeOnTheScreen();
  });

  it("opens the app after sign-in and Welcome after sign-out", async () => {
    await renderRouter(routes, { initialUrl: "/email" });
    expect(screen.getByText("Email screen")).toBeOnTheScreen();

    await act(() => setStatus("signedIn"));
    expect(screen.getByText("Home screen")).toBeOnTheScreen();

    await act(() => setStatus("signedOut"));
    expect(screen.getByText("Welcome screen")).toBeOnTheScreen();
  });

  it("leaves the Log out screen for Welcome when the session ends there", async () => {
    await renderRouter(routes, { initialUrl: "/" });
    await act(() => setStatus("signedIn"));

    await act(() => router.push("/log-out"));
    expect(screen.getByText("Log out screen")).toBeOnTheScreen();

    await act(() => setStatus("signedOut"));
    expect(screen.getByText("Welcome screen")).toBeOnTheScreen();
  });

  it("does not open the app screens while signed out", async () => {
    await renderRouter(routes, { initialUrl: "/log-out" });

    expect(screen.queryByText("Log out screen")).not.toBeOnTheScreen();
    expect(screen.getByText("Welcome screen")).toBeOnTheScreen();
  });
});
