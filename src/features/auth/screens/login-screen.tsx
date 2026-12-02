import { zodResolver } from "@hookform/resolvers/zod";
import { Redirect, useLocalSearchParams, useRouter } from "expo-router";
import { Controller, useForm } from "react-hook-form";

import { ApiError, getErrorMessage } from "@/shared/api/errors";
import { Button } from "@/shared/ui/button";
import { TextField } from "@/shared/ui/text-field";

import { AuthScreenLayout } from "../components/auth-screen-layout";
import { useLoginMutation } from "../hooks/use-auth-mutations";
import {
  INCORRECT_PASSWORD_MESSAGE,
  loginFormSchema,
  type LoginFormValues,
} from "../lib/validation";

/** Figma "Welcome back, let's continue": the password step for a registered email. */
export function LoginScreen() {
  const router = useRouter();
  const { email } = useLocalSearchParams<{ email?: string }>();
  const loginMutation = useLoginMutation();
  const { control, handleSubmit, setError, formState } = useForm<LoginFormValues>({
    resolver: zodResolver(loginFormSchema),
    mode: "onTouched",
    defaultValues: { password: "" },
  });

  if (!email) {
    // Reached without the email step (e.g. a stale deep link).
    return <Redirect href="/email" />;
  }

  const submitForm = handleSubmit(async ({ password }) => {
    try {
      // On success the session opens and the router guard leaves the auth screens.
      await loginMutation.mutateAsync({ email, password });
    } catch (error) {
      // The backend also rejects a password that breaks the strength rule (400). A
      // registered password always meets it, so both cases mean a wrong password.
      const wrongPassword =
        error instanceof ApiError && (error.status === 401 || error.status === 400);
      setError("password", {
        message: wrongPassword ? INCORRECT_PASSWORD_MESSAGE : getErrorMessage(error),
      });
    }
  });
  // React Native events do not match the DOM event type of handleSubmit.
  const onSubmit = () => void submitForm();

  return (
    <AuthScreenLayout title="Welcome back, let's continue" onBackPress={() => router.back()}>
      <Controller
        control={control}
        name="password"
        render={({ field, fieldState }) => (
          <TextField
            label="Enter your password"
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={fieldState.error?.message}
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="current-password"
            textContentType="password"
            returnKeyType="done"
            onSubmitEditing={onSubmit}
          />
        )}
      />
      <Button
        label="Log in"
        onPress={onSubmit}
        disabled={!formState.isValid}
        loading={loginMutation.isPending}
      />
    </AuthScreenLayout>
  );
}
