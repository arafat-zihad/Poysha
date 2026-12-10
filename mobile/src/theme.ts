import { StyleSheet } from "react-native";

export const colors = {
  paper: "#F8F8F3",
  white: "#FFFFFF",
  ink: "#151513",
  muted: "#56564E",
  soft: "#EEEEE7",
  line: "#DFDFD5",
  yellow: "#FFDD00",
  yellowSoft: "#FFF3B2",
  metal: "#8C8057",
  darkLine: "#454436",
  darkMuted: "#D2D0BD",
  error: "#962A24",
  errorSoft: "#FFF0EC",
  success: "#325329",
};

export const typography = StyleSheet.create({
  title: { color: colors.ink, fontSize: 35, fontWeight: "800", letterSpacing: -1.7 },
  heading: { color: colors.ink, fontSize: 22, fontWeight: "800", letterSpacing: -0.55 },
  body: { color: colors.ink, fontSize: 16, lineHeight: 23 },
  muted: { color: colors.muted, fontSize: 14, lineHeight: 20 },
  label: { color: colors.ink, fontSize: 14, fontWeight: "700" },
  button: { color: colors.ink, fontSize: 15, fontWeight: "800", textAlign: "center" },
  number: { color: colors.ink, fontSize: 38, letterSpacing: -1.5, fontWeight: "800", fontVariant: ["tabular-nums"] },
});
