import type { Metadata } from "next";
import { Analytics } from "@chokh/next";
import { BrandFont } from "@/src/components/layout/brand-font";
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
        <BrandFont />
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
