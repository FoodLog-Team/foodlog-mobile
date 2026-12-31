import { QueryClientProvider, type QueryClient } from "@tanstack/react-query";
import { userEvent } from "@testing-library/react-native";
import { router, Slot } from "expo-router";
import { act, fireEvent, renderRouter, screen, waitFor, within } from "expo-router/testing-library";
import { useEffect, useState, type ReactNode } from "react";
import { Alert, BackHandler, Text } from "react-native";

import AppLayout from "@/app/(app)/_layout";
import ProfileRoute from "@/app/(app)/(drawer)/profile";
import EditGoalRoute from "@/app/(app)/edit-goal";
import PersonalInformationRoute from "@/app/(app)/personal-information";
import { RootNavigator } from "@/features/app-shell/root-navigator";
import { AuthContext, type AuthContextValue } from "@/features/auth/session/auth-provider";
import { nutritionProfileKeys } from "@/features/profile/hooks/use-nutrition-profile";
import { setSessionHandlers } from "@/shared/api/client";
import { createQueryClient } from "@/shared/api/query-client";
import { NUTRITION_TARGET_QUERY_KEY } from "@/shared/api/query-keys";

import { NOT_RECALCULATED_MESSAGE } from "../hooks/use-edit-goal";

/** Edit goal with the real routes and guards, against a small backend with the real rules. */

const BASE_URL = "http://test.local/api";

const PROFILE = {
  userId: 7,
  dateOfBirth: "2000-05-12",
  height: 176,
  weight: 70.5,
  sex: "FEMALE",
  activityLevel: "MODERATELY_ACTIVE",
  weightGoal: "LOSE_WEIGHT",
  isDefault: false,
};
type Json = Record<string, unknown>;
type Reply = () => Response | Promise<Response>;

type Session = Pick<AuthContextValue, "status" | "needsOnboarding">;
const SIGNED_IN: Session = { status: "signedIn", needsOnboarding: false };
const SIGNED_OUT: Session = { status: "signedOut", needsOnboarding: false };
const ONBOARDING: Session = { status: "signedIn", needsOnboarding: true };

let queryClient: QueryClient;
let initialSession: Session;
let setSession: (session: Session) => void = () => {};

function TestRoot({ children }: { children: ReactNode }) {
  const [session, setState] = useState(initialSession);
  useEffect(() => {
    setSession = setState;
  }, []);
  const auth: AuthContextValue = {
    ...session,
    signIn: jest.fn(),
    finishOnboarding: jest.fn(),
    signOut: jest.fn(),
  };
  return (
    <QueryClientProvider client={queryClient}>
      <AuthContext.Provider value={auth}>{children}</AuthContext.Provider>
    </QueryClientProvider>
  );
}

const routes = {
  _layout: () => (
    <TestRoot>
      <RootNavigator />
    </TestRoot>
  ),
  "(auth)/_layout": () => <Slot />,
  "(auth)/index": () => <Text>Welcome screen</Text>,
  "(onboarding)/_layout": () => <Slot />,
  "(onboarding)/index": () => <Text>Onboarding screen</Text>,
  "(app)/_layout": AppLayout,
  // The real drawer needs Reanimated, which doesn't run under Jest.
  "(app)/(drawer)/_layout": () => <Slot />,
  "(app)/(drawer)/index": () => <Text>Home screen</Text>,
  "(app)/(drawer)/profile": ProfileRoute,
  "(app)/edit-goal": EditGoalRoute,
  "(app)/personal-information": PersonalInformationRoute,
  "(dev)/ui-kit": () => <Text>UI kit</Text>,
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}
const fail: Reply = () => {
  throw new TypeError("Network request failed");
};
const serverError: Reply = () => json({ message: "Internal server error" }, 500);

/** Calories that depend on activity level, goal and weight, like the backend's. */
const LEVELS = ["SEDENTARY", "LIGHTLY_ACTIVE", "MODERATELY_ACTIVE", "VERY_ACTIVE"];
const GOALS = ["LOSE_WEIGHT", "MAINTAIN_WEIGHT", "GAIN_WEIGHT"];
const recommendedKcal = (profile: Json) =>
  1000 +
  400 * LEVELS.indexOf(String(profile.activityLevel)) +
  100 * GOALS.indexOf(String(profile.weightGoal)) +
  10 * (Number(profile.weight) - PROFILE.weight);

let backend: { profile: Json; target: { kcal: number; targetMode: string } & Json };
/** Answers that replace the normal ones for a request, first in first out. */
let replies: Record<"getProfile" | "getTarget" | "patch" | "post" | "put", Reply[]>;
let requests: { method: string; path: string; body?: unknown }[];

const recalculate = () => {
  backend.target = {
    ...backend.target,
    kcal: recommendedKcal(backend.profile),
    targetMode: "RECOMMENDED",
  };
};
/** `PATCH` recalculates only a RECOMMENDED target. */
const storeProfile = (body: Json) => {
  backend.profile = { ...backend.profile, ...body, isDefault: false };
  if (backend.target.targetMode === "RECOMMENDED") {
    recalculate();
  }
};
/** `PUT` calculates the calories and doesn't touch the profile. */
const storeCustom = (body: Json) => {
  const { protein, fats, carbs } = body as Record<"protein" | "fats" | "carbs", number>;
  const kcal = protein * 4 + fats * 9 + carbs * 4;
  backend.target = { ...backend.target, protein, fats, carbs, kcal, targetMode: "CUSTOM" };
};
/** 2,320 kcal. */
const CUSTOM_GRAMS = { protein: 150, fats: 80, carbs: 250 };
const activateCustomGoal = () => storeCustom(CUSTOM_GRAMS);

const saves = () =>
  requests.filter(({ method }) => method !== "GET").map(({ method, body }) => [method, body]);
const POST = ["POST", { formulaType: "MIFFLIN_ST_JEOR", calculationType: "BASIC" }];
const gets = (path: string) =>
  requests.filter((request) => request.method === "GET" && request.path === path).length;

let alert: jest.SpyInstance;
let refreshAccessToken: jest.Mock<Promise<string | null>, []>;

/** Jest runs as iOS, where BackHandler does nothing: keep the listeners to press Back by hand. */
let backListeners: Parameters<typeof BackHandler.addEventListener>[1][];
const pressAndroidBack = () =>
  act(async () => {
    const event = {} as Parameters<(typeof backListeners)[number]>[0];
    [...backListeners].reverse().some((listener) => listener(event));
  });

