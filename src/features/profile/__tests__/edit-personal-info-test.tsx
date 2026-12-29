import { QueryClientProvider, type QueryClient } from "@tanstack/react-query";
import { router, Slot } from "expo-router";
import { act, fireEvent, renderRouter, screen, waitFor } from "expo-router/testing-library";
import { useEffect, useState, type ReactNode } from "react";
import { Alert, BackHandler, Text } from "react-native";

import AppLayout from "@/app/(app)/_layout";
import ProfileRoute from "@/app/(app)/(drawer)/profile";
import PersonalInformationRoute from "@/app/(app)/personal-information";
import { RootNavigator } from "@/features/app-shell/root-navigator";
import { AuthContext, type AuthContextValue } from "@/features/auth/session/auth-provider";
import { setSessionHandlers } from "@/shared/api/client";
import { createQueryClient } from "@/shared/api/query-client";
import { NUTRITION_TARGET_QUERY_KEY } from "@/shared/api/query-keys";

import { nutritionProfileKeys } from "../hooks/use-nutrition-profile";
import { BIRTH_DATE_MESSAGES, HEIGHT_MESSAGES, WEIGHT_MESSAGES } from "../lib/validation";

/** Personal information with the real routes and guards, against a small fake backend. */

const BASE_URL = "http://test.local/api";
const EMAIL = "jm.allen@example.com";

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
type Profile = Record<string, unknown>;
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
  "(app)/personal-information": PersonalInformationRoute,
  "(app)/log-out": () => <Text>Log out screen</Text>,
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

/** What the backend has stored, and answers that replace the normal ones, first in first out. */
let backend: {
  profile: Profile;
  kcal: number;
  profileGets: Reply[];
  patches: ((body: Profile) => Response | Promise<Response>)[];
};
let requests: { method: string; path: string; body?: unknown }[];

const count = (method: string, path: string) =>
  requests.filter((request) => request.method === method && request.path === path).length;
const profileGets = () => count("GET", "/nutrition-profile");
const targetGets = () => count("GET", "/nutrition-target");
const sent = () => requests.filter(({ method }) => method === "PATCH").map(({ body }) => body);

/** Changes only the given fields, as the backend does. */
function store(body: Profile) {
  backend.profile = { ...backend.profile, ...body, isDefault: false };
  backend.kcal = 1900;
}
/** The backend saves the values, but the app doesn't get a usable answer. */
const savedBut = (reply: Reply) => (body: Profile) => {
  store(body);
  return reply();
};

let alert: jest.SpyInstance;

/** Jest runs as iOS, where BackHandler does nothing: keep the listeners to press Back by hand. */
let backListeners: Parameters<typeof BackHandler.addEventListener>[1][];
const pressAndroidBack = () =>
  act(async () => {
    // Newest first, until one handles it, as on Android.
    const event = {} as Parameters<(typeof backListeners)[number]>[0];
    [...backListeners].reverse().some((listener) => listener(event));
  });

