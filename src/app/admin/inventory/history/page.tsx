import { PageHeader, PlaceholderBanner } from "@/components/ui/shell";

export default function StockHistoryPage() {
  return (
    <div>
      <PageHeader
        title="Stock history"
        description="Read-only ledger of all inventory movements."
        phase="Phase 2"
      />
      <PlaceholderBanner phase="Phase 2" title="StockMovement table with filters" />
    </div>
  );
}
