import { NextResponse } from "next/server";
import { lookupAlwaadiCard, renewAlwaadiCard } from "@/lib/alwaadiRpc";
import { getDb } from "@/lib/firebaseAdmin";
import { getApprovedPackage } from "@/lib/packages";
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

    const cardNumber = String(body.cardNumber || body.number || "").trim();
    const categoryId = Number(body.categoryId || body.packageId || 0);
    const mobile = body.mobile ? String(body.mobile).trim() : undefined;
    const subscriberIdInput = Number(body.subscriberId || 0) || undefined;
    const subscriberNameInput = body.subscriberName ? String(body.subscriberName).trim() : undefined;
    const isTestMode = body.testMode === true || body.action === "test_renew";
    const idempotencyKey =
      req.headers.get("x-idempotency-key")?.trim() || String(body.requestId || "").trim();

    if (!cardNumber) {
      return NextResponse.json(
        { success: false, code: "MISSING_CARD_NUMBER", message: "رقم الكرت (cardNumber) مطلوب." },
        { status: 400 }
      );
    }

    const db = getDb();
    const partnerRef = db.collection("alwaadi_partners").doc(partner.id);

    // Strict package whitelist check (only 1, 3, 7, 9 are allowed)
    const approvedPkg = getApprovedPackage(categoryId);
    if (!approvedPkg) {
      await db.collection("alwaadi_transactions").add({
        requestId: idempotencyKey || "",
        type: "renewal",
        partnerId: partner.id,
        partnerName: partner.name,
        cardNumber,
        categoryId,
        categoryName: "باقة غير معتمدة",
        status: "failed",
        errorMessage: "كود الباقة غير معتمد. الأكواد المسموحة فقط: 1، 3، 7، 9.",
        createdAt: new Date().toISOString(),
      }).catch(() => null);
      return NextResponse.json(
        {
          success: false,
          code: "INVALID_PACKAGE",
          message: "كود الباقة غير معتمد. الأكواد المسموحة فقط: 1، 3، 7، 9.",
        },
        { status: 400 }
      );
    }

    const partnerPrice = approvedPkg.apiPrice;
    const officialPrice = approvedPkg.officialPrice;

    // Safe test mode: verifies auth, balance, and card without executing renewal or keeping deduction
    if (isTestMode) {
      if (partner.balance < partnerPrice) {
        return NextResponse.json(
          {
            success: false,
            code: "INSUFFICIENT_BALANCE",
            message: "رصيدكم غير كافٍ",
          },
          { status: 402 }
        );
      }

      const sub = await lookupAlwaadiCard(cardNumber);
      if (!sub) {
        return NextResponse.json(
          {
            success: false,
            code: "CARD_NOT_FOUND",
            message: `رقم الكرت ${cardNumber} غير موجود في منظومة الوادي.`,
          },
          { status: 404 }
        );
      }

      return NextResponse.json({
        success: true,
        code: "ALW_TEST_SUCCESS",
        mode: "test",
        message: "تم اختبار العملية بنجاح (لم يتم خصم رصيد فعلي أو تفعيل الكرت).",
        data: {
          cardNumber: sub.cardNumber,
          subscriberId: sub.subscriberId,
          subscriberName: sub.name,
          packageId: approvedPkg.id,
          packageName: approvedPkg.label,
          officialPrice,
          chargedAmount: partnerPrice,
          currentBalance: partner.balance,
        },
      });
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

    const idemDocId = `${partner.id}_${idempotencyKey.replace(/[^a-zA-Z0-9_-]/g, "_")}`;
    const txRef = db.collection("alwaadi_transactions").doc(idemDocId);

    // Atomic Firestore transaction: idempotency + balance check + reserve funds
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
        tx.set(db.collection("alwaadi_transactions").doc(), {
          requestId: idempotencyKey,
          type: "renewal",
          partnerId: partner.id,
          partnerName: partner.name,
          cardNumber,
          categoryId: approvedPkg.id,
          categoryName: approvedPkg.label,
          officialPrice,
          partnerPrice,
          balanceBefore: currentBalance,
          balanceAfter: currentBalance,
          status: "failed",
          errorMessage: "رصيدكم غير كافٍ",
          createdAt: new Date().toISOString(),
        });
        return { insufficientBalance: true };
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
        categoryId: approvedPkg.id,
        categoryName: approvedPkg.label,
        officialPrice,
        partnerPrice,
        balanceBefore: currentBalance,
        balanceAfter: newBalance,
        status: "processing",
        createdAt: new Date().toISOString(),
      });

      return { duplicate: false, balanceAfter: newBalance };
    });

    if ((preCheck as any).insufficientBalance) {
      return NextResponse.json(
        {
          success: false,
          code: "INSUFFICIENT_BALANCE",
          message: "رصيدكم غير كافٍ",
        },
        { status: 402 }
      );
    }

    if (preCheck.duplicate) {
      const existing = preCheck.existing!;
      return NextResponse.json({
        success: existing.status === "completed",
        code: existing.status === "completed" ? "ALW_SUCCESS" : "ALW_FAILED",
        idempotentReplay: true,
        status: existing.status,
        data: existing,
      });
    }

    // Execute renewal upstream on Alwaadi
    try {
      const renewal = await renewAlwaadiCard(
        cardNumber,
        approvedPkg.id,
        officialPrice,
        approvedPkg.label,
        mobile,
        subscriberIdInput,
        subscriberNameInput
      );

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
        code: "ALW_SUCCESS",
        message: "تم التجديد بنجاح وخصم المبلغ من رصيدكم.",
        transactionId: idemDocId,
        balanceAfter: preCheck.balanceAfter,
        chargedAmount: partnerPrice,
        data: {
          ...renewal,
          packageId: approvedPkg.id,
          packageName: approvedPkg.label,
          officialPrice,
          chargedAmount: partnerPrice,
        },
      });
    } catch (upstreamErr: any) {
      // Atomic refund if upstream renewal fails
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
