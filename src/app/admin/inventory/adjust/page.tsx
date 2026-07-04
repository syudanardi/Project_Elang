import { PageHeader, PlaceholderBanner } from "@/components/ui/shell";

export default function AdjustStockPage() {
  return (
    <div>
      <PageHeader
        title="Stock adjustment"
        description="Correct inventory after physical counts, damage, or errors."
        phase="Phase 2"
      />
      <PlaceholderBanner phase="Phase 2" title="Adjustment form with mandatory reason (admin only)" />
    </div>
  );
}
