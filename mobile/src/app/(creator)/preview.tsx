import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Avatar, Back, Button, Card, PageHeading, Screen, Status } from "@/components/ui";
import { normalizeLink, useProfile } from "@/features/profile";
import { useOpenLink } from "@/features/sharing";
import { publicLink } from "@/lib/api";
import { colors, typography } from "@/theme";

export default function Preview() {
  const { live, draft, dirty } = useProfile();
  const [mode, setMode] = useState<"draft" | "live">("draft");
  const { openLink, linkError } = useOpenLink();
  const profile = mode === "draft" ? draft : live;
  const featured = normalizeLink(profile.featuredLink);
  const unsaved = mode === "draft" && dirty;
  return (
    <Screen>
      <Back to="/profile" />
      <PageHeading title="Profile preview" />
      <View style={styles.switcher}>
        <Button label="Draft" selected={mode === "draft"} variant={mode === "draft" ? "dark" : "secondary"} onPress={() => setMode("draft")} style={styles.mode} />
        <Button label="Saved" selected={mode === "live"} variant={mode === "live" ? "dark" : "secondary"} onPress={() => setMode("live")} style={styles.mode} />
      </View>
      <Status message={unsaved ? "Draft preview · only you can see these edits." : "Showing the saved profile."} />
      <Card style={{ gap: 16 }}>
        <View style={styles.identity}>
          <Avatar name={profile.fullName} photo={profile.profilePhoto} size={64} />
          <View style={{ flex: 1, gap: 5 }}>
            <Text accessibilityRole="header" style={typography.heading}>{profile.fullName.trim() || "Your name"}</Text>
            <Text style={typography.body}>{profile.bio?.trim() || "is accepting support."}</Text>
            <Text style={styles.country}>🇧🇩  Bangladesh</Text>
          </View>
        </View>
        {!!profile.about?.trim() && <View style={styles.about}>
          <Text accessibilityRole="header" style={typography.label}>About</Text>
          <Text style={typography.body}>{profile.about.trim()}</Text>
        </View>}
        {featured && <Button label={new URL(featured).hostname} icon="arrow-up-right" onPress={() => void openLink(featured)} />}
      </Card>
      <Button label="Open live page" icon="arrow-up-right" onPress={() => void openLink(publicLink(live.username))} />
      <Status tone="error" message={linkError} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  switcher: { flexDirection: "row", gap: 8 },
  mode: { flex: 1 },
  identity: { flexDirection: "row", gap: 12, alignItems: "center" },
  country: { ...typography.label, backgroundColor: colors.soft, alignSelf: "flex-start", borderRadius: 14, paddingHorizontal: 8, paddingVertical: 5, overflow: "hidden" },
  about: { borderTopWidth: 1, borderColor: colors.line, paddingTop: 13, gap: 5 },
});
