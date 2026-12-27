import { setSessionHandlers } from "@/shared/api/client";
import { ApiError } from "@/shared/api/errors";

import { getNutritionProfile, updateNutritionProfile } from "../profile-api";
import type { NutritionProfile } from "../types";

const BASE_URL = "http://test.local/api";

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

let fetchMock: jest.Mock;

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function lastCall() {
  const [url, init] = fetchMock.mock.calls.at(-1) as [
    string,
    RequestInit & { headers: Record<string, string> },
  ];
  return { url, init, body: init.body ? JSON.parse(String(init.body)) : undefined };
}

beforeEach(() => {
  process.env.EXPO_PUBLIC_API_URL = BASE_URL;
  fetchMock = jest.fn(async () => jsonResponse(PROFILE));
  globalThis.fetch = fetchMock;
  // The real client attaches the token; nothing in this feature handles tokens itself.
  setSessionHandlers({
    getAccessToken: async () => "access-jwt",
    refreshAccessToken: async () => null,
  });
});

afterEach(() => {
  setSessionHandlers(null);
});

describe("nutrition profile api", () => {
  it("gets the profile with the access token and no body", async () => {
    await expect(getNutritionProfile()).resolves.toEqual(PROFILE);

    const { url, init } = lastCall();
    expect(url).toBe(`${BASE_URL}/nutrition-profile`);
    expect(init.method).toBe("GET");
    expect(init.body).toBeUndefined();
    expect(init.headers.Authorization).toBe("Bearer access-jwt");
  });

  it("passes the caller's abort signal on to the request", async () => {
    const controller = new AbortController();
    // Like a real fetch: rejects at once when the signal is already aborted, otherwise on abort.
    // (`apiRequest` awaits the token first, so the abort below can happen before fetch runs.)
    fetchMock.mockImplementationOnce(
      (_url: string, init: RequestInit) =>
        new Promise((_resolve, reject) => {
          if (init.signal?.aborted) {
            reject(new Error("aborted"));
            return;
          }
          init.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        }),
    );

    const request = getNutritionProfile(controller.signal);
    controller.abort();

    await expect(request).rejects.toMatchObject({ kind: "aborted" });
  });

  it("patches only the given fields as JSON and returns the updated profile", async () => {
    const updated = { ...PROFILE, weight: 77.25 };
    fetchMock.mockResolvedValueOnce(jsonResponse(updated));

    await expect(updateNutritionProfile({ weight: 77.25 })).resolves.toEqual(updated);

    const { url, init, body } = lastCall();
    expect(url).toBe(`${BASE_URL}/nutrition-profile`);
    expect(init.method).toBe("PATCH");
    expect(init.headers["Content-Type"]).toBe("application/json");
    expect(init.headers.Authorization).toBe("Bearer access-jwt");
    expect(body).toEqual({ weight: 77.25 });
  });

  it("leaves out fields that are undefined", async () => {
    await updateNutritionProfile({ height: 175, sex: undefined, weightGoal: "GAIN_WEIGHT" });

    expect(lastCall().body).toEqual({ height: 175, weightGoal: "GAIN_WEIGHT" });
    expect(Object.keys(lastCall().body)).toEqual(["height", "weightGoal"]);
  });

  it("sends all six fields when all are given", async () => {
    const { userId: _userId, ...allFields } = PROFILE;

    await updateNutritionProfile(allFields);

    expect(lastCall().body).toEqual(allFields);
  });

  it("turns a backend validation error into an ApiError with field errors", async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse(
        {
          status: 400,
          message: "Validation failed",
          errors: { dateOfBirth: ["User must be at least 18 years old"] },
          timestamp: "2026-12-16T10:00:00Z",
        },
        400,
      ),
    );

    const error = await updateNutritionProfile({ dateOfBirth: "2010-01-01" }).catch(
      (caught: unknown) => caught,
    );

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      kind: "http",
      status: 400,
      fieldErrors: { dateOfBirth: ["User must be at least 18 years old"] },
    });
  });
});
