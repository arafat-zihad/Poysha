import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { Button, Loading, PageHeading, Screen, Status } from "@/components/ui";
import { SessionProvider, useSession } from "@/features/session";
import { useReducedMotion } from "@/lib/reduced-motion";
import { colors } from "@/theme";

function Navigation() {
  const { session, restore } = useSession();
  const reducedMotion = useReducedMotion();
  if (session.state === "loading") return <Screen><Loading label="Opening Poysha…" /></Screen>;
  if (session.state === "failed") return <Screen>
    <PageHeading title="Couldn’t open Poysha" />
    <Status tone="error" message={session.message} />
    <Button label="Try again" variant="primary" onPress={() => void restore()} />
  </Screen>;
  return (
    <Stack screenOptions={{
      headerShown: false, animation: reducedMotion ? "none" : "default", contentStyle: { backgroundColor: colors.paper },
    }}>
      <Stack.Protected guard={session.state === "signedOut"}>
        <Stack.Screen name="(auth)" />
      </Stack.Protected>
      <Stack.Protected guard={session.state === "signedIn"}>
        <Stack.Screen name="(creator)" />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  return <SessionProvider><StatusBar style="dark" /><Navigation /></SessionProvider>;
}
