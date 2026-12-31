import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react-native";
import type { ReactNode } from "react";

import { ApiError } from "@/shared/api/errors";
import { NUTRITION_TARGET_QUERY_KEY } from "@/shared/api/query-keys";

import { getNutritionProfile, updateNutritionProfile } from "../../api/profile-api";
import type { NutritionProfile, NutritionProfileAnswers } from "../../api/types";
import {
  nutritionProfileKeys,
  useCheckProfileSaved,
  useNutritionProfileQuery,
  useUpdateNutritionProfileMutation,
} from "../use-nutrition-profile";

jest.mock("../../api/profile-api", () => ({
  getNutritionProfile: jest.fn(),
  updateNutritionProfile: jest.fn(),
}));
const mockedGet = jest.mocked(getNutritionProfile);
const mockedUpdate = jest.mocked(updateNutritionProfile);

const PROFILE: NutritionProfile = {
  userId: 7,
  dateOfBirth: "1995-03-09",
  height: 182,
  weight: 78.4,
  sex: "MALE",
  activityLevel: "MODERATELY_ACTIVE",
  weightGoal: "LOSE_WEIGHT",
  isDefault: false,
};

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
  return { queryClient, wrapper };
}

beforeEach(() => {
  mockedGet.mockReset();
  mockedUpdate.mockReset();
});

describe("useNutritionProfileQuery", () => {
  it("loads the profile under the nutrition-profile key with TanStack's abort signal", async () => {
    mockedGet.mockResolvedValue(PROFILE);
    const { queryClient, wrapper } = setup();

    const { result } = await renderHook(() => useNutritionProfileQuery(), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toEqual(PROFILE);
    expect(mockedGet).toHaveBeenCalledWith(expect.any(AbortSignal));
    expect(queryClient.getQueryData(["nutrition-profile"])).toEqual(PROFILE);
    expect(nutritionProfileKeys.all).toEqual(["nutrition-profile"]);
  });
});

describe("useUpdateNutritionProfileMutation", () => {
  it("puts the response in the cache and invalidates the nutrition target", async () => {
    const updated = { ...PROFILE, weight: 77.25 };
    mockedUpdate.mockResolvedValue(updated);
    const { queryClient, wrapper } = setup();
    queryClient.setQueryData(nutritionProfileKeys.all, PROFILE);
    queryClient.setQueryData(NUTRITION_TARGET_QUERY_KEY, { kcal: 2400 });
    const invalidateSpy = jest.spyOn(queryClient, "invalidateQueries");

    const { result } = await renderHook(() => useUpdateNutritionProfileMutation(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync({ weight: 77.25 });
    });

    expect(mockedUpdate).toHaveBeenCalledWith({ weight: 77.25 });
    expect(queryClient.getQueryData(nutritionProfileKeys.all)).toEqual(updated);
    expect(invalidateSpy).toHaveBeenCalledTimes(1);
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: NUTRITION_TARGET_QUERY_KEY });
    expect(queryClient.getQueryState(NUTRITION_TARGET_QUERY_KEY)?.isInvalidated).toBe(true);
  });

  it("doesn't touch the profile query's own state beyond the new data", async () => {
    mockedUpdate.mockResolvedValue(PROFILE);
    const { queryClient, wrapper } = setup();
    queryClient.setQueryData(nutritionProfileKeys.all, PROFILE);

    const { result } = await renderHook(() => useUpdateNutritionProfileMutation(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync({ height: 182 });
    });

    expect(queryClient.getQueryState(nutritionProfileKeys.all)?.isInvalidated).toBe(false);
  });

  it("leaves the cache unchanged and invalidates nothing when the update fails", async () => {
    const failure = new ApiError({
      kind: "http",
      status: 400,
      message: "Validation failed",
      fieldErrors: { height: ["must be greater than or equal to 120"] },
    });
    mockedUpdate.mockRejectedValue(failure);
    const { queryClient, wrapper } = setup();
    queryClient.setQueryData(nutritionProfileKeys.all, PROFILE);
    queryClient.setQueryData(NUTRITION_TARGET_QUERY_KEY, { kcal: 2400 });
    const invalidateSpy = jest.spyOn(queryClient, "invalidateQueries");

    const { result } = await renderHook(() => useUpdateNutritionProfileMutation(), { wrapper });
    await act(async () => {
      await expect(result.current.mutateAsync({ height: 100 })).rejects.toBe(failure);
    });

    expect(queryClient.getQueryData(nutritionProfileKeys.all)).toEqual(PROFILE);
    expect(invalidateSpy).not.toHaveBeenCalled();
    expect(queryClient.getQueryState(NUTRITION_TARGET_QUERY_KEY)?.isInvalidated).toBe(false);
    await waitFor(() => expect(result.current.error).toBe(failure));
  });
});

