import { PageHeader, PlaceholderBanner } from "@/components/ui/shell";

export default function OfflineSalesPage() {
  return (
    <div>
      <PageHeader
        title="Offline sales"
        description="Log in-store purchases and deduct stock immediately."
        phase="Phase 3"
      />
      <PlaceholderBanner phase="Phase 3" title="POS-lite offline sales form" />
    </div>
  );
}
