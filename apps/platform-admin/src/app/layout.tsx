import type { Metadata } from "next";

import "./globals.css";
import PlatformI18nProvider from "@/i18n/PlatformI18nProvider";

// The per-request CSP nonce (see src/proxy.ts) can only be applied to server-rendered
// HTML, so every page is rendered on demand instead of being prerendered at build time.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Invigorate Health — Platform Admin",
  description:
    "Review provider and organization applications, configure verification rules, and manage marketplace operations.",
  metadataBase: new URL("https://marketplace-platform.wisdomtoothstage.tech"),
  openGraph: {
    type: "website",
    title: "Invigorate Health — Platform Admin",
    description:
      "Review provider and organization applications, configure verification rules, and manage marketplace operations.",
  },
  robots: {
    index: false,
    follow: false,
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full bg-white text-[#06201c]"><PlatformI18nProvider>{children}</PlatformI18nProvider></body>
    </html>
  );
}
