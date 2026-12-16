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

import { BasicsStepScreen } from "../screens/basics-step-screen";
import { MeasurementsStepScreen } from "../screens/measurements-step-screen";
import { OnboardingPlaceholderScreen } from "../screens/onboarding-placeholder-screen";

const auth: AuthContextValue = {
  status: "signedIn",
  needsOnboarding: true,
  signIn: jest.fn(),
  finishOnboarding: jest.fn(),
  signOut: jest.fn(),
};

function TestRoot({ children }: { children?: ReactNode }) {
  return <AuthContext.Provider value={auth}>{children ?? <Slot />}</AuthContext.Provider>;
}

// The real onboarding layout (with the form draft) and screens.
const routes = {
  _layout: () => <TestRoot />,
  "(onboarding)/_layout": OnboardingLayout,
  "(onboarding)/index": OnboardingPlaceholderScreen,
  "(onboarding)/basics": BasicsStepScreen,
  "(onboarding)/measurements": MeasurementsStepScreen,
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
  await fireEvent.changeText(monthField(), parts.month);
  await fireEvent.changeText(dayField(), parts.day);
  await fireEvent.changeText(yearField(), parts.year);
}

async function openBasics() {
  await renderRouter(routes, { initialUrl: "/" });
  await fireEvent.press(screen.getByRole("button", { name: "Start setup (dev)" }));
  expect(screen.getByLabelText("Step 1 of 4")).toBeOnTheScreen();
}

async function completeBasics() {
  await typeBirthDate({ month: "03", day: "09", year: "1995" });
  await fireEvent.press(screen.getByRole("radio", { name: "Female" }));
  await fireEvent.press(continueButton());
  expect(screen.getByLabelText("Step 2 of 4")).toBeOnTheScreen();
}

let fetchMock: jest.Mock;

beforeEach(() => {
  fetchMock = jest.fn();
  globalThis.fetch = fetchMock;
});

afterEach(() => {
  // M-07 sends nothing: the profile is saved in M-09.
  expect(fetchMock).not.toHaveBeenCalled();
});

describe("onboarding entry (development only)", () => {
  it("starts the steps from the temporary entry screen", async () => {
    await openBasics();

    expect(screen.getByText("Your date of birth and sex")).toBeOnTheScreen();
  });
});

describe("step 1: date of birth and sex", () => {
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

    await fireEvent.changeText(monthField(), "0a7");
    expect(monthField()).toHaveDisplayValue("07");
    expect(focus.mock.contexts.at(-1)).toMatchObject({
      props: expect.objectContaining({ accessibilityLabel: "Birth date, day" }),
    });

    await fireEvent.changeText(dayField(), "15");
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

  it("returns to the entry after step 2 and keeps every answer when starting again", async () => {
    await openBasics();
    await completeBasics();
    await fireEvent.changeText(screen.getByLabelText("Enter your weight"), "70,5");
    await fireEvent.changeText(screen.getByLabelText("Enter your height"), "176");

    await fireEvent.press(continueButton());
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Start setup (dev)" })).toBeOnTheScreen(),
    );

    await fireEvent.press(screen.getByRole("button", { name: "Start setup (dev)" }));
    expect(yearField()).toHaveDisplayValue("1995");
    await fireEvent.press(continueButton());
    expect(screen.getByLabelText("Enter your weight")).toHaveDisplayValue("70,5");
    expect(screen.getByLabelText("Enter your height")).toHaveDisplayValue("176");
  });
});

describe("release builds", () => {
  const realDev = __DEV__;

  afterEach(() => {
    (globalThis as unknown as { __DEV__: boolean }).__DEV__ = realDev;
  });

  it("don't offer the unfinished steps and don't open them by URL", async () => {
    (globalThis as unknown as { __DEV__: boolean }).__DEV__ = false;

    await renderRouter(routes, { initialUrl: "/basics" });

    expect(screen.queryByText("Your date of birth and sex")).not.toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Continue to the app" })).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Start setup (dev)" })).not.toBeOnTheScreen();
  });
});
