import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from "node:crypto";

/**
 * AES-256-GCM. The passphrase is a host secret, never a value from the browser.
 * v1 uses EDU_BHARAT_KEY_SECRET. Where the host has not set it, v2 uses the sign-in secret that every live host already has.
 */
function material(version: "v1" | "v2"): Buffer | null {
  const secret = (version === "v1" ? process.env.EDU_BHARAT_KEY_SECRET : process.env.BETTER_AUTH_SECRET)?.trim();
  if (!secret || secret.length < 8) return null;
  return scryptSync(secret, version === "v1" ? "edubharat-ai-v1" : "edubharat-keys-v2", 32);
}

export function canStoreKeys(): boolean {
  return Boolean(material("v1") ?? material("v2"));
}

export function encryptSecret(plain: string): string {
  const version = material("v1") ? "v1" : "v2";
  const key = material(version);
  if (!key) throw new Error("The host has not set EDU_BHARAT_KEY_SECRET, so a new API key cannot be saved.");
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const data = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${version}.${iv.toString("hex")}.${tag.toString("hex")}.${data.toString("hex")}`;
}

export function decryptSecret(packed: string): string {
  const [version, ivHex, tagHex, dataHex] = packed.split(".");
  const key = version === "v1" || version === "v2" ? material(version) : null;
  if (!key) throw new Error("The host secret is missing, so a saved API key cannot be read.");
  if (!ivHex || !tagHex || !dataHex) throw new Error("Saved key is damaged");
  const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(ivHex, "hex"));
  decipher.setAuthTag(Buffer.from(tagHex, "hex"));
  const plain = Buffer.concat([decipher.update(Buffer.from(dataHex, "hex")), decipher.final()]);
  return plain.toString("utf8");
}

export function keyHint(plain: string): string {
  const trimmed = plain.trim();
  if (trimmed.length < 4) return "····";
  return `····${trimmed.slice(-4)}`;
}
