import { router } from "expo-router";
import { useRef, useState } from "react";
import { Text, View } from "react-native";
import { Avatar, Back, Button, Card, Field, PageHeading, Screen, Status } from "@/components/ui";
import { pickProfilePhoto, useProfile } from "@/features/profile";
import { errorMessage } from "@/lib/api";
import { typography } from "@/theme";

export default function EditProfile() {
  const { draft, dirty, busy, conflict, notice, error, errors, edit, save, reload } = useProfile();
  const [picking, setPicking] = useState(false);
  const [photoError, setPhotoError] = useState("");
  const picker = useRef(false);
  const locked = busy || picking;

  async function choosePhoto() {
    if (picker.current) return;
    picker.current = true;
    setPicking(true);
    setPhotoError("");
    try {
      const photo = await pickProfilePhoto();
      if (photo) edit("profilePhoto", photo);
    } catch (cause) {
      setPhotoError(errorMessage(cause, "Could not prepare this photo."));
    } finally {
      picker.current = false;
      setPicking(false);
    }
  }

  return (
    <Screen keyboardDismissMode="on-drag" footer={<>
      <Status tone={error ? "error" : notice ? "success" : "neutral"} embedded message={error || notice || (dirty ? "Unsaved changes" : "")} />
      <Button label={conflict ? "Load latest profile" : "Save changes"} icon="save" variant="primary"
        disabled={picking || (!dirty && !conflict)} busy={busy} onPress={() => void (conflict ? reload() : save())} />
    </>}>
      <Back to="/profile" />
      <PageHeading title="Edit page" description="Update what supporters see when they open your link." />
      <Button label="Preview profile" icon="eye" onPress={() => router.push("/preview")} disabled={locked} />
      <Card>
        <View style={{ flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
          <Avatar name={draft.fullName} photo={draft.profilePhoto} size={66} />
          <View style={{ flex: 1, minWidth: 125, gap: 4 }}>
            <Text style={typography.label}>Profile photo</Text>
            <Text style={typography.muted}>Choose a photo from your library.</Text>
          </View>
        </View>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          <Button label={draft.profilePhoto ? "Change photo" : "Add photo"} icon="image" disabled={busy} busy={picking} onPress={() => void choosePhoto()} />
          {!!draft.profilePhoto && <Button label="Remove" icon="trash-2" variant="plain" disabled={locked}
            onPress={() => { setPhotoError(""); edit("profilePhoto", null); }} />}
        </View>
        <Status tone="error" embedded message={photoError || errors.profilePhoto || ""} />
      </Card>
      <Card>
        <Field label="Full name" value={draft.fullName} onChangeText={(value) => edit("fullName", value)} maxLength={100} editable={!locked} error={errors.fullName} />
        <Field label="Username" value={draft.username} onChangeText={(value) => edit("username", value.toLowerCase().trim())}
          maxLength={30} editable={!locked} autoCapitalize="none" autoCorrect={false} error={errors.username}
          hint="Changing your username changes your public link and starts a new analytics history." />
        <Field label="Bio" value={draft.bio ?? ""} onChangeText={(value) => edit("bio", value)} maxLength={300} multiline
          editable={!locked} error={errors.bio} hint={`${draft.bio?.length ?? 0} / 300`} placeholder="Introduce yourself in a few words" />
        <Field label="About" value={draft.about ?? ""} onChangeText={(value) => edit("about", value)} maxLength={2000} multiline
          editable={!locked} error={errors.about} hint={`${draft.about?.length ?? 0} / 2000`} />
        <Field label="Featured link" value={draft.featuredLink ?? ""} onChangeText={(value) => edit("featuredLink", value)}
          maxLength={2048} editable={!locked} autoCapitalize="none" autoCorrect={false} keyboardType="url"
          placeholder="https://example.com" error={errors.featuredLink} />
      </Card>
    </Screen>
  );
}
