import { View } from "react-native";

import { AppText } from "@/shared/ui/app-text";
import { InlineError } from "@/shared/ui/inline-error";

import { useCurrentUserEmailQuery } from "../hooks/use-current-user-email";
import { getProfileInitials } from "../lib/initials";

/**
 * Avatar with the initials and the email under it, the same in both Figma designs (`992:2431`,
 * `1832:5849`): a 92 circle in Gray 30 with H2 text, then the email 16 below [C]. The email loads
 * on its own, so a failure here doesn't affect the rest of Profile.
 */
export function ProfileIdentity() {
  const { data: email, isError, isFetching, refetch } = useCurrentUserEmailQuery();

  return (
    <View className="items-center gap-4">
      <View
        // Decorative: the email right below says who is signed in.
        accessible={false}
        importantForAccessibility="no-hide-descendants"
        accessibilityElementsHidden
        className="size-[92px] items-center justify-center rounded-full bg-content-muted p-2"
        testID="profile-avatar"
      >
        <AppText variant="h2" tone="onPrimary" maxFontSizeMultiplier={1.5} className="text-center">
          {email ? getProfileInitials(email) : ""}
        </AppText>
      </View>
      {isError && !email ? (
        <InlineError
          message="Couldn't load your email."
          onRetry={() => void refetch()}
          retrying={isFetching}
        />
      ) : (
        <AppText variant="bodySecondary" tone="contentSecondary" className="text-center">
          {email ?? ""}
        </AppText>
      )}
    </View>
  );
}
