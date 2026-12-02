/**
 * Centralized STBX brand and support configuration.
 * Update VITE_SUPPORT_URL in your environment or edit SUPPORT_URL directly
 * to point to your Buy Me a Coffee (or Ko-fi / GitHub Sponsors) page.
 */
export const BRAND = {
  name: 'STBX',
  tagline: 'High-Performance IPTV Media Player',
  version: '1.0.0',
  releaseLabel: '1.0.0 (Release 2026.11)',
  authorName: 'Vishal',
  githubHandle: 'VishalT25',
  githubUrl: 'https://github.com/VishalT25',
  supportUrl:
    (import.meta as unknown as { env?: Record<string, string | undefined> }).env?.VITE_SUPPORT_URL ||
    'https://buymeacoffee.com/vishalt25',
} as const;