beforeEach(() => {
  process.env.EXPO_PUBLIC_API_URL = BASE_URL;
  backend = {
    profile: PROFILE,
    target: {
      kcal: recommendedKcal(PROFILE),
      carbs: 250,
      protein: 90,
      fats: 50,
      targetMode: "RECOMMENDED",
      formulaType: "MIFFLIN_ST_JEOR",
      calculationType: "BASIC",
    },
  };
  replies = { getProfile: [], getTarget: [], patch: [], post: [], put: [] };
  requests = [];
  initialSession = SIGNED_IN;
  alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
  backListeners = [];
  jest.spyOn(BackHandler, "addEventListener").mockImplementation((_event, listener) => {
    backListeners.push(listener);
    return { remove: () => void (backListeners = backListeners.filter((l) => l !== listener)) };
  });
  globalThis.fetch = jest.fn(async (url: string, init: RequestInit) => {
    const path = url.slice(BASE_URL.length);
    const body = init.body ? (JSON.parse(String(init.body)) as Json) : undefined;
    requests.push({ method: init.method ?? "GET", path, body });
    switch (`${init.method} ${path}`) {
      case "GET /users/me":
        return json({ email: "jm.allen@example.com" });
      case "GET /nutrition-profile":
        return (replies.getProfile.shift() ?? (() => json(backend.profile)))();
      case "GET /nutrition-target":
        return (replies.getTarget.shift() ?? (() => json(backend.target)))();
      case "PATCH /nutrition-profile":
        return (
          replies.patch.shift() ??
          (() => {
            storeProfile(body ?? {});
            return json(backend.profile);
          })
        )();
      case "POST /nutrition-target/recommendations":
        return (
          replies.post.shift() ??
          (() => {
            recalculate();
            return json(backend.target);
          })
        )();
      case "PUT /nutrition-target/custom":
        return (
          replies.put.shift() ??
          (() => {
            storeCustom(body ?? {});
            return json(backend.target);
          })
        )();
      default:
        throw new Error(`Unexpected request: ${init.method} ${path}`);
    }
  }) as unknown as typeof fetch;
  refreshAccessToken = jest.fn(async () => null);
  setSessionHandlers({ getAccessToken: async () => "access-jwt", refreshAccessToken });
  queryClient = createQueryClient();
  // Show failures at once instead of after two retries.
  queryClient.setDefaultOptions({ queries: { staleTime: 30_000, retry: false } });
});

afterEach(() => {
  setSessionHandlers(null);
  queryClient.clear();
  jest.restoreAllMocks();
});

const button = (name: string) => screen.getByRole("button", { name });
const press = (name: string) => fireEvent.press(button(name));
const radio = (name: string | RegExp) => screen.getByRole("radio", { name });
const choose = (name: string | RegExp) => fireEvent.press(radio(name));
const saveButton = () => button("Save change");
/** Icons are hidden from screen readers. */
const HIDDEN = { includeHiddenElements: true };
const shown = (text: string) => waitFor(() => expect(screen.getByText(text)).toBeOnTheScreen());

const SAVED_CAPTION = "Your daily calorie target";
const RECALCULATE_CAPTION = "Current saved target. Save to recalculate.";
const NETWORK_MESSAGE = "Can't reach the server. Check your internet connection and try again.";
const TIMEOUT_MESSAGE = "The server is taking too long to respond. Please try again.";
const SERVER_MESSAGE = "Something went wrong. Please try again.";

async function openProfile() {
  await renderRouter(routes, { initialUrl: "/profile" });
  await shown("Your goal");
  await waitFor(() => expect(screen.getByText(/kcal$/)).toBeOnTheScreen());
}
async function openScreen() {
  await openProfile();
  await press("Change your goal");
  expect(saveButton()).toBeOnTheScreen();
}
const tab = (name: "Personalized" | "Custom") => screen.getByRole("tab", { name });
const openTab = (name: "Personalized" | "Custom") => fireEvent.press(tab(name));
/** Shows Personalized, also when an active custom goal opens the screen on Custom. */
async function openForm() {
  await openScreen();
  await openTab("Personalized");
}
const onForm = () => expect(screen.getByTestId("calorie-summary")).toBeOnTheScreen();
async function expectProfile(kcal: string) {
  await shown("Your goal");
  expect(screen.queryByTestId("calorie-summary")).not.toBeOnTheScreen();
  await shown(kcal);
}
async function answerDialog(text: "Keep editing" | "Discard" | "Save") {
  const buttons = alert.mock.calls.at(-1)?.[2] as { text: string; onPress?: () => void }[];
  await act(async () => buttons.find((item) => item.text === text)?.onPress?.());
}

describe("opening", () => {
  it("opens from the pencil on Your goal, next to the one on Personal information", async () => {
    await openProfile();
    for (const name of ["Change your goal", "Edit personal information"]) {
      expect(within(button(name)).getByTestId("icon-edit", HIDDEN)).toBeOnTheScreen();
    }

    await press("Change your goal");

    expect(screen).toHavePathname("/edit-goal");
    onForm();
  });

  it("shows the saved choices and target, with nothing to save", async () => {
    await openForm();

    expect(screen.getByText("1,800 kcal")).toBeOnTheScreen();
    expect(screen.getByText(SAVED_CAPTION)).toBeOnTheScreen();
    expect(radio(/^Moderately active,/)).toBeChecked();
    expect(radio("Lose Weight")).toBeChecked();
    expect(screen.getAllByRole("radio", { checked: true })).toHaveLength(2);
    expect(saveButton()).toBeDisabled();
  });

  it("opens only the selected level, and shows the goals in Figma's order", async () => {
    await openForm();

    expect(screen.getAllByTestId("option-illustration")).toHaveLength(1);
    expect(screen.getAllByRole("radio").map((item) => item.props.accessibilityLabel)).toEqual([
      "Sedentary",
      "Lightly active",
      "Moderately active, Moderate exercise or physical activity 3–5 days a week.",
      "Highly active",
      "Maintain Weight",
      "Lose Weight",
      "Gain Weight",
    ]);
    expect(screen.getByRole("header", { name: "Activity level" })).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "Goal" })).toBeOnTheScreen();

    await choose("Sedentary");
    expect(radio(/^Sedentary,/)).toBeChecked();
    expect(radio("Moderately active")).not.toBeChecked();
    expect(screen.getAllByTestId("option-illustration")).toHaveLength(1);
  });

  it("sends nothing while the cached data is fresh", async () => {
    await openProfile();
    const before = requests.length;
    await press("Change your goal");
    expect(requests).toHaveLength(before);
  });

  it.each([
    ["profile", "getProfile"],
    ["target", "getTarget"],
  ] as const)("offers a retry that loads only the missing %s", async (_name, get) => {
    replies[get].push(serverError);
    await renderRouter(routes, { initialUrl: "/edit-goal" });
    await shown(SERVER_MESSAGE);
    const before = requests.length;

    await press("Try again");

    await shown("1,800 kcal");
    expect(requests).toHaveLength(before + 1);
  });

  it("goes back to Profile for a default profile", async () => {
    backend.profile = { ...PROFILE, isDefault: true };
    await renderRouter(routes, { initialUrl: "/edit-goal" });

    await waitFor(() => expect(button("Set Goal")).toBeOnTheScreen());
    expect(screen.queryByTestId("calorie-summary")).not.toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Change your goal" })).not.toBeOnTheScreen();
  });

  it.each([
    ["signed out", SIGNED_OUT, "Welcome screen"],
    ["during onboarding", ONBOARDING, "Onboarding screen"],
  ])("can't be opened while %s", async (_when, session, text) => {
    initialSession = session;
    await renderRouter(routes, { initialUrl: "/edit-goal" });

    expect(screen.getByText(text)).toBeOnTheScreen();
    expect(requests).toHaveLength(0);
  });
});

