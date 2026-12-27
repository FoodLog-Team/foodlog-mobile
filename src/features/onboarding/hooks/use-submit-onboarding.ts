import { useRouter } from "expo-router";
import { useCallback, useRef, useState } from "react";

import {
  useCheckProfileSaved,
  useUpdateNutritionProfileMutation,
} from "@/features/profile/hooks/use-nutrition-profile";
import { isSaveUncertain } from "@/features/profile/lib/save-result";
import { toUpdateRequest } from "@/features/profile/lib/validation";
import { ApiError, getErrorMessage } from "@/shared/api/errors";

import { useOnboardingFlow, useOnboardingForm } from "../components/onboarding-form-provider";
import { ONBOARDING_STEPS, STEP_FIELDS, type OnboardingStep } from "../lib/steps";

type ProfileField = (typeof STEP_FIELDS)[OnboardingStep][number];

/** Marks an error the backend reported, so the steps can tell it from the client rules. */
export const SERVER_ERROR_TYPE = "server";

export interface SubmitOnboarding {
  /** Sends all six answers in one `PATCH /nutrition-profile`, then finishes the flow. */
  submit: () => Promise<void>;
  /** Leaves the flow without sending anything. Only when the flow can be skipped. */
  skip?: () => Promise<void>;
  /** A submit or skip is running: the screen shows the spinner and blocks Back. */
  busy: boolean;
  /** Why the last submit failed, shown on step 4 with a retry. */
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
 * all six fields, and only after it succeeds the flow's `onFinish`: after registration the route
 * guard then swaps onboarding for Scan Food, after Set Goal Profile opens again. The backend
 * recalculates the target itself.
 *
 * - One action at a time: a ref ignores a second tap on Continue or Skip before the re-render.
 * - A 400 with field errors puts each message on its field (type `server`) and goes back to the
 *   first step that owns one; the answers stay. Any other failure keeps the user on step 4 with
 *   `errorMessage`, a retry and, if the flow has one, Skip. A 500 from an extreme profile (BE-03)
 *   saves nothing, because the backend updates profile and target in one transaction, so a retry
 *   with the same answers is safe.
 * - With `verifyLostSave`, a failure that may still have saved the profile (e.g. a timeout) is
 *   checked once before it is shown. If the backend has the same answers, the save counts as done.
 * - `skip` sends no request: it only ends the flow.
 */
export function useSubmitOnboarding(): SubmitOnboarding {
  const router = useRouter();
  const { hrefs, onFinish, onSkip, verifyLostSave } = useOnboardingFlow();
  const { handleSubmit, setError } = useOnboardingForm();
  const { mutateAsync } = useUpdateNutritionProfileMutation();
  const checkProfileSaved = useCheckProfileSaved();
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

  // Only failures release the lock. After a success the flow closes and unmounts.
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
      router.dismissTo(hrefs[step]);
    },
    [hrefs, router, setError],
  );

  const submit = async () => {
    if (!begin()) {
      return;
    }
    setErrorMessage(undefined);
    await handleSubmit(
      async (values) => {
        const answers = toUpdateRequest(values);
        try {
          await mutateAsync(answers);
        } catch (error) {
          const saved =
            verifyLostSave && isSaveUncertain(error) && (await checkProfileSaved(answers));
          if (!saved) {
            release();
            showFailure(error);
            return;
          }
        }
        await onFinish();
      },
      (errors) => {
        // The steps validate as the user goes, so this only guards against a stale draft.
        release();
        const step = firstStepWith(Object.keys(errors));
        if (step) {
          router.dismissTo(hrefs[step]);
        }
      },
    )();
  };

  const skip =
    onSkip &&
    (async () => {
      if (!begin()) {
        return;
      }
      await onSkip();
    });

  return { submit, skip, busy, errorMessage };
}
