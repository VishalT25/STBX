/**
 * Infomir MAG hardware identity helpers for generating MAC addresses and
 * 13-character MAG serial numbers (format: MMYYYYNXXXXXX).
 */

export function generateRandomMac(): string {
  const bytes = Array.from({ length: 3 }, () =>
    Math.floor(Math.random() * 256)
      .toString(16)
      .padStart(2, '0')
      .toUpperCase()
  );
  return `00:1A:79:${bytes.join(':')}`;
}

export function generateRandomSerial(): string {
  const month = String(Math.floor(Math.random() * 12) + 1).padStart(2, '0');
  const year = String(2017 + Math.floor(Math.random() * 7));
  const suffix = Array.from({ length: 6 }, () =>
    Math.floor(Math.random() * 16)
      .toString(16)
      .toUpperCase()
  ).join('');
  return `${month}${year}N${suffix}`;
}

export function generateRandomDeviceId(): string {
  return Array.from({ length: 64 }, () =>
    Math.floor(Math.random() * 16)
      .toString(16)
      .toUpperCase()
  ).join('');
}

export function generateSerialFromMac(macAddress: string): string {
  const clean = (macAddress || '00:1A:79:00:00:00').trim().toUpperCase();
  let hash = 2166136261;
  for (let i = 0; i < clean.length; i++) {
    hash ^= clean.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const unsigned = hash >>> 0;
  const month = String((unsigned % 12) + 1).padStart(2, '0');
  const year = String(2017 + ((unsigned >>> 4) % 7));
  const hex = unsigned.toString(16).toUpperCase().padStart(8, '0').slice(0, 6);
  return `${month}${year}N${hex}`;
}
