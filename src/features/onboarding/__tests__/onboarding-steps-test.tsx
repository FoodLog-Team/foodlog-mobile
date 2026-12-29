import { QueryClientProvider, type QueryClient } from "@tanstack/react-query";
import { Slot } from "expo-router";
import { fireEvent, renderRouter, screen, waitFor } from "expo-router/testing-library";
import type { ReactNode } from "react";
import { TextInput } from "react-native";

import OnboardingLayout from "@/app/(onboarding)/_layout";
import { AuthContext, type AuthContextValue } from "@/features/auth/session/auth-provider";
import {
  BIRTH_DATE_MESSAGES,
  HEIGHT_MESSAGES,
  WEIGHT_MESSAGES,
} from "@/features/profile/lib/validation";
import { setSessionHandlers } from "@/shared/api/client";
import { createQueryClient } from "@/shared/api/query-client";

import { ActivityStepScreen } from "../screens/activity-step-screen";
import { BasicsStepScreen } from "../screens/basics-step-screen";
import { MeasurementsStepScreen } from "../screens/measurements-step-screen";
import { OnboardingOfferScreen } from "../screens/onboarding-offer-screen";
import { WeightGoalStepScreen } from "../screens/weight-goal-step-screen";

const auth: AuthContextValue = {
  status: "signedIn",
  needsOnboarding: true,
  signIn: jest.fn(),
  finishOnboarding: jest.fn(),
  signOut: jest.fn(),
};

let queryClient: QueryClient;

function TestRoot({ children }: { children?: ReactNode }) {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthContext.Provider value={auth}>{children ?? <Slot />}</AuthContext.Provider>
    </QueryClientProvider>
  );
}

// The real onboarding layout (with the form draft) and screens.
const routes = {
  _layout: () => <TestRoot />,
  "(onboarding)/_layout": OnboardingLayout,
  "(onboarding)/index": OnboardingOfferScreen,
  "(onboarding)/basics": BasicsStepScreen,
  "(onboarding)/measurements": MeasurementsStepScreen,
  "(onboarding)/activity": ActivityStepScreen,
  "(onboarding)/weight-goal": WeightGoalStepScreen,
};

/** A birth date `years` years before today, in the device's calendar, as typed parts. */
function birthDateYearsAgo(years: number, dayOffset = 0) {
  const date = new Date();
  date.setFullYear(date.getFullYear() - years);
  date.setDate(date.getDate() + dayOffset);
  return {
    month: String(date.getMonth() + 1).padStart(2, "0"),
    day: String(date.getDate()).padStart(2, "0"),
    year: String(date.getFullYear()),
  };
}

const continueButton = () => screen.getByRole("button", { name: "Continue" });
const monthField = () => screen.getByLabelText("Birth date, month");
const dayField = () => screen.getByLabelText("Birth date, day");
const yearField = () => screen.getByLabelText("Birth date, year");

async function typeBirthDate(parts: { month: string; day: string; year: string }) {
  await fireEvent.changeText(dayField(), parts.day);
  await fireEvent.changeText(monthField(), parts.month);
  await fireEvent.changeText(yearField(), parts.year);
}

async function openBasics() {
  await renderRouter(routes, { initialUrl: "/" });
  await fireEvent.press(screen.getByRole("button", { name: "Set Goal" }));
  expect(screen.getByLabelText("Step 1 of 4")).toBeOnTheScreen();
}

async function completeBasics() {
  await typeBirthDate({ month: "03", day: "09", year: "1995" });
  await fireEvent.press(screen.getByRole("radio", { name: "Female" }));
  await fireEvent.press(continueButton());
  expect(screen.getByLabelText("Step 2 of 4")).toBeOnTheScreen();
}

/** Answers all four steps (goal: Lose Weight) and stays on step 4. */
async function fillAllSteps() {
  await openBasics();
  await completeBasics();
  await completeMeasurements();
  await fireEvent.press(screen.getByRole("radio", { name: /^Moderately active,/ }));
  await fireEvent.press(continueButton());
  await fireEvent.press(screen.getByRole("radio", { name: /^Lose Weight,/ }));
  expect(screen.getByLabelText("Step 4 of 4")).toBeOnTheScreen();
}

