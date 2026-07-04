import { PageHeader, PlaceholderBanner } from "@/components/ui/shell";
import { prisma } from "@/lib/db";
import { formatCurrency } from "@/lib/utils";

export default async function AdminProductsPage() {
  const products = await prisma.product.findMany({
    include: { category: true },
    orderBy: { updatedAt: "desc" },
  });

  return (
    <div>
      <PageHeader
        title="Products"
        description="Manage catalogue items, pricing, stock, and low-stock thresholds."
        phase="Phase 1"
      />
      <PlaceholderBanner phase="Phase 1" title="Product CRUD forms (create, edit, deactivate)" />

      <div className="overflow-x-auto rounded-xl border border-border bg-card">
        <table className="min-w-full text-left text-sm">
          <thead className="border-b border-border bg-neutral-50 text-muted">
            <tr>
              <th className="px-4 py-3 font-medium">SKU</th>
              <th className="px-4 py-3 font-medium">Name</th>
              <th className="px-4 py-3 font-medium">Category</th>
              <th className="px-4 py-3 font-medium">Price</th>
              <th className="px-4 py-3 font-medium">Stock</th>
              <th className="px-4 py-3 font-medium">Threshold</th>
              <th className="px-4 py-3 font-medium">Active</th>
            </tr>
          </thead>
          <tbody>
            {products.map((product) => (
              <tr key={product.id} className="border-b border-border last:border-b-0">
                <td className="px-4 py-3">{product.sku}</td>
                <td className="px-4 py-3">{product.name}</td>
                <td className="px-4 py-3">{product.category.name}</td>
                <td className="px-4 py-3">{formatCurrency(product.price.toString())}</td>
                <td className="px-4 py-3">{product.stock}</td>
                <td className="px-4 py-3">{product.lowStockThreshold}</td>
                <td className="px-4 py-3">{product.isActive ? "Yes" : "No"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
