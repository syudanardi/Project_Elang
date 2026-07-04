import Link from "next/link";

import { Card, PageHeader } from "@/components/ui/shell";
import { prisma } from "@/lib/db";

export default async function HomePage() {
  const categories = await prisma.category.findMany({
    orderBy: { name: "asc" },
    include: {
      _count: { select: { products: true } },
    },
  });

  return (
    <div>
      <PageHeader
        title="Quality PVC for your project"
        description="Browse pipes, doors, and roof products. Stock is synced with our physical store."
      />

      <section className="mb-10 grid gap-4 md:grid-cols-3">
        {categories.map((category) => (
          <Card key={category.id}>
            <h2 className="text-lg font-semibold">{category.name}</h2>
            <p className="mt-2 text-sm text-muted">
              {category._count.products} product{category._count.products === 1 ? "" : "s"} available
            </p>
            <Link
              href={`/catalogue?category=${category.slug}`}
              className="mt-4 inline-block text-sm font-medium text-primary hover:underline"
            >
              View {category.name.toLowerCase()} →
            </Link>
          </Card>
        ))}
      </section>

      <Card>
        <h2 className="text-lg font-semibold">Shop online or visit our store</h2>
        <p className="mt-2 text-sm text-muted">
          Pay via bank transfer or QRIS online. In-store purchases are logged by staff and reflected in
          the same inventory.
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <Link
            href="/catalogue"
            className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
          >
            Browse catalogue
          </Link>
          <Link
            href="/login"
            className="rounded-md border border-border px-4 py-2 text-sm font-medium hover:bg-neutral-50"
          >
            Customer login
          </Link>
        </div>
      </Card>
    </div>
  );
}