async function completeMeasurements() {
  await fireEvent.changeText(screen.getByLabelText("Enter your weight"), "70,5");
  await fireEvent.changeText(screen.getByLabelText("Enter your height"), "176");
  await fireEvent.press(continueButton());
  expect(screen.getByLabelText("Step 3 of 4")).toBeOnTheScreen();
}

const BASE_URL = "http://test.local/api";

let fetchMock: jest.Mock;
/** Requests a test expects. Only saving on step 4 (M-09) sends one; the steps send nothing. */
let expectedRequests: number;

beforeEach(() => {
  process.env.EXPO_PUBLIC_API_URL = BASE_URL;
  fetchMock = jest.fn();
  globalThis.fetch = fetchMock;
  setSessionHandlers({
    getAccessToken: async () => "access-jwt",
    refreshAccessToken: async () => null,
  });
  queryClient = createQueryClient();
  expectedRequests = 0;
  jest.mocked(auth.finishOnboarding).mockReset().mockResolvedValue(undefined);
});

afterEach(() => {
  expect(fetchMock).toHaveBeenCalledTimes(expectedRequests);
  setSessionHandlers(null);
  queryClient.clear();
});

describe("the offer: set up or skip (M-10)", () => {
  // Figma 1536:7155.
  it("shows the Figma texts, both choices and the picture, without a back arrow", async () => {
    await renderRouter(routes, { initialUrl: "/" });

    expect(screen.getByRole("header", { name: "Your Profile Is Ready!" })).toBeOnTheScreen();
    expect(
      screen.getByText("Set your daily calorie goal now or skip this step and do it later."),
    ).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Set Goal" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Skip" })).toBeEnabled();
    expect(screen.getByTestId("offer-illustration")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Back" })).not.toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: /\(dev\)/ })).not.toBeOnTheScreen();
  });

  it("starts the steps with Set Goal, and Back on step 1 returns to the offer", async () => {
    await openBasics();
    expect(screen.getByText("Let's start with the basics")).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole("button", { name: "Back" }));

    expect(screen.getByRole("header", { name: "Your Profile Is Ready!" })).toBeOnTheScreen();
    expect(auth.finishOnboarding).not.toHaveBeenCalled();
  });

  it("finishes onboarding with Skip, once, without sending anything", async () => {
    let finish: () => void = () => {};
    jest.mocked(auth.finishOnboarding).mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          finish = resolve;
        }),
    );
    await renderRouter(routes, { initialUrl: "/" });

    await fireEvent.press(screen.getByRole("button", { name: "Skip" }));
    await fireEvent.press(screen.getByRole("button", { name: "Skip" }));

    expect(auth.finishOnboarding).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button", { name: "Skip" })).toBeBusy();
    expect(screen.getByRole("button", { name: "Set Goal" })).toBeDisabled();
    finish();
    // afterEach: no request was sent.
  });
});

