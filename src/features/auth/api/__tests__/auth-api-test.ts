import {
  checkEmailAvailability,
  login,
  logout,
  refreshAccessToken,
  register,
  updateTimeZone,
} from "../auth-api";

const BASE_URL = "http://test.local/api";
let fetchMock: jest.Mock;

beforeEach(() => {
  process.env.EXPO_PUBLIC_API_URL = BASE_URL;
  fetchMock = jest.fn(
    async () =>
      new Response(JSON.stringify({ accessToken: "jwt", available: true }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
  );
  globalThis.fetch = fetchMock;
});

function lastCall() {
  const [url, init] = fetchMock.mock.calls.at(-1) as [
    string,
    RequestInit & { headers: Record<string, string> },
  ];
  return { url, init, body: init.body ? JSON.parse(String(init.body)) : undefined };
}

describe("auth api", () => {
  it("checks availability with the normalized, encoded email", async () => {
    await expect(checkEmailAvailability("  John+Test@Example.com ")).resolves.toEqual(
      expect.objectContaining({ available: true }),
    );
    expect(lastCall().url).toBe(
      `${BASE_URL}/auth/email-availability?email=john%2Btest%40example.com`,
    );
    expect(lastCall().init.method).toBe("GET");
  });

  it("logs in with the normalized email and no Authorization header", async () => {
    await login("John@Example.com", "Secret#123");

    const { url, init, body } = lastCall();
    expect(url).toBe(`${BASE_URL}/auth/login`);
    expect(init.method).toBe("POST");
    expect(body).toEqual({ email: "john@example.com", password: "Secret#123" });
    expect(init.headers.Authorization).toBeUndefined();
  });

  it("registers with confirmPassword equal to the single Figma password and the time zone", async () => {
    await register("new@example.com", "Secret#123", "Europe/Kyiv");

    expect(lastCall().url).toBe(`${BASE_URL}/auth/register`);
    expect(lastCall().body).toEqual({
      email: "new@example.com",
      password: "Secret#123",
      confirmPassword: "Secret#123",
      timezone: "Europe/Kyiv",
    });
  });

  it("updates the time zone with a PUT, an encoded query parameter and no body", async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 200 }));

    await expect(updateTimeZone("Etc/GMT-3")).resolves.toBeUndefined();

    const { url, init } = lastCall();
    expect(url).toBe(`${BASE_URL}/users/me/timezone?timezone=Etc%2FGMT-3`);
    expect(init.method).toBe("PUT");
    expect(init.body).toBeUndefined();
  });

  it("refreshes and logs out with the cookie only (no body, credentials included)", async () => {
    await refreshAccessToken();
    expect(lastCall().url).toBe(`${BASE_URL}/auth/refresh`);
    expect(lastCall().init.body).toBeUndefined();
    expect(lastCall().init.credentials).toBe("include");

    fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }));
    await expect(logout()).resolves.toBeUndefined();
    expect(lastCall().url).toBe(`${BASE_URL}/auth/logout`);
    expect(lastCall().init.method).toBe("POST");
  });
});
