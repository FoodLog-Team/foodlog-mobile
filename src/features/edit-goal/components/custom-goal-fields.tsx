import { Controller, type Control } from "react-hook-form";
import { View } from "react-native";

import type { CustomNutritionTargetRequest } from "@/features/nutrition-goals/api/types";
import type { CustomTargetFormInput } from "@/features/nutrition-goals/lib/validation";
import { TextField } from "@/shared/ui/text-field";

import type { CustomGoalField } from "../hooks/use-custom-goal-form";

const FIELDS: readonly { name: CustomGoalField; label: string }[] = [
  { name: "protein", label: "Protein" },
  { name: "fats", label: "Fat" },
  { name: "carbs", label: "Carbs" },
];

interface CustomGoalFieldsProps {
  control: Control<CustomTargetFormInput, unknown, CustomNutritionTargetRequest>;
  messageFor: (field: CustomGoalField) => string | undefined;
}

/**
 * The Custom goal, Figma `2066:5887` (read on 2026-12-30): three fields in whole grams, 16 apart
 * [C]. Label gap (8) and text size (16) follow the app's other fields; Figma has 4 and 15 here.
 */
export function CustomGoalFields({ control, messageFor }: CustomGoalFieldsProps) {
  return (
    <View className="gap-4">
      {FIELDS.map(({ name, label }) => (
        <Controller
          key={name}
          control={control}
          name={name}
          render={({ field }) => (
            <TextField
              label={label}
              labelVariant="h4"
              suffix="g"
              keyboardType="number-pad"
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              error={messageFor(name)}
            />
          )}
        />
      ))}
    </View>
  );
}
