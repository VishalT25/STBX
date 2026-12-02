import React, { useState } from 'react';
import { StalkerChannel } from '../types';
import { parseChannelBranding } from '../utils/channelBranding';
import { Tv } from 'lucide-react';

interface ChannelLogoProps {
  channel: StalkerChannel;
  size?: number | string;
  className?: string;
  variant?: 'square' | 'rounded' | 'banner';
}

export const ChannelLogo: React.FC<ChannelLogoProps> = ({
  channel,
  size = 32,
  className = '',
  variant = 'rounded'
}) => {
  const [hasError, setHasError] = useState(false);
  const branding = parseChannelBranding(channel);

  const roundedClass =
    variant === 'square'
      ? 'rounded-lg'
      : variant === 'banner'
      ? 'rounded-xl'
      : 'rounded-xl';

  // If valid logo URL exists and hasn't errored
  if (channel.logo && !hasError && channel.logo.trim() !== '') {
    return (
      <div
        style={{ width: size, height: size }}
        className={`relative overflow-hidden bg-black/40 border border-white/[0.08] shrink-0 ${roundedClass} ${className}`}
      >
        <img
          src={channel.logo}
          alt={channel.name}
          loading="lazy"
          decoding="async"
          onError={() => setHasError(true)}
          className="w-full h-full object-contain p-0.5"
        />
      </div>
    );
  }

  // Luxury Fallback Badge
  return (
    <div
      style={{ width: size, height: size }}
      className={`relative overflow-hidden bg-gradient-to-br ${branding.gradient} border border-white/[0.12] shadow-inner flex flex-col items-center justify-center shrink-0 select-none ${roundedClass} ${className}`}
      title={channel.name}
    >
      <div className="absolute inset-0 bg-black/30 backdrop-blur-[1px]" />
      <div className="relative z-10 flex flex-col items-center justify-center text-center p-0.5">
        {branding.isEvent ? (
          <span className="text-xs leading-none select-none">{branding.sportEmoji}</span>
        ) : (
          <span className="text-[10px] font-bold tracking-tight text-white/90 font-mono select-none">
            {branding.monogram}
          </span>
        )}
      </div>
    </div>
  );
};
