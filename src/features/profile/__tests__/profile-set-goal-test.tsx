import { QueryClientProvider, type QueryClient } from "@tanstack/react-query";
import { Slot } from "expo-router";
import { fireEvent, renderRouter, screen, waitFor } from "expo-router/testing-library";
import { Text } from "react-native";

import ProfileRoute from "@/app/(app)/(drawer)/profile";
import AppLayout from "@/app/(app)/_layout";
import SetGoalActivityRoute from "@/app/(app)/set-goal/activity";
import SetGoalBasicsRoute from "@/app/(app)/set-goal/basics";
import SetGoalLayout from "@/app/(app)/set-goal/_layout";
import SetGoalMeasurementsRoute from "@/app/(app)/set-goal/measurements";
import SetGoalWeightGoalRoute from "@/app/(app)/set-goal/weight-goal";
import { AuthContext, type AuthContextValue } from "@/features/auth/session/auth-provider";
import { setSessionHandlers } from "@/shared/api/client";
import { createQueryClient } from "@/shared/api/query-client";

/** Profile and the Set Goal flow with the real routes, against a small fake backend. */

const BASE_URL = "http://test.local/api";
const EMAIL = "jm.allen@example.com";

const DEFAULT_PROFILE = {
  userId: 7,
  dateOfBirth: "2001-12-27",
  height: 170,
  weight: 70,
  sex: "MALE",
  activityLevel: "SEDENTARY",
  weightGoal: "MAINTAIN_WEIGHT",
  isDefault: true,
};
const ANSWERS = {
  dateOfBirth: "1995-03-09",
  sex: "FEMALE",
  height: 176,
  weight: 70.5,
  activityLevel: "MODERATELY_ACTIVE",
  weightGoal: "LOSE_WEIGHT",
};
const SAVED_PROFILE = { userId: 7, ...ANSWERS, isDefault: false };

const auth: AuthContextValue = {
  status: "signedIn",
  needsOnboarding: false,
  signIn: jest.fn(),
  finishOnboarding: jest.fn(),
  signOut: jest.fn(),
};

let queryClient: QueryClient;

