import {
  BIRTH_DATE_MESSAGES,
  CHOOSE_OPTION_MESSAGE,
  createBirthDateSchema,
  createNutritionProfileFormSchema,
  daysInMonth,
  formatIsoDate,
  getChangedFields,
  HEIGHT_MESSAGES,
  heightSchema,
  latestAdultBirthDate,
  localToday,
  personalInfoFormSchema,
  sexSchema,
  toPersonalInfo,
  toPersonalInfoFormInput,
  toUpdateRequest,
  validateBirthDate,
  WEIGHT_MESSAGES,
  weightSchema,
  type CalendarDate,
  type PersonalInfo,
} from "../validation";

const TODAY: CalendarDate = { year: 2026, month: 12, day: 16 };

function birthDate(year: string, month: string, day: string, today = TODAY) {
  return validateBirthDate({ year, month, day }, today);
}

function firstMessage(result: { success: boolean; error?: { issues: { message: string }[] } }) {
  return result.error?.issues[0]?.message;
}

describe("birth date", () => {
  it("accepts someone who turns 18 today and returns YYYY-MM-DD", () => {
    expect(birthDate("2008", "12", "16")).toEqual({ ok: true, value: "2008-12-16" });
  });

  it("rejects someone who turns 18 tomorrow (17 years old)", () => {
    expect(birthDate("2008", "12", "17")).toEqual({
      ok: false,
      message: BIRTH_DATE_MESSAGES.tooYoung,
    });
  });

  it("zero-pads month and day typed with one digit", () => {
    expect(birthDate("2000", "1", "5")).toEqual({ ok: true, value: "2000-01-05" });
  });

  it("trims spaces around each part", () => {
    expect(birthDate(" 1990 ", " 07 ", " 04 ")).toEqual({ ok: true, value: "1990-07-04" });
  });

  describe("29 February birthdays (same rule as Java's LocalDate.minusYears)", () => {
    // 2026 isn't a leap year: on 28 Feb 2026 the latest adult birth date is 28 Feb 2008.
    const feb28 = { year: 2026, month: 2, day: 28 };

    it("moves the boundary to 28 February when the day doesn't exist", () => {
      expect(latestAdultBirthDate({ year: 2026, month: 2, day: 28 })).toEqual({
        year: 2008,
        month: 2,
        day: 28,
      });
      expect(latestAdultBirthDate({ year: 2028, month: 2, day: 29 })).toEqual({
        year: 2010,
        month: 2,
        day: 28,
      });
    });

    it("accepts 28 February 2008 on 28 February 2026", () => {
      expect(birthDate("2008", "02", "28", feb28)).toEqual({ ok: true, value: "2008-02-28" });
    });

    it("rejects 29 February 2008 on 28 February 2026 (turns 18 on 1 March by Java's rule)", () => {
      expect(birthDate("2008", "02", "29", feb28).ok).toBe(false);
    });

    it("accepts 29 February 2008 on 1 March 2026", () => {
      expect(birthDate("2008", "02", "29", { year: 2026, month: 3, day: 1 })).toEqual({
        ok: true,
        value: "2008-02-29",
      });
    });
  });

  it.each([
    ["31 February", "2000", "02", "31"],
    ["29 February in a non-leap year", "2001", "02", "29"],
    ["31 April", "2000", "04", "31"],
    ["month 13", "2000", "13", "01"],
    ["month 0", "2000", "00", "10"],
    ["day 0", "2000", "05", "00"],
    ["letters in the month", "2000", "0a", "10"],
    ["a 3-digit day", "2000", "05", "100"],
  ])("rejects %s as an invalid date", (_case, year, month, day) => {
    expect(birthDate(year, month, day)).toEqual({
      ok: false,
      message: BIRTH_DATE_MESSAGES.invalid,
    });
  });

  it("accepts 29 February in a leap year", () => {
    expect(birthDate("2000", "02", "29")).toEqual({ ok: true, value: "2000-02-29" });
  });

  it.each([
    ["3 digits", "999"],
    ["5 digits", "19900"],
    ["letters", "19x0"],
  ])("rejects a year with %s", (_case, year) => {
    expect(birthDate(year, "01", "01")).toEqual({ ok: false, message: BIRTH_DATE_MESSAGES.year });
  });

  it("rejects a date in the future", () => {
    expect(birthDate("2027", "01", "01")).toEqual({
      ok: false,
      message: BIRTH_DATE_MESSAGES.future,
    });
  });

  it.each([
    ["year", "", "01", "01"],
    ["month", "1990", "", "01"],
    ["day", "1990", "01", " "],
  ])("asks for the date when the %s is empty", (_case, year, month, day) => {
    expect(birthDate(year, month, day)).toEqual({
      ok: false,
      message: BIRTH_DATE_MESSAGES.required,
    });
  });

  it("reads today from the device's local calendar, without UTC conversion", () => {
    // 00:30 local time on 1 January: in UTC it may still be 31 December, the local date wins.
    expect(localToday(new Date(2026, 0, 1, 0, 30))).toEqual({ year: 2026, month: 1, day: 1 });
    expect(localToday(new Date(2026, 11, 31, 23, 59))).toEqual({ year: 2026, month: 12, day: 31 });
  });

  it("reads today again at every validation", () => {
    let today = { year: 2026, month: 12, day: 16 };
    const schema = createBirthDateSchema(() => today);
    const parts = { year: "2008", month: "12", day: "17" };

    expect(schema.safeParse(parts).success).toBe(false);
    today = { year: 2026, month: 12, day: 17 };
    expect(schema.safeParse(parts)).toEqual({ success: true, data: "2008-12-17" });
  });

  it("reports the message on the dateOfBirth field", () => {
    const result = createBirthDateSchema(() => TODAY).safeParse({
      year: "2000",
      month: "02",
      day: "30",
    });
    expect(firstMessage(result)).toBe(BIRTH_DATE_MESSAGES.invalid);
  });
});