beforeEach(() => {
  process.env.EXPO_PUBLIC_API_URL = BASE_URL;
  backend = { profile: PROFILE, kcal: 1850, profileGets: [], patches: [] };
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
    const body = init.body ? (JSON.parse(String(init.body)) as Profile) : undefined;
    requests.push({ method: init.method ?? "GET", path, body });
    switch (`${init.method} ${path}`) {
      case "GET /users/me":
        return json({ email: EMAIL });
      case "GET /nutrition-target":
        return json({ kcal: backend.kcal });
      case "GET /nutrition-profile":
        return (backend.profileGets.shift() ?? (() => json(backend.profile)))();
      case "PATCH /nutrition-profile": {
        const reply = backend.patches.shift();
        if (reply) {
          return reply(body ?? {});
        }
        store(body ?? {});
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
});

afterEach(() => {
  setSessionHandlers(null);
  queryClient.clear();
  jest.restoreAllMocks();
});

const button = (name: string) => screen.getByRole("button", { name });
const press = (name: string) => fireEvent.press(button(name));
const field = (label: string) => screen.getByLabelText(label);
const type = (label: string, text: string) => fireEvent.changeText(field(label), text);
const DAY = "Birth date, day";
const MONTH = "Birth date, month";
const YEAR = "Birth date, year";
const saveButton = () => button("Save change");

async function openProfile() {
  await renderRouter(routes, { initialUrl: "/profile" });
  await waitFor(() => expect(screen.getByText("Personal information")).toBeOnTheScreen());
  await waitFor(() => expect(screen.getByText("1,850 kcal")).toBeOnTheScreen());
}
async function openForm() {
  await openProfile();
  await press("Edit personal information");
  expect(saveButton()).toBeOnTheScreen();
}
const onForm = () => expect(screen.getByLabelText("Weight")).toBeOnTheScreen();
async function expectProfile() {
  await waitFor(() => expect(screen.getByText("Your goal")).toBeOnTheScreen());
  expect(screen.queryByRole("button", { name: "Save change" })).not.toBeOnTheScreen();
}

/** The cache informs its screens in the next timer tick, and `renderRouter` fakes the timers. */
const expectShown = (text: string) =>
  waitFor(() => expect(screen.getByText(text)).toBeOnTheScreen());

/** Presses a button of the last dialog. */
async function answerDialog(text: "Keep editing" | "Discard") {
  const buttons = alert.mock.calls.at(-1)?.[2] as { text: string; onPress?: () => void }[];
  await act(async () => buttons.find((item) => item.text === text)?.onPress?.());
}

/** One change per field: what the user does, what is sent, and what Profile shows. */
const CHANGES: [string, () => Promise<unknown>, Profile, string][] = [
  ["dateOfBirth", () => type(DAY, "05"), { dateOfBirth: "2000-05-05" }, "5 May 2000"],
  [
    "sex",
    () => fireEvent.press(screen.getByRole("radio", { name: "Male" })),
    { sex: "MALE" },
    "Male",
  ],
  ["weight", () => type("Weight", "75,25"), { weight: 75.25 }, "75.25 kg"],
  ["height", () => type("Height", "180"), { height: 180 }, "180 cm"],
];
const NETWORK_MESSAGE = "Can't reach the server. Check your internet connection and try again.";
const TIMEOUT_MESSAGE = "The server is taking too long to respond. Please try again.";
const SERVER_MESSAGE = "Something went wrong. Please try again.";

describe("opening", () => {
  it("fills the form with the saved values, the date as DD / MM / YYYY", async () => {
    await openForm();

    const date = screen.getAllByLabelText(/^Birth date,/);
    expect(date.map((part) => part.props.value)).toEqual(["12", "05", "2000"]);
    expect(date.map((part) => part.props.placeholder)).toEqual(["DD", "MM", "YYYY"]);
    expect(screen.getByRole("radio", { name: "Female" })).toBeChecked();
    expect(field("Weight")).toHaveDisplayValue("70.5");
    expect(field("Height")).toHaveDisplayValue("176");
    expect(saveButton()).toBeDisabled();
    expect(screen.getByRole("header", { name: "Personal information" })).toBeOnTheScreen();
  });

  it("offers the pencil only on Personal information", async () => {
    await openProfile();
    expect(screen.getAllByRole("button", { name: /edit/i })).toHaveLength(1);
  });

  it("sends nothing while the cached profile is fresh", async () => {
    await openProfile();
    const before = requests.length;
    await press("Edit personal information");
    expect(requests).toHaveLength(before);
  });

  it("shows a spinner and, after a failure, a retry when the profile isn't loaded", async () => {
    let answer: (response: Response) => void = () => {};
    backend.profileGets.push(
      () => new Promise<Response>((resolve) => (answer = resolve)),
      () => json(PROFILE),
    );
    await renderRouter(routes, { initialUrl: "/personal-information" });
    expect(screen.getByLabelText("Loading")).toBeOnTheScreen();

    await act(async () => answer(json({}, 500)));
    await waitFor(() => expect(screen.getByText(SERVER_MESSAGE)).toBeOnTheScreen());
    await press("Try again");

    await waitFor(() => expect(field("Weight")).toHaveDisplayValue("70.5"));
  });

  it("goes back to Profile for a default profile", async () => {
    backend.profile = { ...PROFILE, isDefault: true };
    await renderRouter(routes, { initialUrl: "/personal-information" });

    await waitFor(() => expect(button("Set Goal")).toBeOnTheScreen());
    expect(screen.queryByLabelText("Weight")).not.toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: /edit/i })).not.toBeOnTheScreen();
  });

  it.each([
    ["signed out", SIGNED_OUT, "Welcome screen"],
    ["during onboarding", ONBOARDING, "Onboarding screen"],
  ])("can't be opened while %s", async (_when, session, text) => {
    initialSession = session;
    await renderRouter(routes, { initialUrl: "/personal-information" });

    expect(screen.getByText(text)).toBeOnTheScreen();
    expect(requests).toHaveLength(0);
  });
});

