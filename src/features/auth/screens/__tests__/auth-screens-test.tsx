import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import type { ReactElement } from "react";

import { INCORRECT_PASSWORD_MESSAGE, INVALID_EMAIL_MESSAGE } from "../../lib/validation";
import { AuthContext, type AuthContextValue } from "../../session/auth-provider";
import {
  CreatePasswordScreen,
  EMAIL_TAKEN_MESSAGE,
  TIME_ZONE_MESSAGE,
} from "../create-password-screen";
import { EmailScreen } from "../email-screen";
import { LoginScreen } from "../login-screen";
import { WelcomeScreen } from "../welcome-screen";

const mockPush = jest.fn();
const mockBack = jest.fn();
let mockParams: Record<string, string> = {};

jest.mock("expo-router", () => {
  const { createElement } = jest.requireActual<typeof import("react")>("react");
  const { Text } = jest.requireActual<typeof import("react-native")>("react-native");
  return {
    useRouter: () => ({ push: mockPush, back: mockBack }),
    useLocalSearchParams: () => mockParams,
    Redirect: ({ href }: { href: string }) => createElement(Text, null, `redirect:${href}`),
  };
});

const BASE_URL = "http://test.local/api";
let fetchMock: jest.Mock;
let auth: AuthContextValue;

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

async function renderScreen(ui: ReactElement) {
  auth = {
    status: "signedOut",
    needsOnboarding: false,
    signIn: jest.fn(async () => {}),
    finishOnboarding: jest.fn(async () => {}),
    signOut: jest.fn(),
  };
  const queryClient = new QueryClient({
    // No garbage-collection timers, so Jest can exit cleanly.
    defaultOptions: {
      queries: { gcTime: Infinity },
      mutations: { gcTime: Infinity, retry: false },
    },
  });
  await render(
    <QueryClientProvider client={queryClient}>
      <AuthContext.Provider value={auth}>{ui}</AuthContext.Provider>
    </QueryClientProvider>,
  );
}

function continueButton(name: string) {
  return screen.getByRole("button", { name });
}

beforeEach(() => {
  process.env.EXPO_PUBLIC_API_URL = BASE_URL;
  fetchMock = jest.fn();
  globalThis.fetch = fetchMock;
  mockPush.mockReset();
  mockBack.mockReset();
  mockParams = {};
});