describe("step 1: date of birth and sex", () => {
  // Figma 551:1608: the labels' texts, and Female left of Male.
  it("shows the Figma labels and the sex options in Figma's order", async () => {
    await openBasics();

    expect(screen.getByText("Enter your date of birth")).toBeOnTheScreen();
    expect(screen.getByText("What is your sex?")).toBeOnTheScreen();
    expect(screen.getAllByRole("radio").map((radio) => radio.props.accessibilityLabel)).toEqual([
      "Female",
      "Male",
    ]);
  });

  it("asks for the date as DD / MM / YYYY", async () => {
    await openBasics();

    const fields = screen.getAllByLabelText(/^Birth date,/);
    expect(fields.map((field) => field.props.placeholder)).toEqual(["DD", "MM", "YYYY"]);
    expect(fields).toEqual([dayField(), monthField(), yearField()]);
  });

  it("keeps Continue disabled until the date is valid and a sex is chosen", async () => {
    await openBasics();
    expect(continueButton()).toBeDisabled();

    await typeBirthDate(birthDateYearsAgo(30));
    expect(continueButton()).toBeDisabled();

    await fireEvent.press(screen.getByRole("radio", { name: "Male" }));
    expect(continueButton()).toBeEnabled();
  });

  it("lets only one sex be selected", async () => {
    await openBasics();

    await fireEvent.press(screen.getByRole("radio", { name: "Male" }));
    await fireEvent.press(screen.getByRole("radio", { name: "Female" }));

    expect(screen.getByRole("radio", { name: "Female" })).toBeChecked();
    expect(screen.getByRole("radio", { name: "Male" })).not.toBeChecked();
  });

  it("explains an under-18 date as soon as it is typed, and accepts exactly 18", async () => {
    await openBasics();
    await fireEvent.press(screen.getByRole("radio", { name: "Male" }));

    await typeBirthDate(birthDateYearsAgo(18, 1));
    expect(screen.getByText(BIRTH_DATE_MESSAGES.tooYoung)).toBeOnTheScreen();
    expect(continueButton()).toBeDisabled();

    await typeBirthDate(birthDateYearsAgo(18));
    expect(screen.queryByText(BIRTH_DATE_MESSAGES.tooYoung)).not.toBeOnTheScreen();
    expect(continueButton()).toBeEnabled();
  });

  it("rejects 31 February and a date in the future", async () => {
    await openBasics();

    await typeBirthDate({ month: "02", day: "31", year: "1990" });
    expect(screen.getByText(BIRTH_DATE_MESSAGES.invalid)).toBeOnTheScreen();

    await typeBirthDate(birthDateYearsAgo(-1));
    expect(screen.getByText(BIRTH_DATE_MESSAGES.future)).toBeOnTheScreen();
  });

  it("shows no date message while the user is still typing", async () => {
    await openBasics();

    await fireEvent.changeText(monthField(), "02");
    await fireEvent.changeText(dayField(), "31");
    await fireEvent.changeText(yearField(), "19");

    expect(screen.queryByText(BIRTH_DATE_MESSAGES.invalid)).not.toBeOnTheScreen();
    expect(screen.queryByText(BIRTH_DATE_MESSAGES.year)).not.toBeOnTheScreen();
  });

  it("asks for the date after the user leaves the year field empty", async () => {
    await openBasics();

    await fireEvent(yearField(), "blur");

    expect(screen.getByText(BIRTH_DATE_MESSAGES.required)).toBeOnTheScreen();
  });

  it("keeps only digits and moves the focus forward when a part is full", async () => {
    const focus = jest.spyOn(TextInput.prototype, "focus");
    await openBasics();

    await fireEvent.changeText(dayField(), "1a5");
    expect(dayField()).toHaveDisplayValue("15");
    expect(focus.mock.contexts.at(-1)).toMatchObject({
      props: expect.objectContaining({ accessibilityLabel: "Birth date, month" }),
    });

    await fireEvent.changeText(monthField(), "07");
    expect(focus.mock.contexts.at(-1)).toMatchObject({
      props: expect.objectContaining({ accessibilityLabel: "Birth date, year" }),
    });
    focus.mockRestore();
  });

  it("uses number keyboards for the date", async () => {
    await openBasics();

    for (const field of [monthField(), dayField(), yearField()]) {
      expect(field.props.keyboardType).toBe("number-pad");
    }
  });
});

describe("step 2: measurements", () => {
  it("shows placeholders only, with nothing prefilled", async () => {
    await openBasics();
    await completeBasics();

    const weight = screen.getByLabelText("Enter your weight");
    const height = screen.getByLabelText("Enter your height");
    expect(weight).toHaveDisplayValue("");
    expect(height).toHaveDisplayValue("");
    expect(height.props.placeholder).toBe("170");
    expect(weight.props.keyboardType).toBe("decimal-pad");
    expect(height.props.keyboardType).toBe("number-pad");
  });

  it("keeps Continue disabled until both values are valid, accepting a decimal comma", async () => {
    await openBasics();
    await completeBasics();
    expect(continueButton()).toBeDisabled();

    await fireEvent.changeText(screen.getByLabelText("Enter your weight"), "70,5");
    expect(continueButton()).toBeDisabled();
    await fireEvent.changeText(screen.getByLabelText("Enter your height"), "176");

    expect(continueButton()).toBeEnabled();
  });

  it.each([
    ["height", "Enter your height", "119", HEIGHT_MESSAGES.range],
    ["height", "Enter your height", "231", HEIGHT_MESSAGES.range],
    ["weight", "Enter your weight", "29.99", WEIGHT_MESSAGES.range],
    ["weight", "Enter your weight", "300.01", WEIGHT_MESSAGES.range],
    ["weight", "Enter your weight", "70.555", WEIGHT_MESSAGES.decimals],
  ])(
    "explains an invalid %s (%s: %s) after the user leaves the field",
    async (_f, label, value, message) => {
      await openBasics();
      await completeBasics();
      const field = screen.getByLabelText(label);

      await fireEvent.changeText(field, value);
      expect(screen.queryByText(message)).not.toBeOnTheScreen();

      await fireEvent(field, "blur");
      expect(screen.getByText(message)).toBeOnTheScreen();
      expect(continueButton()).toBeDisabled();
    },
  );
});

