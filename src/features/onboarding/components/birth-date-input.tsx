import { useRef, type ComponentRef } from "react";
import { Controller } from "react-hook-form";
import { TextInput, View } from "react-native";

import { AppText } from "@/shared/ui/app-text";
import { TextField } from "@/shared/ui/text-field";

import { useOnboardingForm } from "./onboarding-form-provider";

type InputRef = ComponentRef<typeof TextInput>;

/** Field order and lengths, as in Figma: MM / DD / YYYY, three equal fields. */
const PARTS = [
  { name: "month", placeholder: "MM", label: "Month", maxLength: 2 },
  { name: "day", placeholder: "DD", label: "Day", maxLength: 2 },
  { name: "year", placeholder: "YYYY", label: "Year", maxLength: 4 },
] as const;

type PartName = (typeof PARTS)[number]["name"];

interface BirthDateInputProps {
  /** Shown under the fields; `undefined` hides it. */
  error?: string;
  /** Called when the user leaves the year field, the last one. */
  onComplete?: () => void;
}

/**
 * Figma "Date of Birth Field" in `551:1608`: the label "Enter your date of birth", 8 above three
 * equal 48-tall fields about 9 apart [C]. Typing the last digit of the month or day moves the
 * focus forward (Backspace doesn't move back yet). Only digits are kept. The value stays three
 * strings; the M-05 rules turn them into `YYYY-MM-DD`.
 */
export function BirthDateInput({ error, onComplete }: BirthDateInputProps) {
  const { control } = useOnboardingForm();
  const refs = {
    month: useRef<InputRef>(null),
    day: useRef<InputRef>(null),
    year: useRef<InputRef>(null),
  } satisfies Record<PartName, unknown>;

  return (
    <View className="gap-2">
      <AppText variant="body" tone="contentBody">
        Enter your date of birth
      </AppText>
      <View className="flex-row gap-[9px]">
        {PARTS.map((part, index) => {
          const next = PARTS[index + 1];
          return (
            <Controller
              key={part.name}
              control={control}
              name={`dateOfBirth.${part.name}`}
              render={({ field }) => (
                <TextField
                  ref={refs[part.name]}
                  value={field.value ?? ""}
                  onChangeText={(text) => {
                    const digits = text.replace(/\D/g, "").slice(0, part.maxLength);
                    field.onChange(digits);
                    if (next && digits.length === part.maxLength) {
                      refs[next.name].current?.focus();
                    }
                  }}
                  onBlur={() => {
                    field.onBlur();
                    if (part.name === "year") {
                      onComplete?.();
                    }
                  }}
                  placeholder={part.placeholder}
                  accessibilityLabel={`Birth date, ${part.label.toLowerCase()}`}
                  keyboardType="number-pad"
                  maxLength={part.maxLength}
                  returnKeyType={next ? "next" : "done"}
                  onSubmitEditing={() => next && refs[next.name].current?.focus()}
                  accessibilityHint={error}
                  className="flex-1"
                />
              )}
            />
          );
        })}
      </View>
      {/* One message for the whole date; the error look of these fields isn't designed [U]. */}
      {error ? (
        <AppText variant="small" tone="danger" accessibilityLiveRegion="polite">
          {error}
        </AppText>
      ) : null}
    </View>
  );
}
