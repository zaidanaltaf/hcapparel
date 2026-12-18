import dotenv from "dotenv";

dotenv.config();

export const CONFIG = {
  PORT: Number(process.env.PORT || 4000),
  JWT_SECRET: process.env.JWT_SECRET || "hc-apparel-dev-secret-2026",
  CLIENT_ORIGIN: process.env.CLIENT_ORIGIN || "http://localhost:5173",
  MIDTRANS_IS_PRODUCTION: process.env.MIDTRANS_IS_PRODUCTION === "true",
  MIDTRANS_SERVER_KEY: process.env.MIDTRANS_SERVER_KEY || "",
  MIDTRANS_CLIENT_KEY: process.env.MIDTRANS_CLIENT_KEY || "",
};

export const COLORS = [
  { hex: "#19170F", name: "Hitam" },
  { hex: "#F1ECDC", name: "Putih Tulang" },
  { hex: "#2F4B8F", name: "Biru Kobalt" },
  { hex: "#B23A2E", name: "Merah Bata" },
  { hex: "#4C5B3D", name: "Hijau Lumut" },
  { hex: "#D9A441", name: "Kuning Mustard" },
] as const;

export const SIZES = ["S", "M", "L", "XL", "XXL"] as const;

export const SIZE_FEE: Record<string, number> = {
  S: 0,
  M: 0,
  L: 0,
  XL: 5000,
  XXL: 10000,
};

export const TEXT_FEE = 15000;
export const IMAGE_FEE = 25000;

export const PRINT_SIZE_FEES: Record<string, number> = {
  A6: 5000,
  A5: 10000,
  A4: 15000,
  A3: 20000,
  A2: 25000,
  OVER_A2: 25000,
};

export const SHIPPING_METHODS = [
  { code: "REGULER", label: "Kurir Reguler (JNE / J&T · 3–5 Hari)", cost: 18000 },
  { code: "EXPRESS", label: "Kurir Express (1–2 Hari)", cost: 32000 },
  { code: "PICKUP", label: "Ambil di Workshop HC Apparel (Bandung)", cost: 0 },
] as const;

export const STATUS_STEPS = [
  "Menunggu Pembayaran",
  "Diproses",
  "Diproduksi",
  "Dikirim",
  "Selesai",
] as const;
