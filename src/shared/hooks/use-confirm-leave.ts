import { usePreventRemove } from "expo-router";
import { useState } from "react";
import { Alert } from "react-native";

interface ConfirmLeaveOptions {
  hasUnsavedChanges: boolean;
  /** A save is running: the screen can't be left, and nothing is asked. */
  busy: boolean;
}

/**
 * Asks "Discard changes?" before the user leaves a screen with unsaved changes (texts approved by
 * the team; not designed in Figma [U]). Covers every way out: header arrow, Android Back, iOS swipe
 * and navigation from code. The route guards are exempt, so a session that ends opens Welcome
 * without asking.
 *
 * Returns `allowLeaving`. Call it after a successful save, right before navigating away; otherwise
 * the screen would still ask.
 */
export function useConfirmLeave({ hasUnsavedChanges, busy }: ConfirmLeaveOptions): () => void {
  const [leaving, setLeaving] = useState(false);

  const liftProtection = usePreventRemove(!leaving && (busy || hasUnsavedChanges), ({ repeat }) => {
    if (busy) {
      return;
    }
    Alert.alert("Discard changes?", "Your changes haven't been saved.", [
      { text: "Keep editing", style: "cancel" },
      {
        text: "Discard",
        style: "destructive",
        onPress: () => {
          setLeaving(true);
          repeat();
        },
      },
    ]);
  });

  return () => {
    setLeaving(true);
    liftProtection();
  };
}
