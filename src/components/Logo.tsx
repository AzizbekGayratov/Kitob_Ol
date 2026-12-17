/** The KitobOL wordmark, redrawn from the original logo: an open red book and "kitob" + red "ol". */
export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 132 36" className={className} role="img" aria-label="KitobOL">
      <rect x="0" y="4" width="5" height="28" fill="#2C3033" />
      <path d="M5 4 L19 1 L19 33 L5 32 Z" fill="#CE3738" />
      <path d="M19 1 L22 3 L22 35 L19 33 Z" fill="#A82A2B" />
      <text x="28" y="28" fontFamily="Inter, sans-serif" fontSize="27" fontWeight="400" letterSpacing="-0.5" fill="#2C3033">
        kitob<tspan fill="#CE3738">ol</tspan>
      </text>
    </svg>
  );
}
