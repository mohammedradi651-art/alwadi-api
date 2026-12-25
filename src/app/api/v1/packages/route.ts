import { NextResponse } from "next/server";
import { APPROVED_PACKAGES } from "@/lib/packages";
import { ApiAuthError, authenticatePartnerRequest } from "@/lib/partnerAuth";

export const preferredRegion = "fra1";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    await authenticatePartnerRequest(req, "");

    return NextResponse.json({
      success: true,
      code: "ALW_SUCCESS",
      packages: APPROVED_PACKAGES,
    });
  } catch (err: any) {
    if (err instanceof ApiAuthError) {
      return NextResponse.json(
        { success: false, code: err.code, message: err.message },
        { status: err.status }
      );
    }
    return NextResponse.json(
      { success: false, code: "SERVER_ERROR", message: err?.message || "Failed to load packages." },
      { status: 500 }
    );
  }
}
