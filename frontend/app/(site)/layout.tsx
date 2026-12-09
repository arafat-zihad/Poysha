import type { Metadata } from "next";
import { Analytics } from "@chokh/next";
import "../fonts/plus-jakarta-sans.css";
import "../globals.css";

export const metadata: Metadata = {
  title: "Poysha - Start earning from creativity",
  description: "Bangladesh's simplest way to receive support from your audience.",
  icons: {
    icon: "/icon.png",
    shortcut: "/favicon.png",
    apple: "/icon.png",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  const chokhSiteId = process.env.NEXT_PUBLIC_CHOKH_SITE_ID;

  return (
    <html lang="en" className="h-full antialiased" data-scroll-behavior="smooth">
      <body className="min-h-full flex flex-col">
        {children}
        {chokhSiteId && process.env.NEXT_PUBLIC_CHOKH_URL && (
          <Analytics site={chokhSiteId} respectDnt />
        )}
      </body>
    </html>
  );
}
