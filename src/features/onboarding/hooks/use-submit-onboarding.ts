import { useRouter } from "expo-router";
import { useCallback, useRef, useState } from "react";

import { useAuth } from "@/features/auth/hooks/use-auth";
import { useUpdateNutritionProfileMutation } from "@/features/profile/hooks/use-nutrition-profile";
import { toUpdateRequest } from "@/features/profile/lib/validation";
import { ApiError, getErrorMessage } from "@/shared/api/errors";

import { useOnboardingForm } from "../components/onboarding-form-provider";
import { ONBOARDING_STEPS, STEP_FIELDS, STEP_HREFS, type OnboardingStep } from "../lib/steps";

type ProfileField = (typeof STEP_FIELDS)[OnboardingStep][number];

/** Marks an error the backend reported, so the steps can tell it from the client rules. */
export const SERVER_ERROR_TYPE = "server";

export interface SubmitOnboarding {
  /** Sends all six answers in one `PATCH /nutrition-profile`, then finishes onboarding. */
  submit: () => Promise<void>;
  /** Finishes onboarding without sending anything. */
  skip: () => Promise<void>;
  /** A submit or skip is running: the screen shows the spinner and blocks Back. */
  busy: boolean;
  /** Why the last submit failed, shown on step 4 with a retry and Skip. */
  errorMessage?: string;
}

/** The first step, in wizard order, that owns one of `fields`. */
function firstStepWith(fields: readonly string[]): OnboardingStep | undefined {
  return ONBOARDING_STEPS.find((step) =>
    (STEP_FIELDS[step] as readonly string[]).some((field) => fields.includes(field)),
  );
}

function isProfileField(name: string): name is ProfileField {
  return ONBOARDING_STEPS.some((step) => (STEP_FIELDS[step] as readonly string[]).includes(name));
}

/**
 * Saves the onboarding answers (M-09). Continue on the last step calls `submit`: one `PATCH` with
 * all six fields, and only after it succeeds `finishOnboarding()`, so the route guard swaps
 * onboarding for Scan Food. The backend recalculates the target itself; nothing else is called.
 *
 * - One action at a time: a ref ignores a second tap on Continue or Skip before the re-render.
 * - A 400 with field errors puts each message on its field (type `server`) and goes back to the
 *   first step that owns one; the answers stay. Any other failure keeps the user on step 4 with
 *   `errorMessage`, a retry (Continue again) and Skip. A 500 from an extreme profile (BE-03)
 *   saves nothing, because the backend updates profile and target in one transaction, so a retry
 *   with the same answers is safe.
 * - `skip` sends no request: it only ends onboarding.
 */
export function useSubmitOnboarding(): SubmitOnboarding {
  const router = useRouter();
  const { finishOnboarding } = useAuth();
  const { handleSubmit, setError } = useOnboardingForm();
  const { mutateAsync } = useUpdateNutritionProfileMutation();
  const busyRef = useRef(false);
  const [busy, setBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string>();

  const begin = () => {
    if (busyRef.current) {
      return false;
    }
    busyRef.current = true;
    setBusy(true);
    return true;
  };

  // Only failures release the lock. After a success the guard unmounts the onboarding screens.
  const release = () => {
    busyRef.current = false;
    setBusy(false);
  };

  const showFailure = useCallback(
    (error: unknown) => {
      const fields =
        error instanceof ApiError && error.status === 400
          ? Object.entries(error.fieldErrors).filter(([name]) => isProfileField(name))
          : [];
      const step = firstStepWith(fields.map(([name]) => name));
      if (!step) {
        setErrorMessage(getErrorMessage(error));
        return;
      }
      for (const [name, messages] of fields) {
        setError(name as ProfileField, {
          type: SERVER_ERROR_TYPE,
          message: messages[0] ?? getErrorMessage(error),
        });
      }
      setErrorMessage(undefined);
      router.dismissTo(STEP_HREFS[step]);
    },
    [router, setError],
  );

  const submit = async () => {
    if (!begin()) {
      return;
    }
    setErrorMessage(undefined);
    await handleSubmit(
      async (values) => {
        try {
          await mutateAsync(toUpdateRequest(values));
        } catch (error) {
          release();
          showFailure(error);
          return;
        }
        await finishOnboarding();
      },
      (errors) => {
        // The steps validate as the user goes, so this only guards against a stale draft.
        release();
        const step = firstStepWith(Object.keys(errors));
        if (step) {
          router.dismissTo(STEP_HREFS[step]);
        }
      },
    )();
  };

  const skip = async () => {
    if (!begin()) {
      return;
    }
    await finishOnboarding();
  };

  return { submit, skip, busy, errorMessage };
}
