import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from "node:crypto";

/* ── Wave 90 · Provider-setting encryption — keys never rest in plaintext ──
 * Payment/SMS API keys entered on the Provider Settings page are stored in the
 * ProviderSetting table encrypted with AES-256-GCM. The encryption key is
 * derived (scrypt) from SETTINGS_SECRET, falling back to SESSION_SECRET, so a
 * deployment that already sets a session secret needs no extra config.
 *
 * Stored format: v1.<iv-b64>.<ciphertext-b64>.<gcm-tag-b64>
 * ──────────────────────────────────────────────────────────────────────── */

function settingsKey(): Buffer {
  const secret = process.env.SETTINGS_SECRET || process.env.SESSION_SECRET;
  // 16+ chars required to count as intentional; otherwise the sandbox dev
  // fallback keeps local settings readable (production sets SESSION_SECRET).
  const material = secret && secret.length >= 16 ? secret : "nyansapo-sandbox-dev-secret-01";
  return scryptSync(material, "nyansapo-provider-settings-v1", 32);
}

export function encryptSecret(plain: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", settingsKey(), iv);
  const ct = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `v1.${iv.toString("base64")}.${ct.toString("base64")}.${tag.toString("base64")}`;
}

export function decryptSecret(stored: string): string | null {
  try {
    const [v, ivB64, ctB64, tagB64] = String(stored).split(".");
    if (v !== "v1") return null;
    const decipher = createDecipheriv("aes-256-gcm", settingsKey(), Buffer.from(ivB64, "base64"));
    decipher.setAuthTag(Buffer.from(tagB64, "base64"));
    return Buffer.concat([decipher.update(Buffer.from(ctB64, "base64")), decipher.final()]).toString("utf8");
  } catch {
    return null;
  }
}

/** Display form for UI lists — never the key itself. */
export function maskSecret(value: string): string {
  if (!value) return "";
  if (value.length <= 8) return "••••••••";
  return `${value.slice(0, 4)}••••••••${value.slice(-4)}`;
}