/** What the user chooses, what is sent, and the new calories. */
const CHANGES: [string, () => Promise<unknown>, Json, string][] = [
  ["activity level", () => choose("Highly active"), { activityLevel: "VERY_ACTIVE" }, "2,200 kcal"],
  ["goal", () => choose("Gain Weight"), { weightGoal: "GAIN_WEIGHT" }, "2,000 kcal"],
];

describe("saving a recommended goal", () => {
  it.each(CHANGES)("sends only the %s and reloads the calories", async (_n, change, body, kcal) => {
    await openForm();
    const [profiles, targets] = [gets("/nutrition-profile"), gets("/nutrition-target")];
    await change();
    // The new calories aren't known yet: the number stays, and the caption says so.
    expect(screen.getByText("1,800 kcal")).toBeOnTheScreen();
    expect(screen.getByText(RECALCULATE_CAPTION)).toBeOnTheScreen();

    await press("Save change");

    await expectProfile(kcal);
    expect(saves()).toEqual([["PATCH", body]]);
    expect(gets("/nutrition-profile")).toBe(profiles);
    expect(gets("/nutrition-target")).toBe(targets + 1);
    expect(alert).not.toHaveBeenCalled();
  });

  it("sends both changes in one request", async () => {
    await openForm();
    await choose("Sedentary");
    await choose("Maintain Weight");

    await press("Save change");

    await expectProfile("1,100 kcal");
    expect(saves()).toEqual([
      ["PATCH", { activityLevel: "SEDENTARY", weightGoal: "MAINTAIN_WEIGHT" }],
    ]);
    expect(screen.getByText("Sedentary")).toBeOnTheScreen();
    expect(screen.getByText("Maintain Weight")).toBeOnTheScreen();
  });

  it("has nothing to save after a choice is changed back", async () => {
    await openForm();
    await choose("Sedentary");
    await choose("Moderately active");

    expect(saveButton()).toBeDisabled();
    expect(screen.getByText(SAVED_CAPTION)).toBeOnTheScreen();
    await press("Back");
    await expectProfile("1,800 kcal");
    expect(alert).not.toHaveBeenCalled();
    expect(saves()).toEqual([]);
  });

  it("keeps the old calories on Profile, with a retry, when they can't be reloaded", async () => {
    await openForm();
    await choose("Gain Weight");
    replies.getTarget.push(fail);

    await press("Save change");

    await expectProfile("1,800 kcal");
    await shown("Couldn't update your daily calories.");
    await press("Try again");
    await shown("2,000 kcal");
  });
});

describe("going back from a custom goal", () => {
  beforeEach(() => activateCustomGoal());

  it("only recalculates when nothing else changed", async () => {
    await openForm();
    expect(screen.getByText("2,320 kcal")).toBeOnTheScreen();
    expect(screen.getByText(RECALCULATE_CAPTION)).toBeOnTheScreen();
    expect(saveButton()).toBeEnabled();
    const targets = gets("/nutrition-target");

    await press("Save change");

    await expectProfile("1,800 kcal");
    expect(saves()).toEqual([POST]);
    // The answer is the new target: no reload.
    expect(gets("/nutrition-target")).toBe(targets);
  });

  it("saves the profile first, then recalculates", async () => {
    await openForm();
    await choose("Gain Weight");

    await press("Save change");

    await expectProfile("2,000 kcal");
    expect(saves()).toEqual([["PATCH", { weightGoal: "GAIN_WEIGHT" }], POST]);
    expect(backend.target.targetMode).toBe("RECOMMENDED");
  });

  it("doesn't recalculate when the profile wasn't saved, and keeps the custom goal", async () => {
    await openForm();
    await choose("Gain Weight");
    replies.patch.push(fail);

    await press("Save change");

    await shown(NETWORK_MESSAGE);
    expect(saves()).toEqual([["PATCH", { weightGoal: "GAIN_WEIGHT" }]]);
    expect(backend.target).toMatchObject({ kcal: 2320, targetMode: "CUSTOM" });
    expect(radio("Gain Weight")).toBeChecked();

    await press("Save change");
    await expectProfile("2,000 kcal");
  });

  it("says what was saved when only the recalculation fails, and retries only that", async () => {
    await openForm();
    await choose("Gain Weight");
    replies.post.push(serverError);

    await press("Save change");

    await shown(NOT_RECALCULATED_MESSAGE);
    expect(backend.profile.weightGoal).toBe("GAIN_WEIGHT");
    expect(backend.target).toMatchObject({ kcal: 2320, targetMode: "CUSTOM" });
    expect(saveButton()).toBeEnabled();

    await press("Save change");
    await expectProfile("2,000 kcal");
    expect(saves()).toEqual([["PATCH", { weightGoal: "GAIN_WEIGHT" }], POST, POST]);
  });

  it("doesn't ask when the user only looked and leaves", async () => {
    await openForm();
    await press("Back");

    await expectProfile("2,320 kcal");
    expect(alert).not.toHaveBeenCalled();
    expect(saves()).toEqual([]);
  });

  it("asks before leaving while a recalculation is unconfirmed", async () => {
    await openForm();
    replies.post.push(fail);
    replies.getTarget.push(fail);
    await press("Save change");
    await shown(NETWORK_MESSAGE);

    await press("Back");

    expect(alert).toHaveBeenCalledTimes(1);
    onForm();
  });
});

