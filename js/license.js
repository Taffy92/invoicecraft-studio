/**
 * Offline deterministic Pro License Key verifier for InvoiceCraft Studio.
 * Format: ICPRO-XXXX-XXXX-CCCC
 */

const SALT = "INVOICECRAFT_STUDIO_PRO_V1_2026";

export function computeKeyChecksum(payload8) {
  const input = `${SALT}:${payload8.toUpperCase()}`;
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return ((hash ^ (hash >>> 16)) & 0xffff).toString(16).toUpperCase().padStart(4, "0");
}

export function generateProKey(seedHex8) {
  const clean = String(seedHex8 || "")
    .toUpperCase()
    .replace(/[^0-9A-F]/g, "")
    .padEnd(8, "A")
    .slice(0, 8);
  const checksum = computeKeyChecksum(clean);
  return `ICPRO-${clean.slice(0, 4)}-${clean.slice(4, 8)}-${checksum}`;
}

export function verifyProLicense(key) {
  const normalized = String(key || "").trim().toUpperCase();
  const match = normalized.match(/^ICPRO-([0-9A-F]{4})-([0-9A-F]{4})-([0-9A-F]{4})$/);
  if (!match) {
    return { valid: false, reason: "Invalid key format. Expected ICPRO-XXXX-XXXX-XXXX." };
  }
  const payload = `${match[1]}${match[2]}`;
  const expected = computeKeyChecksum(payload);
  if (match[3] !== expected) {
    return { valid: false, reason: "License key checksum mismatch." };
  }
  return { valid: true, key: normalized, tier: "PRO_LIFETIME" };
}
