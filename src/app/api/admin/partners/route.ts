import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/adminAuth";
import { encryptSecret, generateApiCredentials, hashPassword } from "@/lib/crypto";
import { getDb } from "@/lib/firebaseAdmin";

export const preferredRegion = "fra1";
export const dynamic = "force-dynamic";

export async function GET() {
  const session = await requireAdminSession();
  if (!session) {
    return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
  }

  try {
    const db = getDb();
    const snap = await db.collection("alwaadi_partners").orderBy("createdAt", "desc").get();
    const partners = snap.docs.map((doc) => {
      const data = doc.data();
      return {
        id: doc.id,
        name: data.name,
        username: data.username,
        apiKey: data.apiKey,
        balance: Number(data.balance || 0),
        commissionPercent: Number(data.commissionPercent || 0),
        status: data.status || "active",
        allowedIps: Array.isArray(data.allowedIps) ? data.allowedIps : [],
        totalRenewals: Number(data.totalRenewals || 0),
        totalSpent: Number(data.totalSpent || 0),
        createdAt: data.createdAt || "",
      };
    });

    return NextResponse.json({ success: true, partners });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, message: err?.message || "Failed to load partners." },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  const session = await requireAdminSession();
  if (!session) {
    return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const name = String(body.name || "").trim();
    const username = String(body.username || "").trim();
    const password = String(body.password || "").trim();
    const initialBalance = Number(body.balance || 0);
    const commissionPercent = Number(body.commissionPercent || 0);
    const allowedIpsRaw = String(body.allowedIps || "").trim();
    const allowedIps = allowedIpsRaw
      ? allowedIpsRaw.split(",").map((ip) => ip.trim()).filter(Boolean)
      : [];

    if (!name || !username || password.length < 6) {
      return NextResponse.json(
        {
          success: false,
          message: "يرجى إدخال اسم الحساب واسم المستخدم وكلمة مرور (6 أحرف على الأقل).",
        },
        { status: 400 }
      );
    }

    const db = getDb();
    const existing = await db
      .collection("alwaadi_partners")
      .where("username", "==", username)
      .limit(1)
      .get();

    if (!existing.empty) {
      return NextResponse.json(
        { success: false, message: "اسم المستخدم مستخدم مسبقاً لحساب آخر." },
        { status: 409 }
      );
    }

    const { apiKey, apiSecret } = generateApiCredentials();
    const now = new Date().toISOString();
    const docRef = db.collection("alwaadi_partners").doc();

    await docRef.set({
      name,
      username,
      passwordHash: hashPassword(password),
      apiKey,
      apiSecretEncrypted: encryptSecret(apiSecret),
      balance: Number.isFinite(initialBalance) ? Math.max(0, initialBalance) : 0,
      commissionPercent: Number.isFinite(commissionPercent) ? Math.max(0, commissionPercent) : 0,
      status: "active",
      allowedIps,
      totalRenewals: 0,
      totalSpent: 0,
      createdAt: now,
      updatedAt: now,
    });

    if (initialBalance > 0) {
      await db.collection("alwaadi_transactions").add({
        type: "topup",
        partnerId: docRef.id,
        partnerName: name,
        amount: initialBalance,
        balanceBefore: 0,
        balanceAfter: initialBalance,
        status: "completed",
        note: "رصيد افتتاحي عند إنشاء الحساب",
        createdBy: session.username,
        createdAt: now,
      });
    }

    return NextResponse.json({
      success: true,
      partner: {
        id: docRef.id,
        name,
        username,
        password,
        apiKey,
        apiSecret,
        balance: initialBalance,
        commissionPercent,
        status: "active",
        allowedIps,
      },
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, message: err?.message || "Failed to create partner." },
      { status: 500 }
    );
  }
}