const routes = {
  _layout: () => (
    <QueryClientProvider client={queryClient}>
      <AuthContext.Provider value={auth}>
        <Slot />
      </AuthContext.Provider>
    </QueryClientProvider>
  ),
  "(app)/_layout": AppLayout,
  // The real drawer needs Reanimated, which doesn't run under Jest.
  "(app)/(drawer)/_layout": () => <Slot />,
  "(app)/(drawer)/index": () => <Text>Home screen</Text>,
  "(app)/(drawer)/profile": ProfileRoute,
  "(app)/log-out": () => <Text>Log out screen</Text>,
  "(app)/set-goal/_layout": SetGoalLayout,
  "(app)/set-goal/basics": SetGoalBasicsRoute,
  "(app)/set-goal/measurements": SetGoalMeasurementsRoute,
  "(app)/set-goal/activity": SetGoalActivityRoute,
  "(app)/set-goal/weight-goal": SetGoalWeightGoalRoute,
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

type Reply = () => Response | Promise<Response>;

/** What the backend has stored, and answers that replace the normal ones, first in first out. */
let backend: {
  profile: Record<string, unknown>;
  profileGets: Reply[];
  patches: ((body: Record<string, unknown>) => Response | Promise<Response>)[];
  emailGets: Reply[];
};
let requests: { method: string; path: string; body?: unknown }[];

const fail = (): Response => {
  throw new TypeError("Network request failed");
};
const count = (method: string, path: string) =>
  requests.filter((request) => request.method === method && request.path === path).length;
const profileGets = () => count("GET", "/nutrition-profile");
const patches = () => requests.filter(({ method }) => method === "PATCH");

function save(body: Record<string, unknown>) {
  backend.profile = { userId: 7, ...body, isDefault: false };
}

beforeEach(() => {
  process.env.EXPO_PUBLIC_API_URL = BASE_URL;
  backend = { profile: DEFAULT_PROFILE, profileGets: [], patches: [], emailGets: [] };
  requests = [];
  globalThis.fetch = jest.fn(async (url: string, init: RequestInit) => {
    const path = url.slice(BASE_URL.length);
    const body = init.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : undefined;
    requests.push({ method: init.method ?? "GET", path, body });
    switch (`${init.method} ${path}`) {
      case "GET /users/me":
        return (backend.emailGets.shift() ?? (() => json({ email: EMAIL })))();
      case "GET /nutrition-target":
        return json({ kcal: backend.profile.isDefault ? 2000 : 1850 });
      case "GET /nutrition-profile":
        return (backend.profileGets.shift() ?? (() => json(backend.profile)))();
      case "PATCH /nutrition-profile": {
        const reply = backend.patches.shift();
        if (reply) {
          return reply(body ?? {});
        }
        save(body ?? {});
        return json(backend.profile);
      }
      default:
        throw new Error(`Unexpected request: ${init.method} ${path}`);
    }
  }) as unknown as typeof fetch;
  setSessionHandlers({
    getAccessToken: async () => "access-jwt",
    refreshAccessToken: async () => null,
  });
  queryClient = createQueryClient();
  // Show failures at once instead of after two retries.
  queryClient.setDefaultOptions({ queries: { staleTime: 30_000, retry: false } });
  jest.mocked(auth.finishOnboarding).mockClear();
});

afterEach(() => {
  // Set Goal must never touch registration's onboarding state.
  expect(auth.finishOnboarding).not.toHaveBeenCalled();
  setSessionHandlers(null);
  queryClient.clear();
  jest.restoreAllMocks();
});

const PROMPT = "Set your personal calorie goal";
const button = (name: string) => screen.getByRole("button", { name });
const press = (name: string) => fireEvent.press(button(name));
const choose = (name: RegExp | string) => fireEvent.press(screen.getByRole("radio", { name }));
const onStep = (step: number) =>
  expect(screen.getByLabelText(`Step ${step} of 4`)).toBeOnTheScreen();

async function openProfile() {
  await renderRouter(routes, { initialUrl: "/profile" });
  await waitFor(() => expect(screen.getByText(EMAIL)).toBeOnTheScreen());
}

async function openSetGoal() {
  await openProfile();
  await waitFor(() => expect(button("Set Goal")).toBeOnTheScreen());
  await press("Set Goal");
  onStep(1);
}

/** Answers all steps with `ANSWERS` and stays on step 4. */
async function fillSteps() {
  await openSetGoal();
  await fireEvent.changeText(screen.getByLabelText("Birth date, month"), "03");
  await fireEvent.changeText(screen.getByLabelText("Birth date, day"), "09");
  await fireEvent.changeText(screen.getByLabelText("Birth date, year"), "1995");
  await choose("Female");
  await press("Continue");
  await fireEvent.changeText(screen.getByLabelText("Enter your weight"), "70,5");
  await fireEvent.changeText(screen.getByLabelText("Enter your height"), "176");
  await press("Continue");
  await choose(/^Moderately active,/);
  await press("Continue");
  await choose(/^Lose Weight,/);
  onStep(4);
}

async function expectSavedProfile() {
  await waitFor(() => expect(screen.getByText("Personal information")).toBeOnTheScreen());
  expect(screen.queryByLabelText(/^Step/)).not.toBeOnTheScreen();
  expect(screen.queryByText(PROMPT)).not.toBeOnTheScreen();
  expect(screen.getByText("9 March 1995")).toBeOnTheScreen();
  expect(screen.getByText("70.5 kg")).toBeOnTheScreen();
  await waitFor(() => expect(screen.getByText("1,850 kcal")).toBeOnTheScreen());
}

/** Still on step 4 with the answers, a message and no way to skip. */
async function expectStillOnStep4(message: string) {
  await waitFor(() => expect(screen.getByText(message)).toBeOnTheScreen());
  onStep(4);
  expect(screen.getByRole("radio", { name: /^Lose Weight,/ })).toBeChecked();
  expect(button("Continue")).toBeEnabled();
  expect(screen.queryByRole("button", { name: /Skip/ })).not.toBeOnTheScreen();
}

const NETWORK_MESSAGE = "Can't reach the server. Check your internet connection and try again.";
const TIMEOUT_MESSAGE = "The server is taking too long to respond. Please try again.";
const SERVER_MESSAGE = "Something went wrong. Please try again.";

describe("Profile with a saved profile (Figma 992:2312)", () => {
  it("shows both cards with the backend's values and no Set Goal", async () => {
    backend.profile = SAVED_PROFILE;
    await openProfile();

    await waitFor(() => expect(screen.getByText("1,850 kcal")).toBeOnTheScreen());
    expect(screen.getByRole("header", { name: "Your goal" })).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "Personal information" })).toBeOnTheScreen();
    for (const text of [
      "Lose Weight",
      "Moderately active",
      "9 March 1995",
      "Female",
      "176 cm",
      "70.5 kg",
    ]) {
      expect(screen.getByText(text)).toBeOnTheScreen();
    }
    expect(screen.getByText("J", { includeHiddenElements: true })).toBeOnTheScreen();
    expect(screen.queryByText(PROMPT)).not.toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Set Goal" })).not.toBeOnTheScreen();
    expect(screen.queryByTestId("set-goal-illustration")).not.toBeOnTheScreen();
  });
});

