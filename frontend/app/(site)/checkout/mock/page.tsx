import type { Metadata } from "next";
import { ShurjopayCheckoutResult } from "@/src/components/creator/shurjopay-checkout-result";

export const metadata: Metadata = {
  title: "ShurjoPay checkout | Poysha",
  robots: { index: false, follow: false },
};

export default function Page() {
  return <ShurjopayCheckoutResult />;
}
