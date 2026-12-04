import type { Metadata } from "next";
import { AuthPage } from "@/src/components/auth/auth-page";

export const metadata: Metadata = { title: "Log in | Poysha" };

export default function LoginPage() {
  return <AuthPage mode="login" />;
}