describe("height (whole cm, 120–230)", () => {
  it.each([
    ["120", 120],
    ["230", 230],
    [" 175 ", 175],
  ])("accepts %j as %d", (input, expected) => {
    expect(heightSchema.safeParse(input)).toEqual({ success: true, data: expected });
  });

  it.each(["119", "231"])("rejects %s as out of range", (input) => {
    expect(firstMessage(heightSchema.safeParse(input))).toBe(HEIGHT_MESSAGES.range);
  });

  it.each(["170.5", "170,5", "abc", "-170"])("rejects %j as not a whole number", (input) => {
    expect(firstMessage(heightSchema.safeParse(input))).toBe(HEIGHT_MESSAGES.wholeNumber);
  });

  it("asks for a value when empty", () => {
    expect(firstMessage(heightSchema.safeParse("  "))).toBe(HEIGHT_MESSAGES.required);
  });
});

describe("weight (kg, 30–300, at most 2 decimals)", () => {
  it.each([
    ["30", 30],
    ["300", 300],
    ["300.00", 300],
    ["70.5", 70.5],
    ["70,5", 70.5],
    ["65.25", 65.25],
    [" 80 ", 80],
  ])("accepts %j as %d", (input, expected) => {
    expect(weightSchema.safeParse(input)).toEqual({ success: true, data: expected });
  });

  it.each(["29.99", "300.01", "29.9", "301"])("rejects %s as out of range", (input) => {
    expect(firstMessage(weightSchema.safeParse(input))).toBe(WEIGHT_MESSAGES.range);
  });

  it("rejects more than 2 decimals instead of letting the backend round them", () => {
    expect(firstMessage(weightSchema.safeParse("70.555"))).toBe(WEIGHT_MESSAGES.decimals);
  });

  it.each(["7O", "70.", ".5", "70,5,1", "-70"])("rejects %j as not a number", (input) => {
    expect(firstMessage(weightSchema.safeParse(input))).toBe(WEIGHT_MESSAGES.number);
  });

  it("asks for a value when empty", () => {
    expect(firstMessage(weightSchema.safeParse(""))).toBe(WEIGHT_MESSAGES.required);
  });
});

describe("options", () => {
  it("accepts the backend's enum values and asks to choose otherwise", () => {
    expect(sexSchema.safeParse("FEMALE").success).toBe(true);
    expect(firstMessage(sexSchema.safeParse(undefined))).toBe(CHOOSE_OPTION_MESSAGE);
    expect(firstMessage(sexSchema.safeParse("OTHER"))).toBe(CHOOSE_OPTION_MESSAGE);
  });
});