describe("one draft across the steps", () => {
  it("keeps step 1's answers after going back from step 2", async () => {
    await openBasics();
    await completeBasics();

    await fireEvent.press(screen.getByRole("button", { name: "Back" }));

    expect(screen.getByLabelText("Step 1 of 4")).toBeOnTheScreen();
    expect(monthField()).toHaveDisplayValue("03");
    expect(dayField()).toHaveDisplayValue("09");
    expect(yearField()).toHaveDisplayValue("1995");
    expect(screen.getByRole("radio", { name: "Female" })).toBeChecked();
    expect(continueButton()).toBeEnabled();
  });

  it("keeps every answer through all four steps and back to step 1", async () => {
    await fillAllSteps();
    const back = () => fireEvent.press(screen.getByRole("button", { name: "Back" }));

    await back();
    expect(screen.getByRole("radio", { name: /^Moderately active,/ })).toBeChecked();
    await back();
    expect(screen.getByLabelText("Enter your weight")).toHaveDisplayValue("70,5");
    expect(screen.getByLabelText("Enter your height")).toHaveDisplayValue("176");
    await back();
    expect(yearField()).toHaveDisplayValue("1995");
    expect(screen.getByRole("radio", { name: "Female" })).toBeChecked();

    await fireEvent.press(continueButton());
    await fireEvent.press(continueButton());
    await fireEvent.press(continueButton());
    expect(screen.getByRole("radio", { name: /^Lose Weight,/ })).toBeChecked();
  });
});

describe("step 3: activity level", () => {
  it("opens after step 2 with the indicator at 3 of 4 and four radio options", async () => {
    await openBasics();
    await completeBasics();
    await completeMeasurements();

    expect(screen.getByText("What's your activity level?")).toBeOnTheScreen();
    // Figma 610:2522: each card reads its title and description.
    expect(screen.getAllByRole("radio").map((radio) => radio.props.accessibilityLabel)).toEqual([
      "Sedentary, Mostly sitting, with little to no exercise.",
      "Lightly active, Light activity or exercise 1–3 days a week.",
      "Moderately active, Moderate exercise or physical activity 3–5 days a week.",
      "Highly active, Intense exercise or physical activity 6–7 days a week.",
    ]);
  });

  it("keeps Continue disabled until one option is chosen, and allows only one", async () => {
    await openBasics();
    await completeBasics();
    await completeMeasurements();
    expect(continueButton()).toBeDisabled();

    await fireEvent.press(screen.getByRole("radio", { name: /^Sedentary,/ }));
    await fireEvent.press(screen.getByRole("radio", { name: /^Highly active,/ }));

    expect(screen.getByRole("radio", { name: /^Highly active,/ })).toBeChecked();
    expect(screen.getAllByRole("radio", { checked: true })).toHaveLength(1);
    expect(continueButton()).toBeEnabled();
  });

  // Figma 610:2522 and 684:1454: one illustration per card, in both states.
  it("shows one illustration per card, also after a choice", async () => {
    await openBasics();
    await completeBasics();
    await completeMeasurements();
    expect(screen.getAllByTestId("option-illustration")).toHaveLength(4);

    await fireEvent.press(screen.getByRole("radio", { name: /^Moderately active,/ }));

    expect(screen.getAllByTestId("option-illustration")).toHaveLength(4);
  });

  it("keeps the choice after going back from step 4", async () => {
    await openBasics();
    await completeBasics();
    await completeMeasurements();
    await fireEvent.press(screen.getByRole("radio", { name: /^Highly active,/ }));
    await fireEvent.press(continueButton());
    expect(screen.getByLabelText("Step 4 of 4")).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole("button", { name: "Back" }));

    expect(screen.getByLabelText("Step 3 of 4")).toBeOnTheScreen();
    expect(screen.getByRole("radio", { name: /^Highly active,/ })).toBeChecked();
  });
});

