import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/adminAuth";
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
    const snap = await db
      .collection("alwaadi_transactions")
      .orderBy("createdAt", "desc")
      .limit(100)
      .get();

    const transactions = snap.docs.map((doc) => ({
      id: doc.id,
      ...doc.data(),
    }));

    return NextResponse.json({ success: true, transactions });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, message: err?.message || "Failed to load transactions." },
      { status: 500 }
    );
  }
}
