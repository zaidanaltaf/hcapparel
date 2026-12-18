import { Router, Response } from "express";
import { prisma } from "../lib/prisma";
import {
  COLORS,
  PRINT_SIZE_FEES,
  SHIPPING_METHODS,
  SIZE_FEE,
} from "../config";
import { AuthRequest, requireAuth } from "../middleware/auth";
import { createImageUploader, saveBase64Image } from "../utils/storage";
import { getElementPrintFee } from "../utils/printSize";
import {
  createMidtransSnapTransaction,
  getMidtransPublicConfig,
  getMidtransTransactionStatus,
  isMidtransPaidStatus,
} from "../utils/midtrans";

const router = Router();
const uploadProof = createImageUploader("proofs");

interface RawElement {
  id: string;
  type: "text" | "image";
  content?: string;
  font?: string;
  size?: number;
  weight?: string;
  color?: string;
  imgSrc?: string;
  x: number;
  y: number;
  w?: number;
  h?: number;
  rotation?: number;
}

interface CheckoutItemInput {
  productType: string;
  fit: number;
  color: string;
  materialCode: string;
  size: string;
  qty: number;
  design: {
    front?: RawElement[];
    back?: RawElement[];
  };
  frontPreviewDataUrl?: string;
  backPreviewDataUrl?: string;
  frontPrintDataUrl?: string;
  backPrintDataUrl?: string;
}

function sanitizeElements(elements: RawElement[] = []): RawElement[] {
  return elements.map((el) => {
    if (el.type === "image" && el.imgSrc && el.imgSrc.startsWith("data:")) {
      const savedUrl = saveBase64Image(el.imgSrc, "designs", "asset");
      return { ...el, imgSrc: savedUrl || el.imgSrc };
    }
    return el;
  });
}

async function generateOrderCode(): Promise<string> {
  const lastOrder = await prisma.order.findFirst({
    orderBy: { id: "desc" },
    select: { id: true },
  });
  const nextNum = 1001 + (lastOrder?.id ?? 0);
  return `HC-${nextNum}`;
}

// Public lightweight tracking endpoint
router.get("/track/:orderCode", async (req, res: Response) => {
  try {
    const code = String(req.params.orderCode || "").trim().toUpperCase();
    const order = await prisma.order.findUnique({
      where: { orderCode: code },
      include: {
        items: {
          select: {
            id: true,
            productName: true,
            fitLabel: true,
            colorName: true,
            materialLabel: true,
            size: true,
            qty: true,
            lineTotal: true,
            frontPreviewUrl: true,
            backPreviewUrl: true,
          },
        },
        statusLogs: { orderBy: { createdAt: "asc" } },
      },
    });

    if (!order) {
      res.status(404).json({ message: `Pesanan ${code} tidak ditemukan.` });
      return;
    }

    res.json({
      order: {
        orderCode: order.orderCode,
        status: order.status,
        paymentMethod: order.paymentMethod,
        paymentStatus: order.paymentStatus,
        shippingMethod: order.shippingMethod,
        trackingNumber: order.trackingNumber,
        totalAmount: order.totalAmount,
        createdAt: order.createdAt,
        items: order.items,
        statusLogs: order.statusLogs,
      },
    });
  } catch {
    res.status(500).json({ message: "Gagal melacak pesanan." });
  }
});

router.use(requireAuth);

router.get("/mine", async (req: AuthRequest, res: Response) => {
  try {
    const orders = await prisma.order.findMany({
      where: { userId: req.user!.userId },
      include: {
        items: true,
        statusLogs: { orderBy: { createdAt: "asc" } },
      },
      orderBy: { createdAt: "desc" },
    });
    res.json({ orders });
  } catch {
    res.status(500).json({ message: "Gagal memuat riwayat pesanan." });
  }
});

router.get("/:orderCode", async (req: AuthRequest, res: Response) => {
  try {
    const code = String(req.params.orderCode || "").trim().toUpperCase();
    const order = await prisma.order.findUnique({
      where: { orderCode: code },
      include: {
        items: true,
        statusLogs: { orderBy: { createdAt: "asc" } },
      },
    });

    if (!order) {
      res.status(404).json({ message: "Pesanan tidak ditemukan." });
      return;
    }

    if (order.userId !== req.user!.userId && req.user!.role !== "ADMIN") {
      res.status(403).json({ message: "Kamu tidak memiliki akses ke pesanan ini." });
      return;
    }

    res.json({ order });
  } catch {
    res.status(500).json({ message: "Gagal memuat detail pesanan." });
  }
});

