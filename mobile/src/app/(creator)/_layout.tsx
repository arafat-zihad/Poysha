import { Stack } from "expo-router";
import { ProfileProvider } from "@/features/profile";
import { useSession } from "@/features/session";
import { useReducedMotion } from "@/lib/reduced-motion";
import { colors } from "@/theme";

export const unstable_settings = { anchor: "(tabs)" };

export default function CreatorLayout() {
  const { session } = useSession();
  const reducedMotion = useReducedMotion();
  if (session.state !== "signedIn") return null;
  return (
    <ProfileProvider key={session.account.id} account={session.account} token={session.token}>
      <Stack screenOptions={{ headerShown: false, animation: reducedMotion ? "none" : "default", contentStyle: { backgroundColor: colors.paper } }} />
    </ProfileProvider>
  );
}
