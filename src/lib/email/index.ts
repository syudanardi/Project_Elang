import "server-only";

/**
 * Email notifications — Phase 5.
 */

export async function sendOrderCreatedEmail(_input: {
  to: string;
  orderId: string;
}): Promise<void> {
  throw new Error("sendOrderCreatedEmail not implemented — Phase 5");
}

export async function sendPaymentConfirmedEmail(_input: {
  to: string;
  orderId: string;
}): Promise<void> {
  throw new Error("sendPaymentConfirmedEmail not implemented — Phase 5");
}

export async function sendLowStockAlertEmail(_input: {
  products: { sku: string; name: string; stock: number; threshold: number }[];
}): Promise<void> {
  throw new Error("sendLowStockAlertEmail not implemented — Phase 5");
}
