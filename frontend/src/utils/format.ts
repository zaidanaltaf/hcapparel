export function formatRupiah(n: number): string {
  return "Rp" + Math.round(n).toLocaleString("id-ID");
}

export function formatDateTime(iso: string): string {
  try {
    return new Date(iso).toLocaleString("id-ID", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

export function shadeColor(hex: string, pct: number): string {
  const num = parseInt(hex.replace("#", ""), 16);
  const r = Math.min(255, Math.max(0, (num >> 16) + pct));
  const g = Math.min(255, Math.max(0, ((num >> 8) & 0x00ff) + pct));
  const b = Math.min(255, Math.max(0, (num & 0x0000ff) + pct));
  return `rgb(${r},${g},${b})`;
}

export function contrastText(hex: string): string {
  const num = parseInt(hex.replace("#", ""), 16);
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum > 0.6 ? "#19170F" : "#F1ECDC";
}

export const PAYMENT_STATUS_LABEL: Record<string, string> = {
  UNPAID: "Belum Dibayar",
  PENDING_VERIFICATION: "Menunggu Verifikasi",
  PAID: "Lunas",
  REJECTED: "Bukti Ditolak",
};
