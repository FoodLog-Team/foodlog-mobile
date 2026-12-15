import { zodResolver } from "@hookform/resolvers/zod";
import { Redirect, useLocalSearchParams, useRouter } from "expo-router";
import { Controller, useForm } from "react-hook-form";

import { ApiError, getErrorMessage } from "@/shared/api/errors";
import { Button } from "@/shared/ui/button";
import { TextField } from "@/shared/ui/text-field";

import { AuthScreenLayout } from "../components/auth-screen-layout";
import { useRegisterMutation } from "../hooks/use-auth-mutations";
import {
  createPasswordFormSchema,
  PASSWORD_RULE_TEXT,
  type CreatePasswordFormValues,
} from "../lib/validation";

/** Not designed in Figma [U]. Happens only if the email was registered meanwhile. */
export const EMAIL_TAKEN_MESSAGE = "This email is already in use. Go back and log in instead.";

/** Not designed in Figma [U]. The backend rejected the time zone the app sent. */
export const TIME_ZONE_MESSAGE =
  "We couldn't use your phone's time zone. Check it in your phone's settings and try again.";

/** The backend's message for an unknown zone. This error has no field errors. */
const INVALID_TIME_ZONE = "Invalid timezone";

/**
 * Figma "Create a password": registration for a new email. Figma has one password field,
 * so the API call sends it as both `password` and `confirmPassword`.
 */
export function CreatePasswordScreen() {
  const router = useRouter();
  const { email } = useLocalSearchParams<{ email?: string }>();
  const registerMutation = useRegisterMutation();
  const { control, handleSubmit, setError, formState } = useForm<CreatePasswordFormValues>({
    resolver: zodResolver(createPasswordFormSchema),
    mode: "onTouched",
    defaultValues: { password: "" },
  });

  if (!email) {
    return <Redirect href="/email" />;
  }

  const submitForm = handleSubmit(async ({ password }) => {
    try {
      // On success the session opens and the router guard leaves the auth screens.
      await registerMutation.mutateAsync({ email, password });
    } catch (error) {
      setError("password", { message: registerErrorMessage(error) });
    }
  });
  // React Native events do not match the DOM event type of handleSubmit.
  const onSubmit = () => void submitForm();

  return (
    <AuthScreenLayout title="Create a password" onBackPress={() => router.back()}>
      <Controller
        control={control}
        name="password"
        render={({ field, fieldState }) => (
          <TextField
            label="Enter your password"
            placeholder="password"
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={fieldState.error?.message}
            helperText={PASSWORD_RULE_TEXT}
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="new-password"
            textContentType="newPassword"
            returnKeyType="done"
            onSubmitEditing={onSubmit}
          />
        )}
      />
      <Button
        label="Continue"
        onPress={onSubmit}
        disabled={!formState.isValid}
        loading={registerMutation.isPending}
      />
    </AuthScreenLayout>
  );
}

function registerErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 409) {
      return EMAIL_TAKEN_MESSAGE;
    }
    if (error.status === 400) {
      const { password, email, timezone } = error.fieldErrors;
      if (timezone || error.message === INVALID_TIME_ZONE) {
        return TIME_ZONE_MESSAGE;
      }
      return password?.[0] ?? email?.[0] ?? getErrorMessage(error);
    }
  }
  return getErrorMessage(error);
}