describe("WelcomeScreen", () => {
  // Figma 1536:7206 (M-04).
  it("shows the Figma greeting, Get started and the picture, without Skip", async () => {
    await renderScreen(<WelcomeScreen />);

    expect(
      screen.getByRole("header", {
        name: "Hi! Would you like to log in to your account and set your goal?",
      }),
    ).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Get started" })).toBeEnabled();
    expect(screen.getByTestId("welcome-illustration")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Skip" })).not.toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Back" })).not.toBeOnTheScreen();
  });

  it("opens Email with Get started, without any request", async () => {
    await renderScreen(<WelcomeScreen />);

    await fireEvent.press(screen.getByRole("button", { name: "Get started" }));

    expect(mockPush).toHaveBeenCalledWith("/email");
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("EmailScreen", () => {
  it("keeps Continue disabled until the email is valid", async () => {
    await renderScreen(<EmailScreen />);
    expect(continueButton("Continue")).toBeDisabled();

    await fireEvent.changeText(screen.getByLabelText("Enter your email"), "user@example.com");

    await waitFor(() => expect(continueButton("Continue")).toBeEnabled());
  });

  it("shows the format error after leaving an invalid email", async () => {
    await renderScreen(<EmailScreen />);
    const input = screen.getByLabelText("Enter your email");

    await fireEvent.changeText(input, "example");
    await fireEvent(input, "blur");

    expect(await screen.findByText(INVALID_EMAIL_MESSAGE)).toBeOnTheScreen();
  });

  it.each([
    [false, "/login"],
    [true, "/create-password"],
  ])("available=%s continues to %s with the normalized email", async (available, pathname) => {
    fetchMock.mockResolvedValue(json({ available }));
    await renderScreen(<EmailScreen />);

    await fireEvent.changeText(screen.getByLabelText("Enter your email"), " John@Example.com ");
    await waitFor(() => expect(continueButton("Continue")).toBeEnabled());
    await fireEvent.press(continueButton("Continue"));

    await waitFor(() =>
      expect(mockPush).toHaveBeenCalledWith({ pathname, params: { email: "john@example.com" } }),
    );
    expect(fetchMock.mock.calls[0][0]).toBe(
      `${BASE_URL}/auth/email-availability?email=john%40example.com`,
    );
  });

  it("shows a connection error under the field", async () => {
    fetchMock.mockRejectedValue(new TypeError("Network request failed"));
    await renderScreen(<EmailScreen />);

    await fireEvent.changeText(screen.getByLabelText("Enter your email"), "user@example.com");
    await waitFor(() => expect(continueButton("Continue")).toBeEnabled());
    await fireEvent.press(continueButton("Continue"));

    expect(await screen.findByText(/Can't reach the server/)).toBeOnTheScreen();
    expect(mockPush).not.toHaveBeenCalled();
  });
});

describe("LoginScreen", () => {
  it("redirects to the email step without an email", async () => {
    await renderScreen(<LoginScreen />);

    expect(screen.getByText("redirect:/email")).toBeOnTheScreen();
  });

  it("signs in with the returned access token", async () => {
    mockParams = { email: "john@example.com" };
    fetchMock.mockResolvedValue(json({ accessToken: "jwt" }));
    await renderScreen(<LoginScreen />);

    await fireEvent.changeText(screen.getByLabelText("Enter your password"), "Secret#123");
    await waitFor(() => expect(continueButton("Log in")).toBeEnabled());
    await fireEvent.press(continueButton("Log in"));

    await waitFor(() => expect(auth.signIn).toHaveBeenCalledWith("jwt"));
    const body = JSON.parse(String((fetchMock.mock.calls[0][1] as RequestInit).body));
    expect(body).toEqual({ email: "john@example.com", password: "Secret#123" });
  });

  it.each([401, 400])("shows the Figma error for a wrong password (%s)", async (status) => {
    mockParams = { email: "john@example.com" };
    fetchMock.mockResolvedValue(json({ status, message: "Wrong email or password" }, status));
    await renderScreen(<LoginScreen />);

    await fireEvent.changeText(screen.getByLabelText("Enter your password"), "wrong");
    await waitFor(() => expect(continueButton("Log in")).toBeEnabled());
    await fireEvent.press(continueButton("Log in"));

    expect(await screen.findByText(INCORRECT_PASSWORD_MESSAGE)).toBeOnTheScreen();
    expect(auth.signIn).not.toHaveBeenCalled();
  });
});

describe("CreatePasswordScreen", () => {
  beforeEach(() => {
    jest
      .spyOn(Intl.DateTimeFormat.prototype, "resolvedOptions")
      .mockReturnValue({ timeZone: "Europe/Kyiv" } as Intl.ResolvedDateTimeFormatOptions);
  });

  afterEach(() => jest.restoreAllMocks());

  it("enables Continue only for a password that meets the rule", async () => {
    mockParams = { email: "new@example.com" };
    await renderScreen(<CreatePasswordScreen />);
    const input = screen.getByLabelText("Enter your password");

    await fireEvent.changeText(input, "weakpass");
    await waitFor(() => expect(continueButton("Continue")).toBeDisabled());

    await fireEvent.changeText(input, "Secret#123");
    await waitFor(() => expect(continueButton("Continue")).toBeEnabled());
  });

  it("registers with confirmPassword = password and the time zone, and signs in", async () => {
    mockParams = { email: "new@example.com" };
    fetchMock.mockResolvedValue(json({ accessToken: "jwt" }, 201));
    await renderScreen(<CreatePasswordScreen />);

    await fireEvent.changeText(screen.getByLabelText("Enter your password"), "Secret#123");
    await waitFor(() => expect(continueButton("Continue")).toBeEnabled());
    await fireEvent.press(continueButton("Continue"));

    // The registered zone counts as synced, so the session doesn't send it again.
    await waitFor(() =>
      expect(auth.signIn).toHaveBeenCalledWith("jwt", {
        acceptedTimeZone: "Europe/Kyiv",
        needsOnboarding: true,
      }),
    );
    const body = JSON.parse(String((fetchMock.mock.calls[0][1] as RequestInit).body));
    expect(body).toEqual({
      email: "new@example.com",
      password: "Secret#123",
      confirmPassword: "Secret#123",
      timezone: "Europe/Kyiv",
    });
  });

  it("does not mark a UTC fallback as synced", async () => {
    jest
      .spyOn(Intl.DateTimeFormat.prototype, "resolvedOptions")
      .mockReturnValue({ timeZone: undefined } as unknown as Intl.ResolvedDateTimeFormatOptions);
    jest.spyOn(Date.prototype, "getTimezoneOffset").mockReturnValue(-330);
    mockParams = { email: "new@example.com" };
    fetchMock.mockResolvedValue(json({ accessToken: "jwt" }, 201));
    await renderScreen(<CreatePasswordScreen />);

    await fireEvent.changeText(screen.getByLabelText("Enter your password"), "Secret#123");
    await waitFor(() => expect(continueButton("Continue")).toBeEnabled());
    await fireEvent.press(continueButton("Continue"));

    await waitFor(() =>
      expect(auth.signIn).toHaveBeenCalledWith("jwt", {
        acceptedTimeZone: undefined,
        needsOnboarding: true,
      }),
    );
    const body = JSON.parse(String((fetchMock.mock.calls[0][1] as RequestInit).body));
    expect(body.timezone).toBe("UTC");
  });

  it.each([
    ["an unknown zone", { status: 400, message: "Invalid timezone" }],
    [
      "a missing zone",
      { status: 400, message: "Validation failed", errors: { timezone: ["must not be blank"] } },
    ],
  ])("explains a 400 for %s", async (_case, body) => {
    mockParams = { email: "new@example.com" };
    fetchMock.mockResolvedValue(json(body, 400));
    await renderScreen(<CreatePasswordScreen />);

    await fireEvent.changeText(screen.getByLabelText("Enter your password"), "Secret#123");
    await waitFor(() => expect(continueButton("Continue")).toBeEnabled());
    await fireEvent.press(continueButton("Continue"));

    expect(await screen.findByText(TIME_ZONE_MESSAGE)).toBeOnTheScreen();
    expect(auth.signIn).not.toHaveBeenCalled();
  });

  it("explains a 409 (email registered meanwhile)", async () => {
    mockParams = { email: "taken@example.com" };
    fetchMock.mockResolvedValue(
      json({ status: 409, message: "This email is already in use" }, 409),
    );
    await renderScreen(<CreatePasswordScreen />);

    await fireEvent.changeText(screen.getByLabelText("Enter your password"), "Secret#123");
    await waitFor(() => expect(continueButton("Continue")).toBeEnabled());
    await fireEvent.press(continueButton("Continue"));

    expect(await screen.findByText(EMAIL_TAKEN_MESSAGE)).toBeOnTheScreen();
    expect(auth.signIn).not.toHaveBeenCalled();
  });
});
