import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react-native";
import type { ReactNode } from "react";

import { ApiError } from "@/shared/api/errors";

import { getNutritionProfile, updateNutritionProfile } from "../../api/profile-api";
import type { NutritionProfile } from "../../api/types";
import {
  nutritionProfileKeys,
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
};

/** A target query as M-12 will cache it; its key starts with "nutrition-target". */
const TARGET_KEY = ["nutrition-target", "current"];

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
    queryClient.setQueryData(TARGET_KEY, { kcal: 2400 });
    const invalidateSpy = jest.spyOn(queryClient, "invalidateQueries");

    const { result } = await renderHook(() => useUpdateNutritionProfileMutation(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync({ weight: 77.25 });
    });

    expect(mockedUpdate).toHaveBeenCalledWith({ weight: 77.25 });
    expect(queryClient.getQueryData(nutritionProfileKeys.all)).toEqual(updated);
    expect(invalidateSpy).toHaveBeenCalledTimes(1);
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ["nutrition-target"] });
    // The prefix matches every target query, whatever M-12 adds after "nutrition-target".
    expect(queryClient.getQueryState(TARGET_KEY)?.isInvalidated).toBe(true);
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
    queryClient.setQueryData(TARGET_KEY, { kcal: 2400 });
    const invalidateSpy = jest.spyOn(queryClient, "invalidateQueries");

    const { result } = await renderHook(() => useUpdateNutritionProfileMutation(), { wrapper });
    await act(async () => {
      await expect(result.current.mutateAsync({ height: 100 })).rejects.toBe(failure);
    });

    expect(queryClient.getQueryData(nutritionProfileKeys.all)).toEqual(PROFILE);
    expect(invalidateSpy).not.toHaveBeenCalled();
    expect(queryClient.getQueryState(TARGET_KEY)?.isInvalidated).toBe(false);
    await waitFor(() => expect(result.current.error).toBe(failure));
  });
});
