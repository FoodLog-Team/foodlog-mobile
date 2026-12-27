import { DailyCalories } from "@/features/nutrition-goals/components/daily-calories";
import { ProfileScreen } from "@/features/profile/screens/profile-screen";

export default function ProfileRoute() {
  return <ProfileScreen dailyCalories={<DailyCalories />} />;
}
