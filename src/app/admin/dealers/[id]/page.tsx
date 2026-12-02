import Link from "next/link";
import { notFound } from "next/navigation";
import { getDb } from "../../../../db/index.ts";
import { listDealers } from "../../../../lib/admin.ts";
import { requireAdmin } from "../../../server-auth.ts";
import { resetPriceLinkAction } from "../../actions.ts";
import { AdminBar } from "../../admin-bar.tsx";
import { DealerForm } from "../dealer-form.tsx";

export const dynamic = "force-dynamic";

export default async function EditDealerPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const dealers = await listDealers(await getDb());
  const dealer = dealers.find((d) => String(d.id) === id);
  if (!dealer) notFound();

  return (
    <div className="narrow stack">
      <AdminBar />
      <h1>{dealer.name}</h1>
      <DealerForm dealer={dealer} cities={[...new Set(dealers.map((d) => d.city))]} />
      <div className="card stack">
        <h2>Price list link</h2>
        <p className="muted">Send this only to the dealer. Anyone with it can change their listed prices.</p>
        {dealer.priceToken && <Link href={`/dealer-prices/${dealer.priceToken}`}>Dealer&rsquo;s price list link</Link>}
        <form action={resetPriceLinkAction.bind(null, dealer.id)}>
          <button type="submit" className="secondary">
            {dealer.priceToken ? "Replace link (old one stops working)" : "Create price list link"}
          </button>
        </form>
      </div>
    </div>
  );
}
