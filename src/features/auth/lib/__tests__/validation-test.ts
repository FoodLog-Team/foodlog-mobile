import { normalizeEmail } from "../email";
import {
  createPasswordFormSchema,
  emailFormSchema,
  INVALID_EMAIL_MESSAGE,
  PASSWORD_PATTERN,
} from "../validation";

describe("password rule (same as the backend StrongPasswordValidator)", () => {
  it.each(["Secret#123", "Aa1!aaaa", "Aa1_aaaa", `Aa1!${"a".repeat(28)}`])("accepts %s", (pw) => {
    expect(PASSWORD_PATTERN.test(pw)).toBe(true);
  });

  it.each([
    ["too short", "Aa1!aaa"],
    ["too long (33)", `Aa1!${"a".repeat(29)}`],
    ["no uppercase", "secret#123"],
    ["no lowercase", "SECRET#123"],
    ["no digit", "Secret#abc"],
    ["no special character", "Secret1234"],
    ["whitespace", "Secret #123"],
  ])("rejects a password with %s", (_case, pw) => {
    expect(PASSWORD_PATTERN.test(pw)).toBe(false);
    expect(createPasswordFormSchema.safeParse({ password: pw }).success).toBe(false);
  });
});

describe("email", () => {
  it("normalizes like the backend (trim + lower case)", () => {
    expect(normalizeEmail("  John.Doe@Example.COM ")).toBe("john.doe@example.com");
  });

  it("validates the format and tolerates surrounding spaces", () => {
    expect(emailFormSchema.safeParse({ email: " john@example.com " }).success).toBe(true);
    const result = emailFormSchema.safeParse({ email: "example" });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toBe(INVALID_EMAIL_MESSAGE);
  });
});
