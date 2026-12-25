import { decryptSecret, verifyHmacSha256, verifyPassword } from "./crypto";
import { getDb } from "./firebaseAdmin";

export interface PartnerAccount {
  id: string;
  name: string;
  username: string;
  apiKey: string;
  apiSecretEncrypted: string;
  balance: number;
  commissionPercent: number;
  status: "active" | "suspended";
  allowedIps: string[];
  totalRenewals: number;
  totalSpent: number;
  createdAt: string;
}

export class ApiAuthError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

const MAX_CLOCK_SKEW_SEC = 300; // 5 minutes anti-replay window

export async function authenticatePartnerRequest(
  req: Request,
  rawBody: string
): Promise<PartnerAccount> {
  const apiKey = req.headers.get("x-api-key")?.trim();
  const timestampStr = req.headers.get("x-timestamp")?.trim();
  const signature = req.headers.get("x-signature")?.trim();
  const partnerUser = req.headers.get("x-partner-username")?.trim();
  const partnerPass = req.headers.get("x-partner-password")?.trim();

  if (!apiKey || !timestampStr || !signature) {
    throw new ApiAuthError(
      401,
      "MISSING_AUTH_HEADERS",
      "Missing required security headers: X-API-Key, X-Timestamp, X-Signature."
    );
  }

  const ts = Number(timestampStr);
  if (!Number.isFinite(ts)) {
    throw new ApiAuthError(401, "INVALID_TIMESTAMP", "X-Timestamp must be a Unix epoch in seconds.");
  }

  const nowSec = Math.floor(Date.now() / 1000);
  if (Math.abs(nowSec - ts) > MAX_CLOCK_SKEW_SEC) {
    throw new ApiAuthError(
      401,
      "TIMESTAMP_EXPIRED",
      "Request timestamp expired (exceeds 300s replay-protection window)."
    );
  }

  const db = getDb();
  const snap = await db
    .collection("alwaadi_partners")
    .where("apiKey", "==", apiKey)
    .limit(1)
    .get();

  if (snap.empty) {
    throw new ApiAuthError(401, "INVALID_API_KEY", "Invalid X-API-Key.");
  }

  const doc = snap.docs[0];
  const partner = { id: doc.id, ...(doc.data() as Omit<PartnerAccount, "id">) };

  if (partner.status !== "active") {
    throw new ApiAuthError(403, "ACCOUNT_SUSPENDED", "Partner account is suspended.");
  }

  // Optional IP allowlist check
  if (Array.isArray(partner.allowedIps) && partner.allowedIps.length > 0) {
    const forwarded = req.headers.get("x-forwarded-for") || "";
    const clientIp = forwarded.split(",")[0]?.trim() || "";
    if (!clientIp || !partner.allowedIps.includes(clientIp)) {
      throw new ApiAuthError(403, "IP_NOT_ALLOWED", "Client IP is not in partner allowlist.");
    }
  }

  // Optional username/password verification if partner supplies them
  if (partnerUser || partnerPass) {
    const storedPassHash = (doc.data() as any).passwordHash;
    if (
      !partnerUser ||
      !partnerPass ||
      partnerUser !== partner.username ||
      !storedPassHash ||
      !verifyPassword(partnerPass, storedPassHash)
    ) {
      throw new ApiAuthError(401, "INVALID_CREDENTIALS", "Invalid partner username or password.");
    }
  }

  // Verify HMAC-SHA256 signature: HMAC(apiSecret, "${timestamp}.${METHOD}.${pathname}.${rawBody}")
  const url = new URL(req.url);
  const signingPayload = `${timestampStr}.${req.method.toUpperCase()}.${url.pathname}.${rawBody}`;
  const apiSecret = decryptSecret(partner.apiSecretEncrypted);

  if (!verifyHmacSha256(apiSecret, signingPayload, signature)) {
    throw new ApiAuthError(401, "INVALID_SIGNATURE", "HMAC-SHA256 signature verification failed.");
  }

  return partner;
}
