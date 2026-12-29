import { zodResolver } from "@hookform/resolvers/zod";
import { useRef, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { Keyboard } from "react-native";

import { ApiError, getErrorMessage } from "@/shared/api/errors";

import type { NutritionProfile } from "../api/types";
import { isSaveUncertain } from "../lib/save-result";
import {
  getChangedFields,
  personalInfoFormSchema,
  toPersonalInfo,
  toPersonalInfoFormInput,
  type PersonalInfo,
  type PersonalInfoFormInput,
} from "../lib/validation";
import { useCheckProfileSaved, useUpdateNutritionProfileMutation } from "./use-nutrition-profile";

type PersonalInfoField = keyof PersonalInfo;

const FIELDS: readonly PersonalInfoField[] = ["dateOfBirth", "sex", "height", "weight"];

/** Marks an error the backend reported. It shows at once and stays until its field changes. */
const SERVER_ERROR_TYPE = "server";

/**
 * The form of "Personal information" (M-25). It starts with `profile` as it is when the screen
 * opens; a later refetch changes neither the fields nor the comparison. So `save` sends only what
 * the user changed and never writes back a value that another device replaced meanwhile.
 *
 * A save with an uncertain result (e.g. a timeout) is checked once, like in Set Goal. If it stays
 * unconfirmed, nobody knows which value the backend has, so the sent fields count as changed until
 * a save succeeds: the user can always save again, even after typing the old value back.
 */
export function usePersonalInfoForm(profile: NutritionProfile) {
  const [known, setKnown] = useState<Partial<PersonalInfo>>(() => toPersonalInfo(profile));
  const form = useForm<PersonalInfoFormInput, unknown, PersonalInfo>({
    resolver: zodResolver(personalInfoFormSchema),
    mode: "onChange",
    defaultValues: toPersonalInfoFormInput(toPersonalInfo(profile)),
  });
  const { control, setError } = form;
  const { errors, touchedFields } = form.formState;
  const values = useWatch({ control });
  const { mutateAsync } = useUpdateNutritionProfileMutation();
  const checkProfileSaved = useCheckProfileSaved();
  const busyRef = useRef(false);
  const [busy, setBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string>();

  const parsed = personalInfoFormSchema.safeParse(values);
  const changes = parsed.success ? getChangedFields(known, parsed.data) : null;
  const hasChanges = changes !== null && Object.keys(changes).length > 0;

  // The date's message shows once all three parts are typed, too, as in onboarding: a disabled
  // button then always comes with a reason (e.g. under 18).
  const { day, month, year } = values.dateOfBirth ?? {};
  const dateTyped = Boolean(day && month && year?.length === 4);
  const messageFor = (field: PersonalInfoField): string | undefined => {
    const error = errors[field];
    const visible =
      error?.type === SERVER_ERROR_TYPE ||
      Boolean(touchedFields[field]) ||
      (field === "dateOfBirth" && dateTyped);
    return visible ? error?.message : undefined;
  };

  const showFailure = (error: unknown) => {
    const rejected = FIELDS.flatMap((field) => {
      const message = error instanceof ApiError ? error.fieldErrors[field]?.[0] : undefined;
      return message ? [{ field, message }] : [];
    });
    for (const { field, message } of rejected) {
      setError(field, { type: SERVER_ERROR_TYPE, message });
    }
    if (rejected.length === 0) {
      setErrorMessage(getErrorMessage(error));
    }
  };

  /** Sends the changed fields in one `PATCH`. Resolves `true` when they are saved. */
  const save = async (): Promise<boolean> => {
    // The ref ignores a second tap before the re-render.
    if (!changes || !hasChanges || busyRef.current) {
      return false;
    }
    busyRef.current = true;
    setBusy(true);
    setErrorMessage(undefined);
    Keyboard.dismiss();
    try {
      await mutateAsync(changes);
      return true;
    } catch (error) {
      if (isSaveUncertain(error)) {
        if (await checkProfileSaved(changes)) {
          return true;
        }
        setKnown((current) =>
          Object.fromEntries(Object.entries(current).filter(([field]) => !(field in changes))),
        );
      }
      busyRef.current = false;
      setBusy(false);
      showFailure(error);
      return false;
    }
  };

  return {
    control,
    messageFor,
    /** Something differs from the saved profile, or can't be saved as it is. */
    hasUnsavedChanges: changes === null || hasChanges,
    canSave: hasChanges && Object.keys(errors).length === 0,
    save,
    /** A save is running. Stays `true` after a success, because the screen closes. */
    busy,
    errorMessage,
  };
}
