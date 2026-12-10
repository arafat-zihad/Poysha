import Feather from "@expo/vector-icons/Feather";
import { router } from "expo-router";
import { Image, StyleSheet, Text, View } from "react-native";
import { Button, Card, Screen, Status } from "@/components/ui";
import { useProfile } from "@/features/profile";
import { LinkActions, useOpenLink } from "@/features/sharing";
import { publicLink } from "@/lib/api";
import { colors, typography } from "@/theme";

export default function Home() {
  const { live, dirty } = useProfile();
  const { openLink, linkError } = useOpenLink();
  const url = publicLink(live.username);
  const tasks = [
    { label: "Add a profile photo", done: Boolean(live.profilePhoto), icon: "camera" as const },
    { label: "Write a bio", done: Boolean(live.bio?.trim()), icon: "file-text" as const },
    { label: "Add a featured link", done: Boolean(live.featuredLink), icon: "link" as const },
  ];
  const complete = tasks.filter((task) => task.done).length;
  return (
    <Screen tab>
      <View style={styles.header}>
        <Image source={require("../../../../assets/poysha.png")} style={styles.logo} />
        <Text style={styles.wordmark}>Poysha</Text>
      </View>
      <View style={{ gap: 4 }}>
        <Text style={typography.muted}>Creator dashboard</Text>
        <Text accessibilityRole="header" style={typography.title}>Hi, {live.fullName.trim().split(/\s+/)[0]}</Text>
      </View>
      {complete < tasks.length && (
        <Card style={styles.setup}>
          <View style={styles.setupHeading}>
            <Text accessibilityRole="header" style={[typography.heading, { flexShrink: 1 }]}>Set up your page</Text>
            <Text style={styles.count} accessibilityLabel={`${complete} of ${tasks.length} steps complete`}>{complete} / {tasks.length}</Text>
          </View>
          <View style={styles.progress}>
            {tasks.map(({ label }, index) => <View key={label} style={[styles.progressSegment, index < complete && styles.progressDone]} />)}
          </View>
          <View style={{ gap: 8 }}>
            {tasks.map(({ label, done, icon }) => (
              <View key={label} style={styles.task} accessible accessibilityLabel={`${label}, ${done ? "complete" : "incomplete"}`}>
                <View style={[styles.taskIcon, done && { backgroundColor: colors.yellowSoft }]}>
                  {done ? <Feather name="check" aria-hidden size={15} color={colors.ink} /> : <Feather name={icon} aria-hidden size={15} color={colors.muted} />}
                </View>
                <Text style={[typography.body, { flexShrink: 1 }]}>{label}</Text>
              </View>
            ))}
          </View>
          <Button label={dirty ? "Continue editing" : "Edit profile"} icon="arrow-right" variant="primary" onPress={() => router.push("/edit-profile")} />
        </Card>
      )}
      <Card style={styles.share}>
        <View style={styles.shareTop}>
          <View style={styles.shareIcon}><Feather name="link" aria-hidden size={19} color={colors.ink} /></View>
          <View style={{ gap: 4, flex: 1 }}>
            <Text accessibilityRole="header" style={[typography.heading, { color: colors.white }]}>Share your page</Text>
            <Text selectable style={[typography.muted, { color: colors.darkMuted }]}>{url.replace(/^https?:\/\//, "")}</Text>
          </View>
          <Feather name="arrow-up-right" aria-hidden size={21} color={colors.darkMuted} />
        </View>
        <View style={styles.shareActions}><LinkActions key={url} url={url} title={live.fullName} /></View>
        <View style={styles.shareActions}>
          <Button label="Create tracking link" icon="link" variant="dark" onPress={() => router.push("/tracking-link")} />
          <Button label="Open live page" icon="arrow-up-right" onPress={() => void openLink(url)} />
        </View>
        <Status tone="error" message={linkError} />
        {dirty && <Text style={[typography.muted, { color: colors.darkMuted }]}>This link opens your saved profile. You have unsaved edits.</Text>}
      </Card>
      <Card>
        <Text accessibilityRole="header" style={typography.heading}>Page insights</Text>
        <Text style={typography.muted}>See page views and which links bring people to your profile.</Text>
        <Button label="View analytics" icon="arrow-right" onPress={() => router.navigate("/analytics")} />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", gap: 9 },
  logo: { width: 34, height: 34, borderRadius: 10 },
  wordmark: { color: colors.ink, fontSize: 21, fontWeight: "800", letterSpacing: -0.8 },
  setup: { gap: 12 },
  setupHeading: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 },
  count: { ...typography.label, borderRadius: 20, overflow: "hidden", paddingHorizontal: 10, paddingVertical: 5, backgroundColor: colors.soft },
  progress: { flexDirection: "row", gap: 5 },
  progressSegment: { flex: 1, height: 5, borderRadius: 4, backgroundColor: colors.soft },
  progressDone: { backgroundColor: colors.yellow },
  task: { flexDirection: "row", alignItems: "center", gap: 9 },
  taskIcon: { width: 32, height: 32, borderRadius: 11, alignItems: "center", justifyContent: "center", backgroundColor: colors.soft },
  share: { backgroundColor: colors.ink, borderColor: colors.darkLine, gap: 13 },
  shareTop: { flexDirection: "row", alignItems: "center", gap: 10 },
  shareIcon: { width: 42, height: 42, borderRadius: 14, backgroundColor: colors.yellow, alignItems: "center", justifyContent: "center" },
  shareActions: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
});