describe("step 4: weight goal", () => {
  async function openWeightGoal() {
    await openBasics();
    await completeBasics();
    await completeMeasurements();
    await fireEvent.press(screen.getByRole("radio", { name: /^Sedentary,/ }));
    await fireEvent.press(continueButton());
  }

  it("shows the indicator at 4 of 4 and three radio options", async () => {
    await openWeightGoal();

    expect(screen.getByLabelText("Step 4 of 4")).toBeOnTheScreen();
    expect(
      screen.getByText("Choose your goal to set your daily calorie target."),
    ).toBeOnTheScreen();
    // Figma 688:1558: each card reads its title and description.
    expect(screen.getAllByRole("radio").map((radio) => radio.props.accessibilityLabel)).toEqual([
      "Lose Weight, Reduce your weight with a moderate calorie deficit.",
      "Maintain Weight, Maintain your weight with your daily calorie goal.",
      "Gain Weight, Increase your weight by consuming additional calories.",
    ]);
  });

  it("keeps Continue disabled until one goal is chosen, and allows only one", async () => {
    await openWeightGoal();
    expect(continueButton()).toBeDisabled();

    await fireEvent.press(screen.getByRole("radio", { name: /^Gain Weight,/ }));
    await fireEvent.press(screen.getByRole("radio", { name: /^Maintain Weight,/ }));

    expect(screen.getAllByRole("radio", { checked: true })).toHaveLength(1);
    expect(screen.getByRole("radio", { name: /^Maintain Weight,/ })).toBeChecked();
    expect(continueButton()).toBeEnabled();
  });

  // Figma 688:1558 and 688:1619: one illustration per card, in both states.
  it("shows one illustration per card, also after a choice", async () => {
    await openWeightGoal();
    expect(screen.getAllByTestId("option-illustration")).toHaveLength(3);

    await fireEvent.press(screen.getByRole("radio", { name: /^Lose Weight,/ }));

    expect(screen.getAllByTestId("option-illustration")).toHaveLength(3);
  });
});

