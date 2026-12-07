import { createCipheriv, createDecipheriv, createHash, randomBytes, timingSafeEqual } from "node:crypto";

function keyFromSecret(secret: string): Buffer {
  return createHash("sha256").update(secret, "utf8").digest();
}

export function encryptionConfigured(): boolean {
  return (process.env.TOKEN_ENCRYPTION_KEY?.trim() ?? "").length >= 16;
}

export function encryptString(plain: string, secret = process.env.TOKEN_ENCRYPTION_KEY?.trim() ?? ""): string {
  if (secret.length < 16) throw new Error("TOKEN_ENCRYPTION_KEY is missing");
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", keyFromSecret(secret), iv);
  const encrypted = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, encrypted]).toString("base64url");
}

export function decryptString(payload: string, secret = process.env.TOKEN_ENCRYPTION_KEY?.trim() ?? ""): string {
  if (secret.length < 16) throw new Error("TOKEN_ENCRYPTION_KEY is missing");
  const buf = Buffer.from(payload, "base64url");
  if (buf.length < 29) throw new Error("ciphertext too short");
  const iv = buf.subarray(0, 12);
  const tag = buf.subarray(12, 28);
  const data = buf.subarray(28);
  const decipher = createDecipheriv("aes-256-gcm", keyFromSecret(secret), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8");
}

export function randomToken(bytes = 32): string {
  return randomBytes(bytes).toString("base64url");
}

export function sha256Base64Url(value: string): string {
  return createHash("sha256").update(value).digest("base64url");
}

export function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}
