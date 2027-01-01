interface StatusBadgeProps {
  tone: "amber" | "teal" | "blue" | "coral" | "slate";
  label: string;
  symbol?: "dot" | "diamond" | "check" | "warn" | "unknown";
  variant?: "inline" | "subtle";
}

export function StatusBadge({
  tone,
  label,
  symbol = "dot",
  variant = "subtle",
}: StatusBadgeProps) {
  const glyph =
    symbol === "diamond"
      ? "◆"
      : symbol === "check"
        ? "✓"
        : symbol === "warn"
          ? "▲"
          : symbol === "unknown"
            ? "?"
            : "●";
  return (
    <span className={`status-indicator status-${tone} ${variant === "inline" ? "is-inline" : ""}`}>
      <span className="status-glyph" aria-hidden="true">
        {glyph}
      </span>
      <span>{label}</span>
    </span>
  );
}