router.post("/", async (req: AuthRequest, res: Response) => {
  try {
    const {
      recipientName,
      recipientPhone,
      shippingAddress,
      shippingMethod,
      paymentMethod,
      notes,
      items,
    } = req.body ?? {};

    const cleanName = String(recipientName || "").trim();
    const cleanPhone = String(recipientPhone || "").trim();
    const cleanAddr = String(shippingAddress || "").trim();
    const cleanShipCode = String(shippingMethod || "REGULER");
    const cleanPayMethod =
      paymentMethod === "PAYMENT_GATEWAY" ? "PAYMENT_GATEWAY" : "TRANSFER_BANK";

    if (!cleanName || !cleanPhone || !cleanAddr) {
      res.status(400).json({ message: "Nama penerima, no. HP, dan alamat pengiriman wajib diisi." });
      return;
    }

    if (!Array.isArray(items) || items.length === 0) {
      res.status(400).json({ message: "Keranjang belanja kosong." });
      return;
    }

    const shipObj =
      SHIPPING_METHODS.find((m) => m.code === cleanShipCode || m.label === cleanShipCode) ||
      SHIPPING_METHODS[0];

    const [products, materials] = await Promise.all([
      prisma.product.findMany({ where: { isActive: true } }),
      prisma.material.findMany({ where: { isActive: true } }),
    ]);

    let subtotal = 0;
    const preparedItems = (items as CheckoutItemInput[]).map((item, idx) => {
      const pType = item.productType === "hoodie" ? "hoodie" : "tshirt";
      const fitNum = Number(item.fit) > 1.03 ? 1.08 : 1.0;
      const fitLabel = fitNum > 1.03 ? "Oversize" : "Reguler";

      const matchedProd =
        products.find((p) => p.productType === pType && Math.abs(p.fit - fitNum) < 0.02) ||
        products.find((p) => p.productType === pType);

      const basePrice = matchedProd ? matchedProd.basePrice : pType === "hoodie" ? 185000 : 95000;
      const productName = matchedProd
        ? matchedProd.name
        : `${pType === "hoodie" ? "Hoodie" : "Kaos"} ${fitLabel}`;

      const matchedMat =
        materials.find((m) => m.code === item.materialCode) || materials[0];
      const materialCode = matchedMat ? matchedMat.code : "combed30s";
      const materialLabel = matchedMat ? matchedMat.label : "Cotton Combed 30s";
      const matFee = matchedMat ? matchedMat.extraPrice : 0;

      const size = ["S", "M", "L", "XL", "XXL"].includes(item.size) ? item.size : "M";
      const sizeFee = SIZE_FEE[size] || 0;
      const qty = Math.max(1, Math.min(99, Math.floor(Number(item.qty) || 1)));

      const frontRaw = Array.isArray(item.design?.front) ? item.design.front : [];
      const backRaw = Array.isArray(item.design?.back) ? item.design.back : [];
      const frontEls = sanitizeElements(frontRaw);
      const backEls = sanitizeElements(backRaw);

      let elFee = 0;
      for (const el of [...frontEls, ...backEls]) {
        elFee += getElementPrintFee(el, PRINT_SIZE_FEES);
      }

      const unitPrice = basePrice + matFee + sizeFee + elFee;
      const lineTotal = unitPrice * qty;
      subtotal += lineTotal;

      const colorHex = String(item.color || "#19170F").toUpperCase();
      const colorName =
        COLORS.find((c) => c.hex.toUpperCase() === colorHex)?.name || colorHex;

      const frontPreviewUrl = saveBase64Image(
        item.frontPreviewDataUrl,
        "previews",
        `item${idx}-front-prev`
      );
      const backPreviewUrl = saveBase64Image(
        item.backPreviewDataUrl,
        "previews",
        `item${idx}-back-prev`
      );
      const frontPrintUrl = saveBase64Image(
        item.frontPrintDataUrl,
        "previews",
        `item${idx}-front-print`
      );
      const backPrintUrl = saveBase64Image(
        item.backPrintDataUrl,
        "previews",
        `item${idx}-back-print`
      );

      return {
        productType: pType,
        productName,
        fit: fitNum,
        fitLabel,
        color: colorHex,
        colorName,
        materialCode,
        materialLabel,
        size,
        qty,
        unitPrice,
        lineTotal,
        frontElementsCount: frontEls.length,
        backElementsCount: backEls.length,
        designJson: JSON.stringify({ front: frontEls, back: backEls }),
        frontPreviewUrl,
        backPreviewUrl,
        frontPrintUrl,
        backPrintUrl,
      };
    });

    const totalAmount = subtotal + shipObj.cost;
    const orderCode = await generateOrderCode();
    const gatewayRef =
      cleanPayMethod === "PAYMENT_GATEWAY"
        ? `PG-${orderCode}-${Date.now().toString().slice(-4)}`
        : null;

    const order = await prisma.order.create({
      data: {
        orderCode,
        userId: req.user!.userId,
        recipientName: cleanName,
        recipientPhone: cleanPhone,
        shippingAddress: cleanAddr,
        shippingMethod: shipObj.label,
        shippingCost: shipObj.cost,
        subtotal,
        totalAmount,
        paymentMethod: cleanPayMethod,
        paymentStatus: "UNPAID",
        gatewayRef,
        status: "Menunggu Pembayaran",
        notes: notes ? String(notes).trim() : null,
        items: {
          create: preparedItems,
        },
        statusLogs: {
          create: {
            status: "Menunggu Pembayaran",
            note: `Pesanan dibuat (${cleanPayMethod === "PAYMENT_GATEWAY" ? "Payment Gateway" : "Transfer Bank"}).`,
            changedBy: req.user!.name,
          },
        },
      },
      include: {
        items: true,
        statusLogs: true,
      },
    });

    // Save default address on user if empty
    await prisma.user.update({
      where: { id: req.user!.userId },
      data: { defaultAddress: cleanAddr },
    });

    res.status(201).json({ order });
  } catch (err) {
    console.error("Create order error:", err);
    res.status(500).json({ message: "Gagal membuat pesanan." });
  }
});

