import { Router, Response } from "express";
import { prisma } from "../lib/prisma";
import { STATUS_STEPS } from "../config";
import { AuthRequest, requireAdmin, requireAuth } from "../middleware/auth";

const router = Router();

router.use(requireAuth, requireAdmin);

router.get("/stats", async (_req: AuthRequest, res: Response) => {
  try {
    const orders = await prisma.order.findMany({
      select: { totalAmount: true, status: true, paymentStatus: true },
    });

    const totalOrders = orders.length;
    const paidOrders = orders.filter((o) => o.paymentStatus === "PAID");
    const totalRevenue = paidOrders.reduce((s, o) => s + o.totalAmount, 0);
    const pendingVerification = orders.filter(
      (o) => o.paymentStatus === "PENDING_VERIFICATION"
    ).length;
    const inProduction = orders.filter((o) =>
      ["Diproses", "Diproduksi"].includes(o.status)
    ).length;
    const completed = orders.filter((o) => o.status === "Selesai").length;

    res.json({
      totalOrders,
      totalRevenue,
      pendingVerification,
      inProduction,
      completed,
    });
  } catch {
    res.status(500).json({ message: "Gagal memuat statistik admin." });
  }
});

router.get("/orders", async (_req: AuthRequest, res: Response) => {
  try {
    const orders = await prisma.order.findMany({
      include: {
        user: { select: { id: true, name: true, email: true, phone: true } },
        items: true,
        statusLogs: { orderBy: { createdAt: "asc" } },
      },
      orderBy: { createdAt: "desc" },
    });
    res.json({ orders });
  } catch {
    res.status(500).json({ message: "Gagal memuat daftar pesanan." });
  }
});

router.patch("/orders/:id/status", async (req: AuthRequest, res: Response) => {
  try {
    const id = Number(req.params.id);
    const { status, trackingNumber, note } = req.body ?? {};
    const validStatuses: readonly string[] = [...STATUS_STEPS, "Dibatalkan"];

    if (!validStatuses.includes(status)) {
      res.status(400).json({ message: "Status pesanan tidak valid." });
      return;
    }

    const existing = await prisma.order.findUnique({ where: { id } });
    if (!existing) {
      res.status(404).json({ message: "Pesanan tidak ditemukan." });
      return;
    }

    const updated = await prisma.order.update({
      where: { id },
      data: {
        status,
        ...(trackingNumber !== undefined
          ? { trackingNumber: String(trackingNumber).trim() || null }
          : {}),
        statusLogs: {
          create: {
            status,
            note:
              note && String(note).trim()
                ? String(note).trim()
                : `Status diperbarui menjadi ${status}${
                    trackingNumber ? ` (Resi: ${trackingNumber})` : ""
                  }.`,
            changedBy: req.user!.name,
          },
        },
      },
      include: {
        user: { select: { id: true, name: true, email: true, phone: true } },
        items: true,
        statusLogs: { orderBy: { createdAt: "asc" } },
      },
    });

    res.json({ order: updated });
  } catch {
    res.status(500).json({ message: "Gagal memperbarui status pesanan." });
  }
});

router.patch("/orders/:id/payment", async (req: AuthRequest, res: Response) => {
  try {
    const id = Number(req.params.id);
    const { paymentStatus, note } = req.body ?? {};
    if (!["PAID", "REJECTED", "UNPAID"].includes(paymentStatus)) {
      res.status(400).json({ message: "Status pembayaran tidak valid." });
      return;
    }

    const existing = await prisma.order.findUnique({ where: { id } });
    if (!existing) {
      res.status(404).json({ message: "Pesanan tidak ditemukan." });
      return;
    }

    const nextOrderStatus =
      paymentStatus === "PAID" && existing.status === "Menunggu Pembayaran"
        ? "Diproses"
        : existing.status;

    const updated = await prisma.order.update({
      where: { id },
      data: {
        paymentStatus,
        paidAt: paymentStatus === "PAID" ? new Date() : null,
        status: nextOrderStatus,
        statusLogs: {
          create: {
            status: nextOrderStatus,
            note:
              note && String(note).trim()
                ? String(note).trim()
                : paymentStatus === "PAID"
                ? "Pembayaran transfer bank diverifikasi Admin. Pesanan diproses."
                : "Bukti pembayaran ditolak Admin. Silakan unggah ulang.",
            changedBy: req.user!.name,
          },
        },
      },
      include: {
        user: { select: { id: true, name: true, email: true, phone: true } },
        items: true,
        statusLogs: { orderBy: { createdAt: "asc" } },
      },
    });

    res.json({ order: updated });
  } catch {
    res.status(500).json({ message: "Gagal memverifikasi pembayaran." });
  }
});

