interface StbxLogoProps {
  className?: string;
  size?: number;
}

export function StbxLogo({ className = '', size = 32 }: StbxLogoProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 1024 1024"
      width={size}
      height={size}
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="stbx-nav-bg" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#f43f5e" />
          <stop offset="45%" stopColor="#e11d48" />
          <stop offset="100%" stopColor="#be123c" />
        </linearGradient>
      </defs>
      <rect
        x="64"
        y="64"
        width="896"
        height="896"
        rx="200"
        ry="200"
        fill="url(#stbx-nav-bg)"
        stroke="rgba(255,255,255,0.22)"
        strokeWidth="12"
      />
      <g transform="translate(244, 244) scale(22.3)">
        <path
          fill="#ffffff"
          fillRule="evenodd"
          clipRule="evenodd"
          d="M4 5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-12a2 2 0 0 1-2-2v-10zm2 0v10h12v-10h-12zm-2 14h16v2h-16v-2z"
        />
      </g>
    </svg>
  );
}
