import "server-only";

import { prisma } from "@/lib/db";

export type LowStockProduct = {
  id: string;
  sku: string;
  name: string;
  stock: number;
  lowStockThreshold: number;
};

/**
 * Re-evaluate low-stock flags after a stock mutation.
 * Phase 2: wire into all inventory mutations.
 */
export async function evaluateLowStock(productIds: string[]): Promise<void> {
  if (productIds.length === 0) return;

  const products = await prisma.product.findMany({
    where: { id: { in: productIds } },
    select: { id: true, stock: true, lowStockThreshold: true, lowStockAlertSent: true },
  });

  for (const product of products) {
    const isLow = product.stock <= product.lowStockThreshold;

    await prisma.product.update({
      where: { id: product.id },
      data: {
        lowStockAlertSent: isLow ? product.lowStockAlertSent : false,
      },
    });
  }
}

export async function getLowStockProducts(): Promise<LowStockProduct[]> {
  const products = await prisma.product.findMany({
    where: { isActive: true },
    select: {
      id: true,
      sku: true,
      name: true,
      stock: true,
      lowStockThreshold: true,
    },
    orderBy: [{ stock: "asc" }, { name: "asc" }],
  });

  return products.filter((p) => p.stock <= p.lowStockThreshold);
}

export async function getLowStockCount(): Promise<number> {
  const products = await prisma.product.findMany({
    where: { isActive: true },
    select: { stock: true, lowStockThreshold: true },
  });

  return products.filter((p) => p.stock <= p.lowStockThreshold).length;
}

// Phase 2 stubs — implement in inventory service iteration
export async function recordRestock(_input: {
  productId: string;
  quantity: number;
  note?: string;
  adminId: string;
}): Promise<void> {
  throw new Error("recordRestock not implemented — Phase 2");
}

export async function recordAdjustment(_input: {
  productId: string;
  quantityChange: number;
  note: string;
  adminId: string;
}): Promise<void> {
  throw new Error("recordAdjustment not implemented — Phase 2");
}

export async function recordOfflineSale(_input: {
  items: { productId: string; quantity: number }[];
  paymentMethod: string;
  adminId: string;
  customerName?: string;
  customerPhone?: string;
  userId?: string;
}): Promise<{ orderId: string }> {
  throw new Error("recordOfflineSale not implemented — Phase 3");
}

export async function deductStockForOnlineOrder(_orderId: string): Promise<void> {
  throw new Error("deductStockForOnlineOrder not implemented — Phase 4");
}
