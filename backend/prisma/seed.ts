import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  const adminPassword = await bcrypt.hash("admin123", 10);
  const demoCustomerPassword = await bcrypt.hash("user123", 10);

  await prisma.user.upsert({
    where: { email: "admin@hcapparel.id" },
    update: {},
    create: {
      name: "Admin HC Apparel",
      email: "admin@hcapparel.id",
      phone: "081200001111",
      passwordHash: adminPassword,
      role: "ADMIN",
      defaultAddress: "Workshop HC Apparel, Jl. Dipatiukur No. 112, Bandung",
    },
  });

  await prisma.user.upsert({
    where: { email: "pelanggan@hcapparel.id" },
    update: {},
    create: {
      name: "Bima Pratama",
      email: "pelanggan@hcapparel.id",
      phone: "081234567890",
      passwordHash: demoCustomerPassword,
      role: "CUSTOMER",
      defaultAddress: "Jl. Dago Asri No. 24, Coblong, Bandung 40135",
    },
  });

  const materials = [
    {
      code: "combed30s",
      label: "Cotton Combed 30s",
      extraPrice: 0,
      supportedTypes: "tshirt",
      description: "Ringan, adem, dan lembut untuk pemakaian harian iklim tropis.",
    },
    {
      code: "combed24s",
      label: "Cotton Combed 24s",
      extraPrice: 5000,
      supportedTypes: "tshirt",
      description: "Serat lebih tebal dan kokoh, cocok untuk potongan oversize & sablon DTF.",
    },
    {
      code: "fleece",
      label: "Cotton Fleece 280gsm",
      extraPrice: 15000,
      supportedTypes: "hoodie",
      description: "Hangat, halus di bagian dalam, jatuh rapi untuk hoodie custom.",
    },
  ];

  for (const mat of materials) {
    await prisma.material.upsert({
      where: { code: mat.code },
      update: mat,
      create: mat,
    });
  }

  const products = [
    {
      slug: "kaos-reguler",
      name: "Kaos Reguler",
      kind: "KAOS · REGULER",
      productType: "tshirt",
      fit: 1.0,
      defaultColor: "#19170F",
      defaultMaterial: "combed30s",
      basePrice: 95000,
      description: "Potongan pas badan klasik, bahan Cotton Combed 30s yang adem untuk harian.",
      isActive: true,
    },
    {
      slug: "kaos-oversize",
      name: "Kaos Oversize",
      kind: "KAOS · OVERSIZE",
      productType: "tshirt",
      fit: 1.08,
      defaultColor: "#2F4B8F",
      defaultMaterial: "combed24s",
      basePrice: 105000,
      description: "Siluet drop-shoulder lebih lebar, combed 24s lebih tebal untuk gaya streetwear.",
      isActive: true,
    },
    {
      slug: "hoodie-reguler",
      name: "Hoodie Pullover",
      kind: "HOODIE · REGULER",
      productType: "hoodie",
      fit: 1.0,
      defaultColor: "#4C5B3D",
      defaultMaterial: "fleece",
      basePrice: 185000,
      description: "Hoodie pullover bertudung dengan saku depan dan tali serut tebal.",
      isActive: true,
    },
    {
      slug: "hoodie-oversize",
      name: "Hoodie Boxy Oversize",
      kind: "HOODIE · OVERSIZE",
      productType: "hoodie",
      fit: 1.08,
      defaultColor: "#B23A2E",
      defaultMaterial: "fleece",
      basePrice: 199000,
      description: "Potongan boxy oversize modern berbahan Cotton Fleece hangat 280gsm.",
      isActive: true,
    },
  ];

  for (const prod of products) {
    await prisma.product.upsert({
      where: { slug: prod.slug },
      update: prod,
      create: prod,
    });
  }

  console.log("Seed selesai: Admin (admin@hcapparel.id / admin123), Pelanggan demo (pelanggan@hcapparel.id / user123), 3 bahan, 4 produk.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
