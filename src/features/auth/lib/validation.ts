import { z } from "zod";

/**
 * Same rule as the backend's `StrongPasswordValidator`: 8–32 characters without whitespace,
 * with a lowercase and an uppercase letter, a digit and a special character.
 */
export const PASSWORD_PATTERN = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[\W_])\S{8,32}$/;

/** Figma helper text on "Create a password". */
export const PASSWORD_RULE_TEXT =
  "At least 8 characters, including uppercase and lowercase letters, a number, and a special character.";

/** Not designed in Figma [U]. */
export const INVALID_EMAIL_MESSAGE = "Enter a valid email address.";

/** Figma error text on "Welcome back, let's continue". */
export const INCORRECT_PASSWORD_MESSAGE = "Incorrect password. Please enter a valid password.";

export const emailFormSchema = z.object({
  email: z
    .string()
    .trim()
    .pipe(z.email({ error: INVALID_EMAIL_MESSAGE })),
});

export const loginFormSchema = z.object({
  password: z.string().min(1, { error: "Enter your password." }),
});

export const createPasswordFormSchema = z.object({
  password: z.string().regex(PASSWORD_PATTERN, { error: PASSWORD_RULE_TEXT }),
});

export type EmailFormValues = z.infer<typeof emailFormSchema>;
export type LoginFormValues = z.infer<typeof loginFormSchema>;
export type CreatePasswordFormValues = z.infer<typeof createPasswordFormSchema>;