// Upload Transfer Bank proof
router.post(
  "/:orderCode/proof",
  uploadProof.single("proof"),
  async (req: AuthRequest, res: Response) => {
    try {
      const code = String(req.params.orderCode || "").trim().toUpperCase();
      const order = await prisma.order.findUnique({ where: { orderCode: code } });
      if (!order) {
        res.status(404).json({ message: "Pesanan tidak ditemukan." });
        return;
      }
      if (order.userId !== req.user!.userId) {
        res.status(403).json({ message: "Tidak diizinkan mengunggah bukti untuk pesanan ini." });
        return;
      }
      if (!req.file) {
        res.status(400).json({ message: "File bukti transfer wajib diunggah." });
        return;
      }

      const proofUrl = `/uploads/proofs/${req.file.filename}`;
      const updated = await prisma.order.update({
        where: { id: order.id },
        data: {
          paymentProofUrl: proofUrl,
          paymentStatus: "PENDING_VERIFICATION",
          statusLogs: {
            create: {
              status: order.status,
              note: "Pelanggan mengunggah bukti transfer. Menunggu verifikasi Admin.",
              changedBy: req.user!.name,
            },
          },
        },
        include: { items: true, statusLogs: { orderBy: { createdAt: "asc" } } },
      });

      res.json({ order: updated });
    } catch {
      res.status(500).json({ message: "Gagal mengunggah bukti transfer." });
    }
  }
);

// Simulated Payment Gateway instant confirmation (QRIS / Virtual Account)
router.post("/:orderCode/pay-gateway", async (req: AuthRequest, res: Response) => {
  try {
    const code = String(req.params.orderCode || "").trim().toUpperCase();
    const channel = String(req.body?.channel || "QRIS");
    const order = await prisma.order.findUnique({ where: { orderCode: code } });
    if (!order) {
      res.status(404).json({ message: "Pesanan tidak ditemukan." });
      return;
    }
    if (order.userId !== req.user!.userId) {
      res.status(403).json({ message: "Tidak diizinkan membayar pesanan ini." });
      return;
    }
    if (order.paymentStatus === "PAID") {
      res.status(400).json({ message: "Pesanan ini sudah dibayar." });
      return;
    }

    const updated = await prisma.order.update({
      where: { id: order.id },
      data: {
        paymentMethod: "PAYMENT_GATEWAY",
        paymentStatus: "PAID",
        paidAt: new Date(),
        status: "Diproses",
        gatewayRef: order.gatewayRef || `PG-${order.orderCode}-${channel}`,
        statusLogs: {
          create: {
            status: "Diproses",
            note: `Pembayaran berhasil diverifikasi otomatis melalui Payment Gateway (${channel}).`,
            changedBy: "Sistem Payment Gateway",
          },
        },
      },
      include: { items: true, statusLogs: { orderBy: { createdAt: "asc" } } },
    });

    res.json({ order: updated });
  } catch {
    res.status(500).json({ message: "Gagal memproses simulasi pembayaran." });
  }
});

