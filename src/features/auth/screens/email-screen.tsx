import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "expo-router";
import { Controller, useForm } from "react-hook-form";

import { ApiError, getErrorMessage } from "@/shared/api/errors";
import { Button } from "@/shared/ui/button";
import { TextField } from "@/shared/ui/text-field";

import { AuthScreenLayout } from "../components/auth-screen-layout";
import { useEmailAvailabilityMutation } from "../hooks/use-auth-mutations";
import { normalizeEmail } from "../lib/email";
import { emailFormSchema, INVALID_EMAIL_MESSAGE, type EmailFormValues } from "../lib/validation";

/**
 * Figma "Sign in or create an account" (email-first). A registered email continues to
 * "Welcome back" (login), a new one to "Create a password". Apple/Google sign-in is out of
 * the MVP.
 */
export function EmailScreen() {
  const router = useRouter();
  const availability = useEmailAvailabilityMutation();
  const { control, handleSubmit, setError, formState } = useForm<EmailFormValues>({
    resolver: zodResolver(emailFormSchema),
    mode: "onTouched",
    defaultValues: { email: "" },
  });

  const submitForm = handleSubmit(async ({ email }) => {
    try {
      const { available } = await availability.mutateAsync(email);
      router.push({
        pathname: available ? "/create-password" : "/login",
        params: { email: normalizeEmail(email) },
      });
    } catch (error) {
      const message =
        error instanceof ApiError && error.status === 400
          ? INVALID_EMAIL_MESSAGE
          : getErrorMessage(error);
      setError("email", { message });
    }
  });
  // React Native events do not match the DOM event type of handleSubmit.
  const onSubmit = () => void submitForm();

  return (
    // The Figma title reads "Sing in…"; the typo is fixed here [U].
    <AuthScreenLayout title="Sign in or create an account" onBackPress={() => router.back()}>
      <Controller
        control={control}
        name="email"
        render={({ field, fieldState }) => (
          <TextField
            label="Enter your email"
            placeholder="example@gmail.com"
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={fieldState.error?.message}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            textContentType="emailAddress"
            returnKeyType="next"
            onSubmitEditing={onSubmit}
          />
        )}
      />
      <Button
        label="Continue"
        onPress={onSubmit}
        disabled={!formState.isValid}
        loading={availability.isPending}
      />
    </AuthScreenLayout>
  );
}