describe("whole form", () => {
  const schema = createNutritionProfileFormSchema(() => TODAY);
  const input = {
    dateOfBirth: { year: "1995", month: "3", day: "9" },
    sex: "MALE",
    height: "182",
    weight: "78,4",
    activityLevel: "MODERATELY_ACTIVE",
    weightGoal: "LOSE_WEIGHT",
  };

  it("turns the answers into one PATCH body with all six fields", () => {
    const result = schema.safeParse(input);
    expect(result.success).toBe(true);
    expect(toUpdateRequest(result.data!)).toEqual({
      dateOfBirth: "1995-03-09",
      sex: "MALE",
      height: 182,
      weight: 78.4,
      activityLevel: "MODERATELY_ACTIVE",
      weightGoal: "LOSE_WEIGHT",
    });
  });

  it("reports each invalid answer on its own field", () => {
    const result = schema.safeParse({ ...input, height: "300", weight: "20", sex: undefined });
    const paths = result.error?.issues.map((issue) => issue.path.join("."));
    expect(paths).toEqual(expect.arrayContaining(["sex", "height", "weight"]));
    expect(paths).not.toContain("dateOfBirth");
  });

  it("reports a birth date problem on the dateOfBirth field", () => {
    const result = schema.safeParse({
      ...input,
      dateOfBirth: { year: "2010", month: "01", day: "01" },
    });
    expect(result.error?.issues).toEqual([
      expect.objectContaining({ path: ["dateOfBirth"], message: BIRTH_DATE_MESSAGES.tooYoung }),
    ]);
  });

  it("accepts the field values the backend's default profile uses", () => {
    // Registration's default profile (25 years, male, 170 cm, 70 kg, sedentary, maintain).
    const result = schema.safeParse({
      dateOfBirth: { year: "2001", month: "12", day: "16" },
      sex: "MALE",
      height: "170",
      weight: "70",
      activityLevel: "SEDENTARY",
      weightGoal: "MAINTAIN_WEIGHT",
    });
    expect(result.success).toBe(true);
  });
});

describe("personal information (M-25)", () => {
  const INFO: PersonalInfo = {
    dateOfBirth: "2000-05-12",
    sex: "FEMALE",
    height: 176,
    weight: 70.5,
  };

  it("takes only the four fields of the profile", () => {
    const profile = {
      ...INFO,
      userId: 7,
      activityLevel: "SEDENTARY",
      weightGoal: "LOSE_WEIGHT",
      isDefault: false,
    } as const;
    expect(toPersonalInfo(profile)).toEqual(INFO);
  });

  it("fills the form with text, keeping leading zeros in the date", () => {
    expect(toPersonalInfoFormInput(INFO)).toEqual({
      dateOfBirth: { day: "12", month: "05", year: "2000" },
      sex: "FEMALE",
      height: "176",
      weight: "70.5",
    });
  });

  it("gives every date back unchanged: no day and month swap, no time zone shift", () => {
    for (const year of [1950, 1999, 2000, 2004]) {
      for (let month = 1; month <= 12; month++) {
        for (let day = 1; day <= daysInMonth(year, month); day++) {
          const info = { ...INFO, dateOfBirth: formatIsoDate({ year, month, day }) };
          expect(personalInfoFormSchema.parse(toPersonalInfoFormInput(info))).toEqual(info);
        }
      }
    }
  });

  it("gives weights with two decimals and whole ones back unchanged", () => {
    for (const weight of [30, 70, 70.5, 70.05, 99.99, 300]) {
      const info = { ...INFO, weight };
      expect(personalInfoFormSchema.parse(toPersonalInfoFormInput(info))).toEqual(info);
    }
  });

  it("finds no change in equal values and leaves unchanged fields out", () => {
    expect(getChangedFields(INFO, { ...INFO })).toStrictEqual({});
    expect(getChangedFields(INFO, { ...INFO, weight: 71 })).toStrictEqual({ weight: 71 });
    expect(
      getChangedFields(INFO, { dateOfBirth: "2000-12-05", sex: "MALE", height: 177, weight: 71 }),
    ).toStrictEqual({ dateOfBirth: "2000-12-05", sex: "MALE", height: 177, weight: 71 });
  });

  it("counts a field with an unknown saved value as changed", () => {
    const { weight: _weight, ...known } = INFO;
    expect(getChangedFields(known, INFO)).toStrictEqual({ weight: 70.5 });
  });
});