describe("Profile with the default profile (Figma 1832:5844)", () => {
  it("shows the Set Goal prompt and none of the default values", async () => {
    await openProfile();

    await waitFor(() => expect(screen.getByRole("header", { name: PROMPT })).toBeOnTheScreen());
    expect(
      screen.getByText(
        "Your default calorie goal is applied. Set a personal goal tailored to your needs.",
      ),
    ).toBeOnTheScreen();
    expect(button("Set Goal")).toBeOnTheScreen();
    expect(screen.getByTestId("set-goal-illustration")).toBeOnTheScreen();
    expect(button("Log out")).toBeOnTheScreen();
    for (const text of ["Your goal", "Personal information", "170 cm", "70 kg", /kcal/]) {
      expect(screen.queryByText(text)).not.toBeOnTheScreen();
    }
    expect(count("GET", "/nutrition-target")).toBe(0);
  });
});

describe("Profile while loading and after failures", () => {
  it("shows neither design until the profile is there; Log out works", async () => {
    backend.profileGets.push(() => new Promise<Response>(() => {}));
    await openProfile();

    expect(screen.getByLabelText("Loading")).toBeOnTheScreen();
    expect(screen.queryByText(PROMPT)).not.toBeOnTheScreen();
    expect(screen.queryByText("Your goal")).not.toBeOnTheScreen();

    await press("Log out");
    expect(screen.getByText("Log out screen")).toBeOnTheScreen();
  });

  it("offers a retry when the profile can't be loaded", async () => {
    backend.profile = SAVED_PROFILE;
    backend.profileGets.push(fail);
    await openProfile();
    await waitFor(() => expect(screen.getByText(NETWORK_MESSAGE)).toBeOnTheScreen());
    expect(button("Log out")).toBeOnTheScreen();

    await press("Try again");

    await waitFor(() => expect(screen.getByText("Your goal")).toBeOnTheScreen());
  });

  it("keeps the rest working when only the email fails", async () => {
    backend.profile = SAVED_PROFILE;
    backend.emailGets.push(fail);
    await renderRouter(routes, { initialUrl: "/profile" });
    await waitFor(() => expect(screen.getByText("Couldn't load your email.")).toBeOnTheScreen());
    await waitFor(() => expect(screen.getByText("Your goal")).toBeOnTheScreen());

    await press("Try again");

    await waitFor(() => expect(screen.getByText(EMAIL)).toBeOnTheScreen());
  });
});

