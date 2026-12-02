import type { Metadata } from "next";
import { BrandFont } from "@/src/components/layout/brand-font";
import "../globals.css";
import "./admin.css";

export const metadata: Metadata = {
  title: "Owner console | Poysha",
  robots: { index: false, follow: false },
  icons: { icon: "/icon.png" },
};

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <html lang="en" className="h-full antialiased">
      <head><BrandFont /></head>
      <body className="admin-ui min-h-screen">{children}</body>
    </html>
  );
}
