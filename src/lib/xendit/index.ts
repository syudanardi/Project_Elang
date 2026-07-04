import "server-only";

/**
 * Xendit integration — Phase 4.
 * All payment creation and webhook verification runs server-side only.
 */

export async function createVirtualAccountPayment(_input: {
  orderId: string;
  amount: number;
  customerName: string;
}): Promise<{ vaNumber: string; expiresAt: Date }> {
  throw new Error("createVirtualAccountPayment not implemented — Phase 4");
}

export async function createQrisPayment(_input: {
  orderId: string;
  amount: number;
}): Promise<{ qrString: string; expiresAt: Date }> {
  throw new Error("createQrisPayment not implemented — Phase 4");
}

export function verifyXenditWebhook(
  _headers: Headers,
  _rawBody: string
): boolean {
  const token = process.env.XENDIT_WEBHOOK_TOKEN;
  if (!token) {
    console.warn("XENDIT_WEBHOOK_TOKEN is not set — webhook verification disabled in dev");
    return process.env.NODE_ENV === "development";
  }

  // Phase 4: implement Xendit callback token / signature verification
  return false;
}

export async function handleXenditWebhook(_payload: unknown): Promise<void> {
  throw new Error("handleXenditWebhook not implemented — Phase 4");
}
