import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, CheckCircle2, CreditCard, Truck } from "lucide-react";
import { CatalogResponse, Order, ShippingMethod } from "../types";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";
import { useToast } from "../context/ToastContext";
import { apiRequest } from "../utils/api";
import { formatRupiah } from "../utils/format";
import { MidtransTokenResponse } from "../utils/midtrans";

export const CheckoutPage: React.FC = () => {
  const { user, loading: authLoading } = useAuth();
  const { items, subtotal, clearCart } = useCart();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [shippingMethods, setShippingMethods] = useState<ShippingMethod[]>([
    { code: "REGULER", label: "Kurir Reguler (JNE / J&T · 3–5 Hari)", cost: 18000 },
    { code: "EXPRESS", label: "Kurir Express (1–2 Hari)", cost: 32000 },
    { code: "PICKUP", label: "Ambil di Workshop HC Apparel (Bandung)", cost: 0 },
  ]);

  const [recipientName, setRecipientName] = useState("");
  const [recipientPhone, setRecipientPhone] = useState("");
  const [shippingAddress, setShippingAddress] = useState("");
  const [shippingCode, setShippingCode] = useState("REGULER");
  const [paymentMethod, setPaymentMethod] = useState<"TRANSFER_BANK" | "PAYMENT_GATEWAY">(
    "TRANSFER_BANK"
  );
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!authLoading && !user) {
      showToast("Silakan login terlebih dahulu untuk melanjutkan checkout.");
      navigate("/login?redirect=/checkout");
    }
  }, [authLoading, navigate, showToast, user]);

  useEffect(() => {
    if (user) {
      setRecipientName((prev) => prev || user.name);
      setRecipientPhone((prev) => prev || user.phone);
      setShippingAddress((prev) => prev || user.defaultAddress || "");
    }
  }, [user]);

  useEffect(() => {
    apiRequest<CatalogResponse>("/catalog")
      .then((c) => {
        if (c.shippingMethods?.length) {
          setShippingMethods(c.shippingMethods);
        }
      })
      .catch(() => {});
  }, []);

  if (authLoading || !user) {
    return (
      <div className="page-shell">
        <div className="wrap">Memeriksa sesi login...</div>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="page-shell">
        <div className="wrap">
          <div className="box-card">
            <h2 style={{ fontSize: 28 }}>Keranjang Belanja Kosong</h2>
            <p style={{ color: "var(--ink-soft)" }}>
              Belum ada desain di keranjang. Buat desain terlebih dahulu di Ruang Kustomisasi.
            </p>
            <Link to="/#studio" className="btn btn-primary">
              Buka Studio Desain
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const selectedShip = shippingMethods.find((m) => m.code === shippingCode) || shippingMethods[0];
  const grandTotal = subtotal + (selectedShip?.cost || 0);

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!recipientName.trim() || !recipientPhone.trim() || !shippingAddress.trim()) {
      showToast("Lengkapi nama penerima, nomor HP, dan alamat pengiriman.");
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        recipientName: recipientName.trim(),
        recipientPhone: recipientPhone.trim(),
        shippingAddress: shippingAddress.trim(),
        shippingMethod: shippingCode,
        paymentMethod,
        notes: notes.trim() || undefined,
        items: items.map((it) => ({
          productType: it.productType,
          fit: it.fit,
          color: it.color,
          materialCode: it.materialCode,
          size: it.size,
          qty: it.qty,
          design: it.design,
          frontPreviewDataUrl: it.frontPreviewDataUrl,
          backPreviewDataUrl: it.backPreviewDataUrl,
          frontPrintDataUrl: it.frontPrintDataUrl,
          backPrintDataUrl: it.backPrintDataUrl,
        })),
      };

      const res = await apiRequest<{ order: Order }>("/orders", {
        method: "POST",
        body: JSON.stringify(payload),
      });

      clearCart();

      if (paymentMethod === "PAYMENT_GATEWAY") {
        try {
          const tokenRes = await apiRequest<MidtransTokenResponse>(
            `/orders/${res.order.orderCode}/midtrans-token`,
            { method: "POST" }
          );
          showToast(`Pesanan ${res.order.orderCode} dibuat! Membuka Midtrans...`);
          navigate(`/pesanan?code=${encodeURIComponent(res.order.orderCode)}`, {
            state: { autoPayOrderCode: res.order.orderCode, midtransToken: tokenRes },
          });
          return;
        } catch (pgErr) {
          showToast(
            `Pesanan ${res.order.orderCode} dibuat, namun gagal membuka Midtrans: ${(pgErr as Error).message}`
          );
          navigate(`/pesanan?code=${encodeURIComponent(res.order.orderCode)}`);
          return;
        }
      }

      showToast(`Pesanan ${res.order.orderCode} berhasil dibuat!`);
      navigate(`/pesanan?code=${encodeURIComponent(res.order.orderCode)}`);
    } catch (err) {
      showToast((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="page-shell">
      <div className="wrap">
        <div style={{ marginBottom: 18 }}>
          <Link to="/" className="btn small btn-ghost">
            <ArrowLeft size={14} /> Kembali ke Studio
          </Link>
        </div>

        <div className="sec-head" style={{ marginBottom: 24 }}>
          <h2>Checkout Pesanan</h2>
          <p className="desc">
            Login sebagai <strong>{user.name}</strong> ({user.email})
          </p>
        </div>

        <form className="grid-2" onSubmit={handleSubmitOrder}>
          {/* LEFT: Shipping & Payment */}
          <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
            <div className="box-card">
              <h3 style={{ fontSize: 20, marginBottom: 14, display: "flex", alignItems: "center", gap: 8 }}>
                <Truck size={18} /> Data Pengiriman
              </h3>
              <div className="field">
                <label htmlFor="coName">Nama Penerima</label>
                <input
                  id="coName"
                  type="text"
                  required
                  value={recipientName}
                  onChange={(e) => setRecipientName(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="coPhone">No. HP / WhatsApp</label>
                <input
                  id="coPhone"
                  type="tel"
                  required
                  value={recipientPhone}
                  onChange={(e) => setRecipientPhone(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="coAddr">Alamat Lengkap Pengiriman</label>
                <textarea
                  id="coAddr"
                  rows={3}
                  required
                  value={shippingAddress}
                  onChange={(e) => setShippingAddress(e.target.value)}
                  placeholder="Nama jalan, nomor rumah, RT/RW, kecamatan, kota, kode pos"
                />
              </div>

              <div className="field">
                <label>Pilih Layanan Pengiriman</label>
                {shippingMethods.map((m) => (
                  <label
                    key={m.code}
                    className={`radio-opt${shippingCode === m.code ? " selected" : ""}`}
                  >
                    <input
                      type="radio"
                      name="shippingMethod"
                      checked={shippingCode === m.code}
                      onChange={() => setShippingCode(m.code)}
                    />
                    <div style={{ flex: 1, display: "flex", justifyContent: "space-between", gap: 8 }}>
                      <span>{m.label}</span>
                      <strong className="mono">
                        {m.cost === 0 ? "Gratis" : formatRupiah(m.cost)}
                      </strong>
                    </div>
                  </label>
                ))}
              </div>

              <div className="field">
                <label htmlFor="coNotes">Catatan Produksi (Opsional)</label>
                <input
                  id="coNotes"
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Misal: Tolong plastik kemasan dipisah per ukuran"
                />
              </div>
            </div>

            <div className="box-card">
              <h3 style={{ fontSize: 20, marginBottom: 14, display: "flex", alignItems: "center", gap: 8 }}>
                <CreditCard size={18} /> Metode Pembayaran
              </h3>
              <label
                className={`radio-opt${paymentMethod === "TRANSFER_BANK" ? " selected" : ""}`}
              >
                <input
                  type="radio"
                  name="payMethod"
                  checked={paymentMethod === "TRANSFER_BANK"}
                  onChange={() => setPaymentMethod("TRANSFER_BANK")}
                />
                <div>
                  <strong>Transfer Bank Manual (BCA / Mandiri)</strong>
                  <div style={{ fontSize: 12, color: "var(--ink-soft)" }}>
                    Unggah bukti transfer setelah checkout untuk diverifikasi Admin HC Apparel.
                  </div>
                </div>
              </label>

              <label
                className={`radio-opt${paymentMethod === "PAYMENT_GATEWAY" ? " selected" : ""}`}
              >
                <input
                  type="radio"
                  name="payMethod"
                  checked={paymentMethod === "PAYMENT_GATEWAY"}
                  onChange={() => setPaymentMethod("PAYMENT_GATEWAY")}
                />
                <div>
                  <strong>Payment Gateway — Midtrans Sandbox (QRIS / VA / E-Wallet)</strong>
                  <div style={{ fontSize: 12, color: "var(--ink-soft)" }}>
                    Pembayaran online otomatis melalui Midtrans Snap Sandbox.
                  </div>
                </div>
              </label>
            </div>
          </div>

          {/* RIGHT: Summary */}
          <div className="box-card" style={{ position: "sticky", top: 82 }}>
            <h3 style={{ fontSize: 20, marginBottom: 14 }}>Ringkasan Desain ({items.length})</h3>
            <div style={{ display: "flex", flexDirection: "column", gap: 12, marginBottom: 16 }}>
              {items.map((it) => (
                <div
                  key={it.cid}
                  style={{
                    display: "flex",
                    gap: 10,
                    paddingBottom: 12,
                    borderBottom: "1px solid var(--line)",
                  }}
                >
                  <img
                    src={it.frontPreviewDataUrl}
                    alt={it.productName}
                    style={{
                      width: 58,
                      height: 74,
                      objectFit: "contain",
                      border: "1.5px solid var(--ink)",
                      background: "var(--canvas-bg-dim)",
                    }}
                  />
                  {it.design.back.length > 0 && (
                    <img
                      src={it.backPreviewDataUrl}
                      alt={`${it.productName} belakang`}
                      style={{
                        width: 58,
                        height: 74,
                        objectFit: "contain",
                        border: "1.5px solid var(--ink)",
                        background: "var(--canvas-bg-dim)",
                      }}
                    />
                  )}
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 700, fontSize: 13 }}>
                      {it.productName} · {it.materialLabel}
                    </div>
                    <div className="mono" style={{ fontSize: 10.5, color: "var(--ink-soft)" }}>
                      {it.colorName} · Size {it.size} · Qty {it.qty}
                    </div>
                    <div className="mono" style={{ fontSize: 10.5, color: "var(--ink-soft)" }}>
                      Sablon: {it.design.front.length} Dpn / {it.design.back.length} Blk
                    </div>
                    <div className="mono" style={{ fontSize: 12.5, fontWeight: 700, marginTop: 4 }}>
                      {formatRupiah(it.lineTotal)}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="price-row">
              <span>Subtotal Produk</span>
              <span className="mono">{formatRupiah(subtotal)}</span>
            </div>
            <div className="price-row">
              <span>Ongkos Kirim ({selectedShip?.code})</span>
              <span className="mono">
                {selectedShip?.cost === 0 ? "Gratis" : formatRupiah(selectedShip?.cost || 0)}
              </span>
            </div>
            <div className="price-row total">
              <span>Total Tagihan</span>
              <span>{formatRupiah(grandTotal)}</span>
            </div>

            <button
              type="submit"
              className="btn btn-stitch wide"
              disabled={submitting}
              style={{ marginTop: 16 }}
            >
              <CheckCircle2 size={16} />
              {submitting ? "Membuat Pesanan..." : "Konfirmasi & Buat Pesanan"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
