import React from "react";
import { useNavigate } from "react-router-dom";
import { Lock, Trash2, X } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";
import { useToast } from "../context/ToastContext";
import { formatRupiah } from "../utils/format";

export const CartDrawer: React.FC = () => {
  const { items, drawerOpen, setDrawerOpen, removeItem, updateQty, subtotal } = useCart();
  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  if (!drawerOpen) return null;

  const handleCheckoutClick = () => {
    setDrawerOpen(false);
    if (!user) {
      showToast("Silakan login terlebih dahulu sebelum checkout.");
      navigate("/login?redirect=/checkout");
      return;
    }
    navigate("/checkout");
  };

  return (
    <div className="overlay" style={{ justifyContent: "flex-end" }} onClick={() => setDrawerOpen(false)}>
      <aside className="drawer" aria-label="Keranjang belanja" onClick={(e) => e.stopPropagation()}>
        <div className="drawer-head">
          <h3 style={{ fontSize: 19 }}>Keranjang ({items.length} Desain)</h3>
          <button
            className="drawer-close"
            type="button"
            onClick={() => setDrawerOpen(false)}
            aria-label="Tutup keranjang"
          >
            <X size={20} />
          </button>
        </div>

        <div className="drawer-body">
          {items.length === 0 ? (
            <p className="empty-note">
              Keranjang masih kosong. Yuk buat desain custom kamu di Ruang Kustomisasi.
            </p>
          ) : (
            items.map((item) => (
              <div className="cart-item" key={item.cid}>
                <img src={item.frontPreviewDataUrl} alt={`Preview ${item.productName}`} />
                <div className="info">
                  <div className="nm">
                    {item.productName} · {item.materialLabel}
                  </div>
                  <div className="meta">
                    Warna: {item.colorName} · Ukuran {item.size}
                  </div>
                  <div className="meta">
                    Depan {item.design.front.length} elemen · Belakang {item.design.back.length} elemen
                  </div>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      marginTop: 8,
                    }}
                  >
                    <div className="qty-row" style={{ gap: 6 }}>
                      <button
                        type="button"
                        style={{ width: 24, height: 24 }}
                        onClick={() => updateQty(item.cid, item.qty - 1)}
                      >
                        −
                      </button>
                      <span className="val" style={{ fontSize: 12 }}>
                        {item.qty}
                      </span>
                      <button
                        type="button"
                        style={{ width: 24, height: 24 }}
                        onClick={() => updateQty(item.cid, item.qty + 1)}
                      >
                        +
                      </button>
                    </div>
                    <strong className="mono" style={{ fontSize: 12.5 }}>
                      {formatRupiah(item.lineTotal)}
                    </strong>
                  </div>
                  <button
                    className="rm"
                    type="button"
                    onClick={() => removeItem(item.cid)}
                    style={{ marginTop: 6, display: "inline-flex", alignItems: "center", gap: 4 }}
                  >
                    <Trash2 size={12} /> Hapus
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="drawer-foot">
          <div className="price-row total" style={{ marginTop: 0, borderTop: "none", paddingTop: 0 }}>
            <span>Subtotal</span>
            <span>{formatRupiah(subtotal)}</span>
          </div>
          <button
            className="btn btn-stitch wide"
            type="button"
            disabled={items.length === 0}
            onClick={handleCheckoutClick}
            style={{ marginTop: 12 }}
          >
            {!user && <Lock size={14} />}
            {user ? "Lanjut ke Checkout" : "Login & Checkout"}
          </button>
          {!user && items.length > 0 && (
            <p className="empty-note" style={{ marginTop: 8, textAlign: "center" }}>
              Akun diperlukan untuk menyimpan pesanan &amp; lacak produksi.
            </p>
          )}
        </div>
      </aside>
    </div>
  );
};
