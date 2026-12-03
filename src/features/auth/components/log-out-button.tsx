import { useRouter } from "expo-router";

import { Button } from "@/shared/ui/button";

/** Figma Profile "Log out" button. Opens the confirmation screen. */
export function LogOutButton() {
  const router = useRouter();

  return <Button label="Log out" variant="secondary" onPress={() => router.push("/log-out")} />;
}
