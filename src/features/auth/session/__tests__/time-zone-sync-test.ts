import { ApiError } from "@/shared/api/errors";

import { updateTimeZone } from "../../api/auth-api";
import { getDeviceTimeZone, type DeviceTimeZone } from "../../lib/time-zone";
import { timeZoneSync } from "../time-zone-sync";

jest.mock("../../api/auth-api", () => ({ updateTimeZone: jest.fn() }));
jest.mock("../../lib/time-zone", () => ({ getDeviceTimeZone: jest.fn() }));

const updateMock = jest.mocked(updateTimeZone);
const deviceMock = jest.mocked(getDeviceTimeZone);

function setDevice(timeZone: string, isFallback = false) {
  deviceMock.mockReturnValue({ timeZone, isFallback } satisfies DeviceTimeZone);
}

/** A request that the test resolves or rejects later. */
function deferredRequest() {
  let resolve!: () => void;
  let reject!: (error: unknown) => void;
  updateMock.mockImplementationOnce(
    () =>
      new Promise<void>((res, rej) => {
        resolve = res;
        reject = rej;
      }),
  );
  return { resolve: () => resolve(), reject: (error: unknown) => reject(error) };
}

function httpError(status: number) {
  return new ApiError({ kind: "http", status, message: `HTTP ${status}` });
}

beforeEach(() => {
  updateMock.mockReset().mockResolvedValue(undefined);
  setDevice("Europe/Amsterdam");
  jest.spyOn(console, "warn").mockImplementation(() => {});
  timeZoneSync.start();
});

afterEach(() => {
  timeZoneSync.stop();
  jest.restoreAllMocks();
});

describe("timeZoneSync", () => {
  it("sends the device zone once, then skips it while it is unchanged", async () => {
    await timeZoneSync.sync();
    await timeZoneSync.sync();

    expect(updateMock).toHaveBeenCalledTimes(1);
    expect(updateMock).toHaveBeenCalledWith("Europe/Amsterdam");
  });

  it("sends again when the device zone changes", async () => {
    await timeZoneSync.sync();
    setDevice("Australia/Perth");
    await timeZoneSync.sync();

    expect(updateMock.mock.calls).toEqual([["Europe/Amsterdam"], ["Australia/Perth"]]);
  });

  it("sends whole-hour Etc/GMT names like any other zone", async () => {
    setDevice("Etc/GMT-3");
    await timeZoneSync.sync();

    expect(updateMock).toHaveBeenCalledWith("Etc/GMT-3");
  });

  it("never sends the UTC fallback, but sends a device that is really on UTC", async () => {
    setDevice("UTC", true);
    await timeZoneSync.sync();
    expect(updateMock).not.toHaveBeenCalled();

    setDevice("UTC");
    await timeZoneSync.sync();
    expect(updateMock).toHaveBeenCalledWith("UTC");
  });

  it("does nothing without a session", async () => {
    timeZoneSync.stop();
    await timeZoneSync.sync();

    expect(updateMock).not.toHaveBeenCalled();
  });

  it("skips the zone the session started with (accepted at registration)", async () => {
    timeZoneSync.start("Europe/Amsterdam");
    await timeZoneSync.sync();
    expect(updateMock).not.toHaveBeenCalled();

    setDevice("Australia/Perth");
    await timeZoneSync.sync();
    expect(updateMock).toHaveBeenCalledWith("Australia/Perth");
  });

  it("shares one request between concurrent syncs of the same zone", async () => {
    const request = deferredRequest();
    const first = timeZoneSync.sync();
    const second = timeZoneSync.sync();
    request.resolve();
    await Promise.all([first, second]);

    expect(updateMock).toHaveBeenCalledTimes(1);
  });

  it("waits for the running request before sending a newer zone", async () => {
    const request = deferredRequest();
    const first = timeZoneSync.sync();
    setDevice("Australia/Perth");
    const second = timeZoneSync.sync();
    expect(updateMock).toHaveBeenCalledTimes(1);

    request.resolve();
    await Promise.all([first, second]);

    expect(updateMock.mock.calls).toEqual([["Europe/Amsterdam"], ["Australia/Perth"]]);
  });

  it.each([
    ["a network error", new ApiError({ kind: "network", message: "offline" })],
    ["a timeout", new ApiError({ kind: "timeout", message: "slow" })],
    ["a 500", httpError(500)],
    ["a 503", httpError(503)],
    ["a 401 that the refresh could not fix", httpError(401)],
    ["a 429", httpError(429)],
    ["an unexpected error", new TypeError("boom")],
  ])("retries the same zone at the next sync after %s", async (_case, error) => {
    updateMock.mockRejectedValueOnce(error);

    await expect(timeZoneSync.sync()).resolves.toBeUndefined();
    await timeZoneSync.sync();

    expect(updateMock).toHaveBeenCalledTimes(2);
    expect(updateMock.mock.calls[1]).toEqual(["Europe/Amsterdam"]);
  });

  it.each([400, 404])(
    "does not resend a zone rejected with %s, but sends a new zone",
    async (status) => {
      updateMock.mockRejectedValueOnce(httpError(status));

      await expect(timeZoneSync.sync()).resolves.toBeUndefined();
      await timeZoneSync.sync();
      expect(updateMock).toHaveBeenCalledTimes(1);

      setDevice("Australia/Perth");
      await timeZoneSync.sync();
      expect(updateMock.mock.calls).toEqual([["Europe/Amsterdam"], ["Australia/Perth"]]);
    },
  );

  it("never rejects when the device zone can't be read", async () => {
    deviceMock.mockImplementation(() => {
      throw new RangeError("no Intl");
    });

    await expect(timeZoneSync.sync()).resolves.toBeUndefined();
    expect(updateMock).not.toHaveBeenCalled();
  });

  it("forgets everything on stop: the next session sends the zone again", async () => {
    await timeZoneSync.sync();
    timeZoneSync.stop();
    timeZoneSync.start();
    await timeZoneSync.sync();

    expect(updateMock).toHaveBeenCalledTimes(2);
  });

  it("forgets a rejected zone on stop", async () => {
    updateMock.mockRejectedValueOnce(httpError(400));
    await timeZoneSync.sync();
    timeZoneSync.stop();
    timeZoneSync.start();
    await timeZoneSync.sync();

    expect(updateMock).toHaveBeenCalledTimes(2);
  });

  it("ignores a late success from the previous session", async () => {
    const oldRequest = deferredRequest();
    const oldSync = timeZoneSync.sync();
    timeZoneSync.stop();
    timeZoneSync.start();

    oldRequest.resolve();
    await oldSync;
    await timeZoneSync.sync();

    // The new session didn't count the old answer: it sent the zone itself.
    expect(updateMock).toHaveBeenCalledTimes(2);
  });

  it("ignores a late 400 from the previous session", async () => {
    const oldRequest = deferredRequest();
    const oldSync = timeZoneSync.sync();
    timeZoneSync.stop();
    timeZoneSync.start();

    oldRequest.reject(httpError(400));
    await oldSync;
    await timeZoneSync.sync();

    expect(updateMock).toHaveBeenCalledTimes(2);
  });

  it("does not let a new session wait for the previous session's request", async () => {
    deferredRequest();
    void timeZoneSync.sync();
    timeZoneSync.stop();
    timeZoneSync.start();

    await timeZoneSync.sync();

    expect(updateMock).toHaveBeenCalledTimes(2);
  });
});
