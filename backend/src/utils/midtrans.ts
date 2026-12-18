import crypto from "crypto";
import { CONFIG } from "../config";

export interface MidtransPublicConfig {
  isProduction: boolean;
  serverConfigured: boolean;
  clientKey: string;
  snapScriptUrl: string;
}

export interface MidtransOrderItem {
  id?: number;
  productType: string;
  productName: string;
  size: string;
  qty: number;
  unitPrice: number;
}

export interface MidtransSnapResult {
  token: string;
  redirectUrl: string;
  midtransOrderId: string;
}

function getSnapBaseUrl(): string {
  return CONFIG.MIDTRANS_IS_PRODUCTION
    ? "https://app.midtrans.com"
    : "https://app.sandbox.midtrans.com";
}

function getApiBaseUrl(): string {
  return CONFIG.MIDTRANS_IS_PRODUCTION
    ? "https://api.midtrans.com"
    : "https://api.sandbox.midtrans.com";
}

function getAuthHeader(): string {
  if (!CONFIG.MIDTRANS_SERVER_KEY) {
    throw new Error("MIDTRANS_SERVER_KEY belum dikonfigurasi di backend/.env");
  }
  return "Basic " + Buffer.from(`${CONFIG.MIDTRANS_SERVER_KEY}:`).toString("base64");
}

export function getMidtransPublicConfig(): MidtransPublicConfig {
  return {
    isProduction: CONFIG.MIDTRANS_IS_PRODUCTION,
    serverConfigured: Boolean(CONFIG.MIDTRANS_SERVER_KEY),
    clientKey: CONFIG.MIDTRANS_CLIENT_KEY,
    snapScriptUrl: `${getSnapBaseUrl()}/snap/snap.js`,
  };
}

export async function createMidtransSnapTransaction(params: {
  orderCode: string;
  totalAmount: number;
  shippingCost: number;
  shippingMethod: string;
  recipientName: string;
  recipientPhone: string;
  shippingAddress: string;
  customerEmail?: string;
  items: MidtransOrderItem[];
}): Promise<MidtransSnapResult> {
  const midtransOrderId = `${params.orderCode}-${Date.now().toString(36).toUpperCase()}`;

  const itemDetails = params.items.map((it, idx) => ({
    id: `${it.productType}-${it.size}-${it.id ?? idx + 1}`.slice(0, 50),
    price: Math.round(it.unitPrice),
    quantity: Math.max(1, Math.round(it.qty)),
    name: `${it.productName} (${it.size})`.slice(0, 50),
  }));

  if (params.shippingCost > 0) {
    itemDetails.push({
      id: "SHIPPING",
      price: Math.round(params.shippingCost),
      quantity: 1,
      name: (params.shippingMethod || "Ongkos Kirim").slice(0, 50),
    });
  }

  const computedGross = itemDetails.reduce((sum, it) => sum + it.price * it.quantity, 0);
  const grossAmount = computedGross > 0 ? computedGross : Math.round(params.totalAmount);

  const payload = {
    transaction_details: {
      order_id: midtransOrderId,
      gross_amount: grossAmount,
    },
    item_details: itemDetails,
    customer_details: {
      first_name: params.recipientName.slice(0, 50),
      email: params.customerEmail || undefined,
      phone: params.recipientPhone.slice(0, 20),
      shipping_address: {
        first_name: params.recipientName.slice(0, 50),
        phone: params.recipientPhone.slice(0, 20),
        address: params.shippingAddress.slice(0, 200),
      },
    },
  };

  const res = await fetch(`${getSnapBaseUrl()}/snap/v1/transactions`, {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      Authorization: getAuthHeader(),
    },
    body: JSON.stringify(payload),
  });

  const data = (await res.json().catch(() => ({}))) as {
    token?: string;
    redirect_url?: string;
    error_messages?: string[];
  };

  if (!res.ok || !data.token || !data.redirect_url) {
    const errMsg = data.error_messages?.join("; ") || `Midtrans HTTP ${res.status}`;
    throw new Error(`Gagal membuat transaksi Midtrans: ${errMsg}`);
  }

  return {
    token: data.token,
    redirectUrl: data.redirect_url,
    midtransOrderId,
  };
}

export interface MidtransStatusResponse {
  order_id?: string;
  status_code?: string;
  gross_amount?: string;
  transaction_status?: string;
  fraud_status?: string;
  payment_type?: string;
  status_message?: string;
}

export async function getMidtransTransactionStatus(
  midtransOrderId: string
): Promise<MidtransStatusResponse> {
  const res = await fetch(
    `${getApiBaseUrl()}/v2/${encodeURIComponent(midtransOrderId)}/status`,
    {
      method: "GET",
      headers: {
        Accept: "application/json",
        Authorization: getAuthHeader(),
      },
    }
  );

  const data = (await res.json().catch(() => ({}))) as MidtransStatusResponse;
  return data;
}

export function isMidtransPaidStatus(status?: string, fraudStatus?: string): boolean {
  if (status === "settlement") return true;
  if (status === "capture" && fraudStatus !== "challenge") return true;
  return false;
}

export function verifyMidtransSignature(params: {
  orderId: string;
  statusCode: string;
  grossAmount: string;
  signatureKey: string;
}): boolean {
  if (!CONFIG.MIDTRANS_SERVER_KEY || !params.signatureKey) return false;
  const raw = `${params.orderId}${params.statusCode}${params.grossAmount}${CONFIG.MIDTRANS_SERVER_KEY}`;
  const expected = crypto.createHash("sha512").update(raw).digest("hex");
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(params.signatureKey, "utf8");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
