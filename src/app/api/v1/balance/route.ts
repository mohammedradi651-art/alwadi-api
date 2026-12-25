import { NextResponse } from "next/server";
import { ApiAuthError, authenticatePartnerRequest } from "@/lib/partnerAuth";

export const preferredRegion = "fra1";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const partner = await authenticatePartnerRequest(req, "");
    return NextResponse.json({
      success: true,
      data: {
        partnerId: partner.id,
        name: partner.name,
        username: partner.username,
        balance: partner.balance,
        commissionPercent: partner.commissionPercent,
        status: partner.status,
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
      { success: false, code: "SERVER_ERROR", message: err?.message || "Failed to load balance." },
      { status: 500 }
    );
  }
}