describe("saving", () => {
  it.each(CHANGES)("sends only %s when only that changed", async (_field, change, body, shown) => {
    await openForm();
    const [profiles, targets] = [profileGets(), targetGets()];
    await change();

    await press("Save change");

    await expectProfile();
    expect(sent()).toEqual([body]);
    await expectShown(shown);
    await waitFor(() => expect(screen.getByText("1,900 kcal")).toBeOnTheScreen());
    expect(profileGets()).toBe(profiles);
    expect(targetGets()).toBe(targets + 1);
    expect(alert).not.toHaveBeenCalled();
  });

  it("sends several changes in one request, never activity level or goal", async () => {
    await openForm();
    for (const [, change] of CHANGES) {
      await change();
    }

    await press("Save change");

    await expectProfile();
    expect(sent()).toEqual([
      { dateOfBirth: "2000-05-05", sex: "MALE", height: 180, weight: 75.25 },
    ]);
  });

  it.each([
    ["the same weight, typed differently", () => type("Weight", "070,50")],
    ["the same month without its zero", () => type(MONTH, "5")],
    [
      "a value changed and changed back",
      async () => {
        await type("Height", "180");
        await type("Height", "176");
      },
    ],
  ])("treats %s as no change", async (_case, edit) => {
    await openForm();
    await edit();

    expect(saveButton()).toBeDisabled();
    await press("Back");
    await expectProfile();
    expect(alert).not.toHaveBeenCalled();
    expect(sent()).toEqual([]);
  });

  it("ignores more taps, edits and Back while saving", async () => {
    let answer: (response: Response) => void = () => {};
    backend.patches.push(() => new Promise<Response>((resolve) => (answer = resolve)));
    await openForm();
    await type("Weight", "75");

    await press("Save change");
    expect(saveButton()).toBeBusy();
    await press("Save change");
    await fireEvent.press(screen.getByRole("radio", { name: "Male" }));
    expect(screen.getByRole("radio", { name: "Female" })).toBeChecked();
    await press("Back");
    await pressAndroidBack();
    onForm();
    expect(alert).not.toHaveBeenCalled();

    await act(async () => answer(json({ ...PROFILE, weight: 75 })));
    await expectProfile();
    expect(sent()).toEqual([{ weight: 75 }]);
    expect(alert).not.toHaveBeenCalled();
  });
});