describe("Set Goal", () => {
  it("opens the four steps, saves once and returns to Profile with the new data", async () => {
    await fillSteps();
    const getsBefore = profileGets();

    await press("Continue");

    await expectSavedProfile();
    expect(patches()).toEqual([{ method: "PATCH", path: "/nutrition-profile", body: ANSWERS }]);
    expect(profileGets()).toBe(getsBefore);
  });

  it("starts empty and returns to Profile with Back on step 1, without a request", async () => {
    await openSetGoal();
    const date = screen.getAllByLabelText(/^Birth date,/);
    expect(date.map((field) => field.props.placeholder)).toEqual(["DD", "MM", "YYYY"]);
    expect(screen.getByLabelText("Birth date, year")).toHaveDisplayValue("");
    const before = requests.length;

    await press("Back");

    expect(button("Set Goal")).toBeOnTheScreen();
    expect(requests).toHaveLength(before);
  });

  it("goes back through all steps to Profile without saving anything", async () => {
    await fillSteps();
    const before = requests.length;

    for (const step of [3, 2, 1]) {
      await press("Back");
      onStep(step);
    }
    await press("Back");

    expect(button("Set Goal")).toBeOnTheScreen();
    expect(requests).toHaveLength(before);
  });

  it("opens the step of a field the backend rejected, inside Set Goal", async () => {
    const message = "User must be at least 18 years old";
    backend.patches.push(() =>
      json({ status: 400, message: "Validation failed", errors: { dateOfBirth: [message] } }, 400),
    );
    await fillSteps();
    const getsBefore = profileGets();

    await press("Continue");

    await waitFor(() => onStep(1));
    expect(screen.getByText(message)).toBeOnTheScreen();
    expect(profileGets()).toBe(getsBefore);
    await press("Back");
    expect(button("Set Goal")).toBeOnTheScreen();
  });
});

