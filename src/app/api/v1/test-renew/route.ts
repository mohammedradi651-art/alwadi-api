import { NextResponse } from "next/server";
import { lookupAlwaadiCard } from "@/lib/alwaadiRpc";
import { getApprovedPackage } from "@/lib/packages";
import { ApiAuthError, authenticatePartnerRequest } from "@/lib/partnerAuth";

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

    if (!cardNumber) {
      return NextResponse.json(
        { success: false, code: "MISSING_CARD_NUMBER", message: "رقم الكرت (cardNumber) مطلوب." },
        { status: 400 }
      );
    }

    const approvedPkg = getApprovedPackage(categoryId);
    if (!approvedPkg) {
      return NextResponse.json(
        {
          success: false,
          code: "INVALID_PACKAGE",
          message: "كود الباقة غير معتمد. الأكواد المسموحة فقط: 1، 3، 7، 9.",
        },
        { status: 400 }
      );
    }

    if (partner.balance < approvedPkg.apiPrice) {
      return NextResponse.json(
        {
          success: false,
          code: "INSUFFICIENT_BALANCE",
          message: `رصيدكم غير كافٍ. الرصيد الحالي: ${partner.balance} والمطلوب: ${approvedPkg.apiPrice}.`,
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
      message: "تمت تجربة العملية بنجاح بدون خصم فعلي أو تفعيل الكرت.",
      data: {
        cardNumber: sub.cardNumber,
        subscriberId: sub.subscriberId,
        subscriberName: sub.name,
        packageId: approvedPkg.id,
        packageName: approvedPkg.label,
        officialPrice: approvedPkg.officialPrice,
        chargedAmount: approvedPkg.apiPrice,
        currentBalance: partner.balance,
      },
    });
  } catch (err: any) {
    if (err instanceof ApiAuthError) {
      return NextResponse.json(
        { success: false, code: err.code, message: err.message },
        { status: err.status }
      );
    }
    return NextResponse.json(
      { success: false, code: "SERVER_ERROR", message: err?.message || "Test failed." },
      { status: 500 }
    );
  }
}
