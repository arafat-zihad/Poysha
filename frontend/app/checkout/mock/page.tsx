import type { Metadata } from "next";
import { MockCheckoutPage } from "@/src/components/creator/mock-checkout-page";

export const metadata: Metadata = {
  title: "Test checkout | Poysha",
  robots: { index: false, follow: false },
};

export default function Page() {
  return <MockCheckoutPage />;
}
