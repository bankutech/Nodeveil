export function formatClock(offsetSeconds: number | null | undefined): string {
  if (offsetSeconds == null || !Number.isFinite(offsetSeconds)) return "--:--";
  const total = Math.max(0, Math.floor(offsetSeconds));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function formatUtcShort(iso: string | null | undefined): string {
  if (!iso) return "Unknown";
  return iso.replace("T", " ").replace(".000Z", "Z").slice(0, 19);
}

export function formatBytes(bytes: number | null | undefined): string {
  if (bytes == null || !Number.isFinite(bytes)) return "unknown";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatNumber(n: number | null | undefined, digits = 0): string {
  if (n == null || !Number.isFinite(n)) return "unknown";
  return n.toLocaleString("en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

export function humanize(text: string | null | undefined): string {
  if (!text) return "Unknown";
  return text.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase());
}
