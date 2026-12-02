import {
  Airplay,
  Captions,
  Cpu,
  Keyboard,
  Search,
  Sparkles,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

interface FeatureItem {
  icon: LucideIcon;
  title: string;
  description: string;
}

const FEATURES: FeatureItem[] = [
  {
    icon: Cpu,
    title: 'Stalker & Ministra Engine',
    description:
      'Virtual Infomir MAG250/254 identity with MAC authentication, token negotiation, and instant stream resolution.',
  },
  {
    icon: Sparkles,
    title: '4K UHD & Ambilight',
    description:
      'Hardware-accelerated HEVC/H.264 playback paired with subtle Ambilight backlighting and multi-aspect controls.',
  },
  {
    icon: Search,
    title: 'Instant Search',
    description:
      'Press / anywhere to search live channels, VOD movies, and multi-season TV series as you type.',
  },
  {
    icon: Airplay,
    title: 'AirPlay & Casting',
    description:
      'Stream to Apple TV on macOS or compatible network devices on Windows and Linux over local Wi-Fi.',
  },
  {
    icon: Captions,
    title: 'EPG & Subtitles',
    description:
      'Interactive program guide, embedded text tracks, online subtitle lookup, and .srt/.vtt file loading with sync.',
  },
  {
    icon: Keyboard,
    title: 'Keyboard-First Control',
    description:
      'Switch channels with arrow keys, toggle Picture-in-Picture, and manage playback without leaving the keyboard.',
  },
];

export function FeaturesGrid() {
  return (
    <section id="features" className="border-t border-white/[0.08] py-20 sm:py-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="max-w-xl">
          <h2 className="font-display text-3xl font-bold tracking-[-0.025em] text-[#f5f5f7] sm:text-4xl">
            Built for uninterrupted viewing.
          </h2>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((feature) => {
            const Icon = feature.icon;
            return (
              <article
                key={feature.title}
                className="rounded-2xl border border-white/[0.08] bg-[#18171b] p-6 transition-colors duration-200 hover:border-white/[0.14] hover:bg-[#201f24]"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.04] text-[#fb7185]">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="mt-5 font-display text-lg font-semibold tracking-[-0.02em] text-[#f5f5f7]">
                  {feature.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#86868b]">
                  {feature.description}
                </p>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
