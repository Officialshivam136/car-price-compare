import { adminConfig } from "../../../lib/admin-session.ts";
import { LoginForm } from "./login-form.tsx";

export const dynamic = "force-dynamic";

export default function LoginPage() {
  return (
    <div className="narrow stack">
      <h1>Admin sign in</h1>
      {adminConfig() ? (
        <LoginForm />
      ) : (
        <p className="notice">
          Admin is switched off. Set ADMIN_PASSWORD (12 characters or more) and ADMIN_SESSION_SECRET (32 or more).
        </p>
      )}
    </div>
  );
}
