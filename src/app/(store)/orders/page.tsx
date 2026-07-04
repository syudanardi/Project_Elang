import { PageHeader, PlaceholderBanner } from "@/components/ui/shell";

export default function OrdersPage() {
  return (
    <div>
      <PageHeader title="My orders" description="Track your online purchases." phase="Phase 4" />
      <PlaceholderBanner phase="Phase 4" title="Customer order history" />
    </div>
  );
}
