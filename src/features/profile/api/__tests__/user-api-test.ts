import { setSessionHandlers } from "@/shared/api/client";

import { getCurrentUserEmail } from "../user-api";

const BASE_URL = "http://test.local/api";

beforeEach(() => {
  process.env.EXPO_PUBLIC_API_URL = BASE_URL;
  setSessionHandlers({
    getAccessToken: async () => "access-jwt",
    refreshAccessToken: async () => null,
  });
});

afterEach(() => {
  setSessionHandlers(null);
});

it("gets the signed-in user's email and drops the rest of the answer", async () => {
  const fetchMock = jest.fn(
    async () =>
      new Response(
        JSON.stringify({ email: "kim@example.com", userNutritionProfile: {}, nutritionTarget: {} }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
  );
  globalThis.fetch = fetchMock;

  await expect(getCurrentUserEmail()).resolves.toBe("kim@example.com");

  expect(fetchMock).toHaveBeenCalledTimes(1);
  expect(fetchMock).toHaveBeenCalledWith(
    `${BASE_URL}/users/me`,
    expect.objectContaining({
      method: "GET",
      headers: expect.objectContaining({ Authorization: "Bearer access-jwt" }),
    }),
  );
});
