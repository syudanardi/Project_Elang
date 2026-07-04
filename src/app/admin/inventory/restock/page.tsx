import { PageHeader, PlaceholderBanner } from "@/components/ui/shell";

export default function RestockPage() {
  return (
    <div>
      <PageHeader title="Restock" description="Record inbound shipments from suppliers." phase="Phase 2" />
      <PlaceholderBanner phase="Phase 2" title="Restock form with StockMovement ledger" />
    </div>
  );
}
