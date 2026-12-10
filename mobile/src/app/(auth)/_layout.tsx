import { Stack } from "expo-router";
import { useReducedMotion } from "@/lib/reduced-motion";
import { colors } from "@/theme";

export const unstable_settings = { anchor: "sign-in" };

export default function AuthLayout() {
  const reducedMotion = useReducedMotion();
  return <Stack screenOptions={{ headerShown: false, animation: reducedMotion ? "none" : "default", contentStyle: { backgroundColor: colors.paper } }} />;
}
