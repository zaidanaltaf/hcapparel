import React, { useCallback, useEffect, useState } from "react";
import {
  Check,
  Download,
  Eye,
  Package,
  Plus,
  RefreshCw,
  ShieldCheck,
  X,
} from "lucide-react";
import { AdminStats, CanvasElement, Material, Order, Product } from "../types";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { apiRequest } from "../utils/api";
import { formatDateTime, formatRupiah, PAYMENT_STATUS_LABEL } from "../utils/format";

const ORDER_STATUSES = [
  "Menunggu Pembayaran",
  "Diproses",
  "Diproduksi",
  "Dikirim",
  "Selesai",
  "Dibatalkan",
];

export const AdminPage: React.FC = () => {
  const { user, login, logout } = useAuth();
  const { showToast } = useToast();

  // Inline Admin login state
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPass, setLoginPass] = useState("");
  const [loggingIn, setLoggingIn] = useState(false);

  const [tab, setTab] = useState<"orders" | "catalog">("orders");
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [materials, setMaterials] = useState<Material[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>("ALL");

  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [trackingInput, setTrackingInput] = useState("");
  const [statusNote, setStatusNote] = useState("");
  const [nextStatus, setNextStatus] = useState("Diproses");

  // New product form
  const [newProdName, setNewProdName] = useState("");
  const [newProdType, setNewProdType] = useState<"tshirt" | "hoodie">("tshirt");
  const [newProdFit, setNewProdFit] = useState("1");
  const [newProdPrice, setNewProdPrice] = useState("110000");
  const [newProdDesc, setNewProdDesc] = useState("");

  const loadAdminData = useCallback(async () => {
    if (!user || user.role !== "ADMIN") return;
    try {
      const [sRes, oRes, pRes] = await Promise.all([
        apiRequest<AdminStats>("/admin/stats"),
        apiRequest<{ orders: Order[] }>("/admin/orders"),
        apiRequest<{ products: Product[]; materials: Material[] }>("/admin/products"),
      ]);
      setStats(sRes);
      setOrders(oRes.orders);
      setProducts(pRes.products);
      setMaterials(pRes.materials);
    } catch (err) {
      showToast((err as Error).message);
    }
  }, [showToast, user]);

  useEffect(() => {
    loadAdminData();
  }, [loadAdminData]);

  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoggingIn(true);
    try {
      const logged = await login(loginEmail, loginPass);
      if (logged.role !== "ADMIN") {
        showToast("Akun ini bukan Administrator.");
      } else {
        showToast("Berhasil masuk ke Panel Admin.");
      }
    } catch (err) {
      showToast((err as Error).message);
    } finally {
      setLoggingIn(false);
    }
  };

  const openOrderDetail = (o: Order) => {
    setSelectedOrder(o);
    setNextStatus(o.status);
    setTrackingInput(o.trackingNumber || "");
    setStatusNote("");
  };

  const handleUpdateOrderStatus = async () => {
    if (!selectedOrder) return;
    try {
      const res = await apiRequest<{ order: Order }>(`/admin/orders/${selectedOrder.id}/status`, {
        method: "PATCH",
        body: JSON.stringify({
          status: nextStatus,
          trackingNumber: trackingInput,
          note: statusNote,
        }),
      });
      setSelectedOrder(res.order);
      await loadAdminData();
      showToast(`Status ${res.order.orderCode} diperbarui ke ${nextStatus}.`);
    } catch (err) {
      showToast((err as Error).message);
    }
  };

  const handleQuickStatusChange = async (orderId: number, status: string) => {
    try {
      await apiRequest(`/admin/orders/${orderId}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      await loadAdminData();
      showToast(`Status diperbarui menjadi ${status}.`);
    } catch (err) {
      showToast((err as Error).message);
    }
  };

  const handleVerifyPayment = async (orderId: number, paymentStatus: "PAID" | "REJECTED") => {
    try {
      const res = await apiRequest<{ order: Order }>(`/admin/orders/${orderId}/payment`, {
        method: "PATCH",
        body: JSON.stringify({ paymentStatus }),
      });
      if (selectedOrder?.id === orderId) {
        setSelectedOrder(res.order);
        setNextStatus(res.order.status);
      }
      await loadAdminData();
      showToast(
        paymentStatus === "PAID"
          ? "Pembayaran diverifikasi lunas."
          : "Bukti pembayaran ditolak."
      );
    } catch (err) {
      showToast((err as Error).message);
    }
  };

  const handleUpdateProductPrice = async (p: Product, basePrice: number) => {
    try {
      await apiRequest(`/admin/products/${p.id}`, {
        method: "PATCH",
        body: JSON.stringify({ basePrice }),
      });
      await loadAdminData();
      showToast(`Harga ${p.name} diperbarui.`);
    } catch (err) {
      showToast((err as Error).message);
    }
  };

  const handleToggleProduct = async (p: Product) => {
    try {
      await apiRequest(`/admin/products/${p.id}`, {
        method: "PATCH",
        body: JSON.stringify({ isActive: !p.isActive }),
      });
      await loadAdminData();
    } catch (err) {
      showToast((err as Error).message);
    }
  };

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest("/admin/products", {
        method: "POST",
        body: JSON.stringify({
          name: newProdName,
          productType: newProdType,
          fit: parseFloat(newProdFit),
          basePrice: Number(newProdPrice),
          description: newProdDesc,
        }),
      });
      setNewProdName("");
      setNewProdDesc("");
      await loadAdminData();
      showToast("Produk baru ditambahkan ke katalog.");
    } catch (err) {
      showToast((err as Error).message);
    }
  };

  const handleUpdateMaterialPrice = async (m: Material, extraPrice: number) => {
    try {
      await apiRequest(`/admin/materials/${m.id}`, {
        method: "PATCH",
        body: JSON.stringify({ extraPrice }),
      });
      await loadAdminData();
      showToast(`Biaya bahan ${m.label} diperbarui.`);
    } catch (err) {
      showToast((err as Error).message);
    }
  };

  if (!user || user.role !== "ADMIN") {
    return (
      <div className="page-shell">
        <div className="wrap">
          <div className="auth-wrap">
            <div className="box-card" style={{ boxShadow: "6px 6px 0 var(--ink)" }}>
              <div className="eyebrow">Akses Terbatas</div>
              <h2 style={{ fontSize: 28, marginBottom: 8 }}>Panel Admin HC Apparel</h2>
              {user && user.role !== "ADMIN" ? (
                <div>
                  <p style={{ color: "var(--stitch)", fontSize: 13.5 }}>
                    Kamu saat ini login sebagai pelanggan ({user.email}). Keluar terlebih dahulu untuk
                    masuk menggunakan akun Administrator.
                  </p>
                  <button type="button" className="btn btn-primary" onClick={logout}>
                    Keluar dari Akun Pelanggan
                  </button>
                </div>
              ) : (
                <form onSubmit={handleAdminLogin}>
                  <p className="empty-note" style={{ fontStyle: "normal", marginBottom: 14 }}>
                    Masuk sebagai Admin untuk melihat detail desain pembeli, memverifikasi bukti bayar,
                    dan memperbarui status produksi.
                  </p>
                  <div className="field">
                    <label htmlFor="admEmail">Email Admin</label>
                    <input
                      id="admEmail"
                      type="email"
                      required
                      value={loginEmail}
                      onChange={(e) => setLoginEmail(e.target.value)}
                      placeholder="admin@hcapparel.id"
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="admPass">Password</label>
                    <input
                      id="admPass"
                      type="password"
                      required
                      value={loginPass}
                      onChange={(e) => setLoginPass(e.target.value)}
                      placeholder="••••••"
                    />
                  </div>
                  <button type="submit" className="btn btn-primary wide" disabled={loggingIn}>
                    <ShieldCheck size={15} /> {loggingIn ? "Memeriksa..." : "Masuk Admin"}
                  </button>
                  <button
                    type="button"
                    className="btn small btn-ghost wide"
                    style={{ marginTop: 10 }}
                    onClick={() => {
                      setLoginEmail("admin@hcapparel.id");
                      setLoginPass("admin123");
                    }}
                  >
                    Isi Akun Demo Admin (admin@hcapparel.id)
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  const filteredOrders =
    statusFilter === "ALL" ? orders : orders.filter((o) => o.status === statusFilter);

  return (
    <div className="page-shell">
      <div className="wrap">
        <div className="sec-head">
          <div>
            <div className="eyebrow">HC Apparel Production Hub</div>
            <h2>Panel Admin &amp; Produksi</h2>
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button type="button" className="btn small btn-ghost" onClick={loadAdminData}>
              <RefreshCw size={13} /> Refresh Data
            </button>
          </div>
        </div>

        {/* KPI STATS */}
        {stats && (
          <div className="stat-cards-4">
            <div className="box-card">
              <div className="mono" style={{ fontSize: 11, color: "var(--ink-soft)" }}>
                TOTAL PESANAN
              </div>
              <div style={{ fontFamily: "Anton", fontSize: 34, color: "var(--ink)" }}>
                {stats.totalOrders}
              </div>
            </div>
            <div className="box-card">
              <div className="mono" style={{ fontSize: 11, color: "var(--ink-soft)" }}>
                OMZET LUNAS
              </div>
              <div style={{ fontFamily: "Anton", fontSize: 30, color: "var(--cobalt)" }}>
                {formatRupiah(stats.totalRevenue)}
              </div>
            </div>
            <div className="box-card">
              <div className="mono" style={{ fontSize: 11, color: "var(--ink-soft)" }}>
                PERLU VERIFIKASI BAYAR
              </div>
              <div style={{ fontFamily: "Anton", fontSize: 34, color: "var(--stitch)" }}>
                {stats.pendingVerification}
              </div>
            </div>
            <div className="box-card">
              <div className="mono" style={{ fontSize: 11, color: "var(--ink-soft)" }}>
                DALAM PRODUKSI / SELESAI
              </div>
              <div style={{ fontFamily: "Anton", fontSize: 34, color: "var(--forest)" }}>
                {stats.inProduction} / {stats.completed}
              </div>
            </div>
          </div>
        )}

        {/* TABS */}
        <div className="seg" style={{ maxWidth: 420, marginBottom: 20 }}>
          <button
            type="button"
            className={tab === "orders" ? "active" : ""}
            onClick={() => setTab("orders")}
          >
            Pesanan &amp; Detail Desain ({orders.length})
          </button>
          <button
            type="button"
            className={tab === "catalog" ? "active" : ""}
            onClick={() => setTab("catalog")}
          >
            Kelola Katalog &amp; Bahan
          </button>
        </div>

        {tab === "orders" ? (
          <>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 14, alignItems: "center" }}>
              <span className="mono" style={{ fontSize: 11 }}>FILTER STATUS:</span>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                style={{ width: 220 }}
              >
                <option value="ALL">Semua Status ({orders.length})</option>
                {ORDER_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            {filteredOrders.length === 0 ? (
              <div className="box-card">
                <p className="empty-note">Belum ada pesanan pada filter ini.</p>
              </div>
            ) : (
              <div style={{ overflowX: "auto", border: "2px solid var(--ink)" }}>
                <table className="orders">
                  <thead>
                    <tr>
                      <th>ID &amp; Waktu</th>
                      <th>Pelanggan</th>
                      <th>Item Desain</th>
                      <th>Total &amp; Bayar</th>
                      <th>Status Produksi</th>
                      <th>Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredOrders.map((o) => (
                      <tr key={o.id}>
                        <td>
                          <strong className="mono">{o.orderCode}</strong>
                          <div className="mono" style={{ fontSize: 10, color: "var(--ink-soft)" }}>
                            {formatDateTime(o.createdAt)}
                          </div>
                        </td>
                        <td>
                          <strong>{o.recipientName}</strong>
                          <div className="mono" style={{ fontSize: 10.5, color: "var(--ink-soft)" }}>
                            {o.recipientPhone}
                          </div>
                        </td>
                        <td>
                          {o.items.map((it) => (
                            <div key={it.id} style={{ marginBottom: 4 }}>
                              {it.productName} ({it.size} × {it.qty}) · {it.colorName}
                            </div>
                          ))}
                        </td>
                        <td>
                          <strong className="mono">{formatRupiah(o.totalAmount)}</strong>
                          <div style={{ marginTop: 4 }}>
                            <span
                              className={`pill-tag ${
                                o.paymentStatus === "PAID"
                                  ? "paid"
                                  : o.paymentStatus === "PENDING_VERIFICATION"
                                  ? "pending"
                                  : "unpaid"
                              }`}
                            >
                              {PAYMENT_STATUS_LABEL[o.paymentStatus] || o.paymentStatus}
                            </span>
                          </div>
                        </td>
                        <td>
                          <select
                            value={o.status}
                            onChange={(e) => handleQuickStatusChange(o.id, e.target.value)}
                          >
                            {ORDER_STATUSES.map((s) => (
                              <option key={s} value={s}>
                                {s}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td>
                          <button
                            type="button"
                            className="btn small btn-cobalt"
                            onClick={() => openOrderDetail(o)}
                          >
                            <Eye size={13} /> Detail &amp; Desain
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        ) : (
          <div className="grid-2">
            {/* Products list + create */}
            <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
              <div className="box-card">
                <h3 style={{ fontSize: 20, marginBottom: 12, display: "flex", alignItems: "center", gap: 8 }}>
                  <Package size={18} /> Daftar Produk Katalog
                </h3>
                <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                  {products.map((p) => (
                    <div
                      key={p.id}
                      style={{
                        padding: 12,
                        border: "1.5px solid var(--ink)",
                        background: "var(--canvas-bg)",
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        gap: 12,
                        flexWrap: "wrap",
                      }}
                    >
                      <div>
                        <span className="mono" style={{ fontSize: 10, color: "var(--cobalt)" }}>
                          {p.kind}
                        </span>
                        <div style={{ fontWeight: 700 }}>{p.name}</div>
                        <div style={{ fontSize: 12, color: "var(--ink-soft)" }}>
                          Status: {p.isActive ? "Aktif" : "Nonaktif"}
                        </div>
                      </div>
                      <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                        <input
                          type="number"
                          defaultValue={p.basePrice}
                          style={{ width: 115 }}
                          onBlur={(e) => {
                            const val = Number(e.target.value);
                            if (val > 0 && val !== p.basePrice) {
                              handleUpdateProductPrice(p, val);
                            }
                          }}
                        />
                        <button
                          type="button"
                          className="btn small btn-ghost"
                          onClick={() => handleToggleProduct(p)}
                        >
                          {p.isActive ? "Nonaktifkan" : "Aktifkan"}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="box-card">
                <h3 style={{ fontSize: 20, marginBottom: 12 }}>Daftar Bahan &amp; Biaya Tambahan</h3>
                <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                  {materials.map((m) => (
                    <div
                      key={m.id}
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        padding: 10,
                        border: "1px solid var(--line-strong)",
                      }}
                    >
                      <div>
                        <strong>{m.label}</strong>
                        <div className="mono" style={{ fontSize: 10.5, color: "var(--ink-soft)" }}>
                          Kode: {m.code} · Untuk: {m.supportedTypes}
                        </div>
                      </div>
                      <input
                        type="number"
                        defaultValue={m.extraPrice}
                        style={{ width: 115 }}
                        onBlur={(e) => {
                          const val = Number(e.target.value);
                          if (val >= 0 && val !== m.extraPrice) {
                            handleUpdateMaterialPrice(m, val);
                          }
                        }}
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Add new product */}
            <div className="box-card">
              <h3 style={{ fontSize: 20, marginBottom: 12, display: "flex", alignItems: "center", gap: 8 }}>
                <Plus size={18} /> Tambah Varian Produk Katalog
              </h3>
              <form onSubmit={handleCreateProduct}>
                <div className="field">
                  <label htmlFor="npName">Nama Produk</label>
                  <input
                    id="npName"
                    type="text"
                    required
                    value={newProdName}
                    onChange={(e) => setNewProdName(e.target.value)}
                    placeholder="Contoh: Kaos Heavyweight Boxy"
                  />
                </div>
                <div className="field">
                  <label htmlFor="npType">Model Dasar</label>
                  <select
                    id="npType"
                    value={newProdType}
                    onChange={(e) => setNewProdType(e.target.value as "tshirt" | "hoodie")}
                  >
                    <option value="tshirt">Kaos</option>
                    <option value="hoodie">Hoodie</option>
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="npFit">Potongan</label>
                  <select
                    id="npFit"
                    value={newProdFit}
                    onChange={(e) => setNewProdFit(e.target.value)}
                  >
                    <option value="1">Reguler</option>
                    <option value="1.08">Oversize</option>
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="npPrice">Harga Dasar (Rp)</label>
                  <input
                    id="npPrice"
                    type="number"
                    required
                    min={10000}
                    value={newProdPrice}
                    onChange={(e) => setNewProdPrice(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="npDesc">Deskripsi Singkat</label>
                  <textarea
                    id="npDesc"
                    rows={3}
                    value={newProdDesc}
                    onChange={(e) => setNewProdDesc(e.target.value)}
                    placeholder="Deskripsi bahan dan potongan produk"
                  />
                </div>
                <button type="submit" className="btn btn-primary wide">
                  Simpan ke Katalog
                </button>
              </form>
            </div>
          </div>
        )}
      </div>

      {/* ORDER DESIGN & PRODUCTION MODAL */}
      {selectedOrder && (
        <div className="overlay" onClick={() => setSelectedOrder(null)}>
          <div className="modal-box" style={{ maxWidth: 820 }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
              <div>
                <h3 style={{ fontSize: 22 }}>Detail Pesanan {selectedOrder.orderCode}</h3>
                <div className="mono" style={{ fontSize: 11, color: "var(--ink-soft)" }}>
                  {selectedOrder.recipientName} · {selectedOrder.recipientPhone} ·{" "}
                  {selectedOrder.shippingMethod}
                </div>
              </div>
              <button type="button" className="drawer-close" onClick={() => setSelectedOrder(null)}>
                <X size={20} />
              </button>
            </div>

            <div
              style={{
                padding: 12,
                background: "var(--canvas-bg)",
                border: "1.5px solid var(--ink)",
                marginBottom: 16,
                fontSize: 12.5,
              }}
            >
              <strong>Alamat Pengiriman:</strong> {selectedOrder.shippingAddress}
              {selectedOrder.notes && (
                <div style={{ marginTop: 4 }}>
                  <strong>Catatan Pelanggan:</strong> {selectedOrder.notes}
                </div>
              )}
            </div>

            {/* Payment Verification Block */}
            <div
              style={{
                padding: 14,
                border: "1.5px solid var(--ink)",
                marginBottom: 16,
                background: "var(--paper)",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
                <div>
                  <strong style={{ fontSize: 13 }}>
                    Pembayaran: {selectedOrder.paymentMethod === "PAYMENT_GATEWAY" ? "Payment Gateway" : "Transfer Bank"}
                  </strong>{" "}
                  <span
                    className={`pill-tag ${
                      selectedOrder.paymentStatus === "PAID"
                        ? "paid"
                        : selectedOrder.paymentStatus === "PENDING_VERIFICATION"
                        ? "pending"
                        : "unpaid"
                    }`}
                  >
                    {PAYMENT_STATUS_LABEL[selectedOrder.paymentStatus]}
                  </span>
                  <div className="mono" style={{ fontSize: 12, marginTop: 4 }}>
                    Total Tagihan: {formatRupiah(selectedOrder.totalAmount)}
                  </div>
                </div>

                {selectedOrder.paymentStatus !== "PAID" && (
                  <div style={{ display: "flex", gap: 8 }}>
                    <button
                      type="button"
                      className="btn small btn-cobalt"
                      onClick={() => handleVerifyPayment(selectedOrder.id, "PAID")}
                    >
                      <Check size={13} /> Tandai Lunas
                    </button>
                    <button
                      type="button"
                      className="btn small btn-stitch"
                      onClick={() => handleVerifyPayment(selectedOrder.id, "REJECTED")}
                    >
                      Tolak Bukti
                    </button>
                  </div>
                )}
              </div>

              {selectedOrder.paymentProofUrl && (
                <div style={{ marginTop: 10 }}>
                  <div className="mono" style={{ fontSize: 10.5, marginBottom: 6 }}>
                    BUKTI TRANSFER PELANGGAN:
                  </div>
                  <a href={selectedOrder.paymentProofUrl} target="_blank" rel="noreferrer">
                    <img
                      src={selectedOrder.paymentProofUrl}
                      alt="Bukti transfer"
                      style={{
                        maxHeight: 180,
                        border: "1.5px solid var(--ink)",
                        display: "block",
                      }}
                    />
                  </a>
                </div>
              )}
            </div>

            {/* Production Items & Print Assets */}
            <h4 className="mono" style={{ fontSize: 11, marginBottom: 10 }}>
              DETAIL PRODUK &amp; ASET CETAK ({selectedOrder.items.length} ITEM)
            </h4>
            <div style={{ display: "flex", flexDirection: "column", gap: 12, marginBottom: 18 }}>
              {selectedOrder.items.map((it) => {
                let parsedDesign: { front: CanvasElement[]; back: CanvasElement[] } = {
                  front: [],
                  back: [],
                };
                try {
                  parsedDesign = JSON.parse(it.designJson);
                } catch {
                  // ignore
                }
                const imageAssets = [...(parsedDesign.front || []), ...(parsedDesign.back || [])].filter(
                  (el) => el.type === "image"
                );
                const textEls = [...(parsedDesign.front || []), ...(parsedDesign.back || [])].filter(
                  (el) => el.type === "text"
                );

                return (
                  <div
                    key={it.id}
                    style={{
                      padding: 12,
                      border: "1.5px solid var(--ink)",
                      background: "var(--canvas-bg)",
                    }}
                  >
                    <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
                      {it.frontPreviewUrl && (
                        <div style={{ textAlign: "center" }}>
                          <img
                            src={it.frontPreviewUrl}
                            alt="Depan"
                            style={{ width: 92, height: 118, objectFit: "contain", background: "#fff", border: "1px solid var(--ink)" }}
                          />
                          <div className="mono" style={{ fontSize: 9.5 }}>DEPAN</div>
                        </div>
                      )}
                      {it.backPreviewUrl && (
                        <div style={{ textAlign: "center" }}>
                          <img
                            src={it.backPreviewUrl}
                            alt="Belakang"
                            style={{ width: 92, height: 118, objectFit: "contain", background: "#fff", border: "1px solid var(--ink)" }}
                          />
                          <div className="mono" style={{ fontSize: 9.5 }}>BELAKANG</div>
                        </div>
                      )}

                      <div style={{ flex: 1, minWidth: 220, fontSize: 12.5 }}>
                        <strong>
                          {it.productName} · {it.materialLabel}
                        </strong>
                        <div className="mono" style={{ fontSize: 11, color: "var(--ink-soft)", marginTop: 4 }}>
                          Warna: {it.colorName} ({it.color}) · Potongan: {it.fitLabel} · Ukuran {it.size} × {it.qty}
                        </div>

                        {textEls.length > 0 && (
                          <div style={{ marginTop: 6, fontSize: 11.5 }}>
                            <strong>Elemen Teks:</strong>{" "}
                            {textEls
                              .map((t) => `"${(t as { content: string }).content}" (${(t as { color: string }).color})`)
                              .join(", ")}
                          </div>
                        )}

                        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 10 }}>
                          {it.frontPrintUrl && (
                            <a
                              href={it.frontPrintUrl}
                              download={`${selectedOrder.orderCode}-print-depan.png`}
                              className="btn small btn-primary"
                            >
                              <Download size={12} /> File Cetak Depan
                            </a>
                          )}
                          {it.backPrintUrl && (
                            <a
                              href={it.backPrintUrl}
                              download={`${selectedOrder.orderCode}-print-belakang.png`}
                              className="btn small btn-primary"
                            >
                              <Download size={12} /> File Cetak Belakang
                            </a>
                          )}
                          {imageAssets.map((imgEl, idx) => (
                            <a
                              key={imgEl.id}
                              href={(imgEl as { imgSrc: string }).imgSrc}
                              download={`${selectedOrder.orderCode}-logo-${idx + 1}.png`}
                              className="btn small btn-ghost"
                            >
                              <Download size={12} /> Logo Asli #{idx + 1}
                            </a>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Update Status & Tracking */}
            <div style={{ borderTop: "2px solid var(--ink)", paddingTop: 14 }}>
              <h4 className="mono" style={{ fontSize: 11, marginBottom: 10 }}>
                PERBARUI STATUS PRODUKSI &amp; RESI
              </h4>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                <div className="field">
                  <label>Status Pesanan</label>
                  <select value={nextStatus} onChange={(e) => setNextStatus(e.target.value)}>
                    {ORDER_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label>Nomor Resi Pengiriman</label>
                  <input
                    type="text"
                    value={trackingInput}
                    onChange={(e) => setTrackingInput(e.target.value)}
                    placeholder="Contoh: JNE-882910023"
                  />
                </div>
              </div>
              <div className="field">
                <label>Catatan Log Status (Opsional)</label>
                <input
                  type="text"
                  value={statusNote}
                  onChange={(e) => setStatusNote(e.target.value)}
                  placeholder="Misal: Sablon DTF selesai QC, paket siap dikirim"
                />
              </div>
              <button type="button" className="btn btn-stitch" onClick={handleUpdateOrderStatus}>
                Simpan Perubahan Status
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
