import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/adminAuth";
import { encryptSecret, generateApiCredentials } from "@/lib/crypto";
import { getDb } from "@/lib/firebaseAdmin";

export const preferredRegion = "fra1";
export const dynamic = "force-dynamic";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await requireAdminSession();
  if (!session) {
    return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await context.params;
    const body = await req.json();
    const db = getDb();
    const partnerRef = db.collection("alwaadi_partners").doc(id);

    if (body.action === "topup" || body.action === "deduct") {
      const amount = Number(body.amount || 0);
      if (!Number.isFinite(amount) || amount <= 0) {
        return NextResponse.json(
          { success: false, message: "يرجى إدخال مبلغ صحيح أكبر من صفر." },
          { status: 400 }
        );
      }

      const delta = body.action === "topup" ? amount : -amount;
      const result = await db.runTransaction(async (tx) => {
        const snap = await tx.get(partnerRef);
        if (!snap.exists) throw new Error("الحساب غير موجود.");
        const data = snap.data()!;
        const before = Number(data.balance || 0);
        const after = Math.round((before + delta) * 100) / 100;
        if (after < 0) {
          throw new Error("لا يمكن سحب مبلغ أكبر من الرصيد الحالي.");
        }
        const now = new Date().toISOString();
        tx.update(partnerRef, { balance: after, updatedAt: now });
        const txDoc = db.collection("alwaadi_transactions").doc();
        tx.set(txDoc, {
          type: body.action,
          partnerId: id,
          partnerName: data.name,
          amount,
          balanceBefore: before,
          balanceAfter: after,
          status: "completed",
          note: String(body.note || (body.action === "topup" ? "شحن رصيد من الإدارة" : "سحب رصيد من الإدارة")),
          createdBy: session.username,
          createdAt: now,
        });
        return after;
      });

      return NextResponse.json({ success: true, balance: result });
    }

    if (body.action === "rotate_keys") {
      const { apiKey, apiSecret } = generateApiCredentials();
      await partnerRef.update({
        apiKey,
        apiSecretEncrypted: encryptSecret(apiSecret),
        updatedAt: new Date().toISOString(),
      });
      return NextResponse.json({ success: true, apiKey, apiSecret });
    }

    const updates: Record<string, any> = { updatedAt: new Date().toISOString() };
    if (body.status === "active" || body.status === "suspended") {
      updates.status = body.status;
    }
    if (body.commissionPercent !== undefined) {
      updates.commissionPercent = Math.max(0, Number(body.commissionPercent) || 0);
    }
    if (body.allowedIps !== undefined) {
      updates.allowedIps = String(body.allowedIps)
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
    }

    await partnerRef.update(updates);
    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, message: err?.message || "Update failed." },
      { status: 400 }
    );
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await requireAdminSession();
  if (!session) {
    return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await context.params;
    const db = getDb();
    await db.collection("alwaadi_partners").doc(id).delete();
    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, message: err?.message || "Delete failed." },
      { status: 500 }
    );
  }
}
