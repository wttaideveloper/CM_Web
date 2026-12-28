import type { AppFrameProps } from "./ui-layout.types";

export default function AppFrame({ sidebar, sidebarVisible = true, header, children }: AppFrameProps) {
  return (
    <main className="min-h-screen bg-white text-[#06201c] transition-colors">
      {sidebar}
      {header}
      <section className={`min-w-0 overflow-x-hidden px-5 py-5 lg:px-6 lg:py-6 ${sidebarVisible ? "lg:ml-[240px]" : ""}`}>
        {children}
      </section>
    </main>
  );
}
