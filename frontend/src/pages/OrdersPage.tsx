import React, { useCallback, useEffect, useRef, useState } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import { CreditCard, RefreshCw, Search, Truck, Upload } from "lucide-react";
import { Order } from "../types";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { apiRequest } from "../utils/api";
import { formatDateTime, formatRupiah, PAYMENT_STATUS_LABEL } from "../utils/format";
import { MidtransTokenResponse, openMidtransPayment } from "../utils/midtrans";

const STATUS_STEPS = ["Menunggu Pembayaran", "Diproses", "Diproduksi", "Dikirim", "Selesai"];

function paymentBadgeClass(status: string): string {
  if (status === "PAID") return "paid";
  if (status === "PENDING_VERIFICATION") return "pending";
  return "unpaid";
}

export const OrdersPage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [params] = useSearchParams();
  const location = useLocation();

  const [orders, setOrders] = useState<Order[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(false);

  const [trackInput, setTrackInput] = useState(params.get("track") || params.get("code") || "");
  const [trackedOrder, setTrackedOrder] = useState<Order | null>(null);
  const [uploadingCode, setUploadingCode] = useState<string | null>(null);
  const autoPaidRef = useRef<string | null>(null);

  const loadMyOrders = useCallback(async () => {
    if (!user) {
      setOrders([]);
      return;
    }
    setLoadingOrders(true);
    try {
      const res = await apiRequest<{ orders: Order[] }>("/orders/mine");
      setOrders(res.orders);
    } catch (err) {
      showToast((err as Error).message);
    } finally {
      setLoadingOrders(false);
    }
  }, [showToast, user]);

  useEffect(() => {
    loadMyOrders();
  }, [loadMyOrders]);

  const handleTrackSearch = useCallback(
    async (codeArg?: string) => {
      const code = (codeArg ?? trackInput).trim().toUpperCase();
      if (!code) return;
      try {
        const res = await apiRequest<{ order: Order }>(`/orders/track/${encodeURIComponent(code)}`);
        setTrackedOrder(res.order);
      } catch (err) {
        setTrackedOrder(null);
        showToast((err as Error).message);
      }
    },
    [showToast, trackInput]
  );

  useEffect(() => {
    const qTrack = params.get("track");
    if (qTrack) {
      handleTrackSearch(qTrack);
    }
  }, [params, handleTrackSearch]);

  const handleUploadProof = async (orderCode: string, file: File) => {
    setUploadingCode(orderCode);
    try {
      const fd = new FormData();
      fd.append("proof", file);
      await apiRequest(`/orders/${orderCode}/proof`, {
        method: "POST",
        body: fd,
      });
      showToast("Bukti transfer berhasil diunggah! Menunggu verifikasi Admin.");
      await loadMyOrders();
    } catch (err) {
      showToast((err as Error).message);
    } finally {
      setUploadingCode(null);
    }
  };

  const handleSyncMidtrans = useCallback(
    async (orderCode: string) => {
      setUploadingCode(orderCode);
      try {
        const res = await apiRequest<{
          order: Order;
          midtransStatus?: { transaction_status?: string; status_message?: string };
        }>(`/orders/${orderCode}/midtrans-sync`, { method: "POST" });

        const txStatus = res.midtransStatus?.transaction_status;
        if (res.order.paymentStatus === "PAID") {
          showToast(`Pembayaran ${orderCode} lunas (${txStatus || "PAID"})!`);
        } else if (txStatus) {
          showToast(`Status Midtrans ${orderCode}: ${txStatus}`);
        } else {
          showToast(res.midtransStatus?.status_message || "Menunggu pembayaran di Midtrans.");
        }
        await loadMyOrders();
      } catch (err) {
        showToast((err as Error).message);
      } finally {
        setUploadingCode(null);
      }
    },
    [loadMyOrders, showToast]
  );

  const handleMidtransPay = useCallback(
    async (orderCode: string, preloadedToken?: MidtransTokenResponse) => {
      setUploadingCode(orderCode);
      try {
        const tokenRes =
          preloadedToken ||
          (await apiRequest<MidtransTokenResponse>(`/orders/${orderCode}/midtrans-token`, {
            method: "POST",
          }));

        const mode = await openMidtransPayment(tokenRes, {
          onSuccess: () => {
            handleSyncMidtrans(orderCode);
          },
          onPending: () => {
            showToast(`Menunggu penyelesaian pembayaran ${orderCode}...`);
            loadMyOrders();
          },
          onError: () => {
            showToast("Pembayaran Midtrans gagal. Silakan coba lagi.");
          },
          onClose: () => {
            showToast("Jendela pembayaran Midtrans ditutup.");
          },
        });

        if (mode === "redirect") {
          showToast(
            "Halaman pembayaran Midtrans dibuka di tab baru. Klik Cek Status Midtrans setelah selesai bayar."
          );
          await loadMyOrders();
        }
      } catch (err) {
        showToast((err as Error).message);
      } finally {
        setUploadingCode(null);
      }
    },
    [handleSyncMidtrans, loadMyOrders, showToast]
  );

  useEffect(() => {
    const navState = location.state as {
      autoPayOrderCode?: string;
      midtransToken?: MidtransTokenResponse;
    } | null;
    if (
      navState?.autoPayOrderCode &&
      navState?.midtransToken &&
      autoPaidRef.current !== navState.autoPayOrderCode
    ) {
      autoPaidRef.current = navState.autoPayOrderCode;
      handleMidtransPay(navState.autoPayOrderCode, navState.midtransToken);
    }
  }, [handleMidtransPay, location.state]);

  const renderOrderCard = (order: Order, isPublicTrack = false) => {
    const stepIdx = STATUS_STEPS.indexOf(order.status);

    return (
      <div className="order-card" key={order.orderCode}>
        <div className="order-top">
          <div>
            <span className="order-id">{order.orderCode}</span>
            <span className="mono" style={{ fontSize: 11, color: "var(--ink-soft)", marginLeft: 10 }}>
              {formatDateTime(order.createdAt)}
            </span>
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
            <span className={`pill-tag ${paymentBadgeClass(order.paymentStatus)}`}>
              {PAYMENT_STATUS_LABEL[order.paymentStatus] || order.paymentStatus}
            </span>
            <span className="pill-tag cobalt">{order.status}</span>
            <strong className="mono" style={{ fontSize: 14 }}>
              {formatRupiah(order.totalAmount)}
            </strong>
          </div>
        </div>

        {/* 5-step progress stepper */}
        <div className="stepper">
          {STATUS_STEPS.map((s, i) => {
            const cls =
              stepIdx >= 0 && i < stepIdx ? "done" : i === stepIdx ? "current" : "";
            return (
              <div className={`step ${cls}`} key={s}>
                <div className="dot" />
                <div className="lbl">{s}</div>
              </div>
            );
          })}
        </div>

        {order.trackingNumber && (
          <div
            style={{
              background: "#dce4f7",
              border: "1.5px solid var(--cobalt)",
              padding: "8px 12px",
              marginTop: 10,
              fontSize: 12.5,
              display: "flex",
              alignItems: "center",
              gap: 8,
            }}
          >
            <Truck size={15} />
            <span>
              No. Resi Pengiriman: <strong className="mono">{order.trackingNumber}</strong>
            </span>
          </div>
        )}

        {/* Item Previews */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))",
            gap: 12,
            marginTop: 14,
          }}
        >
          {order.items.map((it) => (
            <div
              key={it.id}
              style={{
                display: "flex",
                gap: 10,
                padding: 10,
                border: "1px solid var(--line-strong)",
                background: "var(--canvas-bg)",
              }}
            >
              {it.frontPreviewUrl && (
                <img
                  src={it.frontPreviewUrl}
                  alt={it.productName}
                  style={{
                    width: 56,
                    height: 72,
                    objectFit: "contain",
                    background: "#fff",
                    border: "1px solid var(--ink)",
                  }}
                />
              )}
              {it.backPreviewUrl && (it.backElementsCount ?? 1) > 0 && (
                <img
                  src={it.backPreviewUrl}
                  alt={`${it.productName} belakang`}
                  style={{
                    width: 56,
                    height: 72,
                    objectFit: "contain",
                    background: "#fff",
                    border: "1px solid var(--ink)",
                  }}
                />
              )}
              <div style={{ fontSize: 12 }}>
                <strong>
                  {it.productName} · {it.materialLabel}
                </strong>
                <div className="mono" style={{ fontSize: 10.5, color: "var(--ink-soft)", marginTop: 2 }}>
                  {it.colorName} · Size {it.size} × {it.qty}
                </div>
                <div className="mono" style={{ fontSize: 11.5, fontWeight: 700, marginTop: 4 }}>
                  {formatRupiah(it.lineTotal)}
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Interactive Payment Section for Owner */}
        {!isPublicTrack &&
          (order.paymentStatus === "UNPAID" || order.paymentStatus === "REJECTED") && (
            <div
              style={{
                marginTop: 16,
                padding: 14,
                border: "2px dashed var(--stitch)",
                background: "var(--canvas-bg)",
              }}
            >
              {order.paymentMethod === "TRANSFER_BANK" ? (
                <div>
                  <strong style={{ fontSize: 13.5, display: "block", marginBottom: 4 }}>
                    Instruksi Transfer Bank
                  </strong>
                  <p style={{ fontSize: 12.5, margin: "0 0 10px", color: "var(--ink-soft)" }}>
                    Transfer tepat sebesar <strong>{formatRupiah(order.totalAmount)}</strong> ke:
                    <br />
                    <span className="mono">BCA 7770-8812-34 (a.n. HC Apparel Indonesia)</span> atau{" "}
                    <span className="mono">Mandiri 131-0098-7766-1</span>
                  </p>
                  <label className="btn small btn-stitch" style={{ cursor: "pointer" }}>
                    <Upload size={14} />
                    {uploadingCode === order.orderCode
                      ? "Mengunggah..."
                      : "Unggah Bukti Transfer"}
                    <input
                      type="file"
                      accept="image/*"
                      style={{ display: "none" }}
                      disabled={uploadingCode === order.orderCode}
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handleUploadProof(order.orderCode, f);
                        e.target.value = "";
                      }}
                    />
                  </label>
                </div>
              ) : (
                <div>
                  <strong style={{ fontSize: 13.5, display: "flex", alignItems: "center", gap: 6 }}>
                    <CreditCard size={16} /> Pembayaran Midtrans Sandbox (
                    {order.gatewayRef || order.orderCode})
                  </strong>
                  <p style={{ fontSize: 12.5, margin: "6px 0 10px", color: "var(--ink-soft)" }}>
                    Bayar via QRIS, Virtual Account, atau E-Wallet melalui Midtrans. Setelah bayar,
                    klik <strong>Cek Status Midtrans</strong> jika status belum berubah otomatis.
                  </p>
                  <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
                    <button
                      type="button"
                      className="btn small btn-cobalt"
                      disabled={uploadingCode === order.orderCode}
                      onClick={() => handleMidtransPay(order.orderCode)}
                    >
                      <CreditCard size={14} />
                      {uploadingCode === order.orderCode
                        ? "Memproses..."
                        : `Bayar ${formatRupiah(order.totalAmount)} via Midtrans`}
                    </button>
                    <button
                      type="button"
                      className="btn small btn-ghost"
                      disabled={uploadingCode === order.orderCode}
                      onClick={() => handleSyncMidtrans(order.orderCode)}
                    >
                      <RefreshCw size={14} /> Cek Status Midtrans
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

        {/* Logs */}
        {order.statusLogs && order.statusLogs.length > 0 && (
          <details style={{ marginTop: 12 }}>
            <summary className="mono" style={{ fontSize: 11, cursor: "pointer", color: "var(--cobalt)" }}>
              Lihat Riwayat Aktivitas ({order.statusLogs.length})
            </summary>
            <ul style={{ margin: "8px 0 0", paddingLeft: 18, fontSize: 12, color: "var(--ink-soft)" }}>
              {order.statusLogs.map((log) => (
                <li key={log.id} style={{ marginBottom: 4 }}>
                  <span className="mono">[{formatDateTime(log.createdAt)}]</span>{" "}
                  <strong>{log.status}</strong> — {log.note} ({log.changedBy})
                </li>
              ))}
            </ul>
          </details>
        )}
      </div>
    );
  };

  return (
    <div className="page-shell">
      <div className="wrap">
        <div className="sec-head">
          <h2>Riwayat &amp; Lacak Pesanan</h2>
          <p className="desc">
            Pantau status produksi pakaian custom kamu secara real-time atau lacak dengan kode order.
          </p>
        </div>

        {/* Public order lookup */}
        <div className="box-card" style={{ marginBottom: 28, background: "var(--canvas-bg-dim)" }}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleTrackSearch();
            }}
            style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}
          >
            <strong className="mono" style={{ fontSize: 12 }}>
              LACAK CEPAT:
            </strong>
            <input
              type="text"
              value={trackInput}
              onChange={(e) => setTrackInput(e.target.value)}
              placeholder="Masukkan kode pesanan (contoh: HC-1001)"
              style={{ flex: 1, minWidth: 220 }}
            />
            <button type="submit" className="btn btn-primary">
              <Search size={14} /> Cek Status
            </button>
          </form>
        </div>

        {trackedOrder && (
          <div style={{ marginBottom: 32 }}>
            <h3 style={{ fontSize: 20, marginBottom: 12 }}>
              Hasil Pencarian: {trackedOrder.orderCode}
            </h3>
            {renderOrderCard(trackedOrder, true)}
          </div>
        )}

        {/* Logged-in user's order list */}
        <h3 style={{ fontSize: 24, marginBottom: 14 }}>Pesanan Akun Saya</h3>
        {!user ? (
          <div className="box-card">
            <p style={{ margin: "0 0 12px" }}>
              Masuk ke akunmu untuk melihat riwayat pesanan lengkap dan mengunggah bukti pembayaran.
            </p>
            <Link to="/login?redirect=/pesanan" className="btn btn-primary">
              Masuk Akun
            </Link>
          </div>
        ) : loadingOrders ? (
          <p>Memuat daftar pesanan...</p>
        ) : orders.length === 0 ? (
          <div className="box-card">
            <p className="empty-note" style={{ fontStyle: "normal", marginBottom: 12 }}>
              Belum ada pesanan di akun ini. Yuk buat desain custom pertamamu!
            </p>
            <Link to="/#studio" className="btn btn-primary">
              Buka Ruang Kustomisasi
            </Link>
          </div>
        ) : (
          orders.map((o) => renderOrderCard(o, false))
        )}
      </div>
    </div>
  );
};