describe("invalid values", () => {
  it.each([
    ["31", "02", "1990", BIRTH_DATE_MESSAGES.invalid],
    ["12", "31", "1990", BIRTH_DATE_MESSAGES.invalid],
    ["01", "01", String(new Date().getFullYear() + 1), BIRTH_DATE_MESSAGES.future],
    ["01", "01", String(new Date().getFullYear() - 10), BIRTH_DATE_MESSAGES.tooYoung],
  ])("explains the date %s/%s/%s at once", async (day, month, year, message) => {
    await openForm();
    await type(DAY, day);
    await type(MONTH, month);
    await type(YEAR, year);

    await waitFor(() => expect(screen.getByText(message)).toBeOnTheScreen());
    expect(saveButton()).toBeDisabled();
  });

  it.each([
    ["Weight", "29", WEIGHT_MESSAGES.range],
    ["Weight", "", WEIGHT_MESSAGES.required],
    ["Height", "231", HEIGHT_MESSAGES.range],
    ["Height", "17O", HEIGHT_MESSAGES.wholeNumber],
    [DAY, "", BIRTH_DATE_MESSAGES.required],
  ])("explains %s %j after the user leaves the field", async (label, text, message) => {
    await openForm();
    await type(label, text);
    expect(saveButton()).toBeDisabled();
    expect(screen.queryByText(message)).not.toBeOnTheScreen();

    await fireEvent(field(label), "blur");

    await waitFor(() => expect(screen.getByText(message)).toBeOnTheScreen());
    // An invalid value is an unsaved change, too.
    await press("Back");
    expect(alert).toHaveBeenCalledTimes(1);
  });
});

describe("errors from the backend", () => {
  const LABELS: Record<string, string> = { weight: "Weight", height: "Height" };

  it.each(CHANGES)("shows a message for %s until that field changes", async (name, change) => {
    const message = `Rejected ${name}`;
    backend.patches.push(() =>
      json({ status: 400, message: "Validation failed", errors: { [name]: [message] } }, 400),
    );
    await openForm();
    const gets = profileGets();
    await change();
    await press("Save change");

    await waitFor(() => expect(screen.getByText(message)).toBeOnTheScreen());
    expect(profileGets()).toBe(gets);
    expect(saveButton()).toBeDisabled();

    // Another field doesn't clear it.
    const other = name === "weight" ? "Height" : "Weight";
    await type(other, name === "weight" ? "181" : "81");
    expect(screen.getByText(message)).toBeOnTheScreen();
    expect(saveButton()).toBeDisabled();

    if (name === "dateOfBirth") {
      await type(DAY, "06");
    } else if (name === "sex") {
      await fireEvent.press(screen.getByRole("radio", { name: "Female" }));
    } else {
      await type(LABELS[name]!, "150");
    }
    await waitFor(() => expect(screen.queryByText(message)).not.toBeOnTheScreen());
    await waitFor(() => expect(saveButton()).toBeEnabled());
  });

  it.each([400, 404])(
    "shows a %i without a field above the button, without a check",
    async (status) => {
      backend.patches.push(() => json({ message: "Rejected" }, status));
      await openForm();
      const gets = profileGets();
      await type("Weight", "75");
      await press("Save change");

      await waitFor(() => expect(screen.getByText("Rejected")).toBeOnTheScreen());
      expect(profileGets()).toBe(gets);
      expect(field("Weight")).toHaveDisplayValue("75");

      await press("Save change");
      await expectProfile();
      expect(sent()).toEqual([{ weight: 75 }, { weight: 75 }]);
    },
  );
});

