import Link from "next/link";

import { Card, PageHeader } from "@/components/ui/shell";
import { getLowStockProducts } from "@/lib/inventory";

export default async function LowStockPage() {
  const products = await getLowStockProducts();

  return (
    <div>
      <PageHeader
        title="Low stock"
        description="Products at or below their alert threshold."
        phase="Phase 2"
      />

      {products.length === 0 ? (
        <Card>
          <p className="text-sm text-muted">All products are above their low-stock thresholds.</p>
        </Card>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border bg-card">
          <table className="min-w-full text-left text-sm">
            <thead className="border-b border-border bg-neutral-50 text-muted">
              <tr>
                <th className="px-4 py-3 font-medium">SKU</th>
                <th className="px-4 py-3 font-medium">Name</th>
                <th className="px-4 py-3 font-medium">Stock</th>
                <th className="px-4 py-3 font-medium">Threshold</th>
                <th className="px-4 py-3 font-medium">Action</th>
              </tr>
            </thead>
            <tbody>
              {products.map((product) => (
                <tr key={product.id} className="border-b border-border last:border-b-0">
                  <td className="px-4 py-3">{product.sku}</td>
                  <td className="px-4 py-3">{product.name}</td>
                  <td className="px-4 py-3 text-danger">{product.stock}</td>
                  <td className="px-4 py-3">{product.lowStockThreshold}</td>
                  <td className="px-4 py-3">
                    <Link href="/admin/inventory/restock" className="text-primary hover:underline">
                      Restock
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
