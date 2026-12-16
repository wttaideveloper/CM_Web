import { useState } from "react";
import type { CSSProperties } from "react";

/** Truncates a long ID with ellipsis; shows full ID on hover + copy button. */
export function ShortId({
  value,
  className = "",
  style,
}: {
  value: string | null | undefined;
  className?: string;
  style?: CSSProperties;
}) {
  const [copyState, setCopyState] = useState<"idle" | "copied" | "error">("idle");
  const trimmed = (value ?? "").trim();
  if (!trimmed) return <span className={className} style={style}>—</span>;
  const short = trimmed.length > 14 ? `${trimmed.slice(0, 8)}…${trimmed.slice(-4)}` : trimmed;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(trimmed);
      setCopyState("copied");
      window.setTimeout(() => setCopyState("idle"), 2000);
    } catch {
      setCopyState("error");
    }
  };
  return (
    <span className={`inline-flex items-center gap-1 ${className}`} style={style} title={trimmed}>
      <span className="font-mono text-xs">{short}</span>
      <button
        type="button"
        onClick={copy}
        className="text-[10px] text-[#52736a] hover:text-[#1f6a58]"
        aria-label="Copy ID"
      >
        {copyState === "copied" ? "Copied" : copyState === "error" ? "Copy failed" : "Copy"}
      </button>
    </span>
  );
}

export default ShortId;