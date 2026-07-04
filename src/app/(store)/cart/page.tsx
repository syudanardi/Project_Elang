import { PageHeader, PlaceholderBanner } from "@/components/ui/shell";

export default function CartPage() {
  return (
    <div>
      <PageHeader title="Cart" description="Review items before checkout." phase="Phase 4" />
      <PlaceholderBanner phase="Phase 4" title="Shopping cart with guest and logged-in persistence" />
    </div>
  );
}
