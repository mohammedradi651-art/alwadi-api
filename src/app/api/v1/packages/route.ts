import { NextResponse } from "next/server";
import { getAlwaadiPackages } from "@/lib/alwaadiRpc";
import { ApiAuthError, authenticatePartnerRequest } from "@/lib/partnerAuth";

export const preferredRegion = "fra1";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const partner = await authenticatePartnerRequest(req, "");
    const packages = await getAlwaadiPackages();

    const pricedPackages = packages.map((pkg) => {
      const markup = Math.round(pkg.price * (partner.commissionPercent / 100) * 100) / 100;
      return {
        id: pkg.id,
        name: pkg.name,
        basePrice: pkg.price,
        partnerPrice: Math.round((pkg.price + markup) * 100) / 100,
      };
    });

    return NextResponse.json({
      success: true,
      packages: pricedPackages,
    });
  } catch (err: any) {
    if (err instanceof ApiAuthError) {
      return NextResponse.json(
        { success: false, code: err.code, message: err.message },
        { status: err.status }
      );
    }
    console.error("[v1/packages] Error:", err);
    return NextResponse.json(
      { success: false, code: "UPSTREAM_ERROR", message: err?.message || "Failed to load packages." },
      { status: 502 }
    );
  }
}
