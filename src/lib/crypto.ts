import crypto from "crypto";

const FALLBACK_DEV_SECRET = "alwaadi-gateway-dev-secret-change-in-production-env";

function getMasterKey(): Buffer {
  const raw = process.env.MASTER_ENCRYPTION_KEY || process.env.ADMIN_SESSION_SECRET || FALLBACK_DEV_SECRET;
  return crypto.createHash("sha256").update(raw).digest();
}

function getSessionSecret(): string {
  return process.env.ADMIN_SESSION_SECRET || process.env.MASTER_ENCRYPTION_KEY || FALLBACK_DEV_SECRET;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(":");
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const expected = Buffer.from(keyHex, "hex");
  const actual = crypto.scryptSync(password, salt, 64);
  if (expected.length !== actual.length) return false;
  return crypto.timingSafeEqual(expected, actual);
}

export function encryptSecret(plainText: string): string {
  const key = getMasterKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(plainText, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("hex")}:${tag.toString("hex")}:${encrypted.toString("hex")}`;
}

export function decryptSecret(payload: string): string {
  const [ivHex, tagHex, dataHex] = payload.split(":");
  if (!ivHex || !tagHex || !dataHex) {
    throw new Error("Invalid encrypted secret format");
  }
  const key = getMasterKey();
  const decipher = crypto.createDecipheriv("aes-256-gcm", key, Buffer.from(ivHex, "hex"));
  decipher.setAuthTag(Buffer.from(tagHex, "hex"));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(dataHex, "hex")),
    decipher.final(),
  ]);
  return decrypted.toString("utf8");
}

export function signHmacSha256(secret: string, message: string): string {
  return crypto.createHmac("sha256", secret).update(message, "utf8").digest("hex");
}

export function verifyHmacSha256(secret: string, message: string, providedHex: string): boolean {
  const expectedHex = signHmacSha256(secret, message);
  const a = Buffer.from(expectedHex, "hex");
  const b = Buffer.from(String(providedHex || "").trim().toLowerCase(), "hex");
  if (a.length !== b.length || a.length === 0) return false;
  return crypto.timingSafeEqual(a, b);
}

export function generateApiCredentials() {
  const apiKey = `alw_live_${crypto.randomBytes(12).toString("hex")}`;
  const apiSecret = `alw_sec_${crypto.randomBytes(24).toString("hex")}`;
  return { apiKey, apiSecret };
}

export function safeCompareStrings(a: string, b: string): boolean {
  const bufA = Buffer.from(String(a), "utf8");
  const bufB = Buffer.from(String(b), "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function createAdminToken(username: string): string {
  const exp = Date.now() + 12 * 60 * 60 * 1000; // 12 hours
  const payload = Buffer.from(JSON.stringify({ u: username, exp })).toString("base64url");
  const sig = signHmacSha256(getSessionSecret(), payload);
  return `${payload}.${sig}`;
}

export function verifyAdminToken(token: string | undefined): { username: string } | null {
  if (!token || !token.includes(".")) return null;
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return null;
  if (!verifyHmacSha256(getSessionSecret(), payload, sig)) return null;
  try {
    const decoded = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (!decoded?.u || typeof decoded.exp !== "number" || Date.now() > decoded.exp) {
      return null;
    }
    return { username: String(decoded.u) };
  } catch {
    return null;
  }
}
