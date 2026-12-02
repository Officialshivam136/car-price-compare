import Link from "next/link";
import { emailConfigured } from "../../lib/email.ts";
import { logoutAction } from "./actions.ts";

export function AdminBar() {
  return (
    <>
      <div className="admin-bar">
        <nav aria-label="Admin">
          <Link href="/admin">Requests</Link>
          <Link href="/admin/dealers">Dealers</Link>
        </nav>
        <form action={logoutAction}>
          <button type="submit" className="secondary">
            Sign out
          </button>
        </form>
      </div>
      {!emailConfigured() && (
        <p className="notice">
          Email is not set up, so nothing is delivered. Messages are only recorded; send dealers their links yourself.
        </p>
      )}
    </>
  );
}
