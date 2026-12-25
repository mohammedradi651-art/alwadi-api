import { NextResponse } from "next/server";
import { ADMIN_COOKIE_NAME, requireAdminSession } from "@/lib/adminAuth";
import { createAdminToken, safeCompareStrings } from "@/lib/crypto";

export const preferredRegion = "fra1";
export const dynamic = "force-dynamic";

export async function GET() {
  const session = await requireAdminSession();
  if (!session) {
    return NextResponse.json({ authenticated: false }, { status: 401 });
  }
  return NextResponse.json({ authenticated: true, username: session.username });
}

export async function POST(req: Request) {
  try {
    const { username, password } = await req.json();
    const expectedUser = process.env.ADMIN_USERNAME || "770326M";
    const expectedPass = process.env.ADMIN_PASSWORD || "770326828moh";

    if (
      !username ||
      !password ||
      !safeCompareStrings(String(username).trim(), expectedUser) ||
      !safeCompareStrings(String(password), expectedPass)
    ) {
      return NextResponse.json(
        { success: false, message: "اسم المستخدم أو كلمة المرور غير صحيحة." },
        { status: 401 }
      );
    }

    const token = createAdminToken(expectedUser);
    const res = NextResponse.json({ success: true, username: expectedUser });
    res.cookies.set(ADMIN_COOKIE_NAME, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 12 * 60 * 60,
    });
    return res;
  } catch {
    return NextResponse.json(
      { success: false, message: "حدث خطأ أثناء تسجيل الدخول." },
      { status: 500 }
    );
  }
}

export async function DELETE() {
  const res = NextResponse.json({ success: true });
  res.cookies.set(ADMIN_COOKIE_NAME, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return res;
}
