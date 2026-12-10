import Feather from "@expo/vector-icons/Feather";
import { Tabs } from "expo-router";
import { colors } from "@/theme";

export default function CreatorTabs() {
  return (
    <Tabs screenOptions={{
      headerShown: false,
      tabBarHideOnKeyboard: true,
      tabBarActiveTintColor: colors.ink,
      tabBarInactiveTintColor: colors.muted,
      tabBarActiveBackgroundColor: colors.yellowSoft,
      tabBarStyle: { backgroundColor: colors.white, borderTopColor: colors.line, minHeight: 60 },
      tabBarLabelStyle: { fontSize: 12, fontWeight: "700" },
    }}>
      <Tabs.Screen name="index" options={{
        title: "Home", tabBarIcon: ({ focused }) => <Feather name="home" aria-hidden color={focused ? colors.ink : colors.muted} size={22} />,
      }} />
      <Tabs.Screen name="profile" options={{
        title: "Profile", tabBarIcon: ({ focused }) => <Feather name="user" aria-hidden color={focused ? colors.ink : colors.muted} size={22} />,
      }} />
      <Tabs.Screen name="analytics" options={{
        title: "Analytics", tabBarIcon: ({ focused }) => <Feather name="bar-chart-2" aria-hidden color={focused ? colors.ink : colors.muted} size={22} />,
      }} />
    </Tabs>
  );
}
