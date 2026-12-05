import type { Metadata } from "next";
import { OwnerSetupPage } from "@/src/components/admin/owner-setup";

export const metadata: Metadata = {
  title: "Set up owner access | Poysha",
  referrer: "no-referrer",
};

export default function Page() {
  return <OwnerSetupPage />;
}