describe("uncertain outcomes", () => {
  const savedPatch = (reply: Reply): Reply => {
    return () => {
      storeProfile({ weightGoal: "GAIN_WEIGHT" });
      return reply();
    };
  };
  const savedPost = (reply: Reply): Reply => {
    return () => {
      recalculate();
      return reply();
    };
  };
  const LOST: [string, Reply][] = [
    ["a dropped connection", fail],
    ["a 500", serverError],
    ["a 503", () => json({}, 503)],
    [
      "an unreadable answer",
      () => new Response("{", { headers: { "Content-Type": "application/json" } }),
    ],
  ];

  it.each(LOST)("finds a saved profile after %s, without a second save", async (_c, reply) => {
    await openForm();
    const profiles = gets("/nutrition-profile");
    await choose("Gain Weight");
    replies.patch.push(savedPatch(reply));

    await press("Save change");

    await expectProfile("2,000 kcal");
    expect(saves()).toHaveLength(1);
    expect(gets("/nutrition-profile")).toBe(profiles + 1);
  });

  it.each(LOST)("finds a saved recalculation after %s", async (_c, reply) => {
    activateCustomGoal();
    await openForm();
    const targets = gets("/nutrition-target");
    replies.post.push(savedPost(reply));

    await press("Save change");

    await expectProfile("1,800 kcal");
    expect(saves()).toEqual([POST]);
    expect(gets("/nutrition-target")).toBe(targets + 1);
  });

  it("continues with the recalculation when the profile was saved after all", async () => {
    activateCustomGoal();
    await openForm();
    await choose("Gain Weight");
    replies.patch.push(savedPatch(fail));

    await press("Save change");

    await expectProfile("2,000 kcal");
    expect(saves()).toEqual([["PATCH", { weightGoal: "GAIN_WEIGHT" }], POST]);
  });

  it("can save the old choice again when nobody knows what was saved", async () => {
    await openForm();
    await choose("Gain Weight");
    replies.patch.push(savedPatch(fail));
    replies.getProfile.push(fail);
    await press("Save change");
    await shown(NETWORK_MESSAGE);
    expect(backend.profile.weightGoal).toBe("GAIN_WEIGHT");

    await choose("Lose Weight");
    expect(saveButton()).toBeEnabled();
    await press("Save change");

    await expectProfile("1,800 kcal");
    expect(saves()).toEqual([
      ["PATCH", { weightGoal: "GAIN_WEIGHT" }],
      ["PATCH", { weightGoal: "LOSE_WEIGHT" }],
    ]);
  });

  it("never repeats a save on its own", async () => {
    await openForm();
    await choose("Gain Weight");
    replies.patch.push(serverError);
    await press("Save change");
    await shown(SERVER_MESSAGE);

    await act(async () => {
      await jest.advanceTimersByTimeAsync(120_000);
    });

    expect(saves()).toHaveLength(1);
    expect(radio("Gain Weight")).toBeChecked();
  });

  it.each([400, 404])("trusts a %i for the profile: no check", async (status) => {
    await openForm();
    const profiles = gets("/nutrition-profile");
    await choose("Gain Weight");
    replies.patch.push(() => json({ message: "Rejected" }, status));

    await press("Save change");

    await shown("Rejected");
    expect(gets("/nutrition-profile")).toBe(profiles);
  });

  it.each([400, 404])("trusts a %i for the recalculation: no check", async (status) => {
    activateCustomGoal();
    await openForm();
    const targets = gets("/nutrition-target");
    replies.post.push(() => json({ message: "Rejected" }, status));

    await press("Save change");

    await shown("Rejected");
    expect(gets("/nutrition-target")).toBe(targets);
    // Certainly nothing changed, so there is nothing to discard.
    await press("Back");
    await expectProfile("2,320 kcal");
    expect(alert).not.toHaveBeenCalled();
  });
});

