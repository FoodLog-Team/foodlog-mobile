import { router, Slot } from "expo-router";
import { act, renderRouter, screen } from "expo-router/testing-library";
import { useEffect, useState, type ReactNode } from "react";
import { Text } from "react-native";

import AuthLayout from "@/app/(auth)/_layout";
import SetGoalLayout from "@/app/(app)/set-goal/_layout";
import OnboardingLayout from "@/app/(onboarding)/_layout";
import {
  AuthContext,
  type AuthContextValue,
  type AuthStatus,
} from "@/features/auth/session/auth-provider";

import { RootNavigator } from "../root-navigator";

interface TestSession {
  status: AuthStatus;
  needsOnboarding: boolean;
}

let setSession: (session: TestSession) => void = () => {};

/** Stands in for AuthProvider: lets the test switch the session in one update, as it does. */
function TestAuthProvider({ children }: { children: ReactNode }) {
  const [session, setState] = useState<TestSession>({
    status: "signedOut",
    needsOnboarding: false,
  });
  useEffect(() => {
    setSession = setState;
  }, []);
  const value: AuthContextValue = {
    ...session,
    signIn: async () => {},
    finishOnboarding: async () => {},
    signOut: async () => {},
  };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

function RootLayout() {
  return (
    <TestAuthProvider>
      <RootNavigator />
    </TestAuthProvider>
  );
}

/** Every screen that rendered, in order, so a test can check one never flashed. */
let rendered: string[] = [];

const screenStub = (label: string) =>
  function Stub() {
    rendered.push(label);
    return <Text>{label}</Text>;
  };

// The real root navigator, auth and onboarding stacks with the real route names; screens are
// stubs (the drawer needs Reanimated, which does not run under Jest).
const routes = {
  _layout: RootLayout,
  "(auth)/_layout": AuthLayout,
  "(auth)/index": screenStub("Welcome screen"),
  "(auth)/email": screenStub("Email screen"),
  "(auth)/login": screenStub("Login screen"),
  "(auth)/create-password": screenStub("Create password screen"),
  "(onboarding)/_layout": OnboardingLayout,
  "(onboarding)/index": screenStub("Onboarding screen"),
  "(app)/_layout": () => <Slot />,
  // Same nesting as the app: Home is the drawer group's index.
  "(app)/(drawer)/_layout": () => <Slot />,
  "(app)/(drawer)/index": screenStub("Home screen"),
  "(app)/log-out": screenStub("Log out screen"),
  "(app)/set-goal/_layout": SetGoalLayout,
  "(app)/set-goal/basics": screenStub("Set goal screen"),
  "(dev)/ui-kit": screenStub("UI kit"),
};

const SIGNED_OUT: TestSession = { status: "signedOut", needsOnboarding: false };
const SIGNED_IN: TestSession = { status: "signedIn", needsOnboarding: false };
const ONBOARDING: TestSession = { status: "signedIn", needsOnboarding: true };

beforeEach(() => {
  rendered = [];
});

describe("RootNavigator guards", () => {
  it("opens Welcome when a signed-out app starts at /", async () => {
    await renderRouter(routes, { initialUrl: "/" });

    expect(screen.getByText("Welcome screen")).toBeOnTheScreen();
    expect(screen.queryByText("Home screen")).not.toBeOnTheScreen();
  });

  it("opens the app after sign-in and Welcome after sign-out", async () => {
    await renderRouter(routes, { initialUrl: "/email" });
    expect(screen.getByText("Email screen")).toBeOnTheScreen();

    await act(() => setSession(SIGNED_IN));
    expect(screen.getByText("Home screen")).toBeOnTheScreen();

    await act(() => setSession(SIGNED_OUT));
    expect(screen.getByText("Welcome screen")).toBeOnTheScreen();
  });

  it("leaves the Log out screen for Welcome when the session ends there", async () => {
    await renderRouter(routes, { initialUrl: "/" });
    await act(() => setSession(SIGNED_IN));

    await act(() => router.push("/log-out"));
    expect(screen.getByText("Log out screen")).toBeOnTheScreen();

    await act(() => setSession(SIGNED_OUT));
    expect(screen.getByText("Welcome screen")).toBeOnTheScreen();
  });

  it("does not open the app screens while signed out", async () => {
    await renderRouter(routes, { initialUrl: "/log-out" });

    expect(screen.queryByText("Log out screen")).not.toBeOnTheScreen();
    expect(screen.getByText("Welcome screen")).toBeOnTheScreen();
  });
});

describe("Set Goal (M-24)", () => {
  it("opens inside the signed-in app", async () => {
    await renderRouter(routes, { initialUrl: "/" });
    await act(() => setSession(SIGNED_IN));

    await act(() => router.push("/set-goal/basics"));

    expect(screen.getByText("Set goal screen")).toBeOnTheScreen();
  });

  it("can't be opened while signed out", async () => {
    await renderRouter(routes, { initialUrl: "/set-goal/basics" });

    expect(rendered).not.toContain("Set goal screen");
    expect(screen.getByText("Welcome screen")).toBeOnTheScreen();
  });

  it("can't be opened during registration's onboarding", async () => {
    await renderRouter(routes, { initialUrl: "/" });
    await act(() => setSession(ONBOARDING));

    await act(() => router.push("/set-goal/basics"));

    expect(rendered).not.toContain("Set goal screen");
    expect(screen.getByText("Onboarding screen")).toBeOnTheScreen();
  });

  it("opens Welcome when the session ends inside it", async () => {
    await renderRouter(routes, { initialUrl: "/" });
    await act(() => setSession(SIGNED_IN));
    await act(() => router.push("/set-goal/basics"));

    await act(() => setSession(SIGNED_OUT));

    expect(screen.getByText("Welcome screen")).toBeOnTheScreen();
  });
});

describe("RootNavigator onboarding guard", () => {
  it("opens the onboarding offer after registration, without showing the app first", async () => {
    await renderRouter(routes, { initialUrl: "/create-password" });
    expect(screen.getByText("Create password screen")).toBeOnTheScreen();

    await act(() => setSession(ONBOARDING));

    expect(screen.getByText("Onboarding screen")).toBeOnTheScreen();
    expect(rendered).not.toContain("Home screen");
  });

  it("leaves nothing to go back to from the offer, so Back can't return to registration", async () => {
    await renderRouter(routes, { initialUrl: "/create-password" });
    await act(() => setSession(ONBOARDING));
    expect(screen.getByText("Onboarding screen")).toBeOnTheScreen();

    // Android Back on the first screen of the stack leaves the app instead (M-10).
    expect(router.canGoBack()).toBe(false);
  });

  it("opens the app, not onboarding, after a login", async () => {
    await renderRouter(routes, { initialUrl: "/login" });

    await act(() => setSession(SIGNED_IN));

    expect(screen.getByText("Home screen")).toBeOnTheScreen();
    expect(rendered).not.toContain("Onboarding screen");
  });

  it("resolves / to the onboarding offer when a session with onboarding is restored", async () => {
    // Like a restart during onboarding: the session is known before the first route opens.
    await renderRouter(routes, { initialUrl: "/" });
    await act(() => setSession(ONBOARDING));

    expect(screen.getByText("Onboarding screen")).toBeOnTheScreen();
    expect(screen.queryByText("Welcome screen")).not.toBeOnTheScreen();
  });

  it("opens the app when onboarding finishes", async () => {
    await renderRouter(routes, { initialUrl: "/" });
    await act(() => setSession(ONBOARDING));
    expect(screen.getByText("Onboarding screen")).toBeOnTheScreen();

    await act(() => setSession(SIGNED_IN));

    expect(screen.getByText("Home screen")).toBeOnTheScreen();
    expect(screen.queryByText("Onboarding screen")).not.toBeOnTheScreen();
  });

  it("opens Welcome when the session ends during onboarding", async () => {
    await renderRouter(routes, { initialUrl: "/" });
    await act(() => setSession(ONBOARDING));

    await act(() => setSession(SIGNED_OUT));

    expect(screen.getByText("Welcome screen")).toBeOnTheScreen();
    expect(screen.queryByText("Onboarding screen")).not.toBeOnTheScreen();
  });

  it("does not open app screens during onboarding", async () => {
    await renderRouter(routes, { initialUrl: "/" });
    await act(() => setSession(ONBOARDING));

    await act(() => router.push("/log-out"));

    expect(screen.queryByText("Log out screen")).not.toBeOnTheScreen();
    expect(screen.getByText("Onboarding screen")).toBeOnTheScreen();
  });

  it("does not open onboarding after it finished", async () => {
    await renderRouter(routes, { initialUrl: "/" });
    await act(() => setSession(SIGNED_IN));

    await act(() => router.push("/"));

    expect(screen.getByText("Home screen")).toBeOnTheScreen();
    expect(rendered).not.toContain("Onboarding screen");
  });

  it("keeps the dev UI kit reachable from onboarding", async () => {
    await renderRouter(routes, { initialUrl: "/" });
    await act(() => setSession(ONBOARDING));

    await act(() => router.push("/ui-kit"));

    expect(screen.getByText("UI kit")).toBeOnTheScreen();
  });
});

/**
 * The real app's route tree in Metro's order (`require.context` lists files alphabetically, so
 * `(dev)/ui-kit` comes before `(onboarding)`), with the nested drawer group. In this order,
 * guards without `redirectTo` sent a new registration to the UI kit: Expo Router's fallback
 * picked the first unguarded route, and `(dev)/ui-kit` ties with `(onboarding)` in its sort.
 */
function metroOrderRoutes() {
  const unordered: Record<string, unknown> = {
    _layout: RootLayout,
    "(app)/_layout": () => <Slot />,
    "(app)/(drawer)/_layout": () => <Slot />,
    "(app)/(drawer)/index": screenStub("Home screen"),
    "(app)/(drawer)/diary": screenStub("Diary screen"),
    "(app)/log-out": screenStub("Log out screen"),
    "(auth)/_layout": AuthLayout,
    "(auth)/index": screenStub("Welcome screen"),
    "(auth)/email": screenStub("Email screen"),
    "(auth)/login": screenStub("Login screen"),
    "(auth)/create-password": screenStub("Create password screen"),
    "(dev)/ui-kit": screenStub("UI kit"),
    "(onboarding)/_layout": OnboardingLayout,
    "(onboarding)/index": screenStub("Onboarding screen"),
  };
  const sorted = Object.keys(unordered)
    .sort()
    .map((key) => [key, unordered[key]] as const);
  return Object.fromEntries(sorted) as typeof routes;
}

describe("RootNavigator with the app's real route order (regression)", () => {
  let consoleError: jest.SpyInstance;

  beforeEach(() => {
    consoleError = jest.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    // No unhandled navigation action (e.g. "The action 'GO_BACK' was not handled").
    expect(consoleError).not.toHaveBeenCalled();
    consoleError.mockRestore();
  });

  it("lists the dev UI kit before onboarding, as Metro does", () => {
    const keys = Object.keys(metroOrderRoutes());
    expect(keys.indexOf("(dev)/ui-kit")).toBeLessThan(keys.indexOf("(onboarding)/_layout"));
  });

  it("opens the onboarding placeholder after registration, not the UI kit", async () => {
    await renderRouter(metroOrderRoutes(), { initialUrl: "/create-password" });

    await act(() => setSession(ONBOARDING));

    expect(screen.getByText("Onboarding screen")).toBeOnTheScreen();
    expect(rendered).not.toContain("UI kit");
    expect(rendered).not.toContain("Home screen");
  });

  it("opens Home when onboarding finishes", async () => {
    await renderRouter(metroOrderRoutes(), { initialUrl: "/create-password" });
    await act(() => setSession(ONBOARDING));

    await act(() => setSession(SIGNED_IN));

    expect(screen.getByText("Home screen")).toBeOnTheScreen();
  });

  it("opens Home directly after a login", async () => {
    await renderRouter(metroOrderRoutes(), { initialUrl: "/login" });

    await act(() => setSession(SIGNED_IN));

    expect(screen.getByText("Home screen")).toBeOnTheScreen();
    expect(rendered).not.toContain("Onboarding screen");
    expect(rendered).not.toContain("UI kit");
  });

  it("opens Welcome after logout from the app", async () => {
    await renderRouter(metroOrderRoutes(), { initialUrl: "/login" });
    await act(() => setSession(SIGNED_IN));
    await act(() => router.push("/log-out"));

    await act(() => setSession(SIGNED_OUT));

    expect(screen.getByText("Welcome screen")).toBeOnTheScreen();
  });

  it("opens Welcome when the session is lost during onboarding", async () => {
    await renderRouter(metroOrderRoutes(), { initialUrl: "/create-password" });
    await act(() => setSession(ONBOARDING));

    await act(() => setSession(SIGNED_OUT));

    expect(screen.getByText("Welcome screen")).toBeOnTheScreen();
    expect(screen.queryByText("UI kit")).not.toBeOnTheScreen();
  });

  it("opens the UI kit from onboarding and returns to onboarding", async () => {
    await renderRouter(metroOrderRoutes(), { initialUrl: "/create-password" });
    await act(() => setSession(ONBOARDING));

    await act(() => router.push("/ui-kit"));
    expect(screen.getByText("UI kit")).toBeOnTheScreen();

    await act(() => router.back());
    expect(screen.getByText("Onboarding screen")).toBeOnTheScreen();
  });
});