router.get("/products", async (_req: AuthRequest, res: Response) => {
  try {
    const [products, materials] = await Promise.all([
      prisma.product.findMany({ orderBy: { id: "asc" } }),
      prisma.material.findMany({ orderBy: { id: "asc" } }),
    ]);
    res.json({ products, materials });
  } catch {
    res.status(500).json({ message: "Gagal memuat data katalog admin." });
  }
});

router.post("/products", async (req: AuthRequest, res: Response) => {
  try {
    const {
      name,
      kind,
      productType,
      fit,
      defaultColor,
      defaultMaterial,
      basePrice,
      description,
    } = req.body ?? {};

    if (!name || !productType || !basePrice) {
      res.status(400).json({ message: "Nama, jenis produk, dan harga dasar wajib diisi." });
      return;
    }

    const slugBase = String(name)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    const slug = `${slugBase}-${Date.now().toString().slice(-4)}`;

    const product = await prisma.product.create({
      data: {
        slug,
        name: String(name).trim(),
        kind: String(kind || `${productType === "hoodie" ? "HOODIE" : "KAOS"} · CUSTOM`).toUpperCase(),
        productType: productType === "hoodie" ? "hoodie" : "tshirt",
        fit: Number(fit) > 1.03 ? 1.08 : 1.0,
        defaultColor: String(defaultColor || "#19170F"),
        defaultMaterial: String(defaultMaterial || (productType === "hoodie" ? "fleece" : "combed30s")),
        basePrice: Number(basePrice),
        description: String(description || "Produk custom HC Apparel."),
        isActive: true,
      },
    });

    res.status(201).json({ product });
  } catch {
    res.status(500).json({ message: "Gagal menambah produk." });
  }
});

router.patch("/products/:id", async (req: AuthRequest, res: Response) => {
  try {
    const id = Number(req.params.id);
    const { name, basePrice, description, isActive, defaultColor, defaultMaterial, fit, kind } =
      req.body ?? {};
    const product = await prisma.product.update({
      where: { id },
      data: {
        ...(name !== undefined ? { name: String(name).trim() } : {}),
        ...(kind !== undefined ? { kind: String(kind).trim().toUpperCase() } : {}),
        ...(basePrice !== undefined ? { basePrice: Number(basePrice) } : {}),
        ...(description !== undefined ? { description: String(description).trim() } : {}),
        ...(isActive !== undefined ? { isActive: Boolean(isActive) } : {}),
        ...(defaultColor !== undefined ? { defaultColor: String(defaultColor) } : {}),
        ...(defaultMaterial !== undefined ? { defaultMaterial: String(defaultMaterial) } : {}),
        ...(fit !== undefined ? { fit: Number(fit) > 1.03 ? 1.08 : 1.0 } : {}),
      },
    });
    res.json({ product });
  } catch {
    res.status(500).json({ message: "Gagal memperbarui produk." });
  }
});

router.delete("/products/:id", async (req: AuthRequest, res: Response) => {
  try {
    const id = Number(req.params.id);
    await prisma.product.delete({ where: { id } });
    res.json({ ok: true });
  } catch {
    res.status(500).json({ message: "Gagal menghapus produk." });
  }
});

router.patch("/materials/:id", async (req: AuthRequest, res: Response) => {
  try {
    const id = Number(req.params.id);
    const { label, extraPrice, isActive } = req.body ?? {};
    const material = await prisma.material.update({
      where: { id },
      data: {
        ...(label !== undefined ? { label: String(label).trim() } : {}),
        ...(extraPrice !== undefined ? { extraPrice: Number(extraPrice) } : {}),
        ...(isActive !== undefined ? { isActive: Boolean(isActive) } : {}),
      },
    });
    res.json({ material });
  } catch {
    res.status(500).json({ message: "Gagal memperbarui bahan." });
  }
});

export default router;
