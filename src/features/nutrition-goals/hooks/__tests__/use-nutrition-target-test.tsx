import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react-native";
import type { ReactNode } from "react";

import { ApiError } from "@/shared/api/errors";
import { NUTRITION_TARGET_QUERY_KEY } from "@/shared/api/query-keys";

import {
  calculateRecommendedTarget,
  getNutritionTarget,
  saveCustomTarget,
} from "../../api/nutrition-target-api";
import type { NutritionTarget } from "../../api/types";
import {
  useCalculateRecommendedTargetMutation,
  useCheckTargetSaved,
  useNutritionTargetQuery,
  useSaveCustomTargetMutation,
} from "../use-nutrition-target";

jest.mock("../../api/nutrition-target-api", () => ({
  getNutritionTarget: jest.fn(),
  calculateRecommendedTarget: jest.fn(),
  saveCustomTarget: jest.fn(),
}));
const mockedGet = jest.mocked(getNutritionTarget);
const mockedCalculate = jest.mocked(calculateRecommendedTarget);
const mockedSaveCustom = jest.mocked(saveCustomTarget);

const OLD: NutritionTarget = {
  kcal: 1900,
  carbs: 261,
  protein: 95,
  fats: 53,
  targetMode: "RECOMMENDED",
  formulaType: "MIFFLIN_ST_JEOR",
  calculationType: "BASIC",
};
const RECOMMENDED: NutritionTarget = { ...OLD, kcal: 2200, carbs: 303, protein: 110, fats: 61 };
const MACROS = { carbs: 250, protein: 150, fats: 80 };
const CUSTOM: NutritionTarget = { ...OLD, ...MACROS, kcal: 2320, targetMode: "CUSTOM" };

function setup() {
  // No retries, so failures show at once; no garbage-collection timers, so Jest exits cleanly.
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: Infinity },
      mutations: { retry: false, gcTime: Infinity },
    },
  });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  const cached = () => queryClient.getQueryData(NUTRITION_TARGET_QUERY_KEY);
  return { queryClient, wrapper, cached };
}

/** The query and both mutations together, as a goal screen would use them. */
function useTarget() {
  const calculate = useCalculateRecommendedTargetMutation();
  const saveCustom = useSaveCustomTargetMutation();
  return {
    query: useNutritionTargetQuery(),
    calculate: () => calculate.mutateAsync(),
    saveCustom: () => saveCustom.mutateAsync(MACROS),
  };
}

