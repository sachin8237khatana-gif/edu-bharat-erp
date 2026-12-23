import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from "node:crypto";

/** AES-256-GCM. The passphrase is the host secret, never a value from the browser. */
function material(): Buffer | null {
  const secret = process.env.EDU_BHARAT_KEY_SECRET?.trim();
  if (!secret) return null;
  return scryptSync(secret, "edubharat-ai-v1", 32);
}

export function canStoreKeys(): boolean {
  return material() !== null;
}

export function encryptSecret(plain: string): string {
  const key = material();
  if (!key) throw new Error("The host has not set EDU_BHARAT_KEY_SECRET, so a new API key cannot be saved.");
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const data = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `v1.${iv.toString("hex")}.${tag.toString("hex")}.${data.toString("hex")}`;
}

export function decryptSecret(packed: string): string {
  const key = material();
  if (!key) throw new Error("The host secret is missing, so a saved API key cannot be read.");
  const [version, ivHex, tagHex, dataHex] = packed.split(".");
  if (version !== "v1" || !ivHex || !tagHex || !dataHex) throw new Error("Saved key is damaged");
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
