interface BrandMarkProps {
  size?: number;
}

export function BrandMark({ size = 24 }: BrandMarkProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M5 12V6a1 1 0 0 1 1-1h6M20 5h6a1 1 0 0 1 1 1v6M27 20v6a1 1 0 0 1-1 1h-6M12 27H6a1 1 0 0 1-1-1v-6"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="square"
      />
      <circle cx="16" cy="16" r="3" fill="var(--accent)" />
    </svg>
  );
}
