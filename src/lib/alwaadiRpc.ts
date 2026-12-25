const ALWAADI_BASE_URL = "https://api.alwaadi.net";
const ALWAADI_DB = "alwaadi_DB";
const ALWAADI_USERNAME = process.env.ALWAADI_USERNAME || "770326M";
const ALWAADI_PASSWORD = process.env.ALWAADI_PASSWORD || "770326828moh";

const BROWSER_HEADERS: Record<string, string> = {
  "Content-Type": "application/json",
  Accept: "application/json",
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  Origin: ALWAADI_BASE_URL,
  Referer: `${ALWAADI_BASE_URL}/web`,
  "X-Requested-With": "XMLHttpRequest",
};

interface AlwaadiSession {
  uid: number;
  cookie: string;
  createdAt: number;
}

const SESSION_TTL_MS = 30 * 60 * 1000;
let cachedSession: AlwaadiSession | null = null;
let pendingAuth: Promise<AlwaadiSession> | null = null;

class OdooSessionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "OdooSessionError";
  }
}

function extractCookies(headers: Headers): string {
  const getSetCookie = (headers as unknown as { getSetCookie?: () => string[] }).getSetCookie;
  const rawCookies =
    typeof getSetCookie === "function"
      ? getSetCookie.call(headers)
      : [headers.get("set-cookie")].filter((v): v is string => Boolean(v));

  return rawCookies
    .map((c) => c.split(";")[0]?.trim())
    .filter(Boolean)
    .join("; ");
}

async function parseJsonOrThrow(resp: Response, step: string): Promise<any> {
  const text = await resp.text();
  let data: any = null;
  try {
    data = JSON.parse(text);
  } catch {
    if (resp.status === 401 || resp.status === 403) {
      throw new OdooSessionError(`Upstream session error (${resp.status}) in ${step}`);
    }
    throw new Error(`Upstream error (${resp.status}) in ${step}`);
  }
  if (!resp.ok) {
    if (resp.status === 401 || resp.status === 403) {
      throw new OdooSessionError(`Upstream session error (${resp.status}) in ${step}`);
    }
    throw new Error(`Upstream HTTP ${resp.status} in ${step}`);
  }
  if (data?.error) {
    const errName = String(data.error?.data?.name || "");
    const msg = data.error?.data?.message || data.error?.message || `Odoo error in ${step}`;
    if (
      errName.includes("SessionExpired") ||
      msg.toLowerCase().includes("session expired") ||
      data.error?.code === 100
    ) {
      throw new OdooSessionError(msg);
    }
    throw new Error(msg);
  }
  return data;
}

export async function authenticateAlwaadi(forceRefresh = false): Promise<AlwaadiSession> {
  if (!forceRefresh && cachedSession && Date.now() - cachedSession.createdAt < SESSION_TTL_MS) {
    return cachedSession;
  }
  if (!forceRefresh && pendingAuth) {
    return pendingAuth;
  }

  pendingAuth = (async () => {
    const resp = await fetch(`${ALWAADI_BASE_URL}/web/session/authenticate`, {
      method: "POST",
      headers: BROWSER_HEADERS,
      body: JSON.stringify({
        jsonrpc: "2.0",
        method: "call",
        params: {
          db: ALWAADI_DB,
          login: ALWAADI_USERNAME,
          password: ALWAADI_PASSWORD,
        },
        id: Date.now(),
      }),
      cache: "no-store",
    });

    const data = await parseJsonOrThrow(resp, "authenticate");
    const uid = data?.result?.uid;
    const cookie = extractCookies(resp.headers);

    if (!uid || typeof uid !== "number") {
      throw new Error("Failed to authenticate with Alwaadi upstream");
    }

    cachedSession = { uid, cookie, createdAt: Date.now() };
    return cachedSession;
  })();

  try {
    return await pendingAuth;
  } finally {
    pendingAuth = null;
  }
}

export async function callAlwaadiKw<T = any>(
  model: string,
  method: string,
  args: any[] = [],
  kwargs: Record<string, any> = {},
  includeContextUid = false
): Promise<T> {
  const execute = async (session: AlwaadiSession): Promise<T> => {
    const headers: Record<string, string> = { ...BROWSER_HEADERS };
    if (session.cookie) headers.Cookie = session.cookie;

    const finalKwargs = includeContextUid
      ? { ...kwargs, context: { ...(kwargs.context || {}), uid: session.uid } }
      : kwargs;

    const resp = await fetch(`${ALWAADI_BASE_URL}/web/dataset/call_kw/${model}/${method}`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        jsonrpc: "2.0",
        method: "call",
        params: { model, method, args, kwargs: finalKwargs },
        id: Date.now(),
      }),
      cache: "no-store",
    });

    const data = await parseJsonOrThrow(resp, `${model}.${method}`);
    return data.result as T;
  };

  const session = await authenticateAlwaadi();
  try {
    return await execute(session);
  } catch (err) {
    if (err instanceof OdooSessionError) {
      cachedSession = null;
      const freshSession = await authenticateAlwaadi(true);
      return await execute(freshSession);
    }
    throw err;
  }
}