describe("Set Goal when the answer to a save gets lost", () => {
  /** The backend saves the answers, but the app doesn't get a usable answer. */
  const savedBut = (reply: Reply) => (body: Record<string, unknown>) => {
    save(body);
    return reply();
  };

  /** Lets the client's 30 and 10 second timeouts fire at once; the fetch never answers. */
  function makeTimeoutsInstant() {
    const realSetTimeout = globalThis.setTimeout;
    jest
      .spyOn(globalThis, "setTimeout")
      .mockImplementation(((callback: () => void, delay?: number) =>
        realSetTimeout(callback, delay === 30_000 ? 0 : delay)) as typeof setTimeout);
    const fetchNow = globalThis.fetch;
    globalThis.fetch = ((url: string, init: RequestInit) => {
      const answer = fetchNow(url, init);
      return init.method === "PATCH"
        ? new Promise((_resolve, reject) => {
            init.signal?.addEventListener("abort", () => reject(new Error("aborted")));
          })
        : answer;
    }) as typeof fetch;
  }

  it.each([
    ["the connection drops", fail],
    ["the backend answers 500", () => json({ message: "Internal server error" }, 500)],
    ["a gateway answers 503", () => json({}, 503)],
    [
      "the answer can't be read",
      () => new Response("{", { headers: { "Content-Type": "application/json" } }),
    ],
  ])("returns to Profile when it was saved although %s", async (_case, reply) => {
    backend.patches.push(savedBut(reply));
    await fillSteps();
    const getsBefore = profileGets();

    await press("Continue");

    await expectSavedProfile();
    expect(patches()).toHaveLength(1);
    expect(profileGets()).toBe(getsBefore + 1);
  });

  it("returns to Profile when it was saved although the request timed out", async () => {
    await fillSteps();
    makeTimeoutsInstant();

    await press("Continue");

    await expectSavedProfile();
    expect(patches()).toHaveLength(1);
  });

  it("shows the timeout message when a timed out save isn't there", async () => {
    await fillSteps();
    makeTimeoutsInstant();
    backend.patches.push(() => json({}));

    await press("Continue");

    await expectStillOnStep4(TIMEOUT_MESSAGE);
  });

  it("stays on step 4 when nothing was saved; the retry needs no further check", async () => {
    backend.patches.push(fail);
    await fillSteps();
    const getsBefore = profileGets();

    await press("Continue");
    await expectStillOnStep4(NETWORK_MESSAGE);
    expect(profileGets()).toBe(getsBefore + 1);

    await press("Continue");

    await expectSavedProfile();
    expect(patches().map(({ body }) => body)).toEqual([ANSWERS, ANSWERS]);
    expect(profileGets()).toBe(getsBefore + 1);
  });

  it("stays on step 4 when the check fails too", async () => {
    backend.patches.push(savedBut(fail));
    await fillSteps();
    backend.profileGets.push(fail);

    await press("Continue");

    await expectStillOnStep4(NETWORK_MESSAGE);
    await press("Continue");
    await expectSavedProfile();
  });

  it("lets the user change an answer after a 500 and saves the new one without a check", async () => {
    backend.patches.push(() => json({ message: "Internal server error" }, 500));
    await fillSteps();
    const getsBefore = profileGets();
    await press("Continue");
    await expectStillOnStep4(SERVER_MESSAGE);

    await choose(/^Gain Weight,/);
    await press("Continue");

    await waitFor(() => expect(screen.getByText("Gain Weight")).toBeOnTheScreen());
    await waitFor(() => expect(screen.getByText("Your goal")).toBeOnTheScreen());
    expect(patches().at(-1)?.body).toEqual({ ...ANSWERS, weightGoal: "GAIN_WEIGHT" });
    expect(profileGets()).toBe(getsBefore + 1);
  });

  it("doesn't drop a changed answer when the backend only has the earlier ones", async () => {
    // The first save is stored but its answer and the check are lost; the second never arrives.
    backend.patches.push(savedBut(fail), fail);
    await fillSteps();
    backend.profileGets.push(fail);
    await press("Continue");
    await expectStillOnStep4(NETWORK_MESSAGE);

    await choose(/^Gain Weight,/);
    await press("Continue");

    await waitFor(() => expect(patches()).toHaveLength(2));
    await waitFor(() => expect(button("Continue")).toBeEnabled());
    onStep(4);
    expect(screen.getByRole("radio", { name: /^Gain Weight,/ })).toBeChecked();

    await press("Continue");
    await waitFor(() => expect(screen.getByText("Your goal")).toBeOnTheScreen());
    expect(backend.profile).toMatchObject({ weightGoal: "GAIN_WEIGHT", isDefault: false });
  });

  it.each([401, 404])("shows a %i right away, without a check", async (status) => {
    backend.patches.push(() => json({ message: "Rejected" }, status));
    await fillSteps();
    const getsBefore = profileGets();

    await press("Continue");

    await expectStillOnStep4("Rejected");
    expect(profileGets()).toBe(getsBefore);
  });

  it("ignores taps and Back while it checks", async () => {
    let answerCheck: (response: Response) => void = () => {};
    backend.patches.push(savedBut(fail));
    await fillSteps();
    const getsBefore = profileGets();
    backend.profileGets.push(
      () =>
        new Promise<Response>((resolve) => {
          answerCheck = resolve;
        }),
    );

    await press("Continue");
    await waitFor(() => expect(profileGets()).toBe(getsBefore + 1));
    expect(button("Continue")).toBeBusy();
    await press("Continue");
    await press("Back");
    onStep(4);

    answerCheck(json(backend.profile));
    await expectSavedProfile();
    expect(patches()).toHaveLength(1);
  });
});
