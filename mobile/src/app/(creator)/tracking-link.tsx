import { useState } from "react";
import { View } from "react-native";
import { Back, Button, Card, Field, PageHeading, Screen } from "@/components/ui";
import { useProfile } from "@/features/profile";
import { LinkActions } from "@/features/sharing";
import { trackingLink, trackingPlatforms } from "@/lib/api";

export default function TrackingLink() {
  const { live } = useProfile();
  const [platform, setPlatform] = useState<(typeof trackingPlatforms)[number]["id"]>("facebook");
  const [campaign, setCampaign] = useState("");
  const [url, setUrl] = useState("");
  return (
    <Screen keyboardDismissMode="on-drag">
      <Back />
      <PageHeading title="Create tracking link" description="See which shared links bring visitors to your page." />
      <Card>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 7 }}>
          {trackingPlatforms.map(({ id, label }) => <Button key={id} label={label} selected={id === platform}
            variant={id === platform ? "dark" : "secondary"}
            onPress={() => { setPlatform(id); setUrl(""); }} />)}
        </View>
        <Field label="Campaign (optional)" value={campaign} onChangeText={(value) => { setCampaign(value); setUrl(""); }}
          autoCapitalize="none" maxLength={120} placeholder="e.g. launch" />
        <Button label="Generate link" icon="link" variant="primary" onPress={() => setUrl(trackingLink(live.username, platform, campaign))} />
      </Card>
      {!!url && <Card><LinkActions key={url} url={url} title={live.fullName} showAddress /></Card>}
    </Screen>
  );
}
