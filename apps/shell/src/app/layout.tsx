import type { Metadata } from "next";
import "./globals.css";
import AppProviders from "@/components/layout/AppProviders";
import ShellI18nProvider from "@/i18n/ShellI18nProvider";

// The per-request CSP nonce (see src/proxy.ts) can only be applied to server-rendered
// HTML, so every page is rendered on demand instead of being prerendered at build time.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Invigorate Health — Provider & Organization Portal",
  description:
    "Sign in, register your organization, or complete individual provider onboarding on Invigorate Health.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col bg-white text-[#06201c]">
        <ShellI18nProvider>
          <AppProviders>{children}</AppProviders>
        </ShellI18nProvider>
      </body>
    </html>
  );
}
