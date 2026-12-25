import { NextResponse } from "next/server";
import { callAlwaadiKw, renewAlwaadiCard } from "@/lib/alwaadiRpc";
import { getDb } from "@/lib/firebaseAdmin";
import { ApiAuthError, authenticatePartnerRequest } from "@/lib/partnerAuth";
import { FieldValue } from "firebase-admin/firestore";

export const preferredRegion = "fra1";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const rawBody = await req.text();
  try {
    const partner = await authenticatePartnerRequest(req, rawBody);

    let body: any = {};
    try {
      body = rawBody ? JSON.parse(rawBody) : {};
    } catch {
      return NextResponse.json(
        { success: false, code: "INVALID_JSON", message: "Invalid JSON payload." },
        { status: 400 }
      );
    }

    const cardNumber = String(body.cardNumber || "").trim();
    const categoryId = Number(body.categoryId || body.packageId || 0);
    const mobile = body.mobile ? String(body.mobile).trim() : undefined;
    const idempotencyKey =
      req.headers.get("x-idempotency-key")?.trim() || String(body.requestId || "").trim();

    if (!cardNumber || !Number.isInteger(categoryId) || categoryId <= 0) {
      return NextResponse.json(
        {
          success: false,
          code: "INVALID_INPUT",
          message: "cardNumber and valid categoryId are required.",
        },
        { status: 400 }
      );
    }

    if (!idempotencyKey || idempotencyKey.length < 6) {
      return NextResponse.json(
        {
          success: false,
          code: "MISSING_IDEMPOTENCY_KEY",
          message: "Header X-Idempotency-Key (or body.requestId, min 6 chars) is required.",
        },
        { status: 400 }
      );
    }

    // 1. Fetch official category price from Alwaadi before reserving balance
    const catRows = await callAlwaadiKw<any[]>(
      "renewal.categories",
      "search_read",
      [[["id", "=", categoryId]]],
      { limit: 1, fields: ["id", "name", "price", "is_active"] }
    );

    if (!Array.isArray(catRows) || catRows.length === 0) {
      return NextResponse.json(
        { success: false, code: "PACKAGE_NOT_FOUND", message: "فئة التجديد غير موجودة." },
        { status: 404 }
      );
    }

    const cat = catRows[0];
    const upstreamCost = Number(cat.price || 0);
    const profit = Math.round(upstreamCost * (partner.commissionPercent / 100) * 100) / 100;
    const partnerPrice = Math.round((upstreamCost + profit) * 100) / 100;

    const db = getDb();
    const partnerRef = db.collection("alwaadi_partners").doc(partner.id);
    const idemDocId = `${partner.id}_${idempotencyKey.replace(/[^a-zA-Z0-9_-]/g, "_")}`;
    const txRef = db.collection("alwaadi_transactions").doc(idemDocId);

    // 2. Atomic Firestore transaction: check idempotency + verify balance + reserve funds
    const preCheck = await db.runTransaction(async (tx) => {
      const [partnerSnap, existingTxSnap] = await Promise.all([tx.get(partnerRef), tx.get(txRef)]);

      if (existingTxSnap.exists) {
        return { duplicate: true, existing: existingTxSnap.data() };
      }

      if (!partnerSnap.exists) {
        throw new ApiAuthError(404, "PARTNER_NOT_FOUND", "Partner account not found.");
      }

      const pData = partnerSnap.data()!;
      if (pData.status !== "active") {
        throw new ApiAuthError(403, "ACCOUNT_SUSPENDED", "Partner account is suspended.");
      }

      const currentBalance = Number(pData.balance || 0);
      if (currentBalance < partnerPrice) {
        throw new ApiAuthError(
          402,
          "INSUFFICIENT_BALANCE",
          `رصيدكم لدى المزود غير كافٍ. الرصيد الحالي: ${currentBalance} والمطلوب: ${partnerPrice}.`
        );
      }

      const newBalance = Math.round((currentBalance - partnerPrice) * 100) / 100;
      tx.update(partnerRef, {
        balance: newBalance,
        updatedAt: new Date().toISOString(),
      });

      tx.set(txRef, {
        id: idemDocId,
        requestId: idempotencyKey,
        type: "renewal",
        partnerId: partner.id,
        partnerName: partner.name,
        cardNumber,
        categoryId,
        categoryName: String(cat.name || ""),
        upstreamCost,
        partnerPrice,
        profit,
        balanceBefore: currentBalance,
        balanceAfter: newBalance,
        status: "processing",
        createdAt: new Date().toISOString(),
      });

      return { duplicate: false, balanceAfter: newBalance };
    });

    if (preCheck.duplicate) {
      const existing = preCheck.existing!;
      return NextResponse.json({
        success: existing.status === "completed",
        idempotentReplay: true,
        status: existing.status,
        data: existing,
      });
    }

    // 3. Execute renewal upstream on Alwaadi
    try {
      const renewal = await renewAlwaadiCard(cardNumber, categoryId, mobile);

      await db.runTransaction(async (tx) => {
        tx.update(txRef, {
          status: "completed",
          alwaadiRecordId: renewal.alwaadiRecordId,
          subscriberId: renewal.subscriberId,
          subscriberName: renewal.subscriberName,
          newExpiryDate: renewal.newExpiryDate,
          daysLeft: renewal.daysLeft,
          completedAt: new Date().toISOString(),
        });
        tx.update(partnerRef, {
          totalRenewals: FieldValue.increment(1),
          totalSpent: FieldValue.increment(partnerPrice),
        });
      });

      return NextResponse.json({
        success: true,
        transactionId: idemDocId,
        balanceAfter: preCheck.balanceAfter,
        chargedAmount: partnerPrice,
        data: renewal,
      });
    } catch (upstreamErr: any) {
      // 4. Atomic refund if upstream renewal fails
      await db.runTransaction(async (tx) => {
        const pSnap = await tx.get(partnerRef);
        const curBal = Number(pSnap.data()?.balance || 0);
        const refundedBalance = Math.round((curBal + partnerPrice) * 100) / 100;
        tx.update(partnerRef, {
          balance: refundedBalance,
          updatedAt: new Date().toISOString(),
        });
        tx.update(txRef, {
          status: "failed_refunded",
          errorMessage: upstreamErr?.message || "Upstream renewal failed",
          balanceAfterRefund: refundedBalance,
          updatedAt: new Date().toISOString(),
        });
      });

      return NextResponse.json(
        {
          success: false,
          refunded: true,
          code: "UPSTREAM_RENEWAL_FAILED",
          message: upstreamErr?.message || "فشلت عملية التجديد وتم استرجاع المبلغ تلقائياً.",
        },
        { status: 502 }
      );
    }
  } catch (err: any) {
    if (err instanceof ApiAuthError) {
      return NextResponse.json(
        { success: false, code: err.code, message: err.message },
        { status: err.status }
      );
    }
    console.error("[v1/renew] Error:", err);
    return NextResponse.json(
      { success: false, code: "SERVER_ERROR", message: err?.message || "Renewal failed." },
      { status: 500 }
    );
  }
}
