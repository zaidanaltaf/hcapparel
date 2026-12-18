import { Router, Request, Response } from "express";
import { prisma } from "../lib/prisma";
import {
  getMidtransPublicConfig,
  isMidtransPaidStatus,
  verifyMidtransSignature,
} from "../utils/midtrans";

const router = Router();

router.get("/config", (_req: Request, res: Response) => {
  res.json(getMidtransPublicConfig());
});

router.post("/midtrans-notification", async (req: Request, res: Response) => {
  try {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const orderId = String(body.order_id || "").trim();
    const statusCode = String(body.status_code || "").trim();
    const grossAmount = String(body.gross_amount || "").trim();
    const signatureKey = String(body.signature_key || "").trim();
    const transactionStatus = String(body.transaction_status || "").trim();
    const fraudStatus = String(body.fraud_status || "").trim();
    const paymentType = String(body.payment_type || "midtrans").trim();

    if (!orderId || !statusCode || !grossAmount || !signatureKey) {
      res.status(400).json({ message: "Payload notifikasi Midtrans tidak lengkap." });
      return;
    }

    const validSig = verifyMidtransSignature({
      orderId,
      statusCode,
      grossAmount,
      signatureKey,
    });
    if (!validSig) {
      res.status(403).json({ message: "Signature Midtrans tidak valid." });
      return;
    }

    const order = await prisma.order.findFirst({
      where: {
        OR: [{ gatewayRef: orderId }, { orderCode: orderId }],
      },
    });

    if (!order) {
      res.status(404).json({ message: "Order tidak ditemukan." });
      return;
    }

    if (isMidtransPaidStatus(transactionStatus, fraudStatus)) {
      if (order.paymentStatus !== "PAID") {
        const nextStatus =
          order.status === "Menunggu Pembayaran" ? "Diproses" : order.status;
        await prisma.order.update({
          where: { id: order.id },
          data: {
            paymentMethod: "PAYMENT_GATEWAY",
            paymentStatus: "PAID",
            paidAt: new Date(),
            status: nextStatus,
            statusLogs: {
              create: {
                status: nextStatus,
                note: `Pembayaran Midtrans terkonfirmasi otomatis (${paymentType} · ${transactionStatus}).`,
                changedBy: "Webhook Midtrans",
              },
            },
          },
        });
      }
    } else if (
      ["deny", "cancel", "expire"].includes(transactionStatus) &&
      order.paymentStatus !== "PAID"
    ) {
      await prisma.order.update({
        where: { id: order.id },
        data: {
          paymentStatus: "REJECTED",
          statusLogs: {
            create: {
              status: order.status,
              note: `Transaksi Midtrans berstatus ${transactionStatus} (${paymentType}).`,
              changedBy: "Webhook Midtrans",
            },
          },
        },
      });
    }

    res.json({ ok: true });
  } catch (err) {
    console.error("Midtrans webhook error:", err);
    res.status(500).json({ message: "Gagal memproses notifikasi Midtrans." });
  }
});

export default router;
