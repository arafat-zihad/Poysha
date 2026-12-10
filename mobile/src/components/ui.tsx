import Feather from "@expo/vector-icons/Feather";
import { type ComponentProps, type ReactNode, useId, useState } from "react";
import { router } from "expo-router";
import {
  ActivityIndicator, Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
  type ScrollViewProps, type StyleProp, type TextInputProps, type ViewStyle,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, typography } from "@/theme";

export function Screen({ children, footer, tab = false, ...scrollProps }: ScrollViewProps & {
  children: ReactNode;
  footer?: ReactNode;
  tab?: boolean;
}) {
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView
        style={styles.screen}
        contentContainerStyle={{
          paddingTop: insets.top + 14,
          paddingBottom: tab || footer ? 22 : insets.bottom + 28,
          paddingHorizontal: 18 + Math.max(insets.left, insets.right),
        }}
        keyboardShouldPersistTaps="handled"
        {...scrollProps}
      >
        <View style={styles.content}>{children}</View>
      </ScrollView>
      {footer && <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 12) }]}>
        <View style={styles.footerContent}>{footer}</View>
      </View>}
    </KeyboardAvoidingView>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function Button({
  label, icon, onPress, variant = "secondary", disabled = false, busy = false, selected, style,
}: {
  label: string;
  icon?: ComponentProps<typeof Feather>["name"];
  onPress: () => void;
  variant?: "primary" | "secondary" | "dark" | "plain";
  disabled?: boolean;
  busy?: boolean;
  selected?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const foreground = variant === "dark" ? colors.white : colors.ink;
  const [focused, setFocused] = useState(false);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: disabled || busy, busy, selected }}
      disabled={disabled || busy}
      onPress={onPress}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={({ pressed }) => [
        styles.button, styles[variant], style,
        (disabled || busy) && styles.disabled,
        pressed && styles.pressed,
        focused && styles.focused,
      ]}
    >
      {busy ? <ActivityIndicator size="small" color={foreground} /> : icon && <Feather name={icon} aria-hidden size={18} color={foreground} />}
      <Text style={[typography.button, { color: foreground, flexShrink: 1 }]}>{label}</Text>
    </Pressable>
  );
}

export function Back({ to = "/" }: { to?: "/" | "/profile" | "/sign-in" }) {
  return <Button
    label="Back"
    icon="arrow-left"
    onPress={() => router.canGoBack() ? router.back() : router.replace(to)}
    variant="plain"
    style={{ alignSelf: "flex-start", paddingHorizontal: 0 }}
  />;
}

export function Field({ label, error, hint, ...props }: TextInputProps & { label: string; error?: string; hint?: string }) {
  const id = useId();
  const [focused, setFocused] = useState(false);
  return (
    <View style={{ gap: 6 }}>
      <Text nativeID={id} style={typography.label}>{label}</Text>
      <TextInput
        {...props}
        onFocus={(event) => { setFocused(true); props.onFocus?.(event); }}
        onBlur={(event) => { setFocused(false); props.onBlur?.(event); }}
        accessibilityLabel={label}
        accessibilityLabelledBy={id}
        placeholderTextColor={colors.muted}
        selectionColor={colors.metal}
        style={[styles.input, props.multiline && styles.multiline, error && styles.invalid, focused && styles.focused, props.style]}
      />
      {error ? <Status message={error} tone="error" embedded /> : !!hint && <Text style={typography.muted}>{hint}</Text>}
    </View>
  );
}

export function Status({ message, tone = "neutral", embedded = false }: {
  message: string;
  tone?: "neutral" | "error" | "success";
  embedded?: boolean;
}) {
  if (!message) return null;
  return <Text
    accessibilityRole={tone === "error" ? "alert" : undefined}
    accessibilityLiveRegion="polite"
    style={[
      typography.muted,
      !embedded && styles.notice,
      tone === "error" && { color: colors.error, backgroundColor: embedded ? undefined : colors.errorSoft },
      tone === "success" && { color: colors.success },
    ]}
  >{message}</Text>;
}

export function Loading({ label }: { label: string }) {
  return <View style={styles.loading} accessibilityRole="progressbar" accessibilityLabel={label}>
    <ActivityIndicator color={colors.ink} />
    <Text style={typography.muted}>{label}</Text>
  </View>;
}

export function Avatar({ name, photo, size = 58 }: { name: string; photo?: string | null; size?: number }) {
  const [broken, setBroken] = useState<string>();
  const initials = name.trim().split(/\s+/).slice(0, 2).map((word) => Array.from(word)[0] ?? "").join("").toUpperCase() || "P";
  return (
    <View style={[styles.avatar, { width: size, height: size, borderRadius: size / 2 }]}>
      <Text style={{ fontSize: size * 0.32, fontWeight: "800", color: colors.ink }}>{initials}</Text>
      {!!photo && broken !== photo && <Image
        source={{ uri: photo }}
        accessible={false}
        style={StyleSheet.absoluteFill}
        resizeMode="cover"
        onError={() => setBroken(photo)}
      />}
    </View>
  );
}

export function PageHeading({ title, description }: { title: string; description?: string }) {
  return <View style={{ gap: 5 }}>
    <Text accessibilityRole="header" style={typography.title}>{title}</Text>
    {!!description && <Text style={typography.muted}>{description}</Text>}
  </View>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.paper },
  content: { width: "100%", maxWidth: 560, alignSelf: "center", gap: 17 },
  footer: { borderTopWidth: 1, borderColor: colors.line, backgroundColor: colors.paper, paddingHorizontal: 18, paddingTop: 10 },
  footerContent: { width: "100%", maxWidth: 560, alignSelf: "center", gap: 8 },
  card: { backgroundColor: colors.white, borderColor: colors.line, borderWidth: 1, borderRadius: 24, padding: 17, gap: 13 },
  button: {
    minHeight: 48, borderRadius: 15, paddingHorizontal: 15, paddingVertical: 9,
    alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 8, borderWidth: 1,
  },
  primary: { backgroundColor: colors.yellow, borderColor: colors.metal, borderWidth: 2 },
  secondary: { backgroundColor: colors.white, borderColor: colors.line },
  dark: { backgroundColor: colors.ink, borderColor: colors.darkLine },
  plain: { backgroundColor: "transparent", borderColor: "transparent" },
  disabled: { opacity: 0.56 },
  pressed: { opacity: 0.76 },
  focused: { borderColor: colors.metal, boxShadow: "0 0 0 2px #8C8057" },
  input: {
    minHeight: 49, paddingHorizontal: 13, paddingVertical: 10, borderWidth: 1, borderRadius: 14,
    borderColor: colors.line, backgroundColor: colors.white, color: colors.ink, fontSize: 16,
  },
  multiline: { minHeight: 94, textAlignVertical: "top" },
  invalid: { borderColor: colors.error },
  notice: { borderRadius: 13, backgroundColor: colors.soft, paddingHorizontal: 12, paddingVertical: 10 },
  loading: { alignItems: "center", justifyContent: "center", gap: 9, padding: 20 },
  avatar: { overflow: "hidden", borderWidth: 2, borderColor: colors.white, backgroundColor: colors.yellowSoft, alignItems: "center", justifyContent: "center" },
});
