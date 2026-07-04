import { NextResponse } from "next/server";

import { handleXenditWebhook, verifyXenditWebhook } from "@/lib/xendit";

export async function POST(request: Request) {
  const rawBody = await request.text();

  if (!verifyXenditWebhook(request.headers, rawBody)) {
    return NextResponse.json({ error: "Invalid webhook signature" }, { status: 401 });
  }

  try {
    const payload = JSON.parse(rawBody) as unknown;
    await handleXenditWebhook(payload);
    return NextResponse.json({ received: true });
  } catch {
    return NextResponse.json({ error: "Webhook processing failed" }, { status: 500 });
  }
}