/** A promise the test settles by hand, for answers that arrive late. */
function deferred<T>() {
  let resolve: (value: T) => void = () => {};
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

const ANSWERS: NutritionProfileAnswers = {
  dateOfBirth: PROFILE.dateOfBirth,
  height: PROFILE.height,
  weight: PROFILE.weight,
  sex: PROFILE.sex,
  activityLevel: PROFILE.activityLevel,
  weightGoal: PROFILE.weightGoal,
};
const DEFAULT_PROFILE: NutritionProfile = { ...PROFILE, weight: 70, isDefault: true };

describe("requests that overlap a save", () => {
  it("ignores a profile and a target answer from before the save", async () => {
    const oldProfile = deferred<NutritionProfile>();
    const oldTarget = deferred<{ kcal: number }>();
    mockedGet.mockReturnValueOnce(oldProfile.promise);
    mockedUpdate.mockResolvedValue(PROFILE);
    const { queryClient, wrapper } = setup();
    queryClient.setQueryData(nutritionProfileKeys.all, DEFAULT_PROFILE, { updatedAt: 0 });
    queryClient.setQueryData(NUTRITION_TARGET_QUERY_KEY, { kcal: 2000 }, { updatedAt: 0 });
    const { result } = await renderHook(
      () => ({ query: useNutritionProfileQuery(), update: useUpdateNutritionProfileMutation() }),
      { wrapper },
    );
    expect(result.current.query.isFetching).toBe(true);
    const targetRequest = queryClient
      .query({ queryKey: NUTRITION_TARGET_QUERY_KEY, queryFn: () => oldTarget.promise })
      .catch(() => undefined);

    await act(async () => {
      await result.current.update.mutateAsync(ANSWERS);
    });
    // TanStack tells components about new data in a later timer tick, which `act` doesn't await.
    await waitFor(() => expect(result.current.query.data).toEqual(PROFILE));
    await act(async () => {
      oldProfile.resolve(DEFAULT_PROFILE);
      oldTarget.resolve({ kcal: 1 });
      await targetRequest;
    });

    expect(queryClient.getQueryData(nutritionProfileKeys.all)).toEqual(PROFILE);
    expect(result.current.query.data).toEqual(PROFILE);
    expect(queryClient.getQueryData(NUTRITION_TARGET_QUERY_KEY)).toEqual({ kcal: 2000 });
    expect(queryClient.getQueryState(NUTRITION_TARGET_QUERY_KEY)?.isInvalidated).toBe(true);
  });

  it("finishes saving without waiting for a slow target request", async () => {
    mockedUpdate.mockResolvedValue(PROFILE);
    const { wrapper } = setup();
    const loadTarget = jest.fn(() => new Promise<{ kcal: number }>(() => {}));
    const { result } = await renderHook(
      () => {
        useQuery({ queryKey: NUTRITION_TARGET_QUERY_KEY, queryFn: loadTarget });
        return useUpdateNutritionProfileMutation();
      },
      { wrapper },
    );

    await act(async () => {
      await expect(result.current.mutateAsync(ANSWERS)).resolves.toEqual(PROFILE);
    });

    // Loaded at first, and again after the save.
    expect(loadTarget).toHaveBeenCalledTimes(2);
  });
});

describe("useCheckProfileSaved", () => {
  async function check(answers = ANSWERS) {
    const { queryClient, wrapper } = setup();
    queryClient.setQueryData(nutritionProfileKeys.all, DEFAULT_PROFILE);
    queryClient.setQueryData(NUTRITION_TARGET_QUERY_KEY, { kcal: 2000 });
    const { result } = await renderHook(() => useCheckProfileSaved(), { wrapper });
    let saved: boolean | undefined;
    await act(async () => {
      saved = await result.current(answers);
    });
    return { queryClient, saved };
  }

  it("confirms a save the backend has, caches it and refreshes the target", async () => {
    mockedGet.mockResolvedValue(PROFILE);

    const { queryClient, saved } = await check();

    expect(saved).toBe(true);
    expect(mockedGet).toHaveBeenCalledTimes(1);
    expect(mockedGet).toHaveBeenCalledWith(expect.any(AbortSignal), 10_000);
    expect(queryClient.getQueryData(nutritionProfileKeys.all)).toEqual(PROFILE);
    expect(queryClient.getQueryState(NUTRITION_TARGET_QUERY_KEY)?.isInvalidated).toBe(true);
  });

  it("doesn't confirm a profile that is still the default, even with the same values", async () => {
    mockedGet.mockResolvedValue({ ...PROFILE, isDefault: true });

    expect((await check()).saved).toBe(false);
  });

  it("doesn't confirm other answers than the sent ones", async () => {
    mockedGet.mockResolvedValue({ ...PROFILE, weight: 78.41 });

    expect((await check()).saved).toBe(false);
  });

  it("doesn't confirm anything when the check fails, and asks only once", async () => {
    mockedGet.mockRejectedValue(new ApiError({ kind: "network", message: "offline" }));

    const { queryClient, saved } = await check();

    expect(saved).toBe(false);
    expect(mockedGet).toHaveBeenCalledTimes(1);
    expect(queryClient.getQueryData(nutritionProfileKeys.all)).toEqual(DEFAULT_PROFILE);
  });

  it("doesn't reuse a profile request that started before the save", async () => {
    const early = deferred<NutritionProfile>();
    mockedGet.mockReturnValueOnce(early.promise).mockResolvedValueOnce(PROFILE);
    const { queryClient, wrapper } = setup();
    const { result } = await renderHook(
      () => ({ query: useNutritionProfileQuery(), check: useCheckProfileSaved() }),
      { wrapper },
    );

    let saved: boolean | undefined;
    await act(async () => {
      saved = await result.current.check(ANSWERS);
      early.resolve(DEFAULT_PROFILE);
    });

    expect(saved).toBe(true);
    expect(mockedGet).toHaveBeenCalledTimes(2);
    expect(queryClient.getQueryData(nutritionProfileKeys.all)).toEqual(PROFILE);
  });
});
