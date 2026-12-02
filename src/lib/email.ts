export type Email = { to: string; subject: string; text: string; idempotencyKey: string };

/** Resolves "sent" or "logged" (recorded but not delivered). Throws if delivery failed. */
export type Mailer = (email: Email) => Promise<"sent" | "logged">;

const isTestAddress = (address: string) => /[@.](invalid|test|example)$/i.test(address);

export function emailConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM && process.env.APP_URL);
}

/** Base for links in emails. Taken from configuration, never from request headers. */
export function appUrl(): string {
  return (process.env.APP_URL || "http://localhost:3000").replace(/\/+$/, "");
}

/** Delivers through Resend's HTTP API. */
export const defaultMailer: Mailer = async (email) => {
  const key = process.env.RESEND_API_KEY;
  if (!key || isTestAddress(email.to)) return "logged";
  if (!emailConfigured()) throw new Error("Set EMAIL_FROM and APP_URL as well as RESEND_API_KEY.");

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
      "Idempotency-Key": email.idempotencyKey,
    },
    body: JSON.stringify({ from: process.env.EMAIL_FROM, to: [email.to], subject: email.subject, text: email.text }),
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error(`Email provider returned ${response.status}.`);
  return "sent";
};
