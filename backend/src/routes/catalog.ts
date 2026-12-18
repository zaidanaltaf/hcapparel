import { Router } from "express";
import { prisma } from "../lib/prisma";
import {
  COLORS,
  IMAGE_FEE,
  PRINT_SIZE_FEES,
  SHIPPING_METHODS,
  SIZE_FEE,
  SIZES,
  STATUS_STEPS,
  TEXT_FEE,
} from "../config";

const router = Router();

router.get("/", async (_req, res) => {
  try {
    const [products, materials] = await Promise.all([
      prisma.product.findMany({
        where: { isActive: true },
        orderBy: { id: "asc" },
      }),
      prisma.material.findMany({
        where: { isActive: true },
        orderBy: { id: "asc" },
      }),
    ]);

    res.json({
      products,
      materials,
      colors: COLORS,
      sizes: SIZES,
      sizeFees: SIZE_FEE,
      elementFees: { text: TEXT_FEE, image: IMAGE_FEE },
      printSizeFees: PRINT_SIZE_FEES,
      shippingMethods: SHIPPING_METHODS,
      statusSteps: STATUS_STEPS,
    });
  } catch (err) {
    console.error("Catalog error:", err);
    res.status(500).json({ message: "Gagal memuat katalog produk." });
  }
});

export default router;
