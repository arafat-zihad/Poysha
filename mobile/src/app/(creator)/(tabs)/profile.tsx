import { router } from "expo-router";
import { useRef, useState } from "react";
import { Text, View } from "react-native";
import { Avatar, Button, Card, PageHeading, Screen, Status } from "@/components/ui";
import { useProfile } from "@/features/profile";
import { useSession } from "@/features/session";
import { useOpenLink } from "@/features/sharing";
import { errorMessage, publicLink, publicOrigin } from "@/lib/api";
import { typography } from "@/theme";

export default function Profile() {
  const { live, dirty } = useProfile();
  const { signOut } = useSession();
  const { linkError, openLink } = useOpenLink();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const signingOut = useRef(false);

  async function leave() {
    if (signingOut.current) return;
    if (dirty && !confirm) { setConfirm(true); return; }
    signingOut.current = true;
    setError("");
    setBusy(true);
    try {
      await signOut();
    } catch (cause) {
      setError(errorMessage(cause, "Could not sign out. Try again."));
    } finally {
      signingOut.current = false;
      setBusy(false);
    }
  }

  return (
    <Screen tab>
      <PageHeading title="Profile" />
      <Card style={{ alignItems: "center", paddingVertical: 22 }}>
        <Avatar name={live.fullName} photo={live.profilePhoto} size={92} />
        <View style={{ alignItems: "center", gap: 4 }}>
          <Text accessibilityRole="header" style={[typography.heading, { textAlign: "center" }]}>{live.fullName}</Text>
          <Text selectable style={typography.muted}>@{live.username}</Text>
        </View>
        <Button label="Open live page" icon="arrow-up-right" onPress={() => void openLink(publicLink(live.username))} />
      </Card>
      <Card>
        <Text accessibilityRole="header" style={typography.heading}>Creator page</Text>
        {dirty && <Status message="You have unsaved profile changes." />}
        <Button label="Edit page" icon="edit-2" variant="primary" onPress={() => router.push("/edit-profile")} />
        <Button label="Preview profile" icon="eye" onPress={() => router.push("/preview")} />
      </Card>
      <Card>
        <Text accessibilityRole="header" style={typography.heading}>Account</Text>
        <Text selectable style={typography.muted}>{live.email}</Text>
        <Button label="Open dashboard on web" icon="arrow-up-right"
          onPress={() => void openLink(`${publicOrigin}/dashboard/${encodeURIComponent(live.username)}`)} />
        {confirm && <Status message="Signing out will discard your unsaved edits." />}
        <Button label={confirm ? "Discard edits and sign out" : "Sign out"}
          icon="log-out" busy={busy} onPress={() => void leave()} />
        {confirm && <Button label="Stay signed in" variant="plain" disabled={busy} onPress={() => setConfirm(false)} />}
        <Status tone="error" message={error || linkError} />
      </Card>
    </Screen>
  );
}
