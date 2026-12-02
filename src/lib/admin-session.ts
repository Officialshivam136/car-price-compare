import { createHash, createHmac, timingSafeEqual } from "node:crypto";

export const SESSION_SECONDS = 8 * 60 * 60;

type Config = { password: string; secret: string };

/** Admin stays switched off until both values are set and long enough. */
export function adminConfig(env: Record<string, string | undefined> = process.env): Config | null {
  const password = env.ADMIN_PASSWORD ?? "";
  const secret = env.ADMIN_SESSION_SECRET ?? "";
  return password.length >= 12 && secret.length >= 32 ? { password, secret } : null;
}

const digest = (value: string) => createHash("sha256").update(value).digest();
export const passwordMatches = (given: string, config: Config) => timingSafeEqual(digest(given), digest(config.password));

// The password is part of the signed data, so changing it signs everyone out.
const sign = (expires: number, config: Config) =>
  createHmac("sha256", config.secret).update(`${expires}:${config.password}`).digest("base64url");

export function createSession(config: Config, now = Date.now()): string {
  const expires = now + SESSION_SECONDS * 1000;
  return `${expires}.${sign(expires, config)}`;
}

export function sessionIsValid(value: string | undefined, config: Config, now = Date.now()): boolean {
  const [expiresText, signature] = (value ?? "").split(".");
  const expires = Number(expiresText);
  if (!signature || !Number.isInteger(expires) || expires <= now) return false;
  return timingSafeEqual(digest(signature), digest(sign(expires, config)));
}
