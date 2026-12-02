import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { adminConfig, createSession, SESSION_SECONDS, sessionIsValid } from "../lib/admin-session.ts";

const COOKIE = "admin_session";

/** Call at the top of every admin page and admin action. */
export async function requireAdmin(): Promise<void> {
  const config = adminConfig();
  const value = (await cookies()).get(COOKIE)?.value;
  if (!config || !sessionIsValid(value, config)) redirect("/admin/login");
}

export async function startAdminSession(): Promise<void> {
  const config = adminConfig();
  if (!config) return;
  (await cookies()).set(COOKIE, createSession(config), {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_SECONDS,
  });
}

export async function endAdminSession(): Promise<void> {
  (await cookies()).delete(COOKIE);
}

/** Vercel sets these itself. Behind another host, make sure the proxy overwrites them. */
export async function clientIp(): Promise<string> {
  const list = await headers();
  return list.get("x-real-ip") ?? list.get("x-forwarded-for")?.split(",")[0].trim() ?? "unknown";
}
