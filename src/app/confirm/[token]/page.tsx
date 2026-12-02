import Link from "next/link";
import { notFound } from "next/navigation";
import { getDb } from "../../../db/index.ts";
import { getConfirmation } from "../../../lib/service.ts";
import { confirmRequestAction } from "../../actions.ts";

export const dynamic = "force-dynamic";

// Confirming takes a button press, so that mail scanners opening the link do not confirm by themselves.
export default async function ConfirmPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const request = await getConfirmation(await getDb(), token);
  if (!request) notFound();

  return (
    <div className="narrow stack">
      <h1>{request.confirmedAt ? "Already confirmed" : "Confirm your request"}</h1>
      <p>
        {request.make} {request.model} {request.variant}, {[request.fuel, request.transmission, request.colour].filter(Boolean).join(", ")}, in{" "}
        {request.city}.
      </p>
      {request.confirmedAt ? (
        <Link className="button" href={`/compare/${request.shareToken}`}>
          See your quotes
        </Link>
      ) : request.expired ? (
        <>
          <p className="notice">This link has expired. No dealer was contacted.</p>
          <Link className="button" href="/">
            Make a new request
          </Link>
        </>
      ) : (
        <form action={confirmRequestAction.bind(null, token)}>
          <p className="muted">Dealers in your city receive the car details and your first name.</p>
          <button type="submit">Confirm and send to dealers</button>
        </form>
      )}
    </div>
  );
}
