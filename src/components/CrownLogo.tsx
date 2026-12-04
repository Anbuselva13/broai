interface CrownLogoProps {
  className?: string;
}

export function CrownLogo({ className = "w-8 h-8" }: CrownLogoProps) {
  return (
    <svg
      viewBox="0 0 40 40"
      aria-hidden="true"
      className={className}
      fill="none"
    >
      <defs>
        <linearGradient id="bro-crown-grad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#f5e08a" />
          <stop offset="48%" stopColor="#d4af37" />
          <stop offset="100%" stopColor="#8a6d1c" />
        </linearGradient>
      </defs>
      <path
        d="M5 29.5 L8 12.5 L15 21 L20 8 L25 21 L32 12.5 L35 29.5 Z"
        fill="url(#bro-crown-grad)"
      />
      <rect
        x="5"
        y="31.5"
        width="30"
        height="4"
        rx="1.5"
        fill="url(#bro-crown-grad)"
      />
      <circle cx="20" cy="6.2" r="1.8" fill="#f5e08a" />
      <circle cx="8" cy="10.8" r="1.5" fill="#f5e08a" />
      <circle cx="32" cy="10.8" r="1.5" fill="#f5e08a" />
    </svg>
  );
}
