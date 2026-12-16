import type { CSSProperties } from "react";

const FORMATTER = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
});

/** Formats a timestamp as "25 Nov 2026, 2:41 pm"; safely renders "—" on invalid/null. */
export function DateCell({
  value,
  className = "",
  style,
}: {
  value: string | number | Date | null | undefined;
  className?: string;
  style?: CSSProperties;
}) {
  if (value == null) {
    return (
      <span className={className} style={style}>
        —
      </span>
    );
  }
  const parsed = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return (
      <span className={className} style={style}>
        —
      </span>
    );
  }
  const text = FORMATTER.format(parsed).replace(",", ", ");
  const rawTimestamp = value instanceof Date ? value.toISOString() : String(value);
  return (
    <span className={className} style={style} title={rawTimestamp}>
      {text}
    </span>
  );
}

export default DateCell;