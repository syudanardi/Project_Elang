import { PageHeader, PlaceholderBanner } from "@/components/ui/shell";

export default function CheckoutPage() {
  return (
    <div>
      <PageHeader
        title="Checkout"
        description="Choose bank transfer or QRIS via Xendit."
        phase="Phase 4"
      />
      <PlaceholderBanner phase="Phase 4" title="Checkout flow with Xendit VA and QRIS" />
    </div>
  );
}