export async function lookupAlwaadiCard(cardNumber: string) {
  const rows = await callAlwaadiKw<any[]>(
    "subscribers",
    "search_read",
    [[["num_card", "=", cardNumber], ["is_replaced", "=", false]]],
    {
      limit: 1,
      fields: ["id", "name", "num_card", "expiry_date", "remaining_days", "mobile", "status"],
    }
  );

  if (!Array.isArray(rows) || rows.length === 0) {
    return null;
  }

  const sub = rows[0];
  const rawMobile = sub.mobile;
  const mobile = rawMobile && rawMobile !== false ? String(rawMobile).trim() : "";
  return {
    subscriberId: sub.id as number,
    name: String(sub.name || "").trim(),
    cardNumber: String(sub.num_card || cardNumber).trim(),
    expiryDate: String(sub.expiry_date || "").trim(),
    daysLeft: typeof sub.remaining_days === "number" ? sub.remaining_days : 0,
    mobile,
    status: String(sub.status || "").trim(),
  };
}

export async function getAlwaadiPackages() {
  const rows = await callAlwaadiKw<any[]>(
    "renewal.categories",
    "search_read",
    [[["is_active", "=", true]]],
    {
      fields: ["id", "name", "price", "is_active"],
      order: "price asc",
    }
  );
  return (rows || []).map((r) => ({
    id: r.id as number,
    name: String(r.name || "").trim(),
    price: Number(r.price || 0),
    isActive: Boolean(r.is_active),
  }));
}

let cachedDefaults: { data: Record<string, any>; fetchedAt: number } | null = null;

async function getCachedRenewalDefaults(): Promise<Record<string, any>> {
  const now = Date.now();
  if (cachedDefaults && now - cachedDefaults.fetchedAt < 30 * 60 * 1000) {
    return cachedDefaults.data;
  }
  const defaults = await callAlwaadiKw<Record<string, any>>(
    "renewal.proces",
    "default_get",
    [["sales_centers", "sales_centers_email", "renewal_proces_date", "payment_type"]]
  );
  const data = defaults || {};
  cachedDefaults = { data, fetchedAt: now };
  return data;
}

export async function renewAlwaadiCard(
  cardNumber: string,
  categoryId: number,
  officialPrice: number,
  categoryLabel: string,
  mobileInput?: string,
  knownSubscriberId?: number,
  knownSubscriberName?: string
) {
  let subscriberId = knownSubscriberId && knownSubscriberId > 0 ? knownSubscriberId : 0;
  let subscriberName = knownSubscriberName?.trim() || "";
  let fallbackMobile = "";
  let currentExpiry = "";

  if (!subscriberId) {
    const subRows = await callAlwaadiKw<any[]>(
      "subscribers",
      "search_read",
      [[["num_card", "=", cardNumber]]],
      { limit: 1, fields: ["id", "name", "num_card", "mobile", "expiry_date"] }
    );
    if (!Array.isArray(subRows) || subRows.length === 0) {
      throw new Error(`رقم الكرت ${cardNumber} غير موجود في منظومة الوادي.`);
    }
    const sub = subRows[0];
    subscriberId = sub.id as number;
    subscriberName = String(sub.name || "").trim();
    fallbackMobile = sub.mobile && sub.mobile !== false ? String(sub.mobile).trim() : "";
    currentExpiry = String(sub.expiry_date || "").trim();
  }

  const rawMobile = mobileInput?.trim() || fallbackMobile;
  const digitsMobile = rawMobile.replace(/\D/g, "");
  const validMobile = /^7\d{8}$/.test(digitsMobile) ? digitsMobile : "";

  const defaults = await getCachedRenewalDefaults();

  const payload: Record<string, any> = {
    subscriber: subscriberId,
    renewal_categories: categoryId,
    price: officialPrice,
    mobile: validMobile || false,
    payment_type: defaults?.payment_type || "cash",
  };
  if (defaults?.sales_centers != null) payload.sales_centers = defaults.sales_centers;
  if (defaults?.renewal_proces_date != null) payload.renewal_proces_date = defaults.renewal_proces_date;

  const recordId = await callAlwaadiKw<number>("renewal.proces", "create", [payload]);
  if (!recordId) {
    throw new Error("فشل إنشاء سجل التجديد في منظومة الوادي.");
  }

  await callAlwaadiKw("renewal.proces", "create_other", [[recordId]]).catch(() => null);

  return {
    alwaadiRecordId: recordId,
    subscriberId,
    subscriberName,
    cardNumber,
    categoryId,
    categoryName: categoryLabel,
    upstreamCost: officialPrice,
    newExpiryDate: currentExpiry,
    daysLeft: null,
  };
}