describe("saving the answers (M-09)", () => {
  const SAVED_PROFILE = {
    userId: 7,
    dateOfBirth: "1995-03-09",
    height: 176,
    weight: 70.5,
    sex: "FEMALE",
    activityLevel: "MODERATELY_ACTIVE",
    weightGoal: "LOSE_WEIGHT",
  };

  function jsonResponse(body: unknown, status = 200) {
    return new Response(JSON.stringify(body), {
      status,
      headers: { "Content-Type": "application/json" },
    });
  }

  /** A fetch that waits until the test lets it answer. */
  function pendingResponse() {
    let respond: (response: Response) => void = () => {};
    fetchMock.mockImplementationOnce(
      () =>
        new Promise<Response>((resolve) => {
          respond = resolve;
        }),
    );
    return (response: Response) => respond(response);
  }

  function requestAt(index: number) {
    const [url, init] = fetchMock.mock.calls[index] as [string, RequestInit];
    return { url, method: init.method, body: JSON.parse(String(init.body)) as unknown };
  }

  const skipButton = () => screen.queryByRole("button", { name: "Skip for now" });

  it("sends all six answers in one PATCH, then finishes onboarding", async () => {
    expectedRequests = 1;
    const respond = pendingResponse();
    await fillAllSteps();

    await fireEvent.press(continueButton());

    expect(continueButton()).toBeBusy();
    expect(auth.finishOnboarding).not.toHaveBeenCalled();
    expect(requestAt(0)).toEqual({
      url: `${BASE_URL}/nutrition-profile`,
      method: "PATCH",
      body: {
        dateOfBirth: "1995-03-09",
        sex: "FEMALE",
        height: 176,
        weight: 70.5,
        activityLevel: "MODERATELY_ACTIVE",
        weightGoal: "LOSE_WEIGHT",
      },
    });

    respond(jsonResponse(SAVED_PROFILE));

    await waitFor(() => expect(auth.finishOnboarding).toHaveBeenCalledTimes(1));
    expect(queryClient.getQueryData(["nutrition-profile"])).toEqual(SAVED_PROFILE);
  });

  it("sends 05 / 12 / 2000, typed from left to right, as 5 December", async () => {
    expectedRequests = 1;
    const respond = pendingResponse();
    await fillAllSteps();
    for (let step = 4; step > 1; step--) {
      await fireEvent.press(screen.getByRole("button", { name: "Back" }));
    }
    const [first, second, third] = screen.getAllByLabelText(/^Birth date,/);
    await fireEvent.changeText(first!, "05");
    await fireEvent.changeText(second!, "12");
    await fireEvent.changeText(third!, "2000");
    for (let step = 1; step < 4; step++) {
      await fireEvent.press(continueButton());
    }

    await fireEvent.press(continueButton());

    expect(requestAt(0).body).toMatchObject({ dateOfBirth: "2000-12-05" });
    respond(jsonResponse(SAVED_PROFILE));
    await waitFor(() => expect(auth.finishOnboarding).toHaveBeenCalledTimes(1));
  });

  it("ignores more taps and Back while saving", async () => {
    expectedRequests = 1;
    const respond = pendingResponse();
    await fillAllSteps();

    await fireEvent.press(continueButton());
    await fireEvent.press(continueButton());
    await fireEvent.press(screen.getByRole("button", { name: "Back" }));

    expect(screen.getByLabelText("Step 4 of 4")).toBeOnTheScreen();
    respond(jsonResponse(SAVED_PROFILE));
    await waitFor(() => expect(auth.finishOnboarding).toHaveBeenCalledTimes(1));
  });

  it("keeps the answers after a failure, and a retry saves them", async () => {
    expectedRequests = 2;
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ status: 500, message: "Internal error" }, 500))
      .mockResolvedValueOnce(jsonResponse(SAVED_PROFILE));
    await fillAllSteps();

    await fireEvent.press(continueButton());

    await waitFor(() =>
      expect(screen.getByText("Something went wrong. Please try again.")).toBeOnTheScreen(),
    );
    expect(auth.finishOnboarding).not.toHaveBeenCalled();
    expect(skipButton()).toBeOnTheScreen();
    expect(screen.getByRole("radio", { name: /^Lose Weight,/ })).toBeChecked();

    await fireEvent.press(continueButton());

    await waitFor(() => expect(auth.finishOnboarding).toHaveBeenCalledTimes(1));
    expect(requestAt(1).body).toEqual(requestAt(0).body);
  });

  it("offers Skip after a failure, which finishes onboarding without another request", async () => {
    expectedRequests = 1;
    fetchMock.mockRejectedValueOnce(new TypeError("Network request failed"));
    await fillAllSteps();
    expect(skipButton()).not.toBeOnTheScreen();

    await fireEvent.press(continueButton());
    await waitFor(() =>
      expect(
        screen.getByText("Can't reach the server. Check your internet connection and try again."),
      ).toBeOnTheScreen(),
    );

    await fireEvent.press(screen.getByRole("button", { name: "Skip for now" }));

    await waitFor(() => expect(auth.finishOnboarding).toHaveBeenCalledTimes(1));
  });

  it("goes back to the step of a field the backend rejected, until it is changed", async () => {
    expectedRequests = 1;
    fetchMock.mockResolvedValueOnce(
      jsonResponse(
        {
          status: 400,
          message: "Validation failed",
          errors: { dateOfBirth: ["User must be at least 18 years old"] },
        },
        400,
      ),
    );
    await fillAllSteps();

    await fireEvent.press(continueButton());

    await waitFor(() => expect(screen.getByLabelText("Step 1 of 4")).toBeOnTheScreen());
    expect(screen.getByText("User must be at least 18 years old")).toBeOnTheScreen();
    expect(continueButton()).toBeDisabled();
    expect(auth.finishOnboarding).not.toHaveBeenCalled();

    await fireEvent.changeText(dayField(), "08");

    await waitFor(() =>
      expect(screen.queryByText("User must be at least 18 years old")).not.toBeOnTheScreen(),
    );
    expect(continueButton()).toBeEnabled();
  });
});

describe("release builds", () => {
  const realDev = __DEV__;

  afterEach(() => {
    (globalThis as unknown as { __DEV__: boolean }).__DEV__ = realDev;
  });

  // Since M-10 the whole flow ships: the steps are no longer development-only.
  it("start the steps from the offer and reach step 4", async () => {
    (globalThis as unknown as { __DEV__: boolean }).__DEV__ = false;

    await openBasics();
    await completeBasics();
    await completeMeasurements();
    await fireEvent.press(screen.getByRole("radio", { name: /^Moderately active,/ }));
    await fireEvent.press(continueButton());

    expect(screen.getByLabelText("Step 4 of 4")).toBeOnTheScreen();
  });
});
