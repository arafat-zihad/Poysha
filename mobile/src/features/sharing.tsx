import * as Clipboard from "expo-clipboard";
import { useState } from "react";
import { Linking, Platform, Share, View } from "react-native";
import { Button, Card, Field, Status } from "@/components/ui";

export function useOpenLink() {
  const [linkError, setLinkError] = useState("");
  async function openLink(url: string) {
    setLinkError("");
    try {
      await Linking.openURL(url);
    } catch {
      setLinkError("Could not open that link. Check your connection and try again.");
    }
  }
  return { openLink, linkError };
}

export function LinkActions({ url, title, showAddress = false }: { url: string; title: string; showAddress?: boolean }) {
  const [feedback, setFeedback] = useState("");
  const [manual, setManual] = useState(false);
  const nativeShare = Platform.OS !== "web";
  const webShare = typeof navigator !== "undefined" && typeof navigator.share === "function";

  async function copy() {
    setFeedback("");
    try {
      if (!await Clipboard.setStringAsync(url)) throw new Error("Clipboard unavailable");
      setFeedback("Link copied.");
      setManual(false);
    } catch {
      setManual(true);
      setFeedback("Select the address below to copy it.");
    }
  }

  async function share() {
    setFeedback("");
    try {
      if (nativeShare) {
        await Share.share(Platform.OS === "ios" ? { url } : { message: url, title });
      } else {
        await navigator.share({ url, title });
      }
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") return;
      setManual(true);
      setFeedback("Could not open sharing. You can still copy the link.");
    }
  }

  return (
    <View style={{ gap: 9 }}>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        <Button label="Copy link" icon="copy" onPress={() => void copy()} />
        {(nativeShare || webShare) && <Button label="Share" icon="share-2" onPress={() => void share()} />}
      </View>
      <Status message={feedback} />
      {showAddress ? <Field label="Link address" value={url} readOnly selectTextOnFocus /> : manual && (
        <Card><Field label="Link address" value={url} readOnly selectTextOnFocus /></Card>
      )}
    </View>
  );
}
