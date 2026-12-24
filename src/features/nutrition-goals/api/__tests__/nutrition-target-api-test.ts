import { setSessionHandlers } from "@/shared/api/client";
import { ApiError } from "@/shared/api/errors";

import {
  calculateRecommendedTarget,
  getNutritionTarget,
  saveCustomTarget,
} from "../nutrition-target-api";
import type { NutritionTarget } from "../types";

const BASE_URL = "http://test.local/api";

const RECOMMENDED: NutritionTarget = {
  kcal: 2200,
  carbs: 303,
  protein: 110,
  fats: 61,
  targetMode: "RECOMMENDED",
  formulaType: "MIFFLIN_ST_JEOR",
  calculationType: "BASIC",
};

const CUSTOM: NutritionTarget = {
  ...RECOMMENDED,
  kcal: 2320,
  carbs: 250,
  protein: 150,
  fats: 80,
  targetMode: "CUSTOM",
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
  fetchMock = jest.fn(async () => jsonResponse(RECOMMENDED));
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

describe("getNutritionTarget", () => {
  it("gets the target with the access token and no body", async () => {
    await expect(getNutritionTarget()).resolves.toEqual(RECOMMENDED);

    const { url, init } = lastCall();
    expect(url).toBe(`${BASE_URL}/nutrition-target`);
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

    const request = getNutritionTarget(controller.signal);
    controller.abort();

    await expect(request).rejects.toMatchObject({ kind: "aborted" });
  });
});

describe("calculateRecommendedTarget", () => {
  it("posts the supported formula and calculation and returns the new target", async () => {
    await expect(calculateRecommendedTarget()).resolves.toEqual(RECOMMENDED);

    const { url, init, body } = lastCall();
    expect(url).toBe(`${BASE_URL}/nutrition-target/recommendations`);
    expect(init.method).toBe("POST");
    expect(init.headers["Content-Type"]).toBe("application/json");
    expect(init.headers.Authorization).toBe("Bearer access-jwt");
    expect(body).toEqual({ formulaType: "MIFFLIN_ST_JEOR", calculationType: "BASIC" });
  });
});

describe("saveCustomTarget", () => {
  it("puts the three macros, named as the backend names them, and returns the new target", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(CUSTOM));

    await expect(saveCustomTarget({ carbs: 250, protein: 150, fats: 80 })).resolves.toEqual(CUSTOM);

    const { url, init, body } = lastCall();
    expect(url).toBe(`${BASE_URL}/nutrition-target/custom`);
    expect(init.method).toBe("PUT");
    expect(init.headers["Content-Type"]).toBe("application/json");
    expect(init.headers.Authorization).toBe("Bearer access-jwt");
    expect(body).toEqual({ carbs: 250, protein: 150, fats: 80 });
  });

  it("turns a backend validation error into an ApiError with field errors", async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse(
        {
          status: 400,
          message: "Validation failed",
          errors: { fats: ["must be less than or equal to 500"] },
          timestamp: "2026-12-24T10:00:00Z",
        },
        400,
      ),
    );

    const error = await saveCustomTarget({ carbs: 250, protein: 150, fats: 501 }).catch(
      (caught: unknown) => caught,
    );

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      kind: "http",
      status: 400,
      fieldErrors: { fats: ["must be less than or equal to 500"] },
    });
  });
});

// BE-03: the backend answers a target outside 800–8000 kcal with a 500.
it.each([
  ["calculateRecommendedTarget", () => calculateRecommendedTarget()],
  ["saveCustomTarget", () => saveCustomTarget({ carbs: 1, protein: 1, fats: 1 })],
])("%s passes a 500 on as an ApiError and sends the request only once", async (_name, send) => {
  fetchMock.mockResolvedValueOnce(
    jsonResponse(
      { status: 500, message: "Internal server error", timestamp: "2026-12-24T10:00:00Z" },
      500,
    ),
  );

  await expect(send()).rejects.toMatchObject({ kind: "http", status: 500, fieldErrors: {} });
  expect(fetchMock).toHaveBeenCalledTimes(1);
});
