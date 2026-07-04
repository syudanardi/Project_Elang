import { PageHeader, PlaceholderBanner } from "@/components/ui/shell";

export default function AdminOrdersPage() {
  return (
    <div>
      <PageHeader title="Orders" description="Online and offline order management." phase="Phase 3" />
      <PlaceholderBanner phase="Phase 3" title="Order list with status updates and channel filter" />
    </div>
  );
}
