import { useRef, type ComponentRef } from "react";
import { TextInput, View } from "react-native";

import { AppText, type TextVariant } from "@/shared/ui/app-text";
import { TextField } from "@/shared/ui/text-field";

import type { BirthDateParts } from "../lib/validation";

type InputRef = ComponentRef<typeof TextInput>;
type PartName = keyof BirthDateParts;

/** Field order and lengths: DD / MM / YYYY in the whole app (team decision of 2026-12-28). */
const PARTS = [
  { name: "day", placeholder: "DD", maxLength: 2 },
  { name: "month", placeholder: "MM", maxLength: 2 },
  { name: "year", placeholder: "YYYY", maxLength: 4 },
] as const satisfies readonly { name: PartName; placeholder: string; maxLength: number }[];

interface BirthDateInputProps {
  label: string;
  /** Defaults to `body`, as in onboarding. */
  labelVariant?: TextVariant;
  value: BirthDateParts;
  onChange: (value: BirthDateParts) => void;
  /** Called with the field the user leaves. */
  onBlur?: (part: PartName) => void;
  /** Shown under the fields; `undefined` hides it. */
  error?: string;
}

/**
 * Figma "Date of Birth Field" in `551:1608`: the label, 8 above three equal 48-tall fields about 9
 * apart [C]. Typing the last digit of the day or month moves the focus forward (Backspace doesn't
 * move back yet). Only digits are kept. The value stays three strings; the M-05 rules turn them
 * into `YYYY-MM-DD`.
 */
export function BirthDateInput({
  label,
  labelVariant = "body",
  value,
  onChange,
  onBlur,
  error,
}: BirthDateInputProps) {
  const refs = {
    day: useRef<InputRef>(null),
    month: useRef<InputRef>(null),
    year: useRef<InputRef>(null),
  } satisfies Record<PartName, unknown>;

  return (
    <View className="gap-2">
      <AppText variant={labelVariant} tone="contentBody">
        {label}
      </AppText>
      <View className="flex-row gap-[9px]">
        {PARTS.map((part, index) => {
          const next = PARTS[index + 1];
          return (
            <TextField
              key={part.name}
              ref={refs[part.name]}
              value={value[part.name]}
              onChangeText={(text) => {
                const digits = text.replace(/\D/g, "").slice(0, part.maxLength);
                onChange({ ...value, [part.name]: digits });
                if (next && digits.length === part.maxLength) {
                  refs[next.name].current?.focus();
                }
              }}
              onBlur={() => onBlur?.(part.name)}
              placeholder={part.placeholder}
              accessibilityLabel={`Birth date, ${part.name}`}
              keyboardType="number-pad"
              maxLength={part.maxLength}
              returnKeyType={next ? "next" : "done"}
              onSubmitEditing={() => next && refs[next.name].current?.focus()}
              accessibilityHint={error}
              className="flex-1"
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
