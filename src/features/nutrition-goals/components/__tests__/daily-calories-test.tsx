import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";

import { ApiError } from "@/shared/api/errors";
import { NUTRITION_TARGET_QUERY_KEY } from "@/shared/api/query-keys";

import { getNutritionTarget } from "../../api/nutrition-target-api";
import type { NutritionTarget } from "../../api/types";
import { DailyCalories } from "../daily-calories";

jest.mock("../../api/nutrition-target-api", () => ({ getNutritionTarget: jest.fn() }));
const mockedGet = jest.mocked(getNutritionTarget);

const target = (kcal: number): NutritionTarget => ({
  kcal,
  carbs: 250,
  protein: 100,
  fats: 60,
  targetMode: "RECOMMENDED",
  formulaType: "MIFFLIN_ST_JEOR",
  calculationType: "BASIC",
});
const OFFLINE = new ApiError({ kind: "network", message: "offline" });
const LOAD_ERROR = "Couldn't load your daily calories.";
const UPDATE_ERROR = "Couldn't update your daily calories.";

let queryClient: QueryClient;

async function renderRow() {
  await render(
    <QueryClientProvider client={queryClient}>
      <DailyCalories />
    </QueryClientProvider>,
  );
}

const refresh = () =>
  act(() => queryClient.invalidateQueries({ queryKey: NUTRITION_TARGET_QUERY_KEY }));
const retryButton = () => screen.getByRole("button", { name: "Try again" });

beforeEach(() => {
  mockedGet.mockReset();
  queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
});

describe("DailyCalories", () => {
  it("shows a spinner until the first value is there, then the value", async () => {
    let answer: (value: NutritionTarget) => void = () => {};
    mockedGet.mockReturnValue(
      new Promise((resolve) => {
        answer = resolve;
      }),
    );
    await renderRow();
    expect(screen.getByLabelText("Loading daily calories")).toBeOnTheScreen();

    await act(async () => answer(target(1850)));

    await waitFor(() => expect(screen.getByText("1,850 kcal")).toBeOnTheScreen());
    expect(screen.queryByLabelText("Loading daily calories")).not.toBeOnTheScreen();
  });

  it("offers a retry when the first load fails, without showing a number", async () => {
    mockedGet.mockRejectedValueOnce(OFFLINE).mockResolvedValueOnce(target(1850));
    await renderRow();
    await waitFor(() => expect(screen.getByText(LOAD_ERROR)).toBeOnTheScreen());
    expect(screen.queryByText(/kcal/)).not.toBeOnTheScreen();

    await fireEvent.press(retryButton());

    await waitFor(() => expect(screen.getByText("1,850 kcal")).toBeOnTheScreen());
    expect(screen.queryByText(LOAD_ERROR)).not.toBeOnTheScreen();
  });

  it("keeps the last value when a refresh fails, and a retry updates it", async () => {
    mockedGet
      .mockResolvedValueOnce(target(1850))
      .mockRejectedValueOnce(OFFLINE)
      .mockResolvedValueOnce(target(2100));
    await renderRow();
    await waitFor(() => expect(screen.getByText("1,850 kcal")).toBeOnTheScreen());

    await refresh();
    await waitFor(() => expect(screen.getByText(UPDATE_ERROR)).toBeOnTheScreen());
    expect(screen.getByText("1,850 kcal")).toBeOnTheScreen();

    await fireEvent.press(retryButton());

    await waitFor(() => expect(screen.getByText("2,100 kcal")).toBeOnTheScreen());
    expect(screen.queryByText(UPDATE_ERROR)).not.toBeOnTheScreen();
  });

  it("keeps the value while a refresh runs", async () => {
    mockedGet.mockResolvedValueOnce(target(1850)).mockReturnValueOnce(new Promise(() => {}));
    await renderRow();
    await waitFor(() => expect(screen.getByText("1,850 kcal")).toBeOnTheScreen());

    await act(async () => {
      void queryClient.invalidateQueries({ queryKey: NUTRITION_TARGET_QUERY_KEY });
    });

    expect(mockedGet).toHaveBeenCalledTimes(2);
    expect(screen.getByText("1,850 kcal")).toBeOnTheScreen();
    expect(screen.queryByLabelText("Loading daily calories")).not.toBeOnTheScreen();
  });
});
