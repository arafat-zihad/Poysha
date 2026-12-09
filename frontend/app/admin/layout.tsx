import type { Metadata } from "next";
import "../fonts/plus-jakarta-sans.css";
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
      <body className="admin-ui min-h-screen">{children}</body>
    </html>
  );
}
