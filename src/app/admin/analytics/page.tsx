import { PageHeader, PlaceholderBanner } from "@/components/ui/shell";

export default function AnalyticsPage() {
  return (
    <div>
      <PageHeader
        title="Analytics"
        description="Search customers by ID, name, or email to view purchase history."
        phase="Phase 6"
      />
      <PlaceholderBanner phase="Phase 6" title="Customer search and sales reports" />
    </div>
  );
}