// Create Midtrans Snap token for an order
router.post("/:orderCode/midtrans-token", async (req: AuthRequest, res: Response) => {
  try {
    const code = String(req.params.orderCode || "").trim().toUpperCase();
    const order = await prisma.order.findUnique({
      where: { orderCode: code },
      include: { items: true, user: { select: { email: true } } },
    });
    if (!order) {
      res.status(404).json({ message: "Pesanan tidak ditemukan." });
      return;
    }
    if (order.userId !== req.user!.userId) {
      res.status(403).json({ message: "Tidak diizinkan membayar pesanan ini." });
      return;
    }
    if (order.paymentStatus === "PAID") {
      res.status(400).json({ message: "Pesanan ini sudah dibayar." });
      return;
    }

    const snap = await createMidtransSnapTransaction({
      orderCode: order.orderCode,
      totalAmount: order.totalAmount,
      shippingCost: order.shippingCost,
      shippingMethod: order.shippingMethod,
      recipientName: order.recipientName,
      recipientPhone: order.recipientPhone,
      shippingAddress: order.shippingAddress,
      customerEmail: order.user?.email,
      items: order.items.map((it) => ({
        id: it.id,
        productType: it.productType,
        productName: it.productName,
        size: it.size,
        qty: it.qty,
        unitPrice: it.unitPrice,
      })),
    });

    await prisma.order.update({
      where: { id: order.id },
      data: {
        paymentMethod: "PAYMENT_GATEWAY",
        gatewayRef: snap.midtransOrderId,
      },
    });

    const pubCfg = getMidtransPublicConfig();
    res.json({
      token: snap.token,
      redirectUrl: snap.redirectUrl,
      midtransOrderId: snap.midtransOrderId,
      clientKey: pubCfg.clientKey,
      snapScriptUrl: pubCfg.snapScriptUrl,
    });
  } catch (err) {
    res.status(500).json({ message: (err as Error).message || "Gagal membuat transaksi Midtrans." });
  }
});

// Sync payment status directly with Midtrans Sandbox API
router.post("/:orderCode/midtrans-sync", async (req: AuthRequest, res: Response) => {
  try {
    const code = String(req.params.orderCode || "").trim().toUpperCase();
    const order = await prisma.order.findUnique({
      where: { orderCode: code },
      include: { items: true, statusLogs: { orderBy: { createdAt: "asc" } } },
    });
    if (!order) {
      res.status(404).json({ message: "Pesanan tidak ditemukan." });
      return;
    }
    if (order.userId !== req.user!.userId && req.user!.role !== "ADMIN") {
      res.status(403).json({ message: "Tidak diizinkan mengakses pesanan ini." });
      return;
    }

    const midtransId = order.gatewayRef || order.orderCode;
    const statusRes = await getMidtransTransactionStatus(midtransId);

    if (
      isMidtransPaidStatus(statusRes.transaction_status, statusRes.fraud_status) &&
      order.paymentStatus !== "PAID"
    ) {
      const nextStatus = order.status === "Menunggu Pembayaran" ? "Diproses" : order.status;
      const updated = await prisma.order.update({
        where: { id: order.id },
        data: {
          paymentMethod: "PAYMENT_GATEWAY",
          paymentStatus: "PAID",
          paidAt: new Date(),
          status: nextStatus,
          statusLogs: {
            create: {
              status: nextStatus,
              note: `Pembayaran Midtrans terkonfirmasi (${statusRes.payment_type || "Midtrans"} · ${statusRes.transaction_status}).`,
              changedBy: "Sistem Midtrans",
            },
          },
        },
        include: { items: true, statusLogs: { orderBy: { createdAt: "asc" } } },
      });
      res.json({ order: updated, midtransStatus: statusRes });
      return;
    }

    res.json({ order, midtransStatus: statusRes });
  } catch (err) {
    res.status(500).json({ message: (err as Error).message || "Gagal mengecek status Midtrans." });
  }
});

export default router;
