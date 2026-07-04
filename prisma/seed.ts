import { PrismaClient, Role } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  const adminEmail = process.env.ADMIN_EMAIL ?? "admin@elangstore.local";
  const adminPassword = process.env.ADMIN_PASSWORD ?? "change-me-in-production";
  const passwordHash = await bcrypt.hash(adminPassword, 12);

  await prisma.appSetting.upsert({
    where: { key: "defaultLowStockThreshold" },
    update: {},
    create: { key: "defaultLowStockThreshold", value: "5" },
  });

  const admin = await prisma.user.upsert({
    where: { email: adminEmail },
    update: { role: Role.ADMIN, passwordHash, name: "Store Admin" },
    create: {
      email: adminEmail,
      name: "Store Admin",
      role: Role.ADMIN,
      passwordHash,
    },
  });

  const categories = [
    { name: "Pipes", slug: "pipes" },
    { name: "Doors", slug: "doors" },
    { name: "Roof", slug: "roof" },
  ];

  for (const category of categories) {
    const cat = await prisma.category.upsert({
      where: { slug: category.slug },
      update: {},
      create: {
        name: category.name,
        slug: category.slug,
        defaultLowStockThreshold: 5,
      },
    });

    const sampleSku = `${category.slug.toUpperCase()}-001`;
    await prisma.product.upsert({
      where: { sku: sampleSku },
      update: {},
      create: {
        categoryId: cat.id,
        sku: sampleSku,
        name: `Sample ${category.name} Product`,
        description: `Placeholder ${category.name.toLowerCase()} item for development.`,
        price: 100000,
        stock: 50,
        lowStockThreshold: 5,
        unit: category.slug === "pipes" ? "meter" : "pcs",
        images: [],
        isActive: true,
      },
    });
  }

  console.log("Seed complete.");
  console.log(`Admin login: ${admin.email}`);
  console.log(`Admin password: (value of ADMIN_PASSWORD env var)`);
  console.log(`Admin user id: ${admin.id}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