/** Runs an action and waits until components have it: TanStack notifies them in a later tick. */
async function actAndNotify(action: () => unknown) {
  await act(async () => {
    await action();
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

const MUTATIONS = [
  { name: "calculate", mocked: mockedCalculate, saved: RECOMMENDED },
  { name: "saveCustom", mocked: mockedSaveCustom, saved: CUSTOM },
] as const;

beforeEach(() => {
  mockedGet.mockReset();
  mockedCalculate.mockReset();
  mockedSaveCustom.mockReset();
});

describe("useNutritionTargetQuery", () => {
  it("loads the target under the shared key with TanStack's abort signal", async () => {
    mockedGet.mockResolvedValue(OLD);
    const { wrapper, cached } = setup();

    const { result } = await renderHook(() => useNutritionTargetQuery(), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toEqual(OLD);
    expect(mockedGet).toHaveBeenCalledWith(expect.any(AbortSignal));
    expect(cached()).toEqual(OLD);
  });
});

describe.each(MUTATIONS)("$name mutation", ({ name, mocked, saved }) => {
  it("shows the returned target without another GET", async () => {
    mockedGet.mockResolvedValue(OLD);
    mocked.mockResolvedValue(saved);
    const { wrapper, cached } = setup();
    const { result } = await renderHook(() => useTarget(), { wrapper });
    await waitFor(() => expect(result.current.query.data).toEqual(OLD));

    await actAndNotify(() => result.current[name]());

    expect(cached()).toEqual(saved);
    expect(result.current.query.data).toEqual(saved);
    expect(mockedGet).toHaveBeenCalledTimes(1);
  });

  it.each([
    { when: "a background refresh", loadedBefore: true },
    { when: "the first load", loadedBefore: false },
  ])("cancels $when that is still running, so its old answer is ignored", async (testCase) => {
    const { queryClient, wrapper, cached } = setup();
    if (testCase.loadedBefore) {
      queryClient.setQueryData(NUTRITION_TARGET_QUERY_KEY, OLD);
      await queryClient.invalidateQueries({ queryKey: NUTRITION_TARGET_QUERY_KEY });
    }
    // A GET that ignores the abort and still answers with the old target, as late as we want.
    let answerGet: (target: NutritionTarget) => void = () => {};
    mockedGet.mockImplementation(() => new Promise((resolve) => (answerGet = resolve)));
    mocked.mockResolvedValue(saved);
    const { result } = await renderHook(() => useTarget(), { wrapper });
    await waitFor(() => expect(mockedGet).toHaveBeenCalledTimes(1));
    const signal = mockedGet.mock.calls[0]?.[0];
    expect(signal?.aborted).toBe(false);

    await actAndNotify(() => result.current[name]());
    expect(signal?.aborted).toBe(true);
    expect(cached()).toEqual(saved);

    await actAndNotify(() => answerGet(OLD));

    expect(cached()).toEqual(saved);
    expect(result.current.query.data).toEqual(saved);
    expect(result.current.query).toMatchObject({ status: "success", fetchStatus: "idle" });
    expect(mockedGet).toHaveBeenCalledTimes(1);
  });

  it("leaves the cache and a running GET alone when it fails", async () => {
    const failure = new ApiError({ kind: "http", status: 500, message: "Internal server error" });
    mocked.mockRejectedValue(failure);
    mockedGet.mockImplementation(() => new Promise(() => {}));
    const { queryClient, wrapper, cached } = setup();
    queryClient.setQueryData(NUTRITION_TARGET_QUERY_KEY, OLD);
    await queryClient.invalidateQueries({ queryKey: NUTRITION_TARGET_QUERY_KEY });
    const { result } = await renderHook(() => useTarget(), { wrapper });
    await waitFor(() => expect(mockedGet).toHaveBeenCalledTimes(1));

    await actAndNotify(() => expect(result.current[name]()).rejects.toBe(failure));

    expect(cached()).toEqual(OLD);
    expect(mockedGet.mock.calls[0]?.[0]?.aborted).toBe(false);
    expect(mocked).toHaveBeenCalledTimes(1);
  });
});

it("sends the entered macros", async () => {
  mockedGet.mockResolvedValue(OLD);
  mockedSaveCustom.mockResolvedValue(CUSTOM);
  const { wrapper } = setup();
  const { result } = await renderHook(() => useSaveCustomTargetMutation(), { wrapper });

  await actAndNotify(() => result.current.mutateAsync(MACROS));

  expect(mockedSaveCustom).toHaveBeenCalledWith(MACROS);
});

describe("useCheckTargetSaved", () => {
  async function check(isSaved: (target: NutritionTarget) => boolean) {
    const { queryClient, wrapper, cached } = setup();
    queryClient.setQueryData(NUTRITION_TARGET_QUERY_KEY, OLD);
    mockedGet.mockClear();
    const { result } = await renderHook(() => useCheckTargetSaved(), { wrapper });
    let saved: boolean | undefined;
    await act(async () => {
      saved = await result.current(isSaved);
    });
    return { saved, cached };
  }

  it("loads the target once, with its own time limit, and lets the caller decide", async () => {
    mockedGet.mockResolvedValue(CUSTOM);

    const { saved, cached } = await check((target) => target.targetMode === "CUSTOM");

    expect(saved).toBe(true);
    expect(mockedGet).toHaveBeenCalledTimes(1);
    expect(mockedGet).toHaveBeenCalledWith(expect.any(AbortSignal), 10_000);
    expect(cached()).toEqual(CUSTOM);
  });

  it("doesn't confirm a target the caller rejects", async () => {
    mockedGet.mockResolvedValue(CUSTOM);

    expect((await check((target) => target.targetMode === "RECOMMENDED")).saved).toBe(false);
  });

  it("doesn't confirm anything when the check fails, and asks only once", async () => {
    mockedGet.mockRejectedValue(new ApiError({ kind: "network", message: "offline" }));

    const { saved, cached } = await check(() => true);

    expect(saved).toBe(false);
    expect(mockedGet).toHaveBeenCalledTimes(1);
    expect(cached()).toEqual(OLD);
  });
});
