import { router } from "expo-router";
import { useRef, useState } from "react";
import { Image, Text, View } from "react-native";
import { Button, Card, Field, PageHeading, Screen, Status } from "@/components/ui";
import { ApiError, errorMessage, request } from "@/lib/api";
import { useSession } from "@/features/session";
import { colors, typography } from "@/theme";

type FieldName = "fullName" | "username" | "email" | "password";

export function AuthForm({ register = false }: { register?: boolean }) {
  const { authenticate, session } = useSession();
  const [input, setInput] = useState({ fullName: "", username: "", email: "", password: "" });
  const [errors, setErrors] = useState<Partial<Record<FieldName, string>>>({});
  const [error, setError] = useState("");
  const [checking, setChecking] = useState(false);
  const [available, setAvailable] = useState(false);
  const [busy, setBusy] = useState(false);
  const currentUsername = useRef("");
  const submitting = useRef(false);

  function change(field: FieldName, value: string) {
    if (field === "username") {
      value = value.toLowerCase().trim();
      currentUsername.current = value;
      setAvailable(false);
    }
    setInput((previous) => ({ ...previous, [field]: value }));
    setErrors((previous) => ({ ...previous, [field]: undefined }));
    setError("");
  }

  async function checkUsername() {
    const username = input.username;
    setErrors((previous) => ({ ...previous, username: undefined }));
    setAvailable(false);
    if (!/^[a-z0-9_]{1,30}$/.test(username)) {
      setErrors((previous) => ({ ...previous, username: "Use letters, numbers, or underscores." }));
      return;
    }
    setChecking(true);
    try {
      const result = await request<{ available: boolean }>(`/auth/username-availability?user=${encodeURIComponent(username)}`);
      if (currentUsername.current !== username) return;
      setAvailable(result.available);
      if (!result.available) setErrors((previous) => ({ ...previous, username: "This username is already taken." }));
    } catch (cause) {
      if (currentUsername.current === username) setErrors((previous) => ({
        ...previous, username: errorMessage(cause, "Could not check this username."),
      }));
    } finally {
      setChecking(false);
    }
  }

  async function submit() {
    if (submitting.current) return;
    setError("");
    const nextErrors: Partial<Record<FieldName, string>> = {};
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email.trim())) nextErrors.email = "Enter a valid email address.";
    if (!input.password || (register && input.password.length < 8)) {
      nextErrors.password = register ? "Use at least 8 characters." : "Enter your password.";
    }
    if (register && !input.fullName.trim()) nextErrors.fullName = "Enter your name.";
    if (register && !/^[a-z0-9_]{1,30}$/.test(input.username)) nextErrors.username = "Use letters, numbers, or underscores.";
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;
    submitting.current = true;
    setBusy(true);
    try {
      const credentials = { email: input.email.trim(), password: input.password };
      await authenticate(register ? { ...credentials, fullName: input.fullName.trim(), username: input.username } : credentials);
    } catch (cause) {
      const message = errorMessage(cause, "Could not continue. Try again.");
      if (cause instanceof ApiError && cause.field && cause.field in input) {
        setErrors({ [cause.field]: message });
      } else {
        setError(message);
      }
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  return (
    <Screen keyboardDismissMode="on-drag">
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10, marginTop: 14 }}>
        <Image source={require("../../assets/poysha.png")} style={{ width: 40, height: 40, borderRadius: 12 }} />
        <Text style={typography.heading}>Poysha</Text>
      </View>
      <PageHeading title={register ? "Claim your page" : "Welcome back"} description={register
        ? "Choose the link you’ll share with your audience."
        : "Sign in to manage your creator page."} />
      <Card>
        {register && <>
          <Field label="Username" value={input.username} onChangeText={(value) => change("username", value)}
            autoCapitalize="none" autoCorrect={false} autoComplete="username-new" placeholder="yourname" maxLength={30}
            editable={!busy} error={errors.username} hint={input.username ? `poysha.bd/${input.username}` : "Your public link starts with poysha.bd/"} />
          <Button label={available ? "Username available" : "Check availability"} icon={available ? "check" : "search"}
            disabled={busy || available} busy={checking} onPress={() => void checkUsername()} style={{ alignSelf: "flex-start" }} />
          <Field label="Full name" value={input.fullName} onChangeText={(value) => change("fullName", value)}
            autoComplete="name" maxLength={100} editable={!busy} error={errors.fullName} />
        </>}
        <Field label="Email" value={input.email} onChangeText={(value) => change("email", value)}
          keyboardType="email-address" autoCapitalize="none" autoCorrect={false} autoComplete="email"
          maxLength={255} error={errors.email} editable={!busy} />
        <Field label="Password" value={input.password} onChangeText={(value) => change("password", value)}
          secureTextEntry autoCapitalize="none" autoComplete={register ? "new-password" : "current-password"}
          editable={!busy} error={errors.password} returnKeyType="done" onSubmitEditing={() => void submit()} />
        <Status tone="error" message={error || (session.state === "signedOut" ? session.notice ?? "" : "")} />
        <Button label={register ? "Create account" : "Sign in"} variant="primary"
          icon="arrow-right" busy={busy} onPress={() => void submit()} />
      </Card>
      <View style={{ alignItems: "center", gap: 5 }}>
        <Text style={typography.muted}>{register ? "Already have an account?" : "New to Poysha?"}</Text>
        <Button label={register ? "Back to sign in" : "Claim a username"} variant="plain"
          disabled={busy} onPress={() => register ? router.replace("/sign-in") : router.push("/sign-up")} />
      </View>
      <View style={{ width: 42, height: 3, borderRadius: 2, backgroundColor: colors.yellow, alignSelf: "center" }} />
    </Screen>
  );
}
