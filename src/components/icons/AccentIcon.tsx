/**
 * Custom "color asset" icon — a two-tone paint-drop with a soft highlight.
 * Built specifically for the accent/theme picker so it reads as its own
 * distinct icon (rather than reusing a generic library icon like the
 * Settings gear does with its own dedicated glyph).
 */
export function AccentIcon({
  className,
  strokeWidth = 1.6,
}: {
  className?: string;
  strokeWidth?: number;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient id="accentIconSplit" x1="4" y1="4" x2="20" y2="20" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="currentColor" stopOpacity="1" />
          <stop offset="100%" stopColor="currentColor" stopOpacity="0.45" />
        </linearGradient>
      </defs>
      {/* drop body */}
      <path
        d="M12 2.5c3.4 4.1 6.5 8.15 6.5 11.7a6.5 6.5 0 1 1-13 0c0-3.55 3.1-7.6 6.5-11.7Z"
        fill="url(#accentIconSplit)"
      />
      {/* split highlight line down the middle */}
      <path
        d="M12 2.5v18.3"
        stroke="currentColor"
        strokeOpacity="0.9"
        strokeWidth={strokeWidth}
        strokeLinecap="round"
      />
      {/* small orbiting dot for a "palette" feel */}
      <circle cx="8.3" cy="14.2" r="1.15" fill="currentColor" fillOpacity="0.95" />
    </svg>
  );
}
