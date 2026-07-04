import { PageHeader, PlaceholderBanner } from "@/components/ui/shell";

export default function ThresholdsPage() {
  return (
    <div>
      <PageHeader
        title="Threshold manager"
        description="Bulk and inline editing of per-product low-stock thresholds."
        phase="Phase 7"
      />
      <PlaceholderBanner phase="Phase 7" title="Threshold manager with bulk edit and category defaults" />
    </div>
  );
}
