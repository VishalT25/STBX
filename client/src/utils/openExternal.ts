import { invoke } from '@tauri-apps/api/core';

/**
 * Opens an http(s) URL in the user's default system browser when running inside
 * the Tauri desktop app, falling back to window.open in standard web browsers.
 */
export async function openExternalUrl(url: string): Promise<void> {
  if (!url.startsWith('https://') && !url.startsWith('http://')) {
    return;
  }

  const isTauri =
    typeof window !== 'undefined' && Boolean((window as unknown as { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__);

  if (isTauri) {
    try {
      await invoke('open_external_url', { url });
      return;
    } catch (err) {
      console.warn('Tauri open_external_url failed, falling back to window.open:', err);
    }
  }

  window.open(url, '_blank', 'noopener,noreferrer');
}