describe("when the answer to a save gets lost", () => {
  it.each(CHANGES)(
    "returns to Profile when %s was saved, whatever the other fields are",
    async (_field, change, body, shown) => {
      // Another device changed all other fields meanwhile.
      const others = {
        dateOfBirth: "1980-01-31",
        sex: "MALE",
        height: 199,
        weight: 99.9,
        activityLevel: "SEDENTARY",
        weightGoal: "GAIN_WEIGHT",
      };
      backend.patches.push((request) => {
        store({ ...others, ...request });
        return fail();
      });
      await openForm();
      const gets = profileGets();
      await change();

      await press("Save change");

      await expectProfile();
      expect(sent()).toEqual([body]);
      expect(profileGets()).toBe(gets + 1);
      await expectShown(shown);
      expect(alert).not.toHaveBeenCalled();
    },
  );

  it.each(CHANGES)("stays when %s wasn't saved, and a retry saves it", async (_f, change, body) => {
    backend.patches.push(fail);
    await openForm();
    await change();

    await press("Save change");
    await waitFor(() => expect(screen.getByText(NETWORK_MESSAGE)).toBeOnTheScreen());
    onForm();
    expect(saveButton()).toBeEnabled();

    await press("Save change");
    await expectProfile();
    expect(sent()).toEqual([body, body]);
  });

  it.each([
    ["a 500", () => json({ message: "Internal server error" }, 500)],
    ["a 503", () => json({}, 503)],
    [
      "an unreadable answer",
      () => new Response("{", { headers: { "Content-Type": "application/json" } }),
    ],
  ])("finds the saved value after %s", async (_case, reply) => {
    backend.patches.push(savedBut(reply));
    await openForm();
    await type("Weight", "75");
    await press("Save change");

    await expectProfile();
    expect(sent()).toHaveLength(1);
  });

  it("finds the saved value after a timeout, and reports one that wasn't saved", async () => {
    await openForm();
    await type("Weight", "75");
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
    backend.patches.push(() => json({}));

    await press("Save change");
    await waitFor(() => expect(screen.getByText(TIMEOUT_MESSAGE)).toBeOnTheScreen());
    expect(field("Weight")).toHaveDisplayValue("75");

    await press("Save change");
    await expectProfile();
    await expectShown("75 kg");
  });

  /** The first save is stored, but its answer and the check are both lost. */
  async function saveWithoutAnyAnswer(text: string) {
    backend.patches.push(savedBut(fail));
    await openForm();
    await type("Weight", text);
    backend.profileGets.push(fail);
    await press("Save change");
    await waitFor(() => expect(screen.getByText(NETWORK_MESSAGE)).toBeOnTheScreen());
    expect(field("Weight")).toHaveDisplayValue(text);
    expect(backend.profile.weight).toBe(Number(text));
  }

  it("can save the old value again, because the backend may have the new one", async () => {
    await saveWithoutAnyAnswer("75");

    await type("Weight", "70.5");
    expect(saveButton()).toBeEnabled();
    await press("Save change");

    await expectProfile();
    expect(sent()).toEqual([{ weight: 75 }, { weight: 70.5 }]);
    expect(backend.profile.weight).toBe(70.5);
    await expectShown("70.5 kg");
  });

  it("still asks before leaving after the old value is typed back", async () => {
    await saveWithoutAnyAnswer("75");
    await type("Weight", "70.5");

    await press("Back");

    expect(alert).toHaveBeenCalledTimes(1);
    onForm();
  });

  it("keeps sending the unconfirmed field with later changes until a save succeeds", async () => {
    await saveWithoutAnyAnswer("75");
    backend.patches.push(fail);
    await type("Height", "180");

    await press("Save change");
    await waitFor(() => expect(saveButton()).not.toBeBusy());
    await waitFor(() => expect(screen.getByText(NETWORK_MESSAGE)).toBeOnTheScreen());
    await type("Height", "176");
    await press("Save change");

    await expectProfile();
    expect(sent()).toEqual([
      { weight: 75 },
      { height: 180, weight: 75 },
      { height: 176, weight: 75 },
    ]);
  });
});

describe("a profile that changes while the form is open", () => {
  /** Refetches and lets the open form render with the answer (`renderRouter` fakes the timers). */
  const refetchProfile = () =>
    act(async () => {
      await queryClient.refetchQueries({ queryKey: nutritionProfileKeys.all });
      await jest.advanceTimersByTimeAsync(1);
    });

  it("keeps the form and never writes back another device's change", async () => {
    await openForm();
    await type("Height", "180");
    backend.profile = { ...PROFILE, weight: 65, sex: "MALE" };

    await refetchProfile();

    expect(queryClient.getQueryData(nutritionProfileKeys.all)).toMatchObject({ weight: 65 });
    expect(field("Height")).toHaveDisplayValue("180");
    expect(field("Weight")).toHaveDisplayValue("70.5");
    expect(screen.getByRole("radio", { name: "Female" })).toBeChecked();

    await press("Save change");
    await expectProfile();
    expect(sent()).toEqual([{ height: 180 }]);
    await expectShown("65 kg");
  });

  it("keeps the form when the refetch fails", async () => {
    await openForm();
    await type("Height", "180");
    backend.profileGets.push(fail);

    await refetchProfile();

    expect(field("Height")).toHaveDisplayValue("180");
    expect(saveButton()).toBeEnabled();
  });

  it("ignores a profile answer from before the save that arrives late", async () => {
    let answerOld: (response: Response) => void = () => {};
    await openForm();
    backend.profileGets.push(() => new Promise<Response>((resolve) => (answerOld = resolve)));
    await act(async () => {
      void queryClient.invalidateQueries({ queryKey: nutritionProfileKeys.all });
    });
    await type("Weight", "75");
    await press("Save change");
    await expectProfile();

    await act(async () => answerOld(json(PROFILE)));

    await expectShown("75 kg");
  });
});

