import type { CSSProperties } from "react";

const GREEN = new Set(["paid", "active", "completed", "succeeded", "approved", "refunded"]);
const AMBER = new Set(["pending", "processing", "review", "requires_action", "requested", "on_hold"]);
const RED = new Set(["failed", "rejected", "overdue", "cancelled", "expired"]);

/** Color-coded status pill: green/amber/red. */
export function StatusPill({
  status,
  label,
  className = "",
  style,
}: {
  status: string;
  label?: string;
  className?: string;
  style?: CSSProperties;
}) {
  const normalized = (status || "").toLowerCase();
  const tone = GREEN.has(normalized)
    ? "bg-[#e8f6ee] text-[#167550]"
    : RED.has(normalized)
      ? "bg-[#fff1f0] text-[#b42318]"
      : AMBER.has(normalized)
        ? "bg-[#fff8eb] text-[#9a5b00]"
        : "bg-[#f1f5f3] text-[#31594d]";
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-bold ${tone} ${className}`} style={style}>
      {label ?? status}
    </span>
  );
}

export default StatusPill;