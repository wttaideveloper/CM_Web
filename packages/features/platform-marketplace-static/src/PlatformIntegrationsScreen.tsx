import type { ReactNode } from "react";

/** Hosts the Platform Admin integration readiness and provider management panels. */
export default function PlatformIntegrationsScreen({ children }: { children: ReactNode }) {
  return (
    <main className="mx-auto w-full max-w-7xl space-y-5 px-4 py-6 sm:px-6 lg:px-8">
      <header>
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#52736a]">Platform configuration</p>
        <h1 className="mt-1 text-2xl font-bold text-[#06201c]">Integrations</h1>
        <p className="mt-1 max-w-3xl text-sm text-[#52736a]">
          Review provider configuration and manage platform meeting provider availability.
        </p>
      </header>
      {children}
    </main>
  );
}
