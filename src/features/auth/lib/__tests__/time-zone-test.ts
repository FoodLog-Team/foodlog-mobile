import { getDeviceTimeZone, toBackendTimeZone } from "../time-zone";

// The offset uses the sign of `Date.getTimezoneOffset()`: UTC+3 is -180.
describe("toBackendTimeZone", () => {
  it.each([
    ["Europe/Kyiv", -120],
    ["America/New_York", 300],
    ["America/Argentina/Buenos_Aires", 180],
    ["Asia/Kolkata", -330],
    ["Etc/GMT-3", -180],
    ["UTC", 0],
  ])("keeps the supported name %s", (name, offset) => {
    expect(toBackendTimeZone(name, offset)).toEqual({ timeZone: name, isFallback: false });
  });

  it.each([
    ["GMT+03:00", -180, "Etc/GMT-3"],
    ["GMT+3", -180, "Etc/GMT-3"],
    ["+03:00", -180, "Etc/GMT-3"],
    ["Etc/Unknown", -180, "Etc/GMT-3"],
    [undefined, -180, "Etc/GMT-3"],
    ["", 300, "Etc/GMT+5"],
    [undefined, 300, "Etc/GMT+5"],
    [undefined, -840, "Etc/GMT-14"],
    ["GMT", 0, "UTC"],
  ])("builds a supported name for %s with offset %s", (name, offset, timeZone) => {
    expect(toBackendTimeZone(name, offset)).toEqual({ timeZone, isFallback: false });
  });

  it.each([undefined, "+05:30"])("falls back to UTC for %s at UTC+5:30", (name) => {
    expect(toBackendTimeZone(name, -330)).toEqual({ timeZone: "UTC", isFallback: true });
  });
});

describe("getDeviceTimeZone", () => {
  afterEach(() => jest.restoreAllMocks());

  function mockDevice(timeZone: string | undefined, offset: number) {
    jest
      .spyOn(Intl.DateTimeFormat.prototype, "resolvedOptions")
      .mockReturnValue({ timeZone } as Intl.ResolvedDateTimeFormatOptions);
    jest.spyOn(Date.prototype, "getTimezoneOffset").mockReturnValue(offset);
  }

  it("reads the zone name from the device", () => {
    mockDevice("Europe/Kyiv", -120);

    expect(getDeviceTimeZone()).toEqual({ timeZone: "Europe/Kyiv", isFallback: false });
  });

  it("uses the device offset when there is no zone name", () => {
    mockDevice(undefined, -180);

    expect(getDeviceTimeZone()).toEqual({ timeZone: "Etc/GMT-3", isFallback: false });
  });
});
