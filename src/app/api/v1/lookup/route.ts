import { NextResponse } from "next/server";
import { lookupAlwaadiCard } from "@/lib/alwaadiRpc";
import { ApiAuthError, authenticatePartnerRequest } from "@/lib/partnerAuth";

export const preferredRegion = "fra1";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const rawBody = await req.text();
  try {
    await authenticatePartnerRequest(req, rawBody);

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
    if (!cardNumber) {
      return NextResponse.json(
        { success: false, code: "MISSING_CARD_NUMBER", message: "cardNumber is required." },
        { status: 400 }
      );
    }

    const startedAt = Date.now();
    const subscriber = await lookupAlwaadiCard(cardNumber);
    const upstreamLatencyMs = Date.now() - startedAt;

    if (!subscriber) {
      return NextResponse.json(
        {
          success: false,
          found: false,
          code: "CARD_NOT_FOUND",
          message: `رقم الكرت ${cardNumber} غير موجود في منظومة الوادي.`,
          upstreamLatencyMs,
        },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      found: true,
      upstreamLatencyMs,
      data: subscriber,
    });
  } catch (err: any) {
    if (err instanceof ApiAuthError) {
      return NextResponse.json(
        { success: false, code: err.code, message: err.message },
        { status: err.status }
      );
    }
    console.error("[v1/lookup] Error:", err);
    return NextResponse.json(
      { success: false, code: "UPSTREAM_ERROR", message: err?.message || "Lookup failed." },
      { status: 502 }
    );
  }
}