it("shows the unchanged calories of a custom goal after a save", async () => {
  backend.patches.push((body) => {
    backend.profile = { ...backend.profile, ...body };
    return json(backend.profile);
  });
  await openForm();
  await type("Weight", "75");
  await press("Save change");

  await expectProfile();
  await waitFor(() =>
    expect(queryClient.isFetching({ queryKey: NUTRITION_TARGET_QUERY_KEY })).toBe(0),
  );
  await expectShown("75 kg");
  expect(screen.getByText("1,850 kcal")).toBeOnTheScreen();
});

describe("leaving with unsaved changes", () => {
  const WAYS: [string, () => Promise<void>][] = [
    ["the header arrow", async () => void (await press("Back"))],
    ["Android Back", pressAndroidBack],
    ["router.back()", async () => act(async () => router.back())],
    ["router.dismissTo()", async () => act(async () => router.dismissTo("/profile"))],
  ];

  it.each(WAYS)("asks first with %s; Keep editing keeps everything", async (_way, leave) => {
    await openForm();
    await type("Weight", "75");
    const before = requests.length;

    await leave();

    expect(alert).toHaveBeenCalledTimes(1);
    expect(alert).toHaveBeenCalledWith("Discard changes?", "Your changes haven't been saved.", [
      expect.objectContaining({ text: "Keep editing", style: "cancel" }),
      expect.objectContaining({ text: "Discard", style: "destructive" }),
    ]);
    await answerDialog("Keep editing");
    onForm();
    expect(field("Weight")).toHaveDisplayValue("75");

    // It asks again, and Discard then repeats the blocked step.
    await leave();
    expect(alert).toHaveBeenCalledTimes(2);
    await answerDialog("Discard");
    await expectProfile();
    await expectShown("70.5 kg");
    expect(requests).toHaveLength(before);
  });

  it.each(WAYS)("closes at once without changes, with %s", async (_way, leave) => {
    await openForm();

    await leave();

    await expectProfile();
    expect(alert).not.toHaveBeenCalled();
  });

  it("opens with the saved values again after Discard", async () => {
    await openForm();
    await type("Weight", "75");
    await press("Back");
    await answerDialog("Discard");
    await expectProfile();

    await press("Edit personal information");

    expect(field("Weight")).toHaveDisplayValue("70.5");
    await press("Back");
    await expectProfile();
    expect(alert).toHaveBeenCalledTimes(1);
  });

  it("opens Welcome without asking when the session ends", async () => {
    await openForm();
    await type("Weight", "75");

    await act(async () => setSession(SIGNED_OUT));

    expect(screen.getByText("Welcome screen")).toBeOnTheScreen();
    expect(screen.queryByLabelText("Weight")).not.toBeOnTheScreen();
    expect(alert).not.toHaveBeenCalled();
  });

  it("stays on Welcome when the session ends behind the open dialog", async () => {
    // The blocked step has nothing left to close; Expo Router only notes that in development.
    jest.spyOn(console, "error").mockImplementation(() => {});
    await openForm();
    await type("Weight", "75");
    await press("Back");

    await act(async () => setSession(SIGNED_OUT));
    await answerDialog("Discard");

    expect(screen.getByText("Welcome screen")).toBeOnTheScreen();
  });
});
