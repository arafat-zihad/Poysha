"use client";

import "./globals.css";
import { PageError } from "@/src/components/page-error";

export default function GlobalError({ retry }: { retry: () => void }) {
  return (
    <html lang="en">
      <body><PageError retry={retry} /></body>
    </html>
  );
}
