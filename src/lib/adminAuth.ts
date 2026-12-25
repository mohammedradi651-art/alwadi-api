import { cookies } from "next/headers";
import { verifyAdminToken } from "./crypto";

export const ADMIN_COOKIE_NAME = "alwaadi_admin_session";

export async function requireAdminSession(): Promise<{ username: string } | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(ADMIN_COOKIE_NAME)?.value;
  return verifyAdminToken(token);
}
