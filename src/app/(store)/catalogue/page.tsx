import Link from "next/link";

import { Card, PageHeader, PlaceholderBanner } from "@/components/ui/shell";
import { formatCurrency } from "@/lib/utils";
import { prisma } from "@/lib/db";

type CataloguePageProps = {
  searchParams: Promise<{ category?: string }>;
};

export default async function CataloguePage({ searchParams }: CataloguePageProps) {
  const { category: categorySlug } = await searchParams;

  const categories = await prisma.category.findMany({ orderBy: { name: "asc" } });
  const products = await prisma.product.findMany({
    where: {
      isActive: true,
      ...(categorySlug
        ? { category: { slug: categorySlug } }
        : {}),
    },
    include: { category: true },
    orderBy: { name: "asc" },
  });

  return (
    <div>
      <PageHeader
        title="Catalogue"
        description="Pipes, doors, and roof products with live stock from our store."
        phase="Phase 3"
      />

      <PlaceholderBanner
        phase="Phase 3"
        title="Product filters, search, and detail pages"
      />

      <div className="mb-6 flex flex-wrap gap-2">
        <Link
          href="/catalogue"
          className={`rounded-full px-3 py-1 text-sm ring-1 ring-inset ${
            !categorySlug ? "bg-primary text-primary-foreground ring-primary" : "ring-border hover:bg-neutral-50"
          }`}
        >
          All
        </Link>
        {categories.map((category) => (
          <Link
            key={category.id}
            href={`/catalogue?category=${category.slug}`}
            className={`rounded-full px-3 py-1 text-sm ring-1 ring-inset ${
              categorySlug === category.slug
                ? "bg-primary text-primary-foreground ring-primary"
                : "ring-border hover:bg-neutral-50"
            }`}
          >
            {category.name}
          </Link>
        ))}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {products.map((product) => (
          <Card key={product.id}>
            <p className="text-xs uppercase tracking-wide text-muted">{product.category.name}</p>
            <h2 className="mt-1 text-lg font-semibold">{product.name}</h2>
            <p className="mt-1 text-sm text-muted">SKU: {product.sku}</p>
            <p className="mt-3 text-base font-medium">{formatCurrency(product.price.toString())}</p>
            <p className="mt-1 text-sm text-muted">
              Stock: {product.stock} {product.unit}
            </p>
          </Card>
        ))}
      </div>

      {products.length === 0 ? (
        <p className="mt-6 text-sm text-muted">No products found. Run `npm run db:seed` after setting up the database.</p>
      ) : null}
    </div>
  );
}
