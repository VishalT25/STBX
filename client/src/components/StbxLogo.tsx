import React from 'react';

export interface StbxLogoProps {
  className?: string;
  size?: number | string;
  variant?: 'icon' | 'badge' | 'full';
  showSubtitle?: boolean;
}

/**
 * Official STBX Brand Logo.
 * Uses the precise vector silhouette with native Apple hardware styling,
 * dynamic theme accent support, and clean bold STBX typography.
 */
export const StbxLogo: React.FC<StbxLogoProps> = ({
  className = '',
  size = 24,
  variant = 'icon',
}) => {
  const iconSvg = (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="currentColor"
      className="w-full h-full"
      aria-hidden="true"
    >
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M4 5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-12a2 2 0 0 1-2-2v-10zm2 0v10h12v-10h-12zm-2 14h16v2h-16v-2z"
      />
    </svg>
  );

  if (variant === 'icon') {
    return (
      <div
        style={{ width: size, height: size }}
        className={`inline-flex items-center justify-center shrink-0 ${className}`}
        aria-label="STBX logo"
      >
        {iconSvg}
      </div>
    );
  }

  if (variant === 'badge') {
    return (
      <div
        style={{ width: size, height: size }}
        className={`inline-flex items-center justify-center shrink-0 rounded-xl bg-[var(--theme-accent,#e11d48)] text-white shadow-md shadow-[var(--theme-accent,#e11d48)]/25 ring-1 ring-white/15 ${className}`}
        aria-label="STBX badge"
      >
        <div className="w-[60%] h-[60%] flex items-center justify-center">
          {iconSvg}
        </div>
      </div>
    );
  }

  // Full brand lockup
  return (
    <div className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <div
        style={{ width: size, height: size }}
        className="inline-flex items-center justify-center shrink-0 rounded-lg bg-[var(--theme-accent,#e11d48)] text-white shadow-sm shadow-[var(--theme-accent,#e11d48)]/25 ring-1 ring-white/10"
      >
        <div className="w-[60%] h-[60%] flex items-center justify-center">
          {iconSvg}
        </div>
      </div>
      <div className="flex items-baseline leading-none">
        <span className="font-bold text-sm tracking-[0.16em] text-white">
          STBX
        </span>
      </div>
    </div>
  );
};
