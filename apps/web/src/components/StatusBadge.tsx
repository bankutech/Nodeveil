interface StatusBadgeProps {
  tone: "amber" | "teal" | "blue" | "coral" | "slate";
  label: string;
  symbol?: "dot" | "diamond" | "check" | "warn" | "unknown";
}

export function StatusBadge({ tone, label, symbol = "dot" }: StatusBadgeProps) {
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
    <span className={`status-badge badge-${tone}`}>
      <span aria-hidden="true" style={{ fontSize: "10px", lineHeight: 1 }}>
        {glyph}
      </span>
      <span>{label}</span>
    </span>
  );
}
