import { formatBirthDate, formatHeight, formatWeight } from "../format";
import { getProfileInitials } from "../initials";

describe("formatBirthDate", () => {
  it.each([
    ["2000-05-12", "12 May 2000"],
    ["1995-03-09", "9 March 1995"],
    // First and last days: a time zone shift would change them.
    ["2001-01-01", "1 January 2001"],
    ["1999-12-31", "31 December 1999"],
    ["2004-02-29", "29 February 2004"],
  ])("shows %s as %s", (iso, text) => {
    expect(formatBirthDate(iso)).toBe(text);
  });

  it("shows an unexpected value as it is", () => {
    expect(formatBirthDate("2000-13-01")).toBe("2000-13-01");
  });
});

it("adds the units, with decimals only when there are any", () => {
  expect(formatHeight(170)).toBe("170 cm");
  expect(formatWeight(65)).toBe("65 kg");
  expect(formatWeight(65.5)).toBe("65.5 kg");
  expect(formatWeight(65.25)).toBe("65.25 kg");
});

describe("getProfileInitials", () => {
  it.each([
    ["jm.allen@example.com", "J"],
    [" kim@example.com", "K"],
    ["7up@example.com", "7"],
    ["", ""],
  ])("turns %j into %j", (email, initials) => {
    expect(getProfileInitials(email)).toBe(initials);
  });
});
