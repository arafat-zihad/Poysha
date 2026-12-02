import type { Metadata } from "next";
import { Analytics } from "@chokh/next";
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
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font -- This App Router root layout loads the font across the public site. */}
        <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet" />
      </head>
      <body className="min-h-full flex flex-col">
        {children}
        {chokhSiteId && process.env.NEXT_PUBLIC_CHOKH_URL && (
          <Analytics site={chokhSiteId} respectDnt />
        )}
      </body>
    </html>
  );
}
