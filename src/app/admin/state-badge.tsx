import type { QuoteState } from "../../lib/ranking.ts";

const LABELS: Record<QuoteState, string> = {
  not_sent: "Not sent",
  sent: "Sent",
  received: "Received",
  expired: "Expired",
  stale: "Stale",
};

export function StateBadge({ state }: { state: QuoteState }) {
  const className = state === "received" ? "badge solid" : state === "sent" ? "badge" : "badge warn";
  return <span className={className}>{LABELS[state]}</span>;
}