describe("long saves", () => {
  const LONG = "Still saving. This is taking longer than usual.";
  const wait = (ms: number) =>
    act(async () => {
      await jest.advanceTimersByTimeAsync(ms);
    });
  /** The save never answers; only the client's own time limit ends it. */
  function hang(method: "PATCH" | "POST" | "PUT") {
    const now = globalThis.fetch;
    globalThis.fetch = ((url: string, init: RequestInit) => {
      if (init.method !== method) {
        return now(url, init);
      }
      requests.push({ method, path: url.slice(BASE_URL.length) });
      return new Promise((_resolve, reject) => {
        init.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    }) as typeof fetch;
  }

  it("explains the wait after 10 seconds, then checks once after the time limit", async () => {
    await openForm();
    const profiles = gets("/nutrition-profile");
    await choose("Gain Weight");
    hang("PATCH");
    await press("Save change");

    await wait(9_000);
    expect(screen.queryByText(LONG)).not.toBeOnTheScreen();
    await wait(1_500);
    expect(screen.getByText(LONG)).toBeOnTheScreen();
    await press("Back");
    await pressAndroidBack();
    onForm();
    expect(alert).not.toHaveBeenCalled();

    await wait(20_000);
    await shown(TIMEOUT_MESSAGE);
    expect(screen.queryByText(LONG)).not.toBeOnTheScreen();
    expect(gets("/nutrition-profile")).toBe(profiles + 1);
    expect(radio("Gain Weight")).toBeChecked();
    expect(saveButton()).toBeEnabled();
  });

  it("does the same when the recalculation hangs", async () => {
    activateCustomGoal();
    await openForm();
    const targets = gets("/nutrition-target");
    hang("POST");
    await press("Save change");

    await wait(31_000);

    await shown(TIMEOUT_MESSAGE);
    expect(gets("/nutrition-target")).toBe(targets + 1);
    expect(saveButton()).toBeEnabled();
  });

  it("renews an expired session once and finishes both requests", async () => {
    activateCustomGoal();
    let token = "old";
    refreshAccessToken.mockImplementation(async () => (token = "new"));
    setSessionHandlers({ getAccessToken: async () => token, refreshAccessToken });
    await openForm();
    await choose("Gain Weight");
    replies.patch.push(() => json({}, 401));

    await press("Save change");

    await expectProfile("2,000 kcal");
    expect(refreshAccessToken).toHaveBeenCalledTimes(1);
    expect(saves().map(([method]) => method)).toEqual(["PATCH", "PATCH", "POST"]);
  });
});

describe("while saving", () => {
  it("ignores more taps, choices and Back through both requests", async () => {
    activateCustomGoal();
    let answerPatch: (response: Response) => void = () => {};
    let answerPost: (response: Response) => void = () => {};
    replies.patch.push(() => new Promise<Response>((resolve) => (answerPatch = resolve)));
    replies.post.push(() => new Promise<Response>((resolve) => (answerPost = resolve)));
    await openForm();
    await choose("Gain Weight");

    const tryEverything = async () => {
      expect(saveButton()).toBeBusy();
      await press("Save change");
      await choose("Sedentary");
      expect(radio(/^Moderately active,/)).toBeChecked();
      await press("Back");
      await pressAndroidBack();
      onForm();
    };
    await press("Save change");
    await tryEverything();
    storeProfile({ weightGoal: "GAIN_WEIGHT" });
    await act(async () => answerPatch(json(backend.profile)));
    await tryEverything();
    recalculate();
    await act(async () => answerPost(json(backend.target)));

    await expectProfile("2,000 kcal");
    expect(saves()).toEqual([["PATCH", { weightGoal: "GAIN_WEIGHT" }], POST]);
    expect(alert).not.toHaveBeenCalled();
  });
});

describe("changes from another device while the screen is open", () => {
  /** Refetches and lets the open form render with the answer (`renderRouter` fakes the timers). */
  const refetch = () =>
    act(async () => {
      await queryClient.refetchQueries({ queryKey: nutritionProfileKeys.all });
      await queryClient.refetchQueries({ queryKey: NUTRITION_TARGET_QUERY_KEY });
      await jest.advanceTimersByTimeAsync(1);
    });

  it("keeps the choice and never writes back the other device's value", async () => {
    await openForm();
    await choose("Gain Weight");
    storeProfile({ activityLevel: "VERY_ACTIVE" });
    await refetch();
    expect(radio(/^Moderately active,/)).toBeChecked();
    expect(radio("Gain Weight")).toBeChecked();

    await press("Save change");

    await expectProfile("2,400 kcal");
    expect(saves()).toEqual([["PATCH", { weightGoal: "GAIN_WEIGHT" }]]);
    expect(backend.profile.activityLevel).toBe("VERY_ACTIVE");
  });

  it("also recalculates when a custom goal was set meanwhile", async () => {
    await openForm();
    await choose("Gain Weight");
    activateCustomGoal();
    await refetch();
    expect(screen.getByText("2,320 kcal")).toBeOnTheScreen();

    await press("Save change");

    await expectProfile("2,000 kcal");
    expect(saves()).toEqual([["PATCH", { weightGoal: "GAIN_WEIGHT" }], POST]);
  });

  it("ignores a target answer from before the save that arrives late", async () => {
    activateCustomGoal();
    let answerOld: (response: Response) => void = () => {};
    const old = backend.target;
    await openForm();
    replies.getTarget.push(() => new Promise<Response>((resolve) => (answerOld = resolve)));
    await act(async () => {
      void queryClient.invalidateQueries({ queryKey: NUTRITION_TARGET_QUERY_KEY });
    });

    await press("Save change");
    await expectProfile("1,800 kcal");
    await act(async () => {
      answerOld(json(old));
      await jest.advanceTimersByTimeAsync(1);
    });

    expect(screen.getByText("1,800 kcal")).toBeOnTheScreen();
  });
});

describe("leaving with unsaved changes", () => {
  const WAYS: [string, () => Promise<unknown>][] = [
    ["the header arrow", () => press("Back")],
    ["Android Back", pressAndroidBack],
    ["router.back()", () => act(async () => router.back())],
    ["router.dismissTo()", () => act(async () => router.dismissTo("/profile"))],
  ];

  it.each(WAYS)("asks with %s; Keep editing stays, Discard leaves", async (_way, leave) => {
    await openForm();
    await choose("Gain Weight");

    await leave();
    expect(alert).toHaveBeenCalledWith(
      "Discard changes?",
      "Your changes haven't been saved.",
      expect.anything(),
    );
    await answerDialog("Keep editing");
    onForm();
    expect(radio("Gain Weight")).toBeChecked();

    await leave();
    await answerDialog("Discard");
    await expectProfile("1,800 kcal");
    expect(alert).toHaveBeenCalledTimes(2);
    expect(saves()).toEqual([]);
  });

  it("opens Welcome without asking when the session ends", async () => {
    await openForm();
    await choose("Gain Weight");

    await act(async () => setSession(SIGNED_OUT));

    expect(screen.getByText("Welcome screen")).toBeOnTheScreen();
    expect(alert).not.toHaveBeenCalled();
  });
});

const CALCULATED_CAPTION = "Calculated total. Save to make it your target.";
const RANGE_CAPTION = "Your total must be between 800 and 8,000 kcal.";
type Macro = "Protein" | "Fat" | "Carbs";
const field = (name: Macro) => screen.getByLabelText(name);
const type = (name: Macro, text: string) => fireEvent.changeText(field(name), text);
const leaveField = (name: Macro) => fireEvent(field(name), "blur");
async function openCustom() {
  await openScreen();
  await openTab("Custom");
}
/** The three texts exactly as they are in the fields. */
const typed = () =>
  [field("Protein"), field("Fat"), field("Carbs")].map(({ props }) => props.value);
const summary = () => within(screen.getByTestId("calorie-summary"));

describe("the Custom tab", () => {
  it("opens first while a custom goal is active, with its grams and nothing to save", async () => {
    activateCustomGoal();
    await openScreen();

    expect(tab("Custom")).toBeSelected();
    expect(tab("Personalized")).not.toBeSelected();
    expect(typed()).toEqual(["150", "80", "250"]);
    expect(summary().getByText("2,320 kcal")).toBeOnTheScreen();
    expect(summary().getByText(SAVED_CAPTION)).toBeOnTheScreen();
    expect(saveButton()).toBeDisabled();
  });

  it("starts with the recommended grams, and shows their own total", async () => {
    await openScreen();
    expect(tab("Personalized")).toBeSelected();

    await openTab("Custom");

    expect(tab("Custom")).toBeSelected();
    expect(typed()).toEqual(["90", "50", "250"]);
    // The recommended target is 1,800: its grams are rounded.
    expect(summary().getByText("1,810 kcal")).toBeOnTheScreen();
    expect(summary().getByText(CALCULATED_CAPTION)).toBeOnTheScreen();
    expect(saveButton()).toBeEnabled();
  });

  it("sends nothing and asks nothing when the tabs were only opened", async () => {
    await openProfile();
    const before = requests.length;
    await press("Change your goal");
    await openTab("Custom");
    await openTab("Personalized");
    await openTab("Custom");
    await press("Back");

    await expectProfile("1,800 kcal");
    expect(requests).toHaveLength(before);
    expect(alert).not.toHaveBeenCalled();
  });

  it("follows every keystroke with the total", async () => {
    await openCustom();

    await type("Protein", "100");
    expect(summary().getByText("1,850 kcal")).toBeOnTheScreen();
    await type("Fat", "60");
    expect(summary().getByText("1,940 kcal")).toBeOnTheScreen();
    await type("Carbs", "");
    expect(summary().getByText("–")).toBeOnTheScreen();
    await type("Carbs", "3");
    expect(summary().getByText("952 kcal")).toBeOnTheScreen();
    await type("Carbs", "300");
    expect(summary().getByText("2,140 kcal")).toBeOnTheScreen();

    await openTab("Personalized");
    expect(summary().getByText("1,800 kcal")).toBeOnTheScreen();
  });

  const INVALID = (
    [
      ["Protein", "501", "Protein must be between 1 and 500 g."],
      ["Fat", "501", "Fat must be between 1 and 500 g."],
      ["Carbs", "1001", "Carbs must be between 1 and 1,000 g."],
    ] as const
  ).flatMap(([name, tooMuch, message]) =>
    ["", "0", tooMuch, "100.5", "abc"].map((text) => [name, text, message] as const),
  );
  it.each(INVALID)("can't save %s %j and says why at the field", async (name, text, message) => {
    await openCustom();
    await type(name, text);
    expect(saveButton()).toBeDisabled();
    expect(summary().getByText("–")).toBeOnTheScreen();
    expect(screen.queryByText(message)).not.toBeOnTheScreen();

    await leaveField(name);

    await shown(message);
    expect(field(name)).toHaveDisplayValue(text);
    await press("Save change");
    expect(saves()).toEqual([]);
  });

  it.each([
    ["799", "100", "3", "93", false],
    ["800", "100", "4", "91", true],
    ["8,000", "100", "500", "775", true],
    ["8,001", "100", "497", "782", false],
  ])("a total of %s kcal", async (kcal, protein, fat, carbs, allowed) => {
    await openCustom();
    await type("Protein", protein);
    await type("Fat", fat);
    await type("Carbs", carbs);

    expect(summary().getByText(`${kcal} kcal`)).toBeOnTheScreen();
    const caption = summary().getByText(allowed ? CALCULATED_CAPTION : RANGE_CAPTION);
    expect(caption.props.className.includes("text-danger")).toBe(!allowed);
    expect(saveButton().props.accessibilityState.disabled).toBe(!allowed);
    await press("Save change");
    expect(saves()).toHaveLength(allowed ? 1 : 0);
  });

  it.each(["0150", " 150 ", "150"])("doesn't count %j as a change of 150", async (text) => {
    activateCustomGoal();
    await openScreen();
    await type("Protein", "1");
    expect(saveButton()).toBeEnabled();
    await type("Protein", text);

    expect(saveButton()).toBeDisabled();
    expect(summary().getByText(SAVED_CAPTION)).toBeOnTheScreen();
    expect(field("Protein")).toHaveDisplayValue(text);
    await press("Back");
    await expectProfile("2,320 kcal");
    expect(alert).not.toHaveBeenCalled();
  });
});

describe("saving a custom goal", () => {
  it("sends the three numbers in one request and shows the answer on Profile", async () => {
    await openCustom();
    const [profiles, targets] = [gets("/nutrition-profile"), gets("/nutrition-target")];
    await type("Protein", "0150");
    await type("Fat", " 80 ");

    await press("Save change");

    await expectProfile("2,320 kcal");
    expect(saves()).toEqual([["PUT", CUSTOM_GRAMS]]);
    expect(requests.at(-1)?.path).toBe("/nutrition-target/custom");
    expect(backend.profile).toEqual(PROFILE);
    expect(gets("/nutrition-profile")).toBe(profiles);
    expect(gets("/nutrition-target")).toBe(targets);
    expect(alert).not.toHaveBeenCalled();
  });

  it("can turn the unchanged recommended grams into a custom goal", async () => {
    await openCustom();
    await press("Save change");

    await expectProfile("1,810 kcal");
    expect(saves()).toEqual([["PUT", { protein: 90, fats: 50, carbs: 250 }]]);
    await press("Change your goal");
    expect(tab("Custom")).toBeSelected();
    expect(saveButton()).toBeDisabled();
  });

  it.each([
    ["Protein", "protein", "must be less than or equal to 500"],
    ["Fat", "fats", "must be greater than or equal to 1"],
    ["Carbs", "carbs", "must not be null"],
  ] as const)("shows the backend's message at %s until it changes", async (name, key, message) => {
    await openCustom();
    const targets = gets("/nutrition-target");
    replies.put.push(() =>
      json({ message: "Validation failed", errors: { [key]: [message] } }, 400),
    );

    await press("Save change");

    await shown(message);
    expect(field(name)).toHaveProp("accessibilityHint", message);
    expect(screen.queryByText("Validation failed")).not.toBeOnTheScreen();
    expect(gets("/nutrition-target")).toBe(targets);
    expect(saveButton()).toBeDisabled();
    await openTab("Personalized");
    await openTab("Custom");
    expect(screen.getByText(message)).toBeOnTheScreen();

    await type(name, "200");
    await waitFor(() => expect(screen.queryByText(message)).not.toBeOnTheScreen());
    await press("Save change");
    await expectProfile(`${backend.target.kcal.toLocaleString("en-US")} kcal`);
    expect(saves()).toHaveLength(2);
  });

  it.each([400, 404])("trusts a %i without a field: message, no check", async (status) => {
    await openCustom();
    const targets = gets("/nutrition-target");
    replies.put.push(() => json({ message: "Rejected" }, status));

    await press("Save change");

    await shown("Rejected");
    expect(gets("/nutrition-target")).toBe(targets);
    // The failure belongs to Custom.
    await openTab("Personalized");
    expect(screen.queryByText("Rejected")).not.toBeOnTheScreen();
    // Certainly nothing was saved or typed.
    await press("Back");
    await expectProfile("1,800 kcal");
    expect(alert).not.toHaveBeenCalled();
  });
});

describe("uncertain custom saves", () => {
  it.each([
    ["a dropped connection", fail],
    ["a 500", serverError],
    [
      "an unreadable answer",
      () => new Response("{", { headers: { "Content-Type": "application/json" } }),
    ],
  ] as [string, Reply][])(
    "finds a saved goal after %s, without a second save",
    async (_c, reply) => {
      await openCustom();
      const targets = gets("/nutrition-target");
      await type("Protein", "100");
      replies.put.push(() => {
        storeCustom({ protein: 100, fats: 50, carbs: 250 });
        return reply();
      });

      await press("Save change");

      await expectProfile("1,850 kcal");
      expect(saves()).toHaveLength(1);
      expect(gets("/nutrition-target")).toBe(targets + 1);
    },
  );

  it("doesn't take the same grams in Recommended for a saved custom goal", async () => {
    await openCustom();
    const targets = gets("/nutrition-target");
    replies.put.push(fail);

    await press("Save change");

    await shown(NETWORK_MESSAGE);
    expect(gets("/nutrition-target")).toBe(targets + 1);
    expect(tab("Custom")).toBeSelected();
  });

  it.each(["Protein", "Fat", "Carbs"] as const)(
    "doesn't take the old custom goal for the new one: %s",
    async (name) => {
      activateCustomGoal();
      await openScreen();
      await type(name, "200");
      replies.put.push(serverError);

      await press("Save change");

      await shown(SERVER_MESSAGE);
      expect(field(name)).toHaveDisplayValue("200");
      await press("Save change");
      await expectProfile(`${backend.target.kcal.toLocaleString("en-US")} kcal`);
      expect(saves()).toHaveLength(2);
    },
  );

  it("never repeats the save on its own", async () => {
    await openCustom();
    replies.put.push(serverError);
    await press("Save change");
    await shown(SERVER_MESSAGE);

    await act(async () => {
      await jest.advanceTimersByTimeAsync(120_000);
    });

    expect(saves()).toHaveLength(1);
  });

  /** The backend saved it, but neither the answer nor the check arrived. */
  async function saveWithoutKnowing(grams: Json) {
    replies.put.push(() => {
      storeCustom(grams);
      return fail();
    });
    replies.getTarget.push(fail);
    await press("Save change");
    await shown(NETWORK_MESSAGE);
  }

  it("can save the old grams again, and asks before leaving", async () => {
    activateCustomGoal();
    await openScreen();
    await type("Protein", "200");
    await saveWithoutKnowing({ ...CUSTOM_GRAMS, protein: 200 });
    await type("Protein", "150");
    await press("Back");
    expect(alert).toHaveBeenCalledTimes(1);
    await answerDialog("Keep editing");
    expect(saveButton()).toBeEnabled();

    await press("Save change");

    await expectProfile("2,320 kcal");
    expect(backend.target).toMatchObject(CUSTOM_GRAMS);
  });

  it("recalculates on Personalized, because Custom may be active", async () => {
    await openCustom();
    await saveWithoutKnowing({ protein: 90, fats: 50, carbs: 250 });
    await openTab("Personalized");
    expect(saveButton()).toBeEnabled();
    await choose("Gain Weight");

    await press("Save change");

    await expectProfile("2,000 kcal");
    expect(saves().slice(1)).toEqual([["PATCH", { weightGoal: "GAIN_WEIGHT" }], POST]);
    expect(backend.target.targetMode).toBe("RECOMMENDED");
  });

  it("can save the unchanged custom goal after an unconfirmed recalculation", async () => {
    activateCustomGoal();
    await openForm();
    replies.post.push(() => {
      recalculate();
      return fail();
    });
    replies.getTarget.push(fail);
    await press("Save change");
    await shown(NETWORK_MESSAGE);

    await openTab("Custom");
    expect(saveButton()).toBeEnabled();
    await press("Save change");

    await expectProfile("2,320 kcal");
    expect(saves()).toEqual([POST, ["PUT", CUSTOM_GRAMS]]);
    expect(alert).not.toHaveBeenCalled();
  });

  it("explains a long wait, then checks once after the time limit", async () => {
    await openCustom();
    await type("Protein", "100");
    const targets = gets("/nutrition-target");
    replies.put.push(() => new Promise(() => {}));
    const now = globalThis.fetch;
    globalThis.fetch = ((url: string, init: RequestInit) =>
      Promise.race([
        now(url, init),
        new Promise((_resolve, reject) => {
          init.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        }),
      ])) as typeof fetch;
    const wait = (ms: number) =>
      act(async () => {
        await jest.advanceTimersByTimeAsync(ms);
      });
    await press("Save change");
    await wait(10_500);
    expect(screen.getByText("Still saving. This is taking longer than usual.")).toBeOnTheScreen();

    await wait(20_000);

    await shown(TIMEOUT_MESSAGE);
    expect(saves()).toHaveLength(1);
    expect(gets("/nutrition-target")).toBe(targets + 1);
    expect(field("Protein")).toHaveDisplayValue("100");
    expect(saveButton()).toBeEnabled();
  });
});

describe("drafts on both tabs", () => {
  const editBoth = async () => {
    await openForm();
    await choose("Gain Weight");
    await openTab("Custom");
    await type("Protein", "0100");
  };
  const expectBoth = async () => {
    await openTab("Personalized");
    expect(radio("Gain Weight")).toBeChecked();
    await openTab("Custom");
    expect(typed()).toEqual(["0100", "50", "250"]);
  };

  it("keeps everything as typed while switching, also invalid text", async () => {
    await editBoth();
    await type("Fat", "");
    await type("Carbs", "12.5");
    for (let i = 0; i < 3; i++) {
      await openTab("Personalized");
      expect(radio("Gain Weight")).toBeChecked();
      expect(radio(/^Moderately active,/)).toBeChecked();
      await openTab("Custom");
      expect(typed()).toEqual(["0100", "", "12.5"]);
    }
    // Leaving the tab leaves its fields: the disabled button has a reason.
    expect(screen.getByText("Fat must be between 1 and 500 g.")).toBeOnTheScreen();
    expect(screen.getByText("Carbs must be between 1 and 1,000 g.")).toBeOnTheScreen();
    expect(saveButton()).toBeDisabled();
    expect(saves()).toEqual([]);
  });

  it("asks before saving Custom; Keep editing sends nothing, Save saves only Custom", async () => {
    await editBoth();

    await press("Save change");
    expect(alert).toHaveBeenCalledWith(
      "Save this goal only?",
      "Your changes on the Personalized tab won't be saved.",
      expect.anything(),
    );
    await answerDialog("Keep editing");
    expect(saves()).toEqual([]);
    await expectBoth();

    await press("Save change");
    await answerDialog("Save");
    await expectProfile("1,850 kcal");
    expect(saves()).toEqual([["PUT", { protein: 100, fats: 50, carbs: 250 }]]);
    expect(backend.profile).toEqual(PROFILE);
    expect(alert).toHaveBeenCalledTimes(2);
  });

  it("asks before saving Personalized, and saves only Personalized", async () => {
    await editBoth();
    await openTab("Personalized");

    await press("Save change");
    expect(alert).toHaveBeenCalledWith(
      "Save this goal only?",
      "Your changes on the Custom tab won't be saved.",
      expect.anything(),
    );
    expect(saves()).toEqual([]);
    await answerDialog("Save");

    await expectProfile("2,000 kcal");
    expect(saves()).toEqual([["PATCH", { weightGoal: "GAIN_WEIGHT" }]]);
  });

  it("goes back from Custom with PATCH, then POST, after the question", async () => {
    activateCustomGoal();
    await openScreen();
    await type("Protein", "x");
    await openTab("Personalized");
    await choose("Gain Weight");

    await press("Save change");
    await answerDialog("Save");

    await expectProfile("2,000 kcal");
    expect(saves()).toEqual([["PATCH", { weightGoal: "GAIN_WEIGHT" }], POST]);
  });

  it("doesn't ask when the other tab was changed back", async () => {
    await editBoth();
    await type("Protein", "090");
    await openTab("Personalized");
    await press("Save change");
    await expectProfile("2,000 kcal");

    await press("Change your goal");
    await choose("Sedentary");
    await choose("Moderately active");
    await openTab("Custom");
    await press("Save change");
    await expectProfile("1,810 kcal");
    expect(alert).not.toHaveBeenCalled();
  });

  it("keeps both after a failed save of Custom", async () => {
    await editBoth();
    replies.put.push(fail);
    await press("Save change");
    await answerDialog("Save");

    await shown(NETWORK_MESSAGE);
    await expectBoth();
    expect(saves()).toHaveLength(1);
  });

  it("keeps both after a failed save of Personalized", async () => {
    await editBoth();
    await openTab("Personalized");
    replies.patch.push(fail);
    await press("Save change");
    await answerDialog("Save");

    await shown(NETWORK_MESSAGE);
    await expectBoth();
    expect(saves()).toHaveLength(1);
  });

  it.each([
    ["Personalized", "100"],
    ["Personalized", ""],
    ["Custom", "100"],
  ] as const)("asks before leaving from %s with Protein %j on Custom", async (from, text) => {
    await openCustom();
    await type("Protein", text);
    await openTab(from);

    await press("Back");

    expect(alert).toHaveBeenCalledWith("Discard changes?", expect.anything(), expect.anything());
    onForm();
    await answerDialog("Discard");
    await expectProfile("1,800 kcal");
  });

  it("asks before leaving from Custom with a change on Personalized", async () => {
    await openForm();
    await choose("Gain Weight");
    await openTab("Custom");

    await pressAndroidBack();

    expect(alert).toHaveBeenCalledTimes(1);
    onForm();
  });
});

describe("while a custom goal is saved", () => {
  it("ignores more taps, typing, the tabs and Back", async () => {
    let answer: (response: Response) => void = () => {};
    replies.put.push(() => new Promise<Response>((resolve) => (answer = resolve)));
    await openCustom();
    await type("Protein", "100");
    const user = userEvent.setup();

    await press("Save change");
    expect(saveButton()).toBeBusy();
    await press("Save change");
    await openTab("Personalized");
    expect(tab("Custom")).toBeSelected();
    await user.type(field("Protein"), "9");
    expect(field("Protein")).toHaveDisplayValue("100");
    await press("Back");
    await pressAndroidBack();
    onForm();
    storeCustom({ protein: 100, fats: 50, carbs: 250 });
    await act(async () => answer(json(backend.target)));

    await expectProfile("1,850 kcal");
    expect(saves()).toHaveLength(1);
    expect(alert).not.toHaveBeenCalled();
  });

  it("sends one request when Save is tapped twice in the dialog", async () => {
    await openForm();
    await choose("Gain Weight");
    await openTab("Custom");
    await press("Save change");
    const buttons = alert.mock.calls[0]?.[2] as { text: string; onPress?: () => void }[];
    const confirm = buttons.find(({ text }) => text === "Save");

    await act(async () => {
      confirm?.onPress?.();
      confirm?.onPress?.();
    });

    await expectProfile("1,810 kcal");
    expect(saves()).toHaveLength(1);
  });
});

describe("a custom goal and the rest of the app", () => {
  it("survives a new weight, which the way back to Personalized then uses", async () => {
    activateCustomGoal();
    await openProfile();
    await press("Edit personal information");
    await fireEvent.changeText(screen.getByLabelText("Weight"), "80.5");
    await press("Save change");
    await expectProfile("2,320 kcal");
    expect(saves()).toEqual([["PATCH", { weight: 80.5 }]]);

    await press("Change your goal");
    expect(tab("Custom")).toBeSelected();
    expect(typed()).toEqual(["150", "80", "250"]);
    expect(summary().getByText("2,320 kcal")).toBeOnTheScreen();
    expect(saveButton()).toBeDisabled();

    await openTab("Personalized");
    await press("Save change");

    await expectProfile("1,900 kcal");
    expect(saves().slice(1)).toEqual([POST]);
  });

  it("keeps the typed grams when another device saves other ones meanwhile", async () => {
    activateCustomGoal();
    await openScreen();
    await type("Protein", "100");
    storeCustom({ protein: 200, fats: 100, carbs: 300 });
    await act(async () => {
      await queryClient.refetchQueries({ queryKey: NUTRITION_TARGET_QUERY_KEY });
      await jest.advanceTimersByTimeAsync(1);
    });

    expect(typed()).toEqual(["100", "80", "250"]);
    expect(summary().getByText("2,120 kcal")).toBeOnTheScreen();
  });
});
